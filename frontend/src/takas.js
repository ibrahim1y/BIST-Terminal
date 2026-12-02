// Hisse takası (T+2). Satıştan gelen para, işlem gününden sonraki ikinci takas gününde çekilebilir hale gelir.
// Hafta sonu, resmi tatil ve arife (yarım gün) takas günü değildir.
// 2026 tarihleri Borsa İstanbul'un Pay Piyasası 2026 yılı tatil tablosundan alındı.
// 2027'de sabit tatiller ve Diyanet'in bayram tarihleri kullanıldı; Borsa İstanbul tablosu yayımlanınca denetlenmeli.
// Liste her yıl güncellenmeli; listede olmayan yıllarda yalnızca hafta sonları atlanır.
const TAKAS_YAPILMAYAN_GUNLER = new Set([
  '2026-01-01', '2026-03-19', '2026-03-20', '2026-04-23', '2026-05-01', '2026-05-19', '2026-05-26', '2026-05-27', '2026-05-28',
  '2026-05-29', '2026-07-15', '2026-10-28', '2026-10-29',
  '2027-01-01', '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-04-23', '2027-05-17', '2027-05-18', '2027-05-19',
  '2027-07-15', '2027-08-30', '2027-10-28', '2027-10-29',
]);

const GUN_MS = 24 * 60 * 60 * 1000;
const ISTANBUL_FARKI_MS = 3 * 60 * 60 * 1000;

// Verilen anın İstanbul'daki takvim günü, 'YYYY-AA-GG'.
export const istanbulGunu = (ms) => new Date(ms + ISTANBUL_FARKI_MS).toISOString().slice(0, 10);

export const takasGunuMu = (gun) => {
  const haftaninGunu = new Date(`${gun}T00:00:00Z`).getUTCDay();
  return haftaninGunu !== 0 && haftaninGunu !== 6 && !TAKAS_YAPILMAYAN_GUNLER.has(gun);
};

// İşlem gününden sonraki ikinci takas günü.
export const takasTarihi = (islemGunu) => {
  let an = Date.parse(`${islemGunu}T00:00:00Z`);
  for (let kalan = 2; kalan > 0;) {
    an += GUN_MS;
    if (takasGunuMu(new Date(an).toISOString().slice(0, 10))) kalan -= 1;
  }
  return new Date(an).toISOString().slice(0, 10);
};

export const takasiBittiMi = (islemMs, simdiMs) => istanbulGunu(simdiMs) >= takasTarihi(istanbulGunu(islemMs));
