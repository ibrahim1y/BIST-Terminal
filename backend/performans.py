# Portföyün BIST 100 endeksine karşı zaman ağırlıklı performans analizi.
# Hesap kısmı dışarıdan verilen kapanış tablosuyla internete çıkmadan da test edilebilir.
import math
from typing import Any

import pandas as pd

from portfoy_analiz import (
    LOT_TOLERANSI,
    FiyatVerisiHatasi,
    Islem,
    gunluk_seri_olustur,
    islemleri_coz,
    kapanislari_cek,
)

ENDEKS_TICKER = "XU100.IS"
PERFORMANS_DONEMLERI: dict[str, int | None] = {
    "1a": 30,
    "3a": 90,
    "6a": 182,
    "1y": 365,
    "tum": None,
}


def _yuvarla(deger: float) -> float:
    return round(deger, 2) + 0.0


def _gunluk_akislar(islemler: list[Islem]) -> dict[pd.Timestamp, float]:
    """Geçerli alım ve satımlardan her takvim gününün net nakit akışını (alım - satım) hesaplar."""
    lotlar: dict[str, float] = {}
    akislar: dict[pd.Timestamp, float] = {}
    for islem in islemler:
        gun = islem.zaman.normalize()
        mevcut = lotlar.get(islem.ticker, 0.0)
        if islem.tip == "BUY":
            lotlar[islem.ticker] = mevcut + islem.lot
            akislar[gun] = akislar.get(gun, 0.0) + (islem.lot * islem.fiyat)
        else:
            # Açığa satış engeli: gunluk_seri_olustur'da reddedilen satış akışa da katılmaz.
            if islem.lot > mevcut + LOT_TOLERANSI:
                continue
            kalan = mevcut - islem.lot
            lotlar[islem.ticker] = 0.0 if kalan <= LOT_TOLERANSI else kalan
            akislar[gun] = akislar.get(gun, 0.0) - (islem.lot * islem.fiyat)
    return akislar


def _en_buyuk_dusus(degerler: list[float]) -> float:
    """Endeks serisindeki zirveden dibe en büyük yüzde düşüşü (negatif sayı) döner."""
    if not degerler:
        return 0.0
    zirve = degerler[0]
    en_dusuk = 0.0
    for deger in degerler:
        if deger > zirve:
            zirve = deger
        if zirve > 0:
            dusus = (deger / zirve - 1.0) * 100.0
            if dusus < en_dusuk:
                en_dusuk = dusus
    return _yuvarla(en_dusuk)


def _yillik_oynaklik(getiriler: list[float]) -> float | None:
    if len(getiriler) < 5:
        return None
    std = float(pd.Series(getiriler, dtype=float).std(ddof=1))
    if math.isnan(std):
        return None
    return _yuvarla(std * math.sqrt(252) * 100.0)


def _beta_ve_korelasyon(portfoy_getirileri: list[float], endeks_getirileri: list[float]) -> tuple[float | None, float | None]:
    if len(portfoy_getirileri) < 10:
        return None, None
    s_p = pd.Series(portfoy_getirileri, dtype=float)
    s_e = pd.Series(endeks_getirileri, dtype=float)
    varyans = float(s_e.var(ddof=1))
    kovaryans = float(s_p.cov(s_e))
    beta = _yuvarla(kovaryans / varyans) if varyans > 0 and not math.isnan(kovaryans) else None
    kor = float(s_p.corr(s_e))
    korelasyon = _yuvarla(kor) if not math.isnan(kor) else None
    return beta, korelasyon


# Zaman ağırlıklı getiri (TWR) serisi ve BIST 100 karşılaştırma ölçüleri.
def performans_hesapla(
    islemler: list[Islem],
    kapanislar: pd.DataFrame,
    bitis: pd.Timestamp,
    donem: str = "tum",
) -> dict[str, Any]:
    """Verilen işlemler ve kapanış tablosuyla portföy-endeks performans serisini ve ölçülerini üretir."""
    if donem not in PERFORMANS_DONEMLERI:
        raise ValueError(f"Geçersiz dönem: {donem!r}")

    if not islemler:
        return {"donem": donem, "seri": [], "olculer": None, "uyarilar": {"eksik_fiyatlar": []}}

    if kapanislar.empty or ENDEKS_TICKER not in kapanislar.columns:
        raise FiyatVerisiHatasi("BIST 100 kapanış verisi alınamadı")

    endeks_serisi = kapanislar[ENDEKS_TICKER].dropna().sort_index()
    if endeks_serisi.empty:
        raise FiyatVerisiHatasi("BIST 100 kapanış verisi boş")

    gunluk = gunluk_seri_olustur(islemler, kapanislar, bitis)
    deger_haritasi = {pd.Timestamp(n["date"]): float(n["portfolio_value"]) for n in gunluk["series"]}
    eksik_fiyatlar = gunluk["warnings"]["missing_prices"]

    ilk_gun = islemler[0].zaman.normalize()
    son_gun = max(bitis.normalize(), islemler[-1].zaman.normalize())
    islem_gunleri = [gun for gun in endeks_serisi.index if ilk_gun <= gun <= son_gun]
    if not islem_gunleri:
        return {"donem": donem, "seri": [], "olculer": None, "uyarilar": {"eksik_fiyatlar": eksik_fiyatlar}}

    # İşlem günleri arasındaki takvim günlerinin akışları bir sonraki işlem gününe toplanır.
    ham_akislar = _gunluk_akislar(islemler)
    akis_haritasi: dict[pd.Timestamp, float] = {gun: 0.0 for gun in islem_gunleri}
    gun_sira = 0
    for tarih in sorted(ham_akislar):
        while gun_sira < len(islem_gunleri) and islem_gunleri[gun_sira] < tarih:
            gun_sira += 1
        if gun_sira < len(islem_gunleri):
            akis_haritasi[islem_gunleri[gun_sira]] += ham_akislar[tarih]

    # Zaman ağırlıklı getiri (TWR) ile portföy ve endeks serisi 100 tabanında oluşturulur.
    portfoy_endeks = 100.0
    ilk_endeks = float(endeks_serisi.loc[islem_gunleri[0]])
    noktalar: list[dict[str, Any]] = []
    onceki_deger = 0.0

    for i, gun in enumerate(islem_gunleri):
        v_t = deger_haritasi.get(gun, 0.0)
        f_t = akis_haritasi[gun]
        if i == 0:
            r_t = (v_t / f_t - 1.0) if f_t > 0 else 0.0
        elif onceki_deger > 0:
            r_t = (v_t - f_t) / onceki_deger - 1.0
        elif f_t > 0:
            r_t = v_t / f_t - 1.0
        else:
            r_t = 0.0

        portfoy_endeks *= max(0.0, 1.0 + r_t)
        endeks_degeri = (float(endeks_serisi.loc[gun]) / ilk_endeks) * 100.0 if ilk_endeks > 0 else 100.0
        noktalar.append({
            "tarih": gun,
            "portfoy": portfoy_endeks,
            "endeks": endeks_degeri,
            "deger": v_t,
            "onceki_deger": onceki_deger,
            "getiri": r_t,
        })
        onceki_deger = v_t

    # Dönem kesimi: son N takvim günü (tum'de ilk işlem günü) alınır ve iki seri de 100'e yeniden ölçeklenir.
    donem_gun = PERFORMANS_DONEMLERI[donem]
    if donem_gun is not None:
        sinir = noktalar[-1]["tarih"] - pd.Timedelta(days=donem_gun)
        kesit = [n for n in noktalar if n["tarih"] >= sinir]
    else:
        kesit = noktalar

    p_taban = kesit[0]["portfoy"]
    e_taban = kesit[0]["endeks"]
    olcekli_portfoy: list[float] = []
    olcekli_endeks: list[float] = []
    seri: list[dict[str, Any]] = []

    for n in kesit:
        p = (n["portfoy"] / p_taban) * 100.0 if p_taban > 0 else 100.0
        e = (n["endeks"] / e_taban) * 100.0 if e_taban > 0 else 100.0
        olcekli_portfoy.append(p)
        olcekli_endeks.append(e)
        seri.append({
            "date": n["tarih"].strftime("%Y-%m-%d"),
            "portfoy": _yuvarla(p),
            "endeks": _yuvarla(e),
        })

    # Elde hiç hisse olmayan günler oynaklık, beta ve korelasyon hesabına katılmaz.
    aktif_p_getiri: list[float] = []
    aktif_e_getiri: list[float] = []
    for i in range(1, len(kesit)):
        nokta = kesit[i]
        if nokta["deger"] <= 0 and nokta["onceki_deger"] <= 0:
            continue
        onceki_e = olcekli_endeks[i - 1]
        if onceki_e <= 0:
            continue
        aktif_p_getiri.append(nokta["getiri"])
        aktif_e_getiri.append(olcekli_endeks[i] / onceki_e - 1.0)

    portfoy_getiri = _yuvarla(olcekli_portfoy[-1] - 100.0)
    endeks_getiri = _yuvarla(olcekli_endeks[-1] - 100.0)
    beta, korelasyon = _beta_ve_korelasyon(aktif_p_getiri, aktif_e_getiri)

    return {
        "donem": donem,
        "seri": seri,
        "olculer": {
            "portfoy_getiri_yuzde": portfoy_getiri,
            "endeks_getiri_yuzde": endeks_getiri,
            "fark_yuzde": _yuvarla(portfoy_getiri - endeks_getiri),
            "yillik_oynaklik_yuzde": {
                "portfoy": _yillik_oynaklik(aktif_p_getiri),
                "endeks": _yillik_oynaklik(aktif_e_getiri),
            },
            "en_buyuk_dusus_yuzde": {
                "portfoy": _en_buyuk_dusus(olcekli_portfoy),
                "endeks": _en_buyuk_dusus(olcekli_endeks),
            },
            "beta": beta,
            "korelasyon": korelasyon,
            "gun_sayisi": len(kesit),
        },
        "uyarilar": {"eksik_fiyatlar": eksik_fiyatlar},
    }


def performans_analizi(kayitlar: list[dict[str, Any]], donem: str = "tum") -> dict[str, Any]:
    """İşlem geçmişini BIST 100 endeksiyle karşılaştırır."""
    if donem not in PERFORMANS_DONEMLERI:
        raise ValueError(f"Geçersiz dönem: {donem!r}")

    islemler = islemleri_coz(kayitlar)
    if not islemler:
        return {"donem": donem, "seri": [], "olculer": None, "uyarilar": {"eksik_fiyatlar": []}}

    bugun = pd.Timestamp.now(tz="Europe/Istanbul").tz_localize(None).normalize()
    tickers = sorted({islem.ticker for islem in islemler})
    istenen = tickers if ENDEKS_TICKER in tickers else tickers + [ENDEKS_TICKER]
    try:
        kapanislar = kapanislari_cek(istenen, islemler[0].zaman.normalize(), bugun)
    except Exception as e:
        raise FiyatVerisiHatasi(str(e)) from e
    if kapanislar.empty:
        raise FiyatVerisiHatasi("Yahoo Finance boş sonuç döndürdü")

    return performans_hesapla(islemler, kapanislar, bugun, donem=donem)
