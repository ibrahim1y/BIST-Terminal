// Banka mesajlarının denetimi.
import { describe, expect, it } from 'vitest';
import { bankaKokeni, bankaKokenleri, hazirMesaji, istekGecerliMi, yanitMesaji } from './bankaMesaj';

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
