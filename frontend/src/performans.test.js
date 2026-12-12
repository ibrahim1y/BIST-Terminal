// Performans biçimleme ve özet cümlesi testleri.
import { describe, expect, it } from 'vitest';
import { PERFORMANS_DONEMLERI, olcuBicimle, ozetCumlesi } from './performans';

describe('PERFORMANS_DONEMLERI', () => {
  it('beklenen dönem kodlarını ve etiketlerini içerir', () => {
    expect(PERFORMANS_DONEMLERI.map(d => d.kod)).toEqual(['1a', '3a', '6a', '1y', 'tum']);
    expect(PERFORMANS_DONEMLERI.find(d => d.kod === 'tum').ad).toBe('Tümü');
  });
});

describe('olcuBicimle', () => {
  it('yüzdeleri işaretli ve Türkçe biçimde yazar', () => {
    expect(olcuBicimle(12.34, 'yuzde')).toBe('+%12,34');
    expect(olcuBicimle(-5.5, 'yuzde')).toBe('-%5,50');
    expect(olcuBicimle(0, 'yuzde')).toBe('%0,00');
  });

  it('sayıları iki ondalıkla Türkçe biçimde yazar', () => {
    expect(olcuBicimle(0.85, 'sayi')).toBe('0,85');
    expect(olcuBicimle(1.2, 'sayi')).toBe('1,20');
  });

  it('boş veya geçersiz değerlerde tire döner', () => {
    expect(olcuBicimle(null, 'yuzde')).toBe('—');
    expect(olcuBicimle(undefined, 'sayi')).toBe('—');
    expect(olcuBicimle(Number.NaN, 'sayi')).toBe('—');
  });
});

describe('ozetCumlesi', () => {
  it('portföy öndeyse geride bıraktı cümlesi döner', () => {
    expect(ozetCumlesi({ fark_yuzde: 4.2 })).toBe("Portföyünüz bu dönemde BIST 100'ü 4,2 puan geride bıraktı.");
  });

  it('portföy gerideyse geriden izledi cümlesi döner', () => {
    expect(ozetCumlesi({ fark_yuzde: -3.1 })).toBe("Portföyünüz bu dönemde BIST 100'ü 3,1 puan geriden izledi.");
  });

  it('fark sıfıra çok yakınsa başa baş cümlesi döner', () => {
    expect(ozetCumlesi({ fark_yuzde: 0 })).toBe('Portföyünüz bu dönemde BIST 100 ile başa baş performans gösterdi.');
  });

  it('veri yoksa null döner', () => {
    expect(ozetCumlesi(null)).toBeNull();
    expect(ozetCumlesi({})).toBeNull();
  });
});
