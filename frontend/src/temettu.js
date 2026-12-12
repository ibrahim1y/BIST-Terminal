// Temettü hesaplama, nakde aktarma ve özet yardımcıları.
import { nakitHareketi } from './portfoy';

export const TEMETTU_STOPAJ_ORANI = 0.15;

const LOT_HASSASIYETI = 1e-6;
const lotYuvarla = (lot) => Math.round(lot * 1e6) / 1e6;
const kurusaYuvarla = (tutar) => Math.round(tutar * 100) / 100;

// Temettü hak kullanım anı o günün seans açılışıdır (İstanbul 10:00, UTC 07:00).
export const temettuZamani = (tarih) => {
  const [yil, ay, gun] = tarih.split('-').map(Number);
  return Date.UTC(yil, ay - 1, gun, 7);
};

// Sembolün verilen andan önceki işlemlerini sırayla oynatarak eldeki lotu bulur.
const andakiLot = (islemler, sembol, sinir) => {
  let lot = 0;
  islemler
    .filter(islem => islem.sembol === sembol && Number.isFinite(islem.id) && islem.id < sinir)
    .sort((a, b) => a.id - b.id)
    .forEach(islem => {
      lot = lotYuvarla(Math.max(0, lot + (islem.tip === 'SAT' ? -islem.lot : islem.lot)));
      if (lot <= LOT_HASSASIYETI) lot = 0;
    });
  return lot;
};

// İşlenmemiş temettüleri eldeki lot üzerinden stopaj düşerek nakde ekler. Değişiklik yoksa null döner.
export const temettuleriUygula = ({ islemler, nakit, uygulananlar }, temettuler) => {
  let yeniNakit = nakit;
  const yeniUygulananlar = [...uygulananlar];
  const islenenler = [];
  const kullanilanlar = new Set(nakit.map(kayit => kayit.id));
  const benzersizZaman = (zaman) => {
    let deger = zaman;
    while (kullanilanlar.has(deger)) deger += 1;
    kullanilanlar.add(deger);
    return new Date(deger);
  };
  const stopajYuzde = Math.round(TEMETTU_STOPAJ_ORANI * 100);

  Object.keys(temettuler ?? {}).sort().forEach(sembol => {
    const olaylar = [...(temettuler[sembol] ?? [])].sort((a, b) => a.tarih.localeCompare(b.tarih));
    olaylar.forEach(({ tarih, tutar }) => {
      const anahtar = `${sembol}:${tarih}`;
      if (yeniUygulananlar.includes(anahtar) || !Number.isFinite(tutar) || tutar <= 0) return;

      const sinir = temettuZamani(tarih);
      const lot = andakiLot(islemler, sembol, sinir);
      // Eldeki lot 0 olsa da anahtar işlenmiş sayılır; sonradan alım geçmişe dönük temettü kazandırmaz.
      yeniUygulananlar.push(anahtar);
      if (lot <= 0) return;

      const brut = kurusaYuvarla(lot * tutar);
      const net = kurusaYuvarla(brut * (1 - TEMETTU_STOPAJ_ORANI));
      if (net <= 0) return;

      const zaman = benzersizZaman(sinir);
      const lotMetni = lot.toLocaleString('tr-TR', { maximumFractionDigits: 4 });
      // Hisse başı temettü 4 haneye kadar yazılır (ör. 0,4276 ₺); kuruşa yuvarlanınca brüt tutarla uyuşmazdı.
      const hisseBasi = tutar.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
      const aciklama = `${sembol} temettüsü: ${lotMetni} lot × ${hisseBasi} ₺ (%${stopajYuzde} stopaj düşüldü)`;
      yeniNakit = [nakitHareketi('TEMETTÜ', net, aciklama, zaman), ...yeniNakit];
      islenenler.push({ sembol, tarih, lot, tutar, brut, net });
    });
  });

  if (yeniUygulananlar.length === uygulananlar.length) return null;
  return {
    nakit: [...yeniNakit].sort((a, b) => b.id - a.id),
    uygulananlar: yeniUygulananlar,
    islenenler,
  };
};

// Nakit hareketlerindeki temettü kayıtlarını özetler.
export const temettuOzeti = (nakit) => {
  const kayitlar = (Array.isArray(nakit) ? nakit : [])
    .filter(hareket => hareket?.tip === 'TEMETTÜ' && Number.isFinite(hareket.tutar))
    .sort((a, b) => b.id - a.id);
  const toplamNet = kurusaYuvarla(kayitlar.reduce((toplam, hareket) => toplam + hareket.tutar, 0));
  return {
    toplamNet,
    adet: kayitlar.length,
    sonKayitlar: kayitlar.slice(0, 10),
  };
};
