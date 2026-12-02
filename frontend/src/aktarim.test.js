// Banka aktarımlarının testleri.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aktarimIslendiMi, aktarimiKapat, aktarimKimlikleriniSakla, bakiyeYaniti, bankadanYatir, bankayaCek, islenenAktarimlariOku } from './aktarim';
import { bakiyeHesapla, cekilebilirTutar, nakitHareketi, paraCek } from './portfoy';

const SALI = new Date('2026-12-01T10:00:00Z');
const PERSEMBE = new Date('2026-12-03T10:00:00Z');
const aktarim = (kimlik, tl) => ({ aktarimKimligi: kimlik, tutarKurus: Math.round(tl * 100) });

beforeEach(() => {
  const kayitlar = new Map();
  vi.stubGlobal('localStorage', { getItem: k => kayitlar.get(k) ?? null, setItem: (k, v) => kayitlar.set(k, v) });
});
afterEach(() => vi.unstubAllGlobals());

describe('bankadanYatir', () => {
  it('nakde ekler ve aynı kimliği ikinci kez eklemez', () => {
    const ilk = bankadanYatir([], aktarim('a', 1500.25), SALI);
    expect(ilk.durum).toBe('ISLENDI');
    expect(ilk.hareketler[0]).toMatchObject({ tip: 'YATIRMA', tutar: 1500.25, aciklama: 'Banka', aktarimKimligi: 'a' });
    const ikinci = bankadanYatir(ilk.hareketler, aktarim('a', 1500.25), PERSEMBE);
    expect(ikinci.durum).toBe('ISLENDI');
    expect(ikinci.hareketler).toBe(ilk.hareketler);
  });

  it('geçersiz aktarımı işlemez', () => {
    for (const a of [{}, aktarim('', 5), aktarim('a', 0), { aktarimKimligi: 'a', tutarKurus: 1.5 }, { aktarimKimligi: 5, tutarKurus: 5 }]) {
      expect(bankadanYatir([], a, SALI)).toMatchObject({ hareketler: [], durum: 'ISLENMEDI' });
    }
  });

  it('aynı anda gelen iki aktarımın kayıt kimlikleri çakışmaz', () => {
    const { hareketler } = bankadanYatir(bankadanYatir([], aktarim('a', 1), SALI).hareketler, aktarim('b', 2), SALI);
    expect(new Set(hareketler.map(h => h.id)).size).toBe(2);
  });
});

// Bankanın iade veya iptal ettiği aktarım, geciken mesajla sonradan işlenmez.
describe('aktarimiKapat', () => {
  it('kapatılan aktarım iki yönde de işlenmez, işlenmiş sayılmaz', () => {
    const nakit = bankadanYatir([], aktarim('y', 1000), SALI).hareketler;
    aktarimiKapat(nakit, 'k');
    expect(bankadanYatir(nakit, aktarim('k', 5), SALI)).toMatchObject({ hareketler: nakit, durum: 'ISLENMEDI' });
    expect(bankayaCek(nakit, aktarim('k', 5), SALI)).toMatchObject({ hareketler: nakit, durum: 'ISLENMEDI' });
    expect(aktarimIslendiMi(nakit, 'k')).toBe(false);
    expect(bankadanYatir(nakit, aktarim('baska', 5), SALI).durum).toBe('ISLENDI');
  });

  it('işlenmiş aktarım kapatılamaz', () => {
    const nakit = bankadanYatir([], aktarim('y', 1000), SALI).hareketler;
    aktarimiKapat(nakit, 'y');
    expect(bankadanYatir(nakit, aktarim('y', 1000), SALI).durum).toBe('ISLENDI');
    expect(islenenAktarimlariOku()).toEqual([]);
  });

  it('iki kez kapatmak tek kayıt bırakır, sıfırlama kaydı silmez', () => {
    aktarimiKapat([], 'k');
    aktarimiKapat([], 'k');
    aktarimKimlikleriniSakla([]);
    expect(islenenAktarimlariOku()).toHaveLength(1);
    expect(bankadanYatir([], aktarim('k', 5), SALI).durum).toBe('ISLENMEDI');
  });
});

describe('bankayaCek', () => {
  const nakit = () => bankadanYatir([], aktarim('y', 1000), SALI).hareketler;

  it('bankadan gelen para hemen geri çekilebilir, aynı kimlik ikinci kez düşmez', () => {
    const ilk = bankayaCek(nakit(), aktarim('c', 400), SALI);
    expect(ilk.hareketler[0]).toMatchObject({ tip: 'ÇEKME', tutar: -400, aciklama: 'Banka', aktarimKimligi: 'c' });
    expect(bankayaCek(ilk.hareketler, aktarim('c', 400), SALI).hareketler).toBe(ilk.hareketler);
    expect(bakiyeHesapla(ilk.hareketler)).toBe(600);
  });

  it('nakdi aşan çekim reddedilir ve hiçbir şey değişmez', () => {
    const once = nakit();
    const sonuc = bankayaCek(once, aktarim('c', 1000.01), SALI);
    expect(sonuc).toMatchObject({ durum: 'ISLENMEDI', neden: 'Çekilebilir nakit yetersiz.' });
    expect(sonuc.hareketler).toBe(once);
  });

  it('takası bitmemiş satış parası çekilemez, takas günü çekilir', () => {
    const satis = [nakitHareketi('SATIM', 1000, 'A', SALI)];
    expect(bankayaCek(satis, aktarim('c', 1), SALI).durum).toBe('ISLENMEDI');
    expect(bankayaCek(satis, aktarim('c', 1000), PERSEMBE).durum).toBe('ISLENDI');
  });
});

describe('cekilebilirTutar', () => {
  const h = (tip, tutar) => nakitHareketi(tip, tutar, 'x', SALI);
  it('takası bitmemiş alış, satıştan düşülür', () => {
    expect(cekilebilirTutar([h('SATIM', 1000), h('ALIM', -700), h('YATIRMA', 500)], SALI)).toBe(500);
    expect(cekilebilirTutar([h('SATIM', 300), h('ALIM', -700), h('YATIRMA', 1000)], SALI)).toBe(600);
  });

  it('hiçbir zaman sıfırın altına inmez ve nakdi aşmaz', () => {
    expect(cekilebilirTutar([], SALI)).toBe(0);
    expect(cekilebilirTutar([h('SATIM', 1000), h('ÇEKME', -100)], SALI)).toBe(0);
    expect(cekilebilirTutar([h('ALIM', -700), h('YATIRMA', 1000)], SALI)).toBe(300);
  });

  it('çekimden sonra kalan satış parası hâlâ beklemededir', () => {
    const hareketler = paraCek([h('SATIM', 1000), h('YATIRMA', 200)], 200, 'Banka', 'c', SALI);
    expect(cekilebilirTutar(hareketler, SALI)).toBe(0);
    expect(cekilebilirTutar(hareketler, PERSEMBE)).toBe(1000);
  });
});

describe('işlenen kimlikler', () => {
  it('hareketler silinse de hatırlanır', () => {
    const { hareketler } = bankadanYatir([], aktarim('a', 10), SALI);
    aktarimKimlikleriniSakla(hareketler);
    aktarimKimlikleriniSakla([]);
    expect(islenenAktarimlariOku()).toEqual(['a']);
    expect(aktarimIslendiMi([], 'a')).toBe(true);
    expect(bankadanYatir([], aktarim('a', 10), SALI)).toMatchObject({ hareketler: [], durum: 'ISLENDI' });
    expect(aktarimIslendiMi([], 'b')).toBe(false);
  });

  it('bozuk kayıt uygulamayı çökertmez', () => {
    localStorage.setItem('bist_islenen_aktarimlar', '{bozuk');
    expect(islenenAktarimlariOku()).toEqual([]);
  });
});

it('bakiye kuruş olarak bildirilir', () => {
  expect(bakiyeYaniti([nakitHareketi('SATIM', 0.1, 'A', SALI), nakitHareketi('YATIRMA', 0.2, 'B', SALI)],
    [{ sembol: 'A', lot: 10, fiyat: 5 }, { sembol: 'B', lot: 2, fiyat: 100 }], { A: 7.25 }, SALI))
    .toEqual({ nakitKurus: 30, cekilebilirKurus: 20, portfoyDegeriKurus: 27250 });
  expect(bakiyeYaniti([]).portfoyDegeriKurus).toBe(0);
});
