# Kişiye özel yatırım hesaplarının sunucuda saklanması.
#
# Her hesabın gizli bir yatırım anahtarı vardır; istekler bu anahtarı X-Yatirim-Anahtari başlığıyla gönderir. Ad, e-posta
# veya şifre yoktur. Anahtarın kendisi saklanmaz, yalnızca özeti (SHA-256) saklanır.
#
# - DATABASE_URL tanımlıysa hesaplar Postgres'te tutulur (yayında Neon).
# - HESAP_VERITABANI tanımlıysa yerel bir SQLite dosyası kullanılır (geliştirme).
# - İkisi de yoksa hesap uçları 503 döner. Geçici bir dosyaya yazılmaz; yoksa kayıtlar sunucu her yenilendiğinde
#   kimse fark etmeden silinirdi. /api/durum hangi deponun kullanıldığını gösterir.
#
# Her kaydın bir sürüm numarası vardır. Yazan taraf elindeki sürümü gönderir; kayıt bu arada başka bir sekmede değişmişse
# yazma reddedilir (409) ve güncel kayıt döner. Böylece eski bilgiyle kalan sekme yenisinin yazdığını silemez.
import hashlib
import json
# Düzenli yatırım tutarlarının sonlu sayı kontrolü için math modülü içe aktarılır.
import math
import os
import re
import sqlite3
import threading
import time
from typing import Any

from fastapi import APIRouter, Header, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import koruma

ANAHTAR_BICIMI = re.compile(r"[0-9a-f]{64}")
# Düzenli yatırım sonDonem alanı için YYYY-AA biçim kuralı.
DONEM_BICIMI = re.compile(r"\d{4}-(0[1-9]|1[0-2])")
# Talimatın oluşturulma anı tarayıcının toISOString biçimindedir; terminal başka biçimi okumaz.
ISO_ZAMAN = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z")
# İşlenmiş temettü anahtarı, ör. "THYAO:2026-05-20".
TEMETTU_ANAHTARI = re.compile(r"[0-9A-Z.]{1,12}:\d{4}-\d{2}-\d{2}")
VERI_SINIRI = 200 * 1024  # bayt
HESAP_SINIRI = 5000
# Bir adres saatte bu kadar yeni hesap açabilir. Var olan hesabın kaydedilmesi buna girmez.
SAATLIK_YENI_HESAP = 20

# Hesapta saklanan listeler ve en fazla uzunlukları.
KAYIT_LISTELERI = {"portfoy": 500, "islemGecmisi": koruma.ISLEM_SINIRI, "nakitHareketleri": 2 * koruma.ISLEM_SINIRI}
METIN_LISTELERI = {"favoriler": 500, "bolunmeler": 2000, "islenenAktarimlar": 2 * koruma.ISLEM_SINIRI}
# Sonradan eklenen alanlar. Kayıtta bulunmayabilir; böylece güncellemeden önce açılmış sekmeler kaydetmeye devam eder.
# İzleme listeleri isteğe bağlı alan olarak en fazla 10 kayıtla tanımlanır.
# Düzenli yatırım talimatları isteğe bağlı alan olarak en fazla 10 kayıtla tanımlanır.
# Bekleyen alım-satım emirleri (limit ve stop) en fazla 30 kayıt.
ISTEGE_BAGLI_KAYIT_LISTELERI = {"fiyatAlarmlari": 50, "izlemeListeleri": 10, "duzenliYatirimlar": 10, "emirler": 30,
                                # Hedef dağılım (sepet) en fazla 20 hisse.
                                "hedefDagilim": 20,
                                # İşlem ayarları (komisyon oranı) tek kayıt.
                                "islemAyarlari": 1}
# Sonradan eklenen metin listeleri; işlenmiş temettü olaylarının "SEMBOL:YYYY-AA-GG" anahtarları.
ISTEGE_BAGLI_METIN_LISTELERI = {"temettuler": 2000}
# Seçilebilen komisyon oranları (on binde).
KOMISYON_SECENEKLERI = {0, 10, 20, 40}

TABLO = ("CREATE TABLE IF NOT EXISTS yatirim_hesaplari ("
         " ozet TEXT PRIMARY KEY, surum BIGINT NOT NULL, veri TEXT NOT NULL, guncelleme BIGINT NOT NULL)")
# Düzenli yatırım talimatının bir ayda yapılan alımı ve bankadan para talebi. Hesap iki sekmede açıksa
# her sekme kaydın kendi kopyasını tutar; aynı ayın işini önce hangi sekme alırsa o yapar, öteki atlar.
DONEM_TABLOSU = ("CREATE TABLE IF NOT EXISTS talimat_donemleri ("
                 " ozet TEXT NOT NULL, talimat TEXT NOT NULL, donem TEXT NOT NULL, tur TEXT NOT NULL, zaman BIGINT NOT NULL,"
                 " PRIMARY KEY (ozet, talimat, donem, tur))")
TALIMAT_KIMLIGI = re.compile(r"[0-9A-Za-z.\-]{1,64}")
# EMIR, bekleyen emrin gerçekleşmesini üstlenir; aynı emir iki sekmede iki kez gerçekleşmez.
DONEM_ISLERI = ("ALIM", "TALEP", "EMIR")
EMIR_TURLERI = ("LIMIT_AL", "LIMIT_SAT", "STOP_SAT")
# Bir hesabın bir ayda alabileceği iş sayısı; en fazla 10 talimat, her biri alım ve talep.
AYLIK_DONEM_SINIRI = 40


class DepoHatasi(RuntimeError):
    """Hesapların tutulduğu veritabanına ulaşılamadı. Mesajında bağlantı adresi bulunmaz."""


class HesapDolu(RuntimeError):
    """Hesap sayısı sınıra ulaştı."""


class Depo:
    """Ortak sorgular. Alt sınıflar yalnızca sorgunun nasıl çalıştırılacağını belirler."""

    tur = ""

    def _calistir(self, sorgu: str, parametreler: tuple = ()) -> list[tuple]:
        raise NotImplementedError

    def oku(self, ozet: str) -> tuple[int, dict] | None:
        satirlar = self._calistir("SELECT surum, veri FROM yatirim_hesaplari WHERE ozet = ?", (ozet,))
        return (satirlar[0][0], json.loads(satirlar[0][1])) if satirlar else None

    def yaz(self, ozet: str, surum: int, veri: dict) -> int | None:
        """Kayıt verilen sürümdeyse yazar ve yeni sürümü döner, değişmişse hiçbir şey yazmadan None döner.
        Sürüm 0, hesabın henüz kaydedilmemiş olduğu anlamına gelir."""
        metin, simdi = json.dumps(veri, allow_nan=False), int(time.time())
        if surum > 0:
            satirlar = self._calistir(
                "UPDATE yatirim_hesaplari SET surum = surum + 1, veri = ?, guncelleme = ?"
                " WHERE ozet = ? AND surum = ? RETURNING surum", (metin, simdi, ozet, surum))
            return satirlar[0][0] if satirlar else None
        if self._calistir("SELECT COUNT(*) FROM yatirim_hesaplari")[0][0] >= HESAP_SINIRI:
            raise HesapDolu
        satirlar = self._calistir(
            "INSERT INTO yatirim_hesaplari (ozet, surum, veri, guncelleme) VALUES (?, 1, ?, ?)"
            " ON CONFLICT (ozet) DO NOTHING RETURNING surum", (ozet, metin, simdi))
        return satirlar[0][0] if satirlar else None

    # İşi ilk alan True alır; aynı iş daha önce alındıysa False döner. Ekleme tek sorguda yapıldığı için
    # iki sekme aynı anda sorsa da yalnızca biri alır.
    def donem_al(self, ozet: str, talimat: str, donem: str, tur: str) -> bool:
        alinan = self._calistir("SELECT COUNT(*) FROM talimat_donemleri WHERE ozet = ? AND donem = ?", (ozet, donem))[0][0]
        if alinan >= AYLIK_DONEM_SINIRI:
            raise HTTPException(429, "Bu ay için çok fazla talimat işi kaydedildi")
        return bool(self._calistir(
            "INSERT INTO talimat_donemleri (ozet, talimat, donem, tur, zaman) VALUES (?, ?, ?, ?, ?)"
            " ON CONFLICT DO NOTHING RETURNING talimat", (ozet, talimat, donem, tur, int(time.time()))))


class SqliteDepo(Depo):
    tur = "yerel"

    def __init__(self, yol: str):
        self._kilit = threading.Lock()
        self.db = sqlite3.connect(yol, check_same_thread=False)
        with self.db:
            self.db.execute(TABLO)
            # Talimat dönemleri tablosu.
            self.db.execute(DONEM_TABLOSU)

    def _calistir(self, sorgu: str, parametreler: tuple = ()) -> list[tuple]:
        with self._kilit, self.db:
            return self.db.execute(sorgu, parametreler).fetchall()


class PostgresDepo(Depo):
    tur = "postgres"

    def __init__(self, adres: str):
        import psycopg  # yalnızca yayında gerekir

        self._psycopg = psycopg
        self._adres = adres
        self._kilit = threading.Lock()
        self._baglanti = None

    # Bağlantı ilk istekte kurulur: veritabanına ulaşılamaması piyasa ekranını durdurmaz.
    def _bagla(self):
        if self._baglanti is None or self._baglanti.closed:
            # Hazırlanmış sorgular kapalı; Neon'un bağlantı havuzu (PgBouncer) adresiyle de sorunsuz çalışsın.
            self._baglanti = self._psycopg.connect(self._adres, autocommit=True, connect_timeout=15, prepare_threshold=None)
            self._baglanti.execute(TABLO)
            # Talimat dönemleri tablosu.
            self._baglanti.execute(DONEM_TABLOSU)
        return self._baglanti

    def _calistir(self, sorgu: str, parametreler: tuple = ()) -> list[tuple]:
        with self._kilit:
            for deneme in range(2):
                try:
                    return self._bagla().execute(sorgu.replace("?", "%s"), parametreler).fetchall()
                except self._psycopg.OperationalError as hata:
                    # Neon boşta kalan bağlantıyı kapatabilir; kopmuş bağlantı bir kez yeniden açılır.
                    self._baglanti = None
                    if deneme == 1:
                        raise DepoHatasi(type(hata).__name__) from None
                except self._psycopg.Error as hata:
                    # Adres biçimi yanlışsa psycopg mesajı adresi (şifreyle) aynen içerir; mesaj dışarı verilmez.
                    raise DepoHatasi(type(hata).__name__) from None
        raise DepoHatasi


def depo_ac() -> Depo | None:
    adres, yerel = os.environ.get("DATABASE_URL", "").strip(), os.environ.get("HESAP_VERITABANI", "").strip()
    if adres:
        return PostgresDepo(adres)
    if yerel:
        return SqliteDepo(yerel)
    print("UYARI - DATABASE_URL tanımlı değil, kişisel hesaplar kapalı")
    return None


def veri_denetle(veri: dict[str, Any]) -> None:
    """Beklenmeyen alanları ve sınırı aşan verileri reddeder. Kayıtların içeriğini arayüz okurken ayrıca denetler."""
    zorunlu = set(KAYIT_LISTELERI) | set(METIN_LISTELERI)
    if not zorunlu <= set(veri) <= zorunlu | set(ISTEGE_BAGLI_KAYIT_LISTELERI) | set(ISTEGE_BAGLI_METIN_LISTELERI):
        raise HTTPException(400, "Hesap alanları eksik veya geçersiz")
    istege_bagli = {ad: s for ad, s in ISTEGE_BAGLI_KAYIT_LISTELERI.items() if ad in veri}
    # İsteğe bağlı metin listeleri de tür ve uzunluk denetiminden geçer.
    istege_bagli_metin = {ad: s for ad, s in ISTEGE_BAGLI_METIN_LISTELERI.items() if ad in veri}
    for tur, listeler in ((dict, KAYIT_LISTELERI), (str, METIN_LISTELERI), (dict, istege_bagli), (str, istege_bagli_metin)):
        for ad, sinir in listeler.items():
            liste = veri[ad]
            if not isinstance(liste, list) or not all(isinstance(k, tur) for k in liste):
                raise HTTPException(400, f"{ad} alanı geçersiz")
            if len(liste) > sinir:
                raise HTTPException(413, f"{ad} en fazla {sinir} kayıt içerebilir")
    # İzleme listelerinin id, ad (en fazla 30 karakter) ve semboller (en fazla 100 metin) alanlarını doğrular.
    if "izlemeListeleri" in veri:
        for kayit in veri["izlemeListeleri"]:
            liste_id, ad, semboller = kayit.get("id"), kayit.get("ad"), kayit.get("semboller")
            if not isinstance(liste_id, str) or not liste_id:
                raise HTTPException(400, "izlemeListeleri id alanı geçersiz")
            if not isinstance(ad, str) or len(ad) > 30 or not ad.strip():
                raise HTTPException(400, "izlemeListeleri ad alanı geçersiz")
            if not isinstance(semboller, list) or not all(isinstance(s, str) for s in semboller):
                raise HTTPException(400, "izlemeListeleri semboller alanı geçersiz")
            if len(semboller) > 100:
                raise HTTPException(413, "Bir izleme listesi en fazla 100 sembol içerebilir")
    # Düzenli yatırım talimatlarının id, sembol, tutar, gün, oluşturma ve son dönem alanlarını doğrular.
    if "duzenliYatirimlar" in veri:
        for kayit in veri["duzenliYatirimlar"]:
            talimat_id = kayit.get("id")
            sembol = kayit.get("sembol")
            tutar = kayit.get("tutar")
            gun = kayit.get("gun")
            olusturma = kayit.get("olusturma")
            son_donem = kayit.get("sonDonem")
            if not isinstance(talimat_id, str) or not talimat_id:
                raise HTTPException(400, "duzenliYatirimlar id alanı geçersiz")
            if not isinstance(sembol, str) or not sembol.strip() or len(sembol) > 12:
                raise HTTPException(400, "duzenliYatirimlar sembol alanı geçersiz")
            if isinstance(tutar, bool) or not isinstance(tutar, (int, float)) or not math.isfinite(tutar) or not (100 <= tutar <= 100000):
                raise HTTPException(400, "duzenliYatirimlar tutar alanı geçersiz")
            if isinstance(gun, bool) or not isinstance(gun, int) or not (1 <= gun <= 28):
                raise HTTPException(400, "duzenliYatirimlar gun alanı geçersiz")
            if not isinstance(olusturma, str) or not ISO_ZAMAN.fullmatch(olusturma):
                raise HTTPException(400, "duzenliYatirimlar olusturma alanı geçersiz")
            if son_donem is not None and (not isinstance(son_donem, str) or not DONEM_BICIMI.fullmatch(son_donem)):
                raise HTTPException(400, "duzenliYatirimlar sonDonem alanı geçersiz")
            # İsteğe bağlı para talebi dönemi (YYYY-AA) ve zamanı (ms) alanlarını doğrular.
            talep_donem = kayit.get("talepDonem")
            talep_zamani = kayit.get("talepZamani")
            if talep_donem is not None and (not isinstance(talep_donem, str) or not DONEM_BICIMI.fullmatch(talep_donem)):
                raise HTTPException(400, "duzenliYatirimlar talepDonem alanı geçersiz")
            if talep_zamani is not None and (
                isinstance(talep_zamani, bool) or not isinstance(talep_zamani, (int, float)) or not math.isfinite(talep_zamani) or talep_zamani < 0
            ):
                raise HTTPException(400, "duzenliYatirimlar talepZamani alanı geçersiz")
    # Bekleyen emirlerin id, sembol, tür, hedef fiyat, lot ve zaman alanlarını doğrular.
    for kayit in veri.get("emirler", []):
        emir_id, sembol, tur = kayit.get("id"), kayit.get("sembol"), kayit.get("tur")
        hedef, lot = kayit.get("hedef"), kayit.get("lot")
        if not isinstance(emir_id, str) or not TALIMAT_KIMLIGI.fullmatch(emir_id):
            raise HTTPException(400, "emirler id alanı geçersiz")
        if not isinstance(sembol, str) or not sembol.strip() or len(sembol) > 12:
            raise HTTPException(400, "emirler sembol alanı geçersiz")
        if tur not in EMIR_TURLERI:
            raise HTTPException(400, "emirler tur alanı geçersiz")
        if isinstance(hedef, bool) or not isinstance(hedef, (int, float)) or not math.isfinite(hedef) or not (0 < hedef <= 1_000_000):
            raise HTTPException(400, "emirler hedef alanı geçersiz")
        if isinstance(lot, bool) or not isinstance(lot, int) or not (1 <= lot <= 10_000_000):
            raise HTTPException(400, "emirler lot alanı geçersiz")
        for alan in ("olusturma", "sonGecerlilik"):
            if not isinstance(kayit.get(alan), str) or not ISO_ZAMAN.fullmatch(kayit[alan]):
                raise HTTPException(400, f"emirler {alan} alanı geçersiz")
    # Hedef dağılımın sembol ve oran (1-100 tam sayı) alanlarını, sembolün tekliğini ve toplamın 100'ü aşmadığını doğrular.
    if "hedefDagilim" in veri:
        semboller = set()
        for kayit in veri["hedefDagilim"]:
            sembol, oran = kayit.get("sembol"), kayit.get("oran")
            if not isinstance(sembol, str) or not sembol.strip() or len(sembol) > 12 or sembol in semboller:
                raise HTTPException(400, "hedefDagilim sembol alanı geçersiz")
            if isinstance(oran, bool) or not isinstance(oran, int) or not (1 <= oran <= 100):
                raise HTTPException(400, "hedefDagilim oran alanı geçersiz")
            semboller.add(sembol)
        if sum(k["oran"] for k in veri["hedefDagilim"]) > 100:
            raise HTTPException(400, "hedefDagilim oranlarının toplamı 100'ü aşamaz")
    # Komisyon oranı yalnızca seçeneklerden biri olabilir.
    for kayit in veri.get("islemAyarlari", []):
        oran = kayit.get("komisyonOnbinde")
        if isinstance(oran, bool) or not isinstance(oran, int) or oran not in KOMISYON_SECENEKLERI:
            raise HTTPException(400, "islemAyarlari komisyonOnbinde alanı geçersiz")
    # Temettü anahtarları "SEMBOL:YYYY-AA-GG" biçimindedir.
    for anahtar in veri.get("temettuler", []):
        if not TEMETTU_ANAHTARI.fullmatch(anahtar):
            raise HTTPException(400, "temettuler alanı geçersiz")
    try:
        # UTF-8'e çevrilemeyen bir karakter kaydedilirse hesap bir daha okunamazdı.
        boyut = len(json.dumps(veri, allow_nan=False, ensure_ascii=False).encode())
    except ValueError:
        raise HTTPException(400, "Hesapta geçersiz bir sayı veya karakter var") from None
    if boyut > VERI_SINIRI:
        raise HTTPException(413, "Hesap kaydı çok büyük")


# Düzenli yatırım talimatının bu ayki alımını veya para talebini üstlenme isteği.
class DonemIstegi(BaseModel):
    talimat: str = Field(min_length=1, max_length=64)
    donem: str = Field(min_length=7, max_length=7)
    tur: str = Field(min_length=4, max_length=5)


class HesapKaydi(BaseModel):
    surum: int = Field(ge=0, le=2**53)
    veri: dict[str, Any]


router = APIRouter()
depo = depo_ac()
yeni_hesap_siniri = koruma.HizSiniri(sinir=SAATLIK_YENI_HESAP, pencere=3600.0)


def anahtar_ozeti(anahtar: str) -> str:
    if not ANAHTAR_BICIMI.fullmatch(anahtar):
        raise HTTPException(401, "Geçerli bir yatırım anahtarı gerekli")
    return hashlib.sha256(anahtar.encode()).hexdigest()


def acik_depo() -> Depo:
    if depo is None:
        raise HTTPException(503, "Kişisel hesaplar şu an kapalı")
    return depo


def depo_hatasi(hata: DepoHatasi) -> HTTPException:
    print(f"HATA - hesap veritabanına ulaşılamadı: {hata}")
    return HTTPException(503, "Hesaba şu an ulaşılamıyor, biraz sonra tekrar deneyin")


@router.get("/api/durum")
def get_durum():
    return {"hesap_deposu": depo.tur if depo else None}


@router.get("/api/hesap")
def get_hesap(response: Response, x_yatirim_anahtari: str = Header("")):
    ozet = anahtar_ozeti(x_yatirim_anahtari)
    response.headers["Cache-Control"] = "no-store"
    try:
        kayit = acik_depo().oku(ozet)
    except DepoHatasi as hata:
        raise depo_hatasi(hata) from None
    return {"surum": kayit[0], "veri": kayit[1]} if kayit else {"surum": 0, "veri": None}


@router.put("/api/hesap")
def put_hesap(kayit: HesapKaydi, request: Request, x_yatirim_anahtari: str = Header("")):
    ozet = anahtar_ozeti(x_yatirim_anahtari)
    veri_denetle(kayit.veri)
    hedef = acik_depo()
    if kayit.surum == 0:
        adres = koruma.istemci_adresi(request.headers, request.client.host if request.client else "")
        if not yeni_hesap_siniri.izin_ver(adres):
            raise HTTPException(429, "Bu adresten çok fazla yeni hesap açıldı, daha sonra tekrar deneyin")
    try:
        surum = hedef.yaz(ozet, kayit.surum, kayit.veri)
        if surum is not None:
            return {"surum": surum}
        guncel = hedef.oku(ozet)
    except HesapDolu:
        raise HTTPException(503, "Yeni hesap açılamıyor") from None
    except DepoHatasi as hata:
        raise depo_hatasi(hata) from None
    surum, veri = guncel or (0, None)
    return JSONResponse(status_code=409, content={"detail": "Hesap başka bir yerde değişti", "surum": surum, "veri": veri},
                        headers={"Cache-Control": "no-store"})

# Yalnızca kayıtlı hesap ve yalnızca içinde bulunulan aya yakın dönemler için iş alınabilir.
@router.post("/api/hesap/donem")
def post_donem(istek: DonemIstegi, x_yatirim_anahtari: str = Header("")):
    ozet = anahtar_ozeti(x_yatirim_anahtari)
    # Dönem tarayıcının yerel saatine göre hesaplandığı için ay başında sunucunun ayından bir ay ileride olabilir.
    simdi = time.gmtime()
    ay = simdi.tm_year * 12 + simdi.tm_mon - 1
    gecerli = {f"{a // 12:04d}-{a % 12 + 1:02d}" for a in (ay - 1, ay, ay + 1)}
    if not TALIMAT_KIMLIGI.fullmatch(istek.talimat) or istek.donem not in gecerli or istek.tur not in DONEM_ISLERI:
        raise HTTPException(400, "Talimat dönemi isteği geçersiz")
    hedef = acik_depo()
    try:
        if hedef.oku(ozet) is None:
            raise HTTPException(404, "Hesap bulunamadı")
        return {"alindi": hedef.donem_al(ozet, istek.talimat, istek.donem, istek.tur)}
    except DepoHatasi as hata:
        raise depo_hatasi(hata) from None
