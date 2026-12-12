// Temettü hesaplama ve özet testleri.
import { describe, expect, it } from 'vitest';
import { TEMETTU_STOPAJ_ORANI, temettuOzeti, temettuZamani, temettuleriUygula } from './temettu';

const ONCE = Date.UTC(2026, 4, 13, 8);
const SONRA = Date.UTC(2026, 4, 15, 8);
const islem = (id, tip, sembol, lot, fiyat = 100) => ({ id, tip, sembol, lot, fiyat, tutar: lot * fiyat });

describe('temettuZamani', () => {
  it('İstanbul 10:00 (UTC 07:00) zaman damgası üretir', () => {
    expect(temettuZamani('2026-05-14')).toBe(Date.UTC(2026, 4, 14, 7));
  });
});

describe('temettuleriUygula', () => {
  const temettu = { THYAO: [{ tarih: '2026-05-14', tutar: 3.5 }] };

  it('öncesinde alınan lotlar için stopaj düşerek nakde ekler', () => {
    const sonuc = temettuleriUygula(
      { islemler: [islem(ONCE, 'AL', 'THYAO', 120)], nakit: [], uygulananlar: [] },
      temettu,
    );
    expect(TEMETTU_STOPAJ_ORANI).toBe(0.15);
    expect(sonuc.islenenler).toEqual([{ sembol: 'THYAO', tarih: '2026-05-14', lot: 120, tutar: 3.5, brut: 420, net: 357 }]);
    expect(sonuc.uygulananlar).toEqual(['THYAO:2026-05-14']);
    expect(sonuc.nakit).toHaveLength(1);
    expect(sonuc.nakit[0]).toMatchObject({
      id: Date.UTC(2026, 4, 14, 7),
      tip: 'TEMETTÜ',
      tutar: 357,
      aciklama: 'THYAO temettüsü: 120 lot × 3,50 ₺ (%15 stopaj düşüldü)',
    });
  });

  it('öncesindeki satışları düşer, sonrasındaki alımları katmaz', () => {
    const islemler = [
      islem(SONRA, 'AL', 'THYAO', 200),
      islem(ONCE + 1000, 'SAT', 'THYAO', 30),
      islem(ONCE, 'AL', 'THYAO', 100),
    ];
    const sonuc = temettuleriUygula({ islemler, nakit: [], uygulananlar: [] }, temettu);
    expect(sonuc.islenenler[0]).toEqual({ sembol: 'THYAO', tarih: '2026-05-14', lot: 70, tutar: 3.5, brut: 245, net: 208.25 });
  });

  it('brüt ve net tutarları kuruşa yuvarlar', () => {
    const sonuc = temettuleriUygula(
      { islemler: [islem(ONCE, 'AL', 'THYAO', 3)], nakit: [], uygulananlar: [] },
      { THYAO: [{ tarih: '2026-05-14', tutar: 1.3333 }] },
    );
    expect(sonuc.islenenler[0]).toEqual({ sembol: 'THYAO', tarih: '2026-05-14', lot: 3, tutar: 1.3333, brut: 4, net: 3.4 });
  });

  it('işlenmiş anahtarı tekrar işlemez ve değişiklik yoksa null döner', () => {
    const ilk = temettuleriUygula(
      { islemler: [islem(ONCE, 'AL', 'THYAO', 10)], nakit: [], uygulananlar: [] },
      temettu,
    );
    expect(temettuleriUygula({ islemler: [islem(ONCE, 'AL', 'THYAO', 10)], nakit: ilk.nakit, uygulananlar: ilk.uygulananlar }, temettu)).toBeNull();
    expect(temettuleriUygula({ islemler: [], nakit: [], uygulananlar: [] }, {})).toBeNull();
  });

  it('eldeki lot 0 ise yalnızca anahtarı işlenmiş sayar', () => {
    const sonuc = temettuleriUygula(
      { islemler: [islem(SONRA, 'AL', 'THYAO', 50)], nakit: [], uygulananlar: [] },
      temettu,
    );
    expect(sonuc.uygulananlar).toEqual(['THYAO:2026-05-14']);
    expect(sonuc.islenenler).toEqual([]);
    expect(sonuc.nakit).toEqual([]);
  });

  it('aynı gün iki hisseden temettü gelince kimlik çakışmaz ve nakit yeniden eskiye sıralı kalır', () => {
    const mevcut = [{ id: Date.UTC(2026, 4, 15, 7), tip: 'YATIRMA', tutar: 1000, aciklama: 'Demo' }];
    const sonuc = temettuleriUygula(
      { islemler: [islem(ONCE, 'AL', 'ASELS', 10), islem(ONCE, 'AL', 'THYAO', 10)], nakit: mevcut, uygulananlar: [] },
      { ASELS: [{ tarih: '2026-05-14', tutar: 1 }], THYAO: [{ tarih: '2026-05-14', tutar: 2 }] },
    );
    const idler = sonuc.nakit.map(k => k.id);
    expect(new Set(idler).size).toBe(3);
    expect(idler).toEqual([...idler].sort((a, b) => b - a));
  });
});

describe('temettuOzeti', () => {
  it('yalnızca TEMETTÜ kayıtlarını toplar ve en fazla 10 son kayıt döner', () => {
    const kayitlar = [
      { id: 999, tip: 'YATIRMA', tutar: 5000, aciklama: 'Banka' },
      ...Array.from({ length: 12 }, (_, i) => ({ id: i + 1, tip: 'TEMETTÜ', tutar: 10.5, aciklama: `Kayıt ${i + 1}` })),
    ];
    const ozet = temettuOzeti(kayitlar);
    expect(ozet.adet).toBe(12);
    expect(ozet.toplamNet).toBe(126);
    expect(ozet.sonKayitlar).toHaveLength(10);
    expect(ozet.sonKayitlar[0].id).toBe(12);
  });

  it('boş listede sıfır döner', () => {
    expect(temettuOzeti([])).toEqual({ toplamNet: 0, adet: 0, sonKayitlar: [] });
  });
});
