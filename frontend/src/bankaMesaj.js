// Banka uygulamasıyla konuşma kuralları. Banka terminali yeni pencerede açar, iki pencere postMessage ile konuşur.
// Yalnızca bankanın adresinden ve bu pencereyi açan pencereden gelen mesaj kabul edilir.
// Bankanın adresi derleme sırasında VITE_BANKA_ADRESI ile verilir. Verilmezse terminal hiçbir mesajı dinlemez.
export const PROTOKOL_SURUMU = 1;
export const BANKA_KAYNAGI = 'banka-simulasyonu';
export const PLATFORM_KAYNAGI = 'yatirim-platformu';
// HESAP_AC, gömülü açılan terminale hangi kişisel hesabın açılacağını bildirir.
// TEMA, bankanın seçili temasını bildirir.
const ISTEKLER = ['TEMA', 'HESAP_AC', 'BAKIYE_SOR', 'PARA_GONDER', 'PARA_CEK', 'AKTARIM_SOR'];

// Birden fazla adres boşlukla ayrılarak verilebilir (ör. bankanın sitesi ve masaüstü uygulaması).
export const bankaKokenleri = (adresler = import.meta.env?.VITE_BANKA_ADRESI) => (adresler ?? '').split(/\s+/).flatMap((adres) => {
  try {
    const url = new URL(adres);
    return url.protocol === 'https:' || url.protocol === 'http:' ? [url.origin] : [];
  } catch {
    return [];
  }
});

// İlk adres bankanın sitesidir; "Bankayı aç" düğmesi ve yeni pencerede açılan terminal bunu kullanır.
export const bankaKokeni = (adresler) => bankaKokenleri(adresler)[0] ?? null;

// İzin verilen adreslerin listesi alınır.
export const istekGecerliMi = (olay, kokenler, bankaPenceresi) => {
  if (!bankaPenceresi || !kokenler.includes(olay?.origin) || olay.source !== bankaPenceresi) return false;
  const m = olay.data;
  return m !== null && typeof m === 'object' && m.kaynak === BANKA_KAYNAGI && m.surum === PROTOKOL_SURUMU
    && ISTEKLER.includes(m.tur) && typeof m.kimlik === 'string' && m.veri !== null && typeof m.veri === 'object';
};

// Bankanın para talebine verdiği yanıt. İstekle aynı köken ve pencere denetiminden geçer.
export const bankaYanitiMi = (olay, kokenler, bankaPenceresi) => {
  if (!bankaPenceresi || !kokenler.includes(olay?.origin) || olay.source !== bankaPenceresi) return false;
  const m = olay.data;
  return m !== null && typeof m === 'object' && m.kaynak === BANKA_KAYNAGI && m.surum === PROTOKOL_SURUMU
    && m.tur === 'YANIT' && typeof m.kimlik === 'string' && typeof m.basarili === 'boolean';
};

export const hazirMesaji = () => ({ kaynak: PLATFORM_KAYNAGI, surum: PROTOKOL_SURUMU, tur: 'HAZIR' });

export const yanitMesaji = (kimlik, basarili, veri, hata) =>
  ({ kaynak: PLATFORM_KAYNAGI, surum: PROTOKOL_SURUMU, tur: 'YANIT', kimlik, basarili, veri, ...(hata && { hata }) });

// Platformdan bankaya tek yönlü bildirim mesajı üretir.
export const bildirimMesaji = (veri) =>
  ({ kaynak: PLATFORM_KAYNAGI, surum: PROTOKOL_SURUMU, tur: 'BILDIRIM', kimlik: crypto.randomUUID(), veri });

// Düzenli yatırımda eksik nakit için bankadan para isteme mesajı üretir.
export const paraTalebiMesaji = (kimlik, veri) =>
  ({ kaynak: PLATFORM_KAYNAGI, surum: PROTOKOL_SURUMU, tur: 'PARA_TALEBI', kimlik, veri });
