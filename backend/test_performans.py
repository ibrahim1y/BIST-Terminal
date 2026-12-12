# BIST 100'e karşı performans hesabının testleri. İnternet gerektirmez.
# Çalıştırmak için backend klasöründe: python -m unittest
import unittest
from unittest.mock import patch

import pandas as pd

from performans import performans_analizi
from portfoy_analiz import FiyatVerisiHatasi


def islem(date, tip, quantity, price, ticker="THYAO.IS"):
    return {"date": date, "ticker": ticker, "type": tip, "quantity": quantity, "price": price}


def tablo(satirlar):
    """{tarih: {ticker: fiyat}} sözlüğünden kapanış DataFrame'i üretir."""
    return pd.DataFrame.from_dict(satirlar, orient="index").set_axis(pd.to_datetime(list(satirlar.keys())))


class PerformansTestleri(unittest.TestCase):
    def calistir(self, kayitlar, fiyatlar, donem="tum"):
        with patch("performans.kapanislari_cek", return_value=fiyatlar):
            return performans_analizi(kayitlar, donem=donem)

    def test_tek_alim_sonrasi_yuzde_on_artis_endeksi_110_yapar(self):
        fiyatlar = tablo({
            "2026-10-01": {"THYAO.IS": 100.0, "XU100.IS": 1000.0},
            "2026-10-02": {"THYAO.IS": 110.0, "XU100.IS": 1050.0},
        })
        sonuc = self.calistir([islem("2026-10-01", "BUY", 10, 100)], fiyatlar)
        self.assertEqual(sonuc["seri"], [
            {"date": "2026-10-01", "portfoy": 100.0, "endeks": 100.0},
            {"date": "2026-10-02", "portfoy": 110.0, "endeks": 105.0},
        ])
        self.assertEqual(sonuc["olculer"]["portfoy_getiri_yuzde"], 10.0)
        self.assertEqual(sonuc["olculer"]["endeks_getiri_yuzde"], 5.0)
        self.assertEqual(sonuc["olculer"]["fark_yuzde"], 5.0)
        self.assertEqual(sonuc["olculer"]["gun_sayisi"], 2)

    def test_aradaki_ek_alim_zaman_agirlikli_getiriyi_bozmaz(self):
        fiyatlar = tablo({
            "2026-10-01": {"THYAO.IS": 100.0, "XU100.IS": 1000.0},
            "2026-10-02": {"THYAO.IS": 110.0, "XU100.IS": 1000.0},
            "2026-10-03": {"THYAO.IS": 121.0, "XU100.IS": 1000.0},
        })
        kayitlar = [
            islem("2026-10-01", "BUY", 10, 100),
            islem("2026-10-02", "BUY", 50, 110),
        ]
        sonuc = self.calistir(kayitlar, fiyatlar)
        self.assertEqual([n["portfoy"] for n in sonuc["seri"]], [100.0, 110.0, 121.0])
        self.assertEqual(sonuc["olculer"]["portfoy_getiri_yuzde"], 21.0)

    def test_satis_sonrasi_elde_hisse_yoksa_getiri_sabit_kalir(self):
        fiyatlar = tablo({
            "2026-10-01": {"THYAO.IS": 100.0, "XU100.IS": 1000.0},
            "2026-10-02": {"THYAO.IS": 110.0, "XU100.IS": 1020.0},
            "2026-10-03": {"THYAO.IS": 150.0, "XU100.IS": 1080.0},
            "2026-10-04": {"THYAO.IS": 80.0, "XU100.IS": 990.0},
        })
        kayitlar = [
            islem("2026-10-01", "BUY", 10, 100),
            islem("2026-10-02", "SELL", 10, 110),
        ]
        sonuc = self.calistir(kayitlar, fiyatlar)
        self.assertEqual([n["portfoy"] for n in sonuc["seri"]], [100.0, 110.0, 110.0, 110.0])
        self.assertIsNone(sonuc["olculer"]["yillik_oynaklik_yuzde"]["portfoy"])

    def test_donem_kesme_yeniden_yuzden_baslar(self):
        gunler = pd.date_range("2026-08-01", periods=60, freq="D")
        fiyatlar = pd.DataFrame({
            "THYAO.IS": [100.0 + i for i in range(60)],
            "XU100.IS": [1000.0 + i * 5 for i in range(60)],
        }, index=gunler)
        sonuc = self.calistir([islem("2026-08-01", "BUY", 10, 100)], fiyatlar, donem="1a")
        self.assertEqual(sonuc["donem"], "1a")
        self.assertEqual(sonuc["seri"][0]["portfoy"], 100.0)
        self.assertEqual(sonuc["seri"][0]["endeks"], 100.0)
        self.assertEqual(sonuc["seri"][0]["date"], "2026-08-30")
        self.assertEqual(sonuc["seri"][-1]["date"], "2026-09-29")

    def test_endeksle_ayni_hareket_eden_portfoyde_beta_bire_yakindir(self):
        gunler = pd.bdate_range("2026-09-01", periods=15)
        carpanlar = [1.0, 1.02, 0.99, 1.03, 1.01, 0.98, 1.04, 1.02, 1.05, 1.01, 1.03, 1.06, 1.04, 1.07, 1.08]
        fiyatlar = pd.DataFrame({
            "THYAO.IS": [100.0 * c for c in carpanlar],
            "XU100.IS": [1000.0 * c for c in carpanlar],
        }, index=gunler)
        sonuc = self.calistir([islem("2026-09-01", "BUY", 10, 100)], fiyatlar)
        self.assertAlmostEqual(sonuc["olculer"]["beta"], 1.0, places=2)
        self.assertAlmostEqual(sonuc["olculer"]["korelasyon"], 1.0, places=2)
        self.assertIsNotNone(sonuc["olculer"]["yillik_oynaklik_yuzde"]["portfoy"])

    def test_en_buyuk_dusus_zirveden_dibe_negatif_hesaplanir(self):
        fiyatlar = tablo({
            "2026-10-01": {"THYAO.IS": 100.0, "XU100.IS": 1000.0},
            "2026-10-02": {"THYAO.IS": 120.0, "XU100.IS": 1100.0},
            "2026-10-03": {"THYAO.IS": 90.0, "XU100.IS": 990.0},
            "2026-10-04": {"THYAO.IS": 110.0, "XU100.IS": 1050.0},
        })
        sonuc = self.calistir([islem("2026-10-01", "BUY", 10, 100)], fiyatlar)
        self.assertEqual(sonuc["olculer"]["en_buyuk_dusus_yuzde"]["portfoy"], -25.0)
        self.assertEqual(sonuc["olculer"]["en_buyuk_dusus_yuzde"]["endeks"], -10.0)

    def test_hafta_sonu_alimi_sonraki_islem_gunune_toplanir(self):
        # 2 Ekim Cuma, 3 Ekim Cumartesi (alım), 5 Ekim Pazartesi.
        fiyatlar = tablo({
            "2026-10-02": {"THYAO.IS": 100.0, "XU100.IS": 1000.0},
            "2026-10-05": {"THYAO.IS": 110.0, "XU100.IS": 1000.0},
        })
        kayitlar = [
            islem("2026-10-02", "BUY", 10, 100),
            islem("2026-10-03", "BUY", 10, 110),
        ]
        sonuc = self.calistir(kayitlar, fiyatlar)
        self.assertEqual([n["portfoy"] for n in sonuc["seri"]], [100.0, 110.0])

    def test_gecersiz_donem_hata_verir(self):
        with self.assertRaises(ValueError):
            performans_analizi([], donem="2h")

    def test_islem_yoksa_bos_seri_ve_none_olculer_doner(self):
        sonuc = performans_analizi([])
        self.assertEqual(sonuc, {
            "donem": "tum",
            "seri": [],
            "olculer": None,
            "uyarilar": {"eksik_fiyatlar": []},
        })

    def test_kapanis_bos_gelirse_fiyat_verisi_hatasi_verir(self):
        with self.assertRaises(FiyatVerisiHatasi):
            self.calistir([islem("2026-10-01", "BUY", 10, 100)], pd.DataFrame())


if __name__ == "__main__":
    unittest.main()
