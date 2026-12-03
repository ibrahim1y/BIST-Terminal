// Banka mesajlarının denetimi.
import { describe, expect, it } from 'vitest';
// Bildirim ve para talebi mesaj üreticileri test için içe aktarılır.
import { bankaKokeni, bankaKokenleri, bankaYanitiMi, bildirimMesaji, hazirMesaji, istekGecerliMi, paraTalebiMesaji, yanitMesaji } from './bankaMesaj';

const KOKEN = 'https://banka.ornek.test';
const acan = {};
const olay = (degisen = {}, veri = {}) => ({
  origin: KOKEN, source: acan,
  data: { kaynak: 'banka-simulasyonu', surum: 1, tur: 'BAKIYE_SOR', kimlik: 'k', veri: {}, ...veri }, ...degisen,
});

describe('bankaKokeni', () => {
  it('yalnızca http(s) adresinin kökenini döner', () => {
    expect(bankaKokeni('https://banka.ornek.test/yol')).toBe(KOKEN);
    for (const adres of ['', undefined, 'javascript:alert(1)', 'adres değil']) expect(bankaKokeni(adres || '')).toBeNull();
  });
});

// Birden fazla banka adresi.
describe('bankaKokenleri', () => {
  it('geçersiz adresleri atar, ilk adres bankanın sitesidir', () => {
    const adresler = `${KOKEN}/yol  javascript:alert(1) bozuk\nhttp://127.0.0.1:47615`;
    expect(bankaKokenleri(adresler)).toEqual([KOKEN, 'http://127.0.0.1:47615']);
    expect(bankaKokeni(adresler)).toBe(KOKEN);
    expect(bankaKokenleri('')).toEqual([]);
  });
});

describe('istekGecerliMi', () => {
  it('bankadan ve pencereyi açandan gelen isteği kabul eder', () => {
    for (const tur of ['TEMA', 'HESAP_AC', 'BAKIYE_SOR', 'PARA_GONDER', 'PARA_CEK', 'AKTARIM_SOR']) {
      expect(istekGecerliMi(olay({}, { tur }), [KOKEN], acan)).toBe(true);
    }
  });

  it('başka adresten, başka pencereden veya bozuk gelen mesajı reddeder', () => {
    expect(istekGecerliMi(olay({ origin: 'https://kotu.test' }), [KOKEN], acan)).toBe(false);
    expect(istekGecerliMi(olay({ source: {} }), [KOKEN], acan)).toBe(false);
    expect(istekGecerliMi(olay(), [], acan)).toBe(false);
    expect(istekGecerliMi(olay({ source: null }), [KOKEN], null)).toBe(false);
    for (const veri of [{ kaynak: 'yatirim-platformu' }, { surum: 2 }, { tur: 'YANIT' }, { kimlik: 5 }, { veri: null }]) {
      expect(istekGecerliMi(olay({}, veri), [KOKEN], acan)).toBe(false);
    }
    for (const data of [null, 'metin', 5]) expect(istekGecerliMi(olay({ data }), [KOKEN], acan)).toBe(false);
  });
});

it('yanıt ve hazır mesajları protokol alanlarını taşır', () => {
  expect(hazirMesaji()).toEqual({ kaynak: 'yatirim-platformu', surum: 1, tur: 'HAZIR' });
  expect(yanitMesaji('k', false, { durum: 'ISLENMEDI' }, 'neden'))
    .toEqual({ kaynak: 'yatirim-platformu', surum: 1, tur: 'YANIT', kimlik: 'k', basarili: false, veri: { durum: 'ISLENMEDI' }, hata: 'neden' });
  expect(yanitMesaji('k', true, {})).not.toHaveProperty('hata');
});

// Fiyat alarmı bildirimi mesaj üreticisinin protokol alanlarını ve kimliğini doğrular.
describe('bildirimMesaji', () => {
  it('BILDIRIM türünde benzersiz kimlikli mesaj üretir', () => {
    const veri = { tur: 'FIYAT_ALARMI', sembol: 'THYAO', hedef: 310.5, fiyat: 311.2, yon: 'UST' };
    const ilk = bildirimMesaji(veri);
    const ikinci = bildirimMesaji(veri);
    expect(ilk).toMatchObject({ kaynak: 'yatirim-platformu', surum: 1, tur: 'BILDIRIM', veri });
    expect(typeof ilk.kimlik).toBe('string');
    expect(ilk.kimlik.length).toBeGreaterThan(0);
    expect(ilk.kimlik).not.toBe(ikinci.kimlik);
  });
});

// Düzenli yatırım için bankadan para talebi mesaj üreticisini doğrular.
describe('paraTalebiMesaji', () => {
  it('PARA_TALEBI türünde verilen kimlik ve veriyle mesaj üretir', () => {
    const veri = { tutarKurus: 50000, aciklama: 'Düzenli yatırım: THYAO', talimatId: 't1' };
    expect(paraTalebiMesaji('talep-1', veri)).toEqual({
      kaynak: 'yatirim-platformu',
      surum: 1,
      tur: 'PARA_TALEBI',
      kimlik: 'talep-1',
      veri,
    });
  });
});

// Bankanın yanıtı yalnızca izinli kökenden ve banka penceresinden kabul edilir.
describe('bankaYanitiMi', () => {
  const pencere = {};
  const KOKEN = 'https://banka.ornek.test';
  const yanit = { kaynak: 'banka-simulasyonu', surum: 1, tur: 'YANIT', kimlik: 'k1', basarili: false, veri: {} };
  it('geçerli yanıtı kabul eder', () => {
    expect(bankaYanitiMi({ origin: KOKEN, source: pencere, data: yanit }, [KOKEN], pencere)).toBe(true);
  });
  it('başka kökenden, başka pencereden veya bozuk yanıtı reddeder', () => {
    expect(bankaYanitiMi({ origin: 'https://kotu.test', source: pencere, data: yanit }, [KOKEN], pencere)).toBe(false);
    expect(bankaYanitiMi({ origin: KOKEN, source: {}, data: yanit }, [KOKEN], pencere)).toBe(false);
    expect(bankaYanitiMi({ origin: KOKEN, source: pencere, data: { ...yanit, basarili: 'hayir' } }, [KOKEN], pencere)).toBe(false);
    expect(bankaYanitiMi({ origin: KOKEN, source: pencere, data: { ...yanit, tur: 'PARA_GONDER' } }, [KOKEN], pencere)).toBe(false);
  });
});
