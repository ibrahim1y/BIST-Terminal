// Bekleyen limit ve stop emirleri saf mantık birim testleri.
import { describe, expect, it } from 'vitest';
import {
  EMIR_TURLERI,
  EN_FAZLA_EMIR,
  EN_FAZLA_GUN,
  TUR_ADLARI,
  VARSAYILAN_GUN,
  ayrilanLot,
  ayrilanNakit,
  emirAciklamasi,
  emirMesaji,
  emirOlustur,
  gecerliEmir,
  suresiDolanlar,
  tetiklenenEmirler,
} from './emir';

const zaman = new Date('2026-12-03T10:00:00.000Z');
const durum = { guncelFiyat: 300, eldekiLot: 50, nakit: 20000 };

describe('emirOlustur ve gecerliEmir', () => {
  it('geçerli limit al, limit sat ve zarar kes emirlerini oluşturur', () => {
    const al = emirOlustur([], { sembol: 'thyao', tur: 'LIMIT_AL', hedef: 280, lot: 10 }, durum, zaman);
    const sat = emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_SAT', hedef: 330, lot: 10, gun: 15 }, durum, zaman);
    const stop = emirOlustur([], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 250, lot: 10, gun: 90 }, durum, zaman);

    expect(al.emir).toMatchObject({
      sembol: 'THYAO',
      tur: 'LIMIT_AL',
      hedef: 280,
      lot: 10,
      olusturma: zaman.toISOString(),
      sonGecerlilik: new Date(zaman.getTime() + VARSAYILAN_GUN * 24 * 60 * 60 * 1000).toISOString(),
    });
    expect(sat.emir.sonGecerlilik).toBe(new Date(zaman.getTime() + 15 * 24 * 60 * 60 * 1000).toISOString());
    expect(stop.emir.sonGecerlilik).toBe(new Date(zaman.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString());

    expect(gecerliEmir(al.emir)).toBe(true);
    expect(gecerliEmir(sat.emir)).toBe(true);
    expect(gecerliEmir(stop.emir)).toBe(true);
    expect(EMIR_TURLERI).toEqual(['LIMIT_AL', 'LIMIT_SAT', 'STOP_SAT']);
    expect(TUR_ADLARI.STOP_SAT).toBe('Zarar kes (stop)');
  });

  it('emir kimliğinde alt çizgi bulunmaz ve tür kısaltmasını içerir', () => {
    const al = emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 5 }, durum, zaman).emir;
    const sat = emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_SAT', hedef: 320, lot: 5 }, durum, zaman).emir;
    const stop = emirOlustur([], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 260, lot: 5 }, durum, zaman).emir;

    expect(al.id).toBe(`${zaman.getTime()}-THYAO-LA`);
    expect(sat.id).toBe(`${zaman.getTime()}-THYAO-LS`);
    expect(stop.id).toBe(`${zaman.getTime()}-THYAO-SS`);
    for (const id of [al.id, sat.id, stop.id]) {
      expect(id).not.toContain('_');
      expect(id).toMatch(/^[A-Za-z0-9.-]+$/);
    }

    // Aynı milisaniyede farklı fiyata aynı tür emir verildiğinde kimlik çakışmaz.
    const ikinci = emirOlustur([al], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 270, lot: 5 }, durum, zaman).emir;
    expect(ikinci.id).not.toBe(al.id);
    expect(ikinci.id).not.toContain('_');
  });

  it('geçersiz sembol, tür, lot, hedef, gün ve güncel fiyatı reddeder', () => {
    expect(emirOlustur([], { sembol: '', tur: 'LIMIT_AL', hedef: 280, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'PIYASA', hedef: 280, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 0 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 1.5 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 0, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: NaN, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 1, gun: 0 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 1, gun: EN_FAZLA_GUN + 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 1, gun: 5.5 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 1 }, { ...durum, guncelFiyat: undefined }, zaman).hata).toBeTruthy();
  });

  it('yön kurallarını denetler', () => {
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 300, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 310, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_SAT', hedef: 300, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_SAT', hedef: 290, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 300, lot: 1 }, durum, zaman).hata).toBeTruthy();
    expect(emirOlustur([], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 310, lot: 1 }, durum, zaman).hata).toBeTruthy();
  });

  it('aynı sembol, tür ve hedefteki tekrarı ve 30 emir sınırını reddeder', () => {
    const ilk = emirOlustur([], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 250, lot: 5 }, durum, zaman).emir;
    expect(emirOlustur([ilk], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 250, lot: 3 }, durum, zaman).hata).toBeTruthy();
    // Aynı sembol ve fiyatta farklı tür (ör. LIMIT_AL) verilebilir.
    expect(emirOlustur([ilk], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 250, lot: 3 }, durum, zaman).emir).toBeTruthy();

    const dolu = Array.from({ length: EN_FAZLA_EMIR }, (_, i) => ({
      ...ilk,
      id: `${zaman.getTime()}-H${i}-SS`,
      sembol: `H${i}`,
      hedef: 100 + i,
    }));
    expect(emirOlustur(dolu, { sembol: 'ASELS', tur: 'LIMIT_AL', hedef: 200, lot: 1 }, durum, zaman).hata).toBeTruthy();
  });

  it('ayrılan nakit ve lot hesaplarını doğru yapar, yetersiz bakiye ve lotu reddeder', () => {
    const al1 = emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 250, lot: 50 }, { guncelFiyat: 300, eldekiLot: 0, nakit: 20000 }, zaman).emir;
    expect(ayrilanNakit([al1])).toBe(12500);
    // Kalan nakit 7500; 250 * 30 = 7500 sığar, 250 * 31 = 7750 sığmaz.
    expect(emirOlustur([al1], { sembol: 'ASELS', tur: 'LIMIT_AL', hedef: 250, lot: 31 }, { guncelFiyat: 300, eldekiLot: 0, nakit: 20000 }, zaman).hata)
      .toContain('yeterli nakit yok');
    expect(emirOlustur([al1], { sembol: 'ASELS', tur: 'LIMIT_AL', hedef: 250, lot: 30 }, { guncelFiyat: 300, eldekiLot: 0, nakit: 20000 }, zaman).emir)
      .toBeTruthy();

    const sat1 = emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_SAT', hedef: 320, lot: 30 }, durum, zaman).emir;
    const stop1 = emirOlustur([sat1], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 260, lot: 15 }, durum, zaman).emir;
    expect(ayrilanLot([sat1, stop1], 'THYAO')).toBe(45);
    expect(ayrilanLot([sat1, stop1], 'ASELS')).toBe(0);
    // Kalan lot 5; 6 lot reddedilir, 5 lot kabul edilir.
    expect(emirOlustur([sat1, stop1], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 250, lot: 6 }, durum, zaman).hata)
      .toContain('yeterli lot yok');
    expect(emirOlustur([sat1, stop1], { sembol: 'THYAO', tur: 'STOP_SAT', hedef: 250, lot: 5 }, durum, zaman).emir)
      .toBeTruthy();
  });

  it('gecerliEmir bozuk kayıtları reddeder', () => {
    const gecerli = emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 5 }, durum, zaman).emir;
    expect(gecerliEmir(null)).toBe(false);
    expect(gecerliEmir({ ...gecerli, id: '' })).toBe(false);
    expect(gecerliEmir({ ...gecerli, tur: 'YANLIS' })).toBe(false);
    expect(gecerliEmir({ ...gecerli, hedef: -1 })).toBe(false);
    expect(gecerliEmir({ ...gecerli, lot: 2.5 })).toBe(false);
    expect(gecerliEmir({ ...gecerli, olusturma: 'gecersiz' })).toBe(false);
    expect(gecerliEmir({ ...gecerli, sonGecerlilik: 'gecersiz' })).toBe(false);
  });
});

describe('tetiklenenEmirler, suresiDolanlar ve metinler', () => {
  const al = emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 10 }, durum, zaman).emir;
  const sat = emirOlustur([], { sembol: 'ASELS', tur: 'LIMIT_SAT', hedef: 320, lot: 5 }, durum, zaman).emir;
  const stop = emirOlustur([], { sembol: 'GARAN', tur: 'STOP_SAT', hedef: 250, lot: 8 }, durum, zaman).emir;

  it('sınır eşitliği dahil hedefe ulaşan emirleri tetikler, fiyatı bilinmeyen bekler', () => {
    expect(tetiklenenEmirler([al, sat, stop], { THYAO: 280.01, ASELS: 319.99, GARAN: 250.01 })).toEqual([]);
    expect(tetiklenenEmirler([al, sat, stop], { THYAO: 280, ASELS: 320, GARAN: 250 })).toEqual([al, sat, stop]);
    expect(tetiklenenEmirler([al, sat, stop], { THYAO: 275, ASELS: 330, GARAN: 240 })).toEqual([al, sat, stop]);
    expect(tetiklenenEmirler([al, sat, stop], {})).toEqual([]);
  });

  it('geçerlilik süresi dolan emirleri ayırır', () => {
    const kisa = emirOlustur([], { sembol: 'THYAO', tur: 'LIMIT_AL', hedef: 280, lot: 5, gun: 1 }, durum, zaman).emir;
    const oncesi = new Date(Date.parse(kisa.sonGecerlilik) - 1);
    const tamAni = new Date(Date.parse(kisa.sonGecerlilik));
    const sonrasi = new Date(Date.parse(kisa.sonGecerlilik) + 1000);

    expect(suresiDolanlar([kisa, al], oncesi)).toEqual([]);
    expect(suresiDolanlar([kisa, al], tamAni)).toEqual([kisa]);
    expect(suresiDolanlar([kisa, al], sonrasi)).toEqual([kisa]);
  });

  it('açıklama ve bildirim metinlerini Türkçe biçimde üretir', () => {
    expect(emirAciklamasi(al)).toBe('THYAO · Limit al · 280,00 ₺ altına inince 10 lot al');
    expect(emirAciklamasi(sat)).toBe('ASELS · Limit sat · 320,00 ₺ üstüne çıkınca 5 lot sat');
    expect(emirAciklamasi(stop)).toBe('GARAN · Zarar kes · 250,00 ₺ altına inince 8 lot sat');

    expect(emirMesaji(al, 279.5, 10)).toBe('THYAO limit alım gerçekleşti: 10 lot × 279,50 ₺ (hedef 280,00 ₺)');
    expect(emirMesaji(sat, 321, 5)).toBe('ASELS limit satış gerçekleşti: 5 lot × 321,00 ₺ (hedef 320,00 ₺)');
    expect(emirMesaji(stop, 248.25, 8)).toBe('GARAN zarar kes gerçekleşti: 8 lot × 248,25 ₺ (hedef 250,00 ₺)');
  });
});
