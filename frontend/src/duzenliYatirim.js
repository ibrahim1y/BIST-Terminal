// Düzenli yatırım talimatları için saf iş mantığı ve sınır sabitleri.
export const EN_FAZLA_TALIMAT = 10;
// Düzenli yatırım lot ve eksik tutar hesabında komisyon + BSMV yardımcıları içe aktarılır.
import { alisToplami, enFazlaAlinabilirLot } from './komisyon';
export const EN_AZ_TUTAR = 100;
export const EN_FAZLA_TUTAR = 100000;
export const EN_AZ_GUN = 1;
export const EN_FAZLA_GUN = 28;
const DONEM_BICIMI = /^\d{4}-(0[1-9]|1[0-2])$/;
// Bankaya para talebi gönderildikten sonra yanıt için beklenecek süre (2 dakika).
export const TALEP_BEKLEME_MS = 120000;

// Verilen zamanın yerel saatine göre YYYY-AA dönem anahtarını döner.
export const donemAnahtari = (zaman = new Date()) => {
  const yil = zaman.getFullYear();
  const ay = String(zaman.getMonth() + 1).padStart(2, '0');
  return `${yil}-${ay}`;
};

// Yeni talimat için çakışmayan benzersiz bir kimlik üretir.
const yeniTalimatKimligi = (liste, sembol, gun, zaman) => {
  const temel = `${zaman.getTime()}-${sembol}-${gun}`;
  let kimlik = temel;
  let sayac = 1;
  while (liste.some(t => t.id === kimlik)) {
    kimlik = `${temel}-${sayac}`;
    sayac += 1;
  }
  return kimlik;
};

// Kayıttan okunan bir düzenli yatırım talimatının geçerli olup olmadığını denetler.
export const gecerliTalimat = (k) =>
  typeof k?.id === 'string' && k.id.length > 0
  && typeof k.sembol === 'string' && k.sembol.trim().length > 0 && k.sembol.length <= 12
  && Number.isFinite(k.tutar) && k.tutar >= EN_AZ_TUTAR && k.tutar <= EN_FAZLA_TUTAR
  && Number.isInteger(k.gun) && k.gun >= EN_AZ_GUN && k.gun <= EN_FAZLA_GUN
  && typeof k.olusturma === 'string' && Number.isFinite(Date.parse(k.olusturma))
  && (k.sonDonem === null || (typeof k.sonDonem === 'string' && DONEM_BICIMI.test(k.sonDonem)))
  // İsteğe bağlı para talebi dönemi ve zamanı alanları da doğrulanır.
  && (k.talepDonem === undefined || k.talepDonem === null || (typeof k.talepDonem === 'string' && DONEM_BICIMI.test(k.talepDonem)))
  && (k.talepZamani === undefined || k.talepZamani === null || (Number.isFinite(k.talepZamani) && k.talepZamani >= 0));

// Yeni düzenli yatırım talimatı ekler; kural ihlalinde { hata }, başarıda yeni dizi döner.
export const talimatEkle = (liste, { sembol, tutar, gun }, zaman = new Date()) => {
  if (liste.length >= EN_FAZLA_TALIMAT) {
    return { hata: `En fazla ${EN_FAZLA_TALIMAT} düzenli yatırım talimatı eklenebilir.` };
  }
  if (typeof sembol !== 'string' || sembol.trim().length === 0) {
    return { hata: 'Hisse sembolü boş olamaz.' };
  }
  const temizSembol = sembol.trim().toUpperCase();
  if (temizSembol.length > 12) {
    return { hata: 'Hisse sembolü en fazla 12 karakter olabilir.' };
  }
  if (!Number.isFinite(tutar) || tutar < EN_AZ_TUTAR || tutar > EN_FAZLA_TUTAR) {
    return { hata: 'Tutar 100 TL ile 100.000 TL arasında olmalıdır.' };
  }
  if (!Number.isInteger(gun) || gun < EN_AZ_GUN || gun > EN_FAZLA_GUN) {
    return { hata: 'Gün 1 ile 28 arasında bir tam sayı olmalıdır.' };
  }
  if (liste.some(t => t.sembol === temizSembol && t.gun === gun)) {
    return { hata: 'Bu hisse için aynı günde bir talimat zaten var.' };
  }
  const yeni = {
    id: yeniTalimatKimligi(liste, temizSembol, gun, zaman),
    sembol: temizSembol,
    tutar,
    gun,
    olusturma: zaman.toISOString(),
    sonDonem: null,
  };
  return [...liste, yeni];
};

// Verilen kimlikteki talimatı listeden siler.
export const talimatSil = (liste, id) => liste.filter(t => t.id !== id);

// İçinde bulunulan ayın vade anı geçmiş, vadeden önce oluşturulmuş ve bu ay çalışmamış talimatları döner.
export const vadesiGelenler = (liste, zaman = new Date()) => {
  const donem = donemAnahtari(zaman);
  const simdiMs = zaman.getTime();
  return liste.filter(t => {
    if (t.sonDonem === donem) return false;
    const vadeAni = new Date(zaman.getFullYear(), zaman.getMonth(), t.gun, 0, 0, 0, 0);
    const vadeMs = vadeAni.getTime();
    const olusturmaMs = Date.parse(t.olusturma);
    if (!Number.isFinite(olusturmaMs)) return false;
    return simdiMs >= vadeMs && olusturmaMs < vadeMs;
  });
};

// Talimatın güncel fiyat ve mevcut nakit bakiyesiyle kaç lot alabileceğini hesaplar.
// Talimat tutarı masraf dahil üst sınırdır; varsayılan oran 0 ile mevcut çağrılar korunur.
export const talimatHesabi = (talimat, fiyat, nakit, masrafOnbinde = 0) => {
  if (!Number.isFinite(fiyat) || fiyat <= 0) {
    return { hata: 'Fiyat bilgisi yok' };
  }
  const lot = enFazlaAlinabilirLot(talimat.tutar, fiyat, masrafOnbinde);
  if (lot <= 0) {
    return { hata: 'Tutar bir lot almaya yetmiyor' };
  }
  const harcanan = lot * fiyat;
  const gereken = masrafOnbinde > 0 ? alisToplami(harcanan, masrafOnbinde) : harcanan;
  if (!Number.isFinite(nakit) || gereken > nakit) {
    return { hata: 'Nakit yetersiz' };
  }
  return { lot, tutar: harcanan };
};

// Talimatın son çalıştığı dönemi günceller; aynı ay içinde tekrar çalışmasını önler.
export const donemiIsaretle = (liste, id, donem) =>
  liste.map(t => (t.id === id ? { ...t, sonDonem: donem } : t));

// Nakit yetersizse, banka bağlıysa ve bu dönem henüz para talep edilmediyse true döner.
export const talepGerekliMi = (talimat, hesap, bagli, donem) =>
  hesap?.hata === 'Nakit yetersiz' && Boolean(bagli) && talimat?.talepDonem !== donem;

// Bu dönem içinde yapılan para talebinden itibaren iki dakika boyunca beklenmesi gerektiğini döner.
export const talepBekleniyorMu = (talimat, donem, simdiMs) =>
  talimat?.talepDonem === donem && Number.isFinite(talimat?.talepZamani) && simdiMs - talimat.talepZamani < TALEP_BEKLEME_MS;

// Talimatın alabileceği lotlar için eksik kalan tutarı kuruşa yukarı yuvarlayarak döner.
// Bankadan istenecek eksik tutar komisyon ve BSMV dahil hesaplanır.
export const eksikTutarKurus = (talimat, fiyat, nakit, masrafOnbinde = 0) => {
  if (!Number.isFinite(fiyat) || fiyat <= 0) return 0;
  const lot = enFazlaAlinabilirLot(talimat.tutar, fiyat, masrafOnbinde);
  if (lot <= 0) return 0;
  const mevcut = Number.isFinite(nakit) ? nakit : 0;
  const gereken = masrafOnbinde > 0 ? alisToplami(lot * fiyat, masrafOnbinde) : lot * fiyat;
  const eksik = gereken - mevcut;
  if (eksik <= 0) return 0;
  return Math.ceil(Number((eksik * 100).toFixed(6)));
};

// Banka talebi reddettiyse bekleme hemen biter; talimat bir sonraki denetimde bu ay için atlanır.
export const talebiSonlandir = (liste, id) =>
  liste.map(t => (t.id === id ? { ...t, talepZamani: 0 } : t));

// Bankadan para istenen talimatın talep dönemini ve zamanını günceller.
export const talebiIsaretle = (liste, id, donem, simdiMs) =>
  liste.map(t => (t.id === id ? { ...t, talepDonem: donem, talepZamani: simdiMs } : t));
