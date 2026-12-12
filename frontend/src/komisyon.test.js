// İşlem komisyonu, BSMV ve masraf özeti saf fonksiyonlarının birim testleri.
import { describe, expect, it } from 'vitest';
import {
  BSMV_ORANI,
  KOMISYON_SECENEKLERI,
  VARSAYILAN_KOMISYON_ONBINDE,
  alisToplami,
  enFazlaAlinabilirLot,
  gecerliIslemAyari,
  islemMasrafi,
  komisyonOrani,
  masrafHareketi,
  masrafOzeti,
  toplamMasraf,
} from './komisyon';

describe('gecerliIslemAyari ve komisyonOrani', () => {
  it('yalnızca tanımlı komisyon seçeneklerini geçerli sayar', () => {
    for (const secenek of KOMISYON_SECENEKLERI) {
      expect(gecerliIslemAyari({ komisyonOnbinde: secenek.onbinde })).toBe(true);
    }
    expect(gecerliIslemAyari(null)).toBe(false);
    expect(gecerliIslemAyari({})).toBe(false);
    expect(gecerliIslemAyari({ komisyonOnbinde: 15 })).toBe(false);
    expect(gecerliIslemAyari({ komisyonOnbinde: -10 })).toBe(false);
    expect(gecerliIslemAyari({ komisyonOnbinde: '20' })).toBe(false);
  });

  it('geçersiz veya boş ayarlarda varsayılan oranı döner', () => {
    expect(komisyonOrani([])).toBe(VARSAYILAN_KOMISYON_ONBINDE);
    expect(komisyonOrani(null)).toBe(VARSAYILAN_KOMISYON_ONBINDE);
    expect(komisyonOrani([{ komisyonOnbinde: 99 }])).toBe(VARSAYILAN_KOMISYON_ONBINDE);
    expect(komisyonOrani([{ komisyonOnbinde: 0 }])).toBe(0);
    expect(komisyonOrani([{ komisyonOnbinde: 40 }])).toBe(40);
  });
});

describe('islemMasrafi ve alisToplami', () => {
  it('komisyon ve %5 BSMV tutarlarını kuruşa yuvarlayarak hesaplar', () => {
    expect(BSMV_ORANI).toBe(0.05);
    expect(islemMasrafi(10000, 20)).toEqual({ komisyon: 20, bsmv: 1, toplam: 21 });
    // Yuvarlama sınırı: 1234.56 * 20 / 10000 = 2.46912 -> 2.47; 2.47 * 0.05 = 0.1235 -> 0.12.
    expect(islemMasrafi(1234.56, 20)).toEqual({ komisyon: 2.47, bsmv: 0.12, toplam: 2.59 });
    // 333.33 * 10 / 10000 = 0.33333 -> 0.33; 0.33 * 0.05 = 0.0165 -> 0.02.
    expect(islemMasrafi(333.33, 10)).toEqual({ komisyon: 0.33, bsmv: 0.02, toplam: 0.35 });
    expect(alisToplami(10000, 20)).toBe(10021);
    expect(alisToplami(1234.56, 20)).toBe(1237.15);
  });

  it('sıfır oran veya geçersiz tutarda sıfır masraf döner', () => {
    expect(islemMasrafi(10000, 0)).toEqual({ komisyon: 0, bsmv: 0, toplam: 0 });
    expect(islemMasrafi(0, 20)).toEqual({ komisyon: 0, bsmv: 0, toplam: 0 });
    expect(islemMasrafi(-500, 20)).toEqual({ komisyon: 0, bsmv: 0, toplam: 0 });
    expect(alisToplami(10000, 0)).toBe(10000);
    expect(alisToplami(0, 20)).toBe(0);
  });
});

describe('enFazlaAlinabilirLot', () => {
  it('tam sınırda ve 1 kuruş eksik nakitte doğru tam lotu verir', () => {
    // 10 lot * 100 TL = 1000 TL; binde 2 komisyon = 2 TL, BSMV = 0.10 TL -> toplam 1002.10 TL.
    expect(enFazlaAlinabilirLot(1002.1, 100, 20)).toBe(10);
    expect(enFazlaAlinabilirLot(1002.09, 100, 20)).toBe(9);
  });

  it('sıfır oranda yalnızca fiyat sınırına göre lot hesaplar', () => {
    expect(enFazlaAlinabilirLot(1000, 100, 0)).toBe(10);
    expect(enFazlaAlinabilirLot(999.99, 100, 0)).toBe(9);
  });

  it('geçersiz veya yetersiz değerlerde 0 döner', () => {
    expect(enFazlaAlinabilirLot(0, 100, 20)).toBe(0);
    expect(enFazlaAlinabilirLot(-100, 100, 20)).toBe(0);
    expect(enFazlaAlinabilirLot(1000, 0, 20)).toBe(0);
    expect(enFazlaAlinabilirLot(50, 100, 20)).toBe(0);
  });
});

describe('masrafHareketi', () => {
  const zaman = new Date(2026, 4, 10, 11, 0, 0);

  it('masraf sıfırsa null döner', () => {
    expect(masrafHareketi('THYAO', 'AL', { komisyon: 0, bsmv: 0, toplam: 0 }, zaman)).toBeNull();
    expect(masrafHareketi('THYAO', 'SAT', null, zaman)).toBeNull();
  });

  it('alış ve satış için negatif tutarlı MASRAF hareketi üretir', () => {
    const alis = masrafHareketi('THYAO', 'AL', islemMasrafi(10000, 20), zaman);
    expect(alis).toMatchObject({
      id: zaman.getTime(),
      tip: 'MASRAF',
      tutar: -21,
      aciklama: 'THYAO alış komisyonu + BSMV',
    });

    const satis = masrafHareketi('GARAN', 'SAT', islemMasrafi(5000, 40), zaman);
    expect(satis).toMatchObject({
      id: zaman.getTime(),
      tip: 'MASRAF',
      tutar: -21,
      aciklama: 'GARAN satış komisyonu + BSMV',
    });
  });
});

describe('toplamMasraf ve masrafOzeti', () => {
  it('masraf toplamını, işlem sayısını, brüt ve net gerçekleşen kârı hesaplar', () => {
    const nakitHareketleri = [
      { id: 1, tip: 'YATIRMA', tutar: 50000 },
      { id: 2, tip: 'ALIM', tutar: -10000 },
      { id: 3, tip: 'MASRAF', tutar: -21 },
      { id: 4, tip: 'SATIM', tutar: 11200 },
      { id: 5, tip: 'MASRAF', tutar: -23.52 },
    ];
    const islemler = [
      { id: 2, tip: 'AL', sembol: 'THYAO', lot: 100, fiyat: 100, tutar: 10000, masraf: 21 },
      { id: 4, tip: 'SAT', sembol: 'THYAO', lot: 100, fiyat: 112, tutar: 11200, karZarar: 1200, masraf: 23.52 },
    ];

    expect(toplamMasraf(nakitHareketleri)).toBe(44.52);
    expect(masrafOzeti(islemler, nakitHareketleri)).toEqual({
      toplam: 44.52,
      islemSayisi: 2,
      brutKar: 1200,
      netKar: 1155.48,
    });
  });

  it('boş listelerde sıfır özet döner', () => {
    expect(masrafOzeti([], [])).toEqual({
      toplam: 0,
      islemSayisi: 0,
      brutKar: 0,
      netKar: 0,
    });
  });
});
