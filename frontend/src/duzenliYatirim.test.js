// Düzenli yatırım talimatı saf mantık birim testleri.
import { describe, expect, it } from 'vitest';
// Para talebi yardımcı fonksiyonları test için içe aktarılır.
import {
  EN_AZ_TUTAR,
  EN_FAZLA_TALIMAT,
  EN_FAZLA_TUTAR,
  TALEP_BEKLEME_MS,
  donemAnahtari,
  donemiIsaretle,
  eksikTutarKurus,
  gecerliTalimat,
  talebiIsaretle,
  talebiSonlandir,
  talepBekleniyorMu,
  talepGerekliMi,
  talimatEkle,
  talimatHesabi,
  talimatSil,
  vadesiGelenler,
} from './duzenliYatirim';

describe('donemAnahtari', () => {
  it('yerel tarihten YYYY-AA metni üretir', () => {
    expect(donemAnahtari(new Date(2026, 0, 5, 10, 0, 0))).toBe('2026-01');
    expect(donemAnahtari(new Date(2026, 11, 28, 23, 59, 0))).toBe('2026-12');
  });
});

describe('talimatEkle ve talimatSil', () => {
  const zaman = new Date(2026, 2, 1, 9, 0, 0);

  it('geçerli talimatı büyük harfli sembolle ekler', () => {
    const sonuc = talimatEkle([], { sembol: ' thyao ', tutar: 1000, gun: 5 }, zaman);
    expect(Array.isArray(sonuc)).toBe(true);
    expect(sonuc).toHaveLength(1);
    expect(sonuc[0]).toMatchObject({
      sembol: 'THYAO',
      tutar: 1000,
      gun: 5,
      olusturma: zaman.toISOString(),
      sonDonem: null,
    });
    expect(gecerliTalimat(sonuc[0])).toBe(true);
  });

  it('tutar, gün, sembol ve adet sınırlarını denetler', () => {
    expect(talimatEkle([], { sembol: '', tutar: 1000, gun: 5 }, zaman).hata).toBeTruthy();
    expect(talimatEkle([], { sembol: '   ', tutar: 1000, gun: 5 }, zaman).hata).toBeTruthy();
    expect(talimatEkle([], { sembol: 'THYAO', tutar: EN_AZ_TUTAR - 1, gun: 5 }, zaman).hata).toBeTruthy();
    expect(talimatEkle([], { sembol: 'THYAO', tutar: EN_FAZLA_TUTAR + 1, gun: 5 }, zaman).hata).toBeTruthy();
    expect(talimatEkle([], { sembol: 'THYAO', tutar: NaN, gun: 5 }, zaman).hata).toBeTruthy();
    expect(talimatEkle([], { sembol: 'THYAO', tutar: 1000, gun: 0 }, zaman).hata).toBeTruthy();
    expect(talimatEkle([], { sembol: 'THYAO', tutar: 1000, gun: 29 }, zaman).hata).toBeTruthy();
    expect(talimatEkle([], { sembol: 'THYAO', tutar: 1000, gun: 5.5 }, zaman).hata).toBeTruthy();

    // Sınır değerleri geçerlidir.
    expect(Array.isArray(talimatEkle([], { sembol: 'THYAO', tutar: EN_AZ_TUTAR, gun: 1 }, zaman))).toBe(true);
    expect(Array.isArray(talimatEkle([], { sembol: 'THYAO', tutar: EN_FAZLA_TUTAR, gun: 28 }, zaman))).toBe(true);

    // En fazla 10 talimat kuralı.
    let dolu = [];
    for (let i = 1; i <= EN_FAZLA_TALIMAT; i += 1) {
      dolu = talimatEkle(dolu, { sembol: `HIS${i}`, tutar: 500, gun: i }, zaman);
    }
    expect(dolu).toHaveLength(EN_FAZLA_TALIMAT);
    expect(talimatEkle(dolu, { sembol: 'EKHSS', tutar: 500, gun: 15 }, zaman).hata).toBeTruthy();
  });

  it('aynı sembol ve aynı gün için ikinci talimatı reddeder, farklı gün veya sembole izin verir', () => {
    const ilk = talimatEkle([], { sembol: 'THYAO', tutar: 1000, gun: 5 }, zaman);
    expect(talimatEkle(ilk, { sembol: 'thyao', tutar: 2000, gun: 5 }, zaman).hata).toBeTruthy();
    expect(talimatEkle(ilk, { sembol: 'THYAO', tutar: 2000, gun: 15 }, zaman)).toHaveLength(2);
    expect(talimatEkle(ilk, { sembol: 'ASELS', tutar: 2000, gun: 5 }, zaman)).toHaveLength(2);
  });

  it('talimatSil ilgili kimliği listeden kaldırır', () => {
    const iki = talimatEkle(
      talimatEkle([], { sembol: 'THYAO', tutar: 1000, gun: 5 }, zaman),
      { sembol: 'ASELS', tutar: 1500, gun: 10 },
      zaman,
    );
    const kalan = talimatSil(iki, iki[0].id);
    expect(kalan).toHaveLength(1);
    expect(kalan[0].sembol).toBe('ASELS');
  });
});

describe('vadesiGelenler ve donemiIsaretle', () => {
  const martBir = new Date(2026, 2, 1, 10, 0, 0);
  const liste = talimatEkle([], { sembol: 'THYAO', tutar: 1000, gun: 5 }, martBir);

  it('vade anından önce çalışmaz, vade anında ve sonrasında çalışır', () => {
    const vadeOncesi = new Date(2026, 2, 4, 23, 59, 59);
    const tamVade = new Date(2026, 2, 5, 0, 0, 0);
    const vadeSonrasi = new Date(2026, 2, 12, 14, 30, 0);

    expect(vadesiGelenler(liste, vadeOncesi)).toEqual([]);
    expect(vadesiGelenler(liste, tamVade)).toHaveLength(1);
    expect(vadesiGelenler(liste, vadeSonrasi)).toHaveLength(1);
  });

  it('talimat vade anından sonra oluşturulduysa o ay çalışmaz, sonraki ay çalışır', () => {
    const martBesOgle = new Date(2026, 2, 5, 12, 0, 0);
    const gecOlusan = talimatEkle([], { sembol: 'GARAN', tutar: 1000, gun: 5 }, martBesOgle);

    expect(vadesiGelenler(gecOlusan, new Date(2026, 2, 5, 12, 0, 0))).toEqual([]);
    expect(vadesiGelenler(gecOlusan, new Date(2026, 2, 20, 9, 0, 0))).toEqual([]);
    expect(vadesiGelenler(gecOlusan, new Date(2026, 3, 5, 0, 0, 0))).toHaveLength(1);
  });

  it('sonDonem bu ay için doluysa tekrar çalışmaz, sonraki ay yeniden çalışır', () => {
    const isaretli = donemiIsaretle(liste, liste[0].id, '2026-03');
    expect(isaretli[0].sonDonem).toBe('2026-03');
    expect(vadesiGelenler(isaretli, new Date(2026, 2, 10, 10, 0, 0))).toEqual([]);
    expect(vadesiGelenler(isaretli, new Date(2026, 3, 5, 0, 0, 0))).toHaveLength(1);
  });
});

describe('talimatHesabi', () => {
  const talimat = { id: 't1', sembol: 'THYAO', tutar: 1000, gun: 5, olusturma: '2026-03-01T00:00:00.000Z', sonDonem: null };

  it('lot ve toplam tutarı doğru hesaplar', () => {
    expect(talimatHesabi(talimat, 300, 5000)).toEqual({ lot: 3, tutar: 900 });
    expect(talimatHesabi(talimat, 250, 1000)).toEqual({ lot: 4, tutar: 1000 });
  });

  it('fiyat yok, yetersiz tutar ve yetersiz nakit hatalarını döner', () => {
    expect(talimatHesabi(talimat, 0, 5000)).toEqual({ hata: 'Fiyat bilgisi yok' });
    expect(talimatHesabi(talimat, null, 5000)).toEqual({ hata: 'Fiyat bilgisi yok' });
    expect(talimatHesabi(talimat, -10, 5000)).toEqual({ hata: 'Fiyat bilgisi yok' });
    expect(talimatHesabi(talimat, 1500, 5000)).toEqual({ hata: 'Tutar bir lot almaya yetmiyor' });
    expect(talimatHesabi(talimat, 300, 899.99)).toEqual({ hata: 'Nakit yetersiz' });
  });
});

describe('gecerliTalimat', () => {
  it('geçerli ve geçersiz kayıtları ayırır', () => {
    const gecerli = { id: '1', sembol: 'THYAO', tutar: 1000, gun: 5, olusturma: '2026-03-01T00:00:00.000Z', sonDonem: '2026-03' };
    expect(gecerliTalimat(gecerli)).toBe(true);
    expect(gecerliTalimat({ ...gecerli, sonDonem: null })).toBe(true);
    expect(gecerliTalimat(null)).toBe(false);
    expect(gecerliTalimat({ ...gecerli, tutar: 50 })).toBe(false);
    expect(gecerliTalimat({ ...gecerli, gun: 29 })).toBe(false);
    expect(gecerliTalimat({ ...gecerli, sonDonem: '2026-13' })).toBe(false);
    expect(gecerliTalimat({ ...gecerli, olusturma: 'gecersiz' })).toBe(false);
    // İsteğe bağlı talepDonem ve talepZamani alanlarının geçerliliği denetlenir.
    expect(gecerliTalimat({ ...gecerli, talepDonem: null, talepZamani: null })).toBe(true);
    expect(gecerliTalimat({ ...gecerli, talepDonem: '2026-03', talepZamani: 1700000000000 })).toBe(true);
    expect(gecerliTalimat({ ...gecerli, talepDonem: '2026-13' })).toBe(false);
    expect(gecerliTalimat({ ...gecerli, talepZamani: -1 })).toBe(false);
    expect(gecerliTalimat({ ...gecerli, talepZamani: NaN })).toBe(false);
    expect(gecerliTalimat({ ...gecerli, talepZamani: '1000' })).toBe(false);
  });
});

// Nakit yetersizliğinde bankadan para talebi saf fonksiyonlarının birim testleri.
describe('para talebi yardımcıları', () => {
  const talimat = { id: 't1', sembol: 'THYAO', tutar: 1000, gun: 5, olusturma: '2026-03-01T00:00:00.000Z', sonDonem: null };

  it('talepGerekliMi yalnızca nakit yetersiz, banka bağlı ve dönem talep edilmemişse true döner', () => {
    expect(talepGerekliMi(talimat, { hata: 'Nakit yetersiz' }, true, '2026-03')).toBe(true);
    expect(talepGerekliMi(talimat, { hata: 'Nakit yetersiz' }, false, '2026-03')).toBe(false);
    expect(talepGerekliMi(talimat, { hata: 'Tutar bir lot almaya yetmiyor' }, true, '2026-03')).toBe(false);
    expect(talepGerekliMi(talimat, { lot: 3, tutar: 900 }, true, '2026-03')).toBe(false);
    expect(talepGerekliMi({ ...talimat, talepDonem: '2026-03' }, { hata: 'Nakit yetersiz' }, true, '2026-03')).toBe(false);
    expect(talepGerekliMi({ ...talimat, talepDonem: '2026-02' }, { hata: 'Nakit yetersiz' }, true, '2026-03')).toBe(true);
  });

  it('talepBekleniyorMu iki dakikalık bekleme penceresini doğru değerlendirir', () => {
    const baslangic = 1700000000000;
    const isaretli = { ...talimat, talepDonem: '2026-03', talepZamani: baslangic };
    expect(talepBekleniyorMu(isaretli, '2026-03', baslangic)).toBe(true);
    expect(talepBekleniyorMu(isaretli, '2026-03', baslangic + TALEP_BEKLEME_MS - 1)).toBe(true);
    expect(talepBekleniyorMu(isaretli, '2026-03', baslangic + TALEP_BEKLEME_MS)).toBe(false);
    expect(talepBekleniyorMu(isaretli, '2026-04', baslangic + 1000)).toBe(false);
    expect(talepBekleniyorMu(talimat, '2026-03', baslangic)).toBe(false);
  });

  it('eksikTutarKurus alınabilecek lot tutarından nakdi düşüp kuruşa yukarı yuvarlar', () => {
    expect(eksikTutarKurus(talimat, 300, 400)).toBe(50000);
    expect(eksikTutarKurus(talimat, 300, 899.99)).toBe(1);
    expect(eksikTutarKurus(talimat, 300, 899.991)).toBe(1);
    expect(eksikTutarKurus(talimat, 100.004, 0)).toBe(90004);
    expect(eksikTutarKurus(talimat, 300, 900)).toBe(0);
    expect(eksikTutarKurus(talimat, 1500, 0)).toBe(0);
    expect(eksikTutarKurus(talimat, 0, 0)).toBe(0);
  });

  it('talebiIsaretle yalnızca eşleşen talimatın talep alanlarını günceller', () => {
    const liste = [talimat, { ...talimat, id: 't2', sembol: 'ASELS' }];
    const sonuc = talebiIsaretle(liste, 't1', '2026-03', 1700000000000);
    expect(sonuc[0]).toMatchObject({ id: 't1', talepDonem: '2026-03', talepZamani: 1700000000000, sonDonem: null });
    expect(sonuc[1]).toEqual(liste[1]);
  });
});

// Reddedilen talepte bekleme biter, talep dönemi korunur ve yeni talep gönderilmez.
describe('talebiSonlandir', () => {
  it('yalnızca ilgili talimatın bekleme zamanını sıfırlar', () => {
    const liste = [{ id: 'a', talepDonem: '2026-12', talepZamani: 1000 }, { id: 'b', talepDonem: '2026-12', talepZamani: 1000 }];
    const yeni = talebiSonlandir(liste, 'a');
    expect(yeni[0]).toEqual({ id: 'a', talepDonem: '2026-12', talepZamani: 0 });
    expect(yeni[1]).toBe(liste[1]);
    expect(talepBekleniyorMu(yeni[0], '2026-12', Date.UTC(2026, 11, 3))).toBe(false);
    expect(talepGerekliMi(yeni[0], { hata: 'Nakit yetersiz' }, true, '2026-12')).toBe(false);
  });
});
