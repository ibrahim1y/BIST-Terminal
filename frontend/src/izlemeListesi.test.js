// İzleme listeleri saf mantık testleri.
import { describe, expect, it } from 'vitest';
import {
  EN_FAZLA_AD,
  EN_FAZLA_LISTE,
  EN_FAZLA_SEMBOL,
  gecerliListe,
  listeOlustur,
  listeSil,
  listeYenidenAdlandir,
  sembolDegistir,
} from './izlemeListesi';

const zaman = new Date('2026-12-03T10:00:00Z');

// Liste oluşturma kurallarını (kırpma, tekrarsızlık, uzunluk, üst sınır) test eder.
describe('listeOlustur', () => {
  it('geçerli adla liste oluşturur ve baştaki/sondaki boşluğu kırpar', () => {
    const sonuc = listeOlustur([], '  Uzun vade  ', zaman);
    expect(Array.isArray(sonuc)).toBe(true);
    expect(sonuc).toHaveLength(1);
    expect(sonuc[0]).toMatchObject({ ad: 'Uzun vade', semboller: [] });
    expect(typeof sonuc[0].id).toBe('string');
    expect(sonuc[0].id.length).toBeGreaterThan(0);
    expect(gecerliListe(sonuc[0])).toBe(true);
  });

  it('boş, çok uzun, çakışan (büyük/küçük harf duyarsız) adları ve liste sınırını reddeder', () => {
    expect(listeOlustur([], '').hata).toBeTruthy();
    expect(listeOlustur([], '   ').hata).toBeTruthy();
    expect(listeOlustur([], 'a'.repeat(EN_FAZLA_AD + 1)).hata).toBeTruthy();
    const ilk = listeOlustur([], 'Bankalar', zaman);
    expect(listeOlustur(ilk, 'bankalar', zaman).hata).toBeTruthy();
    expect(listeOlustur(ilk, '  BANKALAR  ', zaman).hata).toBeTruthy();
    const dolu = Array.from({ length: EN_FAZLA_LISTE }, (_, i) => ({ id: `l${i}`, ad: `Liste ${i}`, semboller: [] }));
    expect(listeOlustur(dolu, 'Yeni liste', zaman).hata).toBeTruthy();
  });
});

// Liste yeniden adlandırma ve silme davranışlarını test eder.
describe('listeYenidenAdlandir ve listeSil', () => {
  it('listeyi yeniden adlandırır, aynı adla kendine izin verir ama başka listeyle çakışmayı reddeder', () => {
    const listeler = [
      { id: 'a', ad: 'Sanayi', semboller: ['THYAO'] },
      { id: 'b', ad: 'Teknoloji', semboller: [] },
    ];
    const guncel = listeYenidenAdlandir(listeler, 'a', '  Enerji  ');
    expect(guncel[0]).toEqual({ id: 'a', ad: 'Enerji', semboller: ['THYAO'] });
    expect(listeYenidenAdlandir(listeler, 'a', 'SANAYİ')[0].ad).toBe('SANAYİ');
    expect(listeYenidenAdlandir(listeler, 'a', 'teknoloji').hata).toBeTruthy();
    expect(listeYenidenAdlandir(listeler, 'a', '   ').hata).toBeTruthy();
    expect(listeYenidenAdlandir(listeler, 'a', 'x'.repeat(EN_FAZLA_AD + 1)).hata).toBeTruthy();
    expect(listeYenidenAdlandir(listeler, 'yok', 'Yeni').hata).toBeTruthy();
  });

  it('listeyi siler ve olmayan kimlikte hata döner', () => {
    const listeler = [
      { id: 'a', ad: 'Sanayi', semboller: [] },
      { id: 'b', ad: 'Teknoloji', semboller: [] },
    ];
    expect(listeSil(listeler, 'a')).toEqual([{ id: 'b', ad: 'Teknoloji', semboller: [] }]);
    expect(listeSil(listeler, 'yok').hata).toBeTruthy();
  });
});

// Sembol ekleme/çıkarma ve 100 sembol sınırını test eder.
describe('sembolDegistir', () => {
  it('sembolü ekler ve tekrar çağrıldığında çıkarır', () => {
    const listeler = [{ id: 'a', ad: 'Uzun vade', semboller: [] }];
    const eklendi = sembolDegistir(listeler, 'a', 'THYAO');
    expect(eklendi[0].semboller).toEqual(['THYAO']);
    const cikarildi = sembolDegistir(eklendi, 'a', 'THYAO');
    expect(cikarildi[0].semboller).toEqual([]);
  });

  it('sembol sınırını, geçersiz sembolü ve olmayan listeyi reddeder', () => {
    const doluSemboller = Array.from({ length: EN_FAZLA_SEMBOL }, (_, i) => `S${i}`);
    const dolu = [{ id: 'a', ad: 'Dolu', semboller: doluSemboller }];
    expect(sembolDegistir(dolu, 'a', 'YENI').hata).toBeTruthy();
    // Dolu listeden var olan sembol çıkarılabilmelidir.
    expect(sembolDegistir(dolu, 'a', 'S0')[0].semboller).toHaveLength(EN_FAZLA_SEMBOL - 1);
    expect(sembolDegistir(dolu, 'yok', 'THYAO').hata).toBeTruthy();
    expect(sembolDegistir(dolu, 'a', '').hata).toBeTruthy();
  });
});

// gecerliListe doğrulamasının geçerli ve bozuk kayıtları ayırdığını test eder.
describe('gecerliListe', () => {
  it('geçerli kaydı kabul eder, bozuk kayıtları reddeder', () => {
    expect(gecerliListe({ id: '1', ad: 'Uzun vade', semboller: ['THYAO'] })).toBe(true);
    expect(gecerliListe(null)).toBe(false);
    expect(gecerliListe({ id: '', ad: 'Test', semboller: [] })).toBe(false);
    expect(gecerliListe({ id: '1', ad: '   ', semboller: [] })).toBe(false);
    expect(gecerliListe({ id: '1', ad: 'a'.repeat(EN_FAZLA_AD + 1), semboller: [] })).toBe(false);
    expect(gecerliListe({ id: '1', ad: 'Test', semboller: [123] })).toBe(false);
    expect(gecerliListe({ id: '1', ad: 'Test', semboller: Array.from({ length: EN_FAZLA_SEMBOL + 1 }, (_, i) => `S${i}`) })).toBe(false);
  });
});
