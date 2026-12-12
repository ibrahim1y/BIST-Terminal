# Kişiye özel yatırım hesaplarının testleri. İnternete ve gerçek veritabanına bağlanmaz.
import os
import sqlite3
import tempfile
import threading
import unittest
from types import SimpleNamespace
from unittest import mock

from fastapi import HTTPException, Response

import hesap
import koruma

A, B = "a" * 64, "b" * 64


def veri(**degisen):
    bos = {ad: [] for ad in (*hesap.KAYIT_LISTELERI, *hesap.METIN_LISTELERI)}
    return bos | degisen


class HesapTestleri(unittest.TestCase):
    def setUp(self):
        self.depo = hesap.SqliteDepo(":memory:")
        self.addCleanup(self.depo.db.close)
        for ad, deger in (("depo", self.depo), ("yeni_hesap_siniri", koruma.HizSiniri(sinir=3, pencere=3600))):
            yama = mock.patch.object(hesap, ad, deger)
            yama.start()
            self.addCleanup(yama.stop)

    def oku(self, anahtar=A):
        return hesap.get_hesap(Response(), anahtar)

    def yaz(self, surum, icerik, anahtar=A, adres="1.2.3.4"):
        istek = SimpleNamespace(headers={"x-forwarded-for": adres}, client=None)
        return hesap.put_hesap(hesap.HesapKaydi(surum=surum, veri=icerik), istek, anahtar)

    def hata(self, kod, islev, *parametreler, **secenekler):
        with self.assertRaises(HTTPException) as yakalanan:
            islev(*parametreler, **secenekler)
        self.assertEqual(yakalanan.exception.status_code, kod)
        return yakalanan.exception.detail

    def test_yeni_hesap_bos_doner_ve_okumak_kayit_acmaz(self):
        self.assertEqual(self.oku(), {"surum": 0, "veri": None})
        self.assertEqual(self.depo._calistir("SELECT COUNT(*) FROM yatirim_hesaplari"), [(0,)])

    def test_yazilan_geri_okunur(self):
        icerik = veri(nakitHareketleri=[{"id": 1, "tip": "YATIRMA", "tutar": 1500.5, "aciklama": "Banka ğüş"}], favoriler=["THYAO"])
        self.assertEqual(self.yaz(0, icerik), {"surum": 1})
        self.assertEqual(self.oku(), {"surum": 1, "veri": icerik})
        self.assertEqual(self.yaz(1, veri()), {"surum": 2})

    def test_hesaplar_birbirini_gormez(self):
        self.yaz(0, veri(favoriler=["THYAO"]), A)
        self.yaz(0, veri(favoriler=["ASELS"]), B)
        self.assertEqual(self.oku(A)["veri"]["favoriler"], ["THYAO"])
        self.assertEqual(self.oku(B)["veri"]["favoriler"], ["ASELS"])

    def test_anahtar_saklanmaz(self):
        self.yaz(0, veri())
        self.assertNotIn(A, str(self.depo._calistir("SELECT * FROM yatirim_hesaplari")))

    def test_eski_surumle_yazma_reddedilir_ve_guncel_kayit_doner(self):
        self.yaz(0, veri(favoriler=["THYAO"]))
        for eski in (0, 7):
            yanit = self.yaz(eski, veri(favoriler=["ASELS"]))
            self.assertEqual(yanit.status_code, 409)
            self.assertIn(b'"surum":1', yanit.body)
            self.assertIn(b"THYAO", yanit.body)
        self.assertEqual(self.oku()["veri"]["favoriler"], ["THYAO"])

    def test_ayni_surumle_es_zamanli_yazmalardan_yalnizca_biri_gecer(self):
        self.yaz(0, veri())
        sonuclar = []
        isler = [threading.Thread(target=lambda i=i: sonuclar.append(self.depo.yaz(hesap.anahtar_ozeti(A), 1, veri(favoriler=[str(i)]))))
                 for i in range(8)]
        for i in isler:
            i.start()
        for i in isler:
            i.join()
        self.assertEqual(sorted(sonuclar, key=str), [2] + [None] * 7)

    # Aynı ayın alımını yalnızca ilk soran alır; başka hesap ve başka iş türü birbirini etkilemez.
    def test_talimat_donemi_bir_kez_alinir(self):
        import time as zaman
        donem = zaman.strftime("%Y-%m", zaman.gmtime())
        istek = lambda tur="ALIM": hesap.DonemIstegi(talimat="1764000000000-THYAO-5", donem=donem, tur=tur)  # noqa: E731
        self.assertEqual(self.hata(404, hesap.post_donem, istek(), A), "Hesap bulunamadı")
        self.yaz(0, veri())
        self.assertEqual(hesap.post_donem(istek(), A), {"alindi": True})
        self.assertEqual(hesap.post_donem(istek(), A), {"alindi": False})
        self.assertEqual(hesap.post_donem(istek("TALEP"), A), {"alindi": True})
        self.yaz(0, veri(), anahtar=B)
        self.assertEqual(hesap.post_donem(istek(), B), {"alindi": True})
        self.hata(400, hesap.post_donem, hesap.DonemIstegi(talimat="x", donem="1999-01", tur="ALIM"), A)
        self.hata(400, hesap.post_donem, hesap.DonemIstegi(talimat="x", donem=donem, tur="SATIM"), A)
        self.hata(400, hesap.post_donem, hesap.DonemIstegi(talimat="<b>", donem=donem, tur="ALIM"), A)

    def test_gecersiz_anahtar(self):
        for anahtar in ("", "a" * 63, "A" * 64, "g" * 64, "a" * 64 + "\n"):
            self.hata(401, self.oku, anahtar)
            self.hata(401, self.yaz, 0, veri(), anahtar)

    def test_gecersiz_veri(self):
        eksik = veri()
        eksik.pop("portfoy")
        for icerik in ({}, eksik, veri() | {"baska": []}, veri(portfoy={}), veri(portfoy=[1]), veri(favoriler=[{}]),
                       veri(portfoy=[{"lot": float("nan")}]), veri(favoriler=["\ud800"])):
            self.hata(400, self.yaz, 0, icerik)
        self.hata(413, self.yaz, 0, veri(portfoy=[{}] * 501))
        self.hata(413, self.yaz, 0, veri(favoriler=["x" * hesap.VERI_SINIRI]))

    # Fiyat alarmları isteğe bağlı alandır; eski arayüzün kaydı da yeni arayüzünkü de kabul edilir.
    def test_istege_bagli_fiyat_alarmlari(self):
        alarm = {"id": "1", "sembol": "THYAO", "hedef": 320.0, "yon": "UST"}
        self.assertEqual(self.yaz(0, veri() | {"fiyatAlarmlari": [alarm]}), {"surum": 1})
        self.assertEqual(self.oku()["veri"]["fiyatAlarmlari"], [alarm])
        self.hata(400, self.yaz, 1, veri() | {"fiyatAlarmlari": ["THYAO"]})
        self.hata(413, self.yaz, 1, veri() | {"fiyatAlarmlari": [alarm] * 51})

    # İzleme listelerinin isteğe bağlılığını, alan doğrulamasını ve sınırlarını test eder.
    def test_istege_bagli_izleme_listeleri(self):
        liste = {"id": "l1", "ad": "Uzun vade", "semboller": ["THYAO", "ASELS"]}
        self.assertEqual(self.yaz(0, veri()), {"surum": 1})
        self.assertEqual(self.yaz(1, veri() | {"izlemeListeleri": [liste]}), {"surum": 2})
        self.assertEqual(self.oku()["veri"]["izlemeListeleri"], [liste])
        self.hata(413, self.yaz, 2, veri() | {"izlemeListeleri": [liste] * 11})
        self.hata(400, self.yaz, 2, veri() | {"izlemeListeleri": [{"id": "l1", "ad": "a" * 31, "semboller": []}]})
        self.hata(400, self.yaz, 2, veri() | {"izlemeListeleri": [{"id": "l1", "ad": "   ", "semboller": []}]})
        self.hata(400, self.yaz, 2, veri() | {"izlemeListeleri": [{"id": 123, "ad": "Sanayi", "semboller": []}]})
        self.hata(400, self.yaz, 2, veri() | {"izlemeListeleri": [{"id": "l1", "ad": "Sanayi", "semboller": [1]}]})
        self.hata(413, self.yaz, 2, veri() | {"izlemeListeleri": [{"id": "l1", "ad": "Sanayi", "semboller": [f"S{i}" for i in range(101)]}]})

    # Düzenli yatırım talimatlarının isteğe bağlılığını, alan doğrulamasını ve sınırlarını test eder.
    def test_istege_bagli_duzenli_yatirimlar(self):
        talimat = {
            "id": "t1",
            "sembol": "THYAO",
            "tutar": 1000,
            "gun": 5,
            "olusturma": "2026-03-01T09:00:00.000Z",
            "sonDonem": None,
        }
        tamamlanmis = talimat | {"id": "t2", "sembol": "ASELS", "tutar": 2500.5, "gun": 28, "sonDonem": "2026-03"}
        # Para talebi alanları dolu ve boş (null) kayıtların kabul edildiği test edilir.
        talepli = talimat | {"id": "t3", "sembol": "GARAN", "talepDonem": "2026-03", "talepZamani": 1700000000000}
        bos_talepli = talimat | {"id": "t4", "sembol": "KCHOL", "talepDonem": None, "talepZamani": None}
        # Alan olmadan da kayıt kabul edilir.
        self.assertEqual(self.yaz(0, veri()), {"surum": 1})
        self.assertEqual(self.yaz(1, veri() | {"duzenliYatirimlar": [talimat, tamamlanmis, talepli, bos_talepli]}), {"surum": 2})
        self.assertEqual(self.oku()["veri"]["duzenliYatirimlar"], [talimat, tamamlanmis, talepli, bos_talepli])
        # En fazla 10 talimat kabul edilir.
        self.hata(413, self.yaz, 2, veri() | {"duzenliYatirimlar": [talimat] * 11})
        # Geçersiz gün, tutar ve diğer alanlar reddedilir.
        for gecersiz in (
            talimat | {"gun": 0},
            talimat | {"gun": 29},
            talimat | {"gun": 5.5},
            talimat | {"gun": True},
            talimat | {"tutar": 99},
            talimat | {"tutar": 100001},
            talimat | {"tutar": True},
            talimat | {"tutar": "1000"},
            talimat | {"tutar": float("nan")},
            talimat | {"sembol": ""},
            talimat | {"sembol": "A" * 13},
            talimat | {"id": ""},
            talimat | {"olusturma": ""},
            talimat | {"olusturma": "dün"},
            talimat | {"sonDonem": "2026-13"},
            talimat | {"sonDonem": "2026-3"},
            # Geçersiz talepDonem ve talepZamani değerleri 400 ile reddedilir.
            talimat | {"talepDonem": "2026-13"},
            talimat | {"talepDonem": "2026-3"},
            talimat | {"talepDonem": 202603},
            talimat | {"talepZamani": -1},
            talimat | {"talepZamani": True},
            talimat | {"talepZamani": "1700000000000"},
            talimat | {"talepZamani": float("nan")},
            talimat | {"talepZamani": float("inf")},
        ):
            self.hata(400, self.yaz, 2, veri() | {"duzenliYatirimlar": [gecersiz]})

    # Bekleyen emirler isteğe bağlı alandır; alanları ve sayısı doğrulanır.
    def test_istege_bagli_emirler(self):
        emir = {"id": "1764000000000-THYAO-LA", "sembol": "THYAO", "tur": "LIMIT_AL", "hedef": 280.5, "lot": 10,
                "olusturma": "2026-03-01T09:00:00.000Z", "sonGecerlilik": "2026-03-31T09:00:00.000Z"}
        stop = emir | {"id": "e2", "tur": "STOP_SAT", "hedef": 250}
        self.assertEqual(self.yaz(0, veri() | {"emirler": [emir, stop]}), {"surum": 1})
        self.assertEqual(self.oku()["veri"]["emirler"], [emir, stop])
        self.hata(413, self.yaz, 1, veri() | {"emirler": [emir] * 31})
        for gecersiz in (emir | {"tur": "PIYASA"}, emir | {"hedef": 0}, emir | {"hedef": True}, emir | {"hedef": float("inf")},
                         emir | {"lot": 0}, emir | {"lot": 1.5}, emir | {"lot": True}, emir | {"id": "<b>"}, emir | {"sembol": ""},
                         emir | {"olusturma": "dün"}, {k: v for k, v in emir.items() if k != "sonGecerlilik"}):
            self.hata(400, self.yaz, 1, veri() | {"emirler": [gecersiz]})
        # Emrin gerçekleşmesi de bir kez üstlenilir.
        import time as zaman
        donem = zaman.strftime("%Y-%m", zaman.gmtime())
        istek = hesap.DonemIstegi(talimat=emir["id"], donem=donem, tur="EMIR")
        self.assertEqual(hesap.post_donem(istek, A), {"alindi": True})
        self.assertEqual(hesap.post_donem(istek, A), {"alindi": False})

    # Hedef dağılım isteğe bağlı alandır; sembol, oran, teklik ve toplam doğrulanır.
    def test_istege_bagli_hedef_dagilim(self):
        hedefler = [{"sembol": "THYAO", "oran": 40}, {"sembol": "GARAN", "oran": 60}]
        self.assertEqual(self.yaz(0, veri() | {"hedefDagilim": hedefler}), {"surum": 1})
        self.assertEqual(self.oku()["veri"]["hedefDagilim"], hedefler)
        self.hata(413, self.yaz, 1, veri() | {"hedefDagilim": [{"sembol": f"S{i}", "oran": 1} for i in range(21)]})
        for gecersiz in ([{"sembol": "THYAO", "oran": 0}], [{"sembol": "THYAO", "oran": 1.5}], [{"sembol": "THYAO", "oran": True}],
                         [{"sembol": "", "oran": 10}], [{"sembol": "THYAO", "oran": 10}, {"sembol": "THYAO", "oran": 10}],
                         [{"sembol": "THYAO", "oran": 60}, {"sembol": "GARAN", "oran": 41}]):
            self.hata(400, self.yaz, 1, veri() | {"hedefDagilim": gecersiz})

    # İşlem ayarları ve işlenmiş temettü anahtarları isteğe bağlı alanlardır.
    def test_istege_bagli_islem_ayarlari_ve_temettuler(self):
        ek = {"islemAyarlari": [{"komisyonOnbinde": 20}], "temettuler": ["THYAO:2026-05-20"]}
        self.assertEqual(self.yaz(0, veri() | ek), {"surum": 1})
        self.assertEqual({k: self.oku()["veri"][k] for k in ek}, ek)
        self.hata(413, self.yaz, 1, veri() | {"islemAyarlari": [{"komisyonOnbinde": 20}] * 2})
        for gecersiz in ({"islemAyarlari": [{"komisyonOnbinde": 15}]}, {"islemAyarlari": [{"komisyonOnbinde": True}]},
                         {"temettuler": ["THYAO"]}, {"temettuler": [5]}, {"temettuler": ["thyao:2026-05-20"]}):
            self.hata(400, self.yaz, 1, veri() | gecersiz)

    def test_bir_adres_sinirli_sayida_hesap_acabilir_ama_kaydetmeye_devam_eder(self):
        for i in range(3):
            self.yaz(0, veri(), f"{i:064x}")
        self.hata(429, self.yaz, 0, veri(), f"{9:064x}")
        self.assertEqual(self.yaz(1, veri(), f"{0:064x}"), {"surum": 2})
        self.assertEqual(self.yaz(0, veri(), f"{9:064x}", adres="5.6.7.8"), {"surum": 1})

    def test_hesap_siniri_dolunca_yeni_hesap_acilmaz_eskiler_calisir(self):
        self.yaz(0, veri())
        with mock.patch.object(hesap, "HESAP_SINIRI", 1):
            self.hata(503, self.yaz, 0, veri(), B)
            self.assertEqual(self.yaz(1, veri()), {"surum": 2})

    def test_veritabani_hatasi_503_doner_ve_ayrinti_vermez(self):
        with mock.patch.object(self.depo, "_calistir", side_effect=hesap.DepoHatasi("OperationalError")), mock.patch("builtins.print"):
            self.assertNotIn("Operational", self.hata(503, self.oku))
            self.hata(503, self.yaz, 1, veri())


class DepoSecimiTestleri(unittest.TestCase):
    def test_adres_yoksa_depo_acilmaz_ve_uclar_kapanir(self):
        with mock.patch.dict(os.environ, {"DATABASE_URL": "  ", "HESAP_VERITABANI": ""}), mock.patch("builtins.print"):
            self.assertIsNone(hesap.depo_ac())
        with mock.patch.object(hesap, "depo", None):
            self.assertEqual(hesap.get_durum(), {"hesap_deposu": None})
            with self.assertRaises(HTTPException) as yakalanan:
                hesap.get_hesap(Response(), A)
            self.assertEqual(yakalanan.exception.status_code, 503)

    def test_yerel_dosya_yeniden_acilinca_kayit_durur(self):
        with tempfile.TemporaryDirectory() as klasor:
            yol = os.path.join(klasor, "hesaplar.sqlite")
            with mock.patch.dict(os.environ, {"DATABASE_URL": "", "HESAP_VERITABANI": yol}):
                for beklenen in (None, (1, veri())):
                    depo = hesap.depo_ac()
                    self.assertEqual((depo.tur, depo.oku("x")), ("yerel", beklenen))
                    depo.yaz("x", 0, veri())
                    depo.db.close()

    def test_postgres_adresi_varsa_postgres_secilir_ve_baglanti_hemen_kurulmaz(self):
        with mock.patch.dict(os.environ, {"DATABASE_URL": "postgresql://x", "HESAP_VERITABANI": "y"}):
            depo = hesap.depo_ac()
        self.assertEqual((depo.tur, depo._baglanti), ("postgres", None))


class PostgresDepoTestleri(unittest.TestCase):
    """Gerçek sunucu yerine, sorguyu SQLite'ta çalıştıran sahte bağlantılar kullanılır."""

    def setUp(self):
        self.depo = hesap.PostgresDepo("postgresql://kullanici:gizli@sunucu/vt")
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)

    def baglanti(self, kopuk=False):
        def execute(sorgu, parametreler=()):
            if kopuk and "yatirim_hesaplari (" not in sorgu:
                raise self.depo._psycopg.OperationalError("gizli adres")
            return self.db.execute(sorgu.replace("%s", "?"), parametreler)
        return SimpleNamespace(closed=False, execute=execute)

    def test_kopan_baglanti_bir_kez_yeniden_acilir(self):
        with mock.patch.object(self.depo._psycopg, "connect", side_effect=[self.baglanti(kopuk=True), self.baglanti()]) as bagla:
            self.assertEqual(self.depo.yaz("x", 0, veri()), 1)
            self.assertEqual(self.depo.oku("x"), (1, veri()))
        self.assertEqual(bagla.call_count, 2)

    def test_ulasilamayan_veritabani_adresi_sizdirmaz(self):
        for hata in (self.depo._psycopg.OperationalError, self.depo._psycopg.ProgrammingError):
            with mock.patch.object(self.depo._psycopg, "connect", side_effect=hata("kullanici:gizli")):
                with self.assertRaises(hesap.DepoHatasi) as yakalanan:
                    self.depo.oku("x")
            self.assertNotIn("gizli", str(yakalanan.exception))


if __name__ == "__main__":
    unittest.main()
