// Bekleyen limit ve stop emirleri için saf iş mantığı ve sınır sabitleri.
export const EN_FAZLA_EMIR = 30;
export const VARSAYILAN_GUN = 30;
export const EN_FAZLA_GUN = 90;
export const EMIR_TURLERI = ['LIMIT_AL', 'LIMIT_SAT', 'STOP_SAT'];
export const TUR_ADLARI = {
  LIMIT_AL: 'Limit al',
  LIMIT_SAT: 'Limit sat (kâr al)',
  STOP_SAT: 'Zarar kes (stop)',
};

const GUN_MS = 24 * 60 * 60 * 1000;
const TUR_KISALTMALARI = { LIMIT_AL: 'LA', LIMIT_SAT: 'LS', STOP_SAT: 'SS' };
const fiyatYaz = (deger) => deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Kayıttan okunan bekleyen emrin tüm alanlarının geçerliliğini denetler.
export const gecerliEmir = (k) =>
  typeof k?.id === 'string' && k.id.length > 0
  && typeof k.sembol === 'string' && k.sembol.trim().length > 0
  && EMIR_TURLERI.includes(k.tur)
  && Number.isFinite(k.hedef) && k.hedef > 0
  && Number.isInteger(k.lot) && k.lot > 0
  && typeof k.olusturma === 'string' && Number.isFinite(Date.parse(k.olusturma))
  && typeof k.sonGecerlilik === 'string' && Number.isFinite(Date.parse(k.sonGecerlilik));

// Bekleyen limit alım emirleri için ayrılmış toplam nakit tutarını hesaplar.
export const ayrilanNakit = (emirler) =>
  (emirler ?? []).reduce((toplam, e) => (e.tur === 'LIMIT_AL' ? toplam + e.hedef * e.lot : toplam), 0);

// Belirli bir hissenin bekleyen satış emirleri için ayrılmış toplam lot sayısını hesaplar.
export const ayrilanLot = (emirler, sembol) =>
  (emirler ?? []).reduce(
    (toplam, e) => (e.sembol === sembol && (e.tur === 'LIMIT_SAT' || e.tur === 'STOP_SAT') ? toplam + e.lot : toplam),
    0,
  );

// Sunucu kurallarına uygun (alt çizgisiz) benzersiz emir kimliği üretir.
const yeniEmirKimligi = (emirler, sembol, tur, zaman) => {
  const temel = `${zaman.getTime()}-${sembol}-${TUR_KISALTMALARI[tur]}`;
  let kimlik = temel;
  let sayac = 1;
  while (emirler.some(e => e.id === kimlik)) {
    kimlik = `${temel}-${sayac}`;
    sayac += 1;
  }
  return kimlik;
};

// Yeni bekleyen emri oluşturur; kural ihlalinde { hata }, başarıda { emir } döner.
export const emirOlustur = (
  emirler,
  { sembol, tur, hedef, lot, gun = VARSAYILAN_GUN },
  { guncelFiyat, eldekiLot = 0, nakit = 0 },
  zaman = new Date(),
) => {
  if (typeof sembol !== 'string' || sembol.trim().length === 0) {
    return { hata: 'Hisse sembolü boş olamaz.' };
  }
  const temizSembol = sembol.trim().toUpperCase();
  if (!EMIR_TURLERI.includes(tur)) {
    return { hata: 'Geçersiz emir türü.' };
  }
  if (!Number.isInteger(lot) || lot <= 0) {
    return { hata: 'Lot miktarı pozitif bir tam sayı olmalıdır.' };
  }
  if (!Number.isFinite(hedef) || hedef <= 0) {
    return { hata: 'Hedef fiyat pozitif bir sayı olmalıdır.' };
  }
  if (!Number.isInteger(gun) || gun < 1 || gun > EN_FAZLA_GUN) {
    return { hata: `Geçerlilik süresi 1 ile ${EN_FAZLA_GUN} gün arasında bir tam sayı olmalıdır.` };
  }
  if (!Number.isFinite(guncelFiyat) || guncelFiyat <= 0) {
    return { hata: 'Güncel fiyat alınamadı, biraz sonra tekrar deneyin.' };
  }

  // Yön kuralları: LIMIT_AL ve STOP_SAT güncel fiyatın altında, LIMIT_SAT üstünde olmalıdır.
  if (tur === 'LIMIT_AL' && hedef >= guncelFiyat) {
    return { hata: 'Limit alım hedefi güncel fiyatın altında olmalıdır.' };
  }
  if (tur === 'LIMIT_SAT' && hedef <= guncelFiyat) {
    return { hata: 'Limit satış hedefi güncel fiyatın üstünde olmalıdır.' };
  }
  if (tur === 'STOP_SAT' && hedef >= guncelFiyat) {
    return { hata: 'Zarar kes hedefi güncel fiyatın altında olmalıdır.' };
  }

  if (emirler.length >= EN_FAZLA_EMIR) {
    return { hata: `En fazla ${EN_FAZLA_EMIR} bekleyen emir verilebilir.` };
  }
  if (emirler.some(e => e.sembol === temizSembol && e.tur === tur && e.hedef === hedef)) {
    return { hata: 'Bu hisse için aynı tür ve fiyatta bir emir zaten var.' };
  }

  if (tur === 'LIMIT_AL') {
    const kalanNakit = (Number.isFinite(nakit) ? nakit : 0) - ayrilanNakit(emirler);
    if (hedef * lot > kalanNakit + 1e-9) {
      return { hata: 'Bu emir için yeterli nakit yok.' };
    }
  } else {
    const kalanLot = (Number.isFinite(eldekiLot) ? eldekiLot : 0) - ayrilanLot(emirler, temizSembol);
    if (lot > kalanLot) {
      return { hata: 'Portföyünüzde bu emir için yeterli lot yok.' };
    }
  }

  const emir = {
    id: yeniEmirKimligi(emirler, temizSembol, tur, zaman),
    sembol: temizSembol,
    tur,
    hedef,
    lot,
    olusturma: zaman.toISOString(),
    sonGecerlilik: new Date(zaman.getTime() + gun * GUN_MS).toISOString(),
  };
  return { emir };
};

// Güncel fiyatlarla hedefe ulaşan emirleri döner; fiyatı bilinmeyen hisseler bekler.
export const tetiklenenEmirler = (emirler, fiyatlar) =>
  emirler.filter(e => {
    const fiyat = fiyatlar[e.sembol];
    if (!Number.isFinite(fiyat) || fiyat <= 0) return false;
    if (e.tur === 'LIMIT_SAT') return fiyat >= e.hedef;
    return fiyat <= e.hedef;
  });

// Geçerlilik süresi dolmuş bekleyen emirleri döner.
export const suresiDolanlar = (emirler, zaman = new Date()) => {
  const simdiMs = zaman.getTime();
  return emirler.filter(e => {
    const sonMs = Date.parse(e.sonGecerlilik);
    return Number.isFinite(sonMs) && simdiMs >= sonMs;
  });
};

// Gerçekleşen emir için kullanıcıya gösterilecek bildirim metnini üretir.
export const emirMesaji = (emir, fiyat, lot) => {
  const eylem = emir.tur === 'LIMIT_AL'
    ? 'limit alım'
    : emir.tur === 'LIMIT_SAT'
      ? 'limit satış'
      : 'zarar kes';
  return `${emir.sembol} ${eylem} gerçekleşti: ${lot} lot × ${fiyatYaz(fiyat)} ₺ (hedef ${fiyatYaz(emir.hedef)} ₺)`;
};

// Bekleyen emir listesi satırı için kısa açıklama metnini üretir.
export const emirAciklamasi = (emir) => {
  if (emir.tur === 'LIMIT_AL') {
    return `${emir.sembol} · Limit al · ${fiyatYaz(emir.hedef)} ₺ altına inince ${emir.lot} lot al`;
  }
  if (emir.tur === 'LIMIT_SAT') {
    return `${emir.sembol} · Limit sat · ${fiyatYaz(emir.hedef)} ₺ üstüne çıkınca ${emir.lot} lot sat`;
  }
  return `${emir.sembol} · Zarar kes · ${fiyatYaz(emir.hedef)} ₺ altına inince ${emir.lot} lot sat`;
};
