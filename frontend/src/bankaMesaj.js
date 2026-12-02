// Banka uygulamasıyla konuşma kuralları. Banka terminali yeni pencerede açar, iki pencere postMessage ile konuşur.
// Yalnızca bankanın adresinden ve bu pencereyi açan pencereden gelen mesaj kabul edilir.
// Bankanın adresi derleme sırasında VITE_BANKA_ADRESI ile verilir. Verilmezse terminal hiçbir mesajı dinlemez.
export const PROTOKOL_SURUMU = 1;
export const BANKA_KAYNAGI = 'banka-simulasyonu';
export const PLATFORM_KAYNAGI = 'yatirim-platformu';
const ISTEKLER = ['BAKIYE_SOR', 'PARA_GONDER', 'PARA_CEK', 'AKTARIM_SOR'];

export const bankaKokeni = (adres = import.meta.env?.VITE_BANKA_ADRESI) => {
  if (!adres) return null;
  try {
    const url = new URL(adres);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch {
    return null;
  }
};

export const istekGecerliMi = (olay, koken, acanPencere) => {
  if (!koken || !acanPencere || olay?.origin !== koken || olay.source !== acanPencere) return false;
  const m = olay.data;
  return m !== null && typeof m === 'object' && m.kaynak === BANKA_KAYNAGI && m.surum === PROTOKOL_SURUMU
    && ISTEKLER.includes(m.tur) && typeof m.kimlik === 'string' && m.veri !== null && typeof m.veri === 'object';
};

export const hazirMesaji = () => ({ kaynak: PLATFORM_KAYNAGI, surum: PROTOKOL_SURUMU, tur: 'HAZIR' });

export const yanitMesaji = (kimlik, basarili, veri, hata) =>
  ({ kaynak: PLATFORM_KAYNAGI, surum: PROTOKOL_SURUMU, tur: 'YANIT', kimlik, basarili, veri, ...(hata && { hata }) });
