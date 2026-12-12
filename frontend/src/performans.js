// BIST 100 karşılaştırması için dönem seçenekleri, biçimleme ve özet cümlesi.
export const PERFORMANS_DONEMLERI = [
  { kod: '1a', ad: '1A' },
  { kod: '3a', ad: '3A' },
  { kod: '6a', ad: '6A' },
  { kod: '1y', ad: '1Y' },
  { kod: 'tum', ad: 'Tümü' },
];

// Performans ölçülerini Türkçe biçimde metne çevirir.
export const olcuBicimle = (deger, tur = 'sayi') => {
  if (deger === null || deger === undefined || !Number.isFinite(deger)) return '—';
  if (tur === 'yuzde') {
    const isaret = deger > 0 ? '+' : deger < 0 ? '-' : '';
    return `${isaret}%${Math.abs(deger).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// Portföyün BIST 100'e göre farkını tek cümlede özetler.
export const ozetCumlesi = (olculer) => {
  if (!olculer || !Number.isFinite(olculer.fark_yuzde)) return null;
  const fark = olculer.fark_yuzde;
  if (Math.abs(fark) < 0.05) {
    return 'Portföyünüz bu dönemde BIST 100 ile başa baş performans gösterdi.';
  }
  const puan = Math.abs(fark).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return fark > 0
    ? `Portföyünüz bu dönemde BIST 100'ü ${puan} puan geride bıraktı.`
    : `Portföyünüz bu dönemde BIST 100'ü ${puan} puan geriden izledi.`;
};
