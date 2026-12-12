// İşlem komisyonu, BSMV ve masraf özeti için saf hesaplama fonksiyonları.
import { nakitHareketi } from './portfoy';

export const KOMISYON_SECENEKLERI = [
  { onbinde: 0, ad: 'Komisyonsuz' },
  { onbinde: 10, ad: 'Binde 1' },
  { onbinde: 20, ad: 'Binde 2' },
  { onbinde: 40, ad: 'Binde 4' },
];

export const VARSAYILAN_KOMISYON_ONBINDE = 20;
export const BSMV_ORANI = 0.05;

// Para tutarlarını kuruşa yuvarlar.
const kurusaYuvarla = (tutar) => Math.round(tutar * 100) / 100;

// Kayıttan okunan işlem ayarının geçerli bir komisyon seçeneği olup olmadığını denetler.
export const gecerliIslemAyari = (k) =>
  typeof k === 'object'
  && k !== null
  && KOMISYON_SECENEKLERI.some(secenek => secenek.onbinde === k.komisyonOnbinde);

// Ayarlar dizisinden geçerli komisyon oranını (onbinde) döner; geçersizse varsayılanı verir.
export const komisyonOrani = (ayarlar) => {
  const ilk = Array.isArray(ayarlar) ? ayarlar[0] : null;
  return gecerliIslemAyari(ilk) ? ilk.komisyonOnbinde : VARSAYILAN_KOMISYON_ONBINDE;
};

// Verilen işlem tutarı ve onbinde komisyon oranı için komisyon, BSMV ve toplam masrafı hesaplar.
export const islemMasrafi = (tutar, onbinde = VARSAYILAN_KOMISYON_ONBINDE) => {
  if (!Number.isFinite(tutar) || tutar <= 0 || !Number.isFinite(onbinde) || onbinde <= 0) {
    return { komisyon: 0, bsmv: 0, toplam: 0 };
  }
  const komisyon = kurusaYuvarla((tutar * onbinde) / 10000);
  const bsmv = kurusaYuvarla(komisyon * BSMV_ORANI);
  const toplam = kurusaYuvarla(komisyon + bsmv);
  return { komisyon, bsmv, toplam };
};

// Alış işleminde nakitten düşülecek masraf dahil toplam tutarı döner.
export const alisToplami = (tutar, onbinde = VARSAYILAN_KOMISYON_ONBINDE) => {
  if (!Number.isFinite(tutar) || tutar <= 0) return 0;
  return kurusaYuvarla(tutar + islemMasrafi(tutar, onbinde).toplam);
};

// Verilen nakit ve fiyatla masraf dahil alınabilecek en fazla tam lot sayısını hesaplar.
export const enFazlaAlinabilirLot = (nakit, fiyat, onbinde = VARSAYILAN_KOMISYON_ONBINDE) => {
  if (!Number.isFinite(nakit) || nakit <= 0 || !Number.isFinite(fiyat) || fiyat <= 0) return 0;
  const oran = Number.isFinite(onbinde) && onbinde > 0 ? (onbinde / 10000) * (1 + BSMV_ORANI) : 0;
  let lot = Math.floor(nakit / (fiyat * (1 + oran)));
  while (lot > 0 && alisToplami(lot * fiyat, onbinde) > nakit) {
    lot -= 1;
  }
  while (alisToplami((lot + 1) * fiyat, onbinde) <= nakit) {
    lot += 1;
  }
  return lot;
};

// Masraf tutarı pozitifse MASRAF tipli nakit hareketi oluşturur; sıfırsa null döner.
export const masrafHareketi = (sembol, tip, masraf, zaman = new Date()) => {
  if (!masraf || !Number.isFinite(masraf.toplam) || masraf.toplam <= 0) return null;
  const yon = tip === 'AL' ? 'alış' : 'satış';
  return nakitHareketi('MASRAF', -masraf.toplam, `${sembol} ${yon} komisyonu + BSMV`, zaman);
};

// Nakit hareketlerindeki MASRAF tipli kayıtların mutlak toplamını döner.
export const toplamMasraf = (nakitHareketleri) => kurusaYuvarla(
  (nakitHareketleri ?? []).reduce(
    (toplam, h) => (h?.tip === 'MASRAF' && Number.isFinite(h.tutar) ? toplam + Math.abs(h.tutar) : toplam),
    0,
  ),
);

// Toplam masraf, masraflı işlem sayısı, brüt gerçekleşen kâr ve net kâr özetini hesaplar.
export const masrafOzeti = (islemler, nakitHareketleri) => {
  const toplam = toplamMasraf(nakitHareketleri);
  const islemSayisi = (nakitHareketleri ?? []).filter(
    h => h?.tip === 'MASRAF' && Number.isFinite(h.tutar) && Math.abs(h.tutar) > 0,
  ).length;
  const brutKar = kurusaYuvarla(
    (islemler ?? []).reduce(
      (kar, islem) => (Number.isFinite(islem?.karZarar) ? kar + islem.karZarar : kar),
      0,
    ),
  );
  const netKar = kurusaYuvarla(brutKar - toplam);
  return { toplam, islemSayisi, brutKar, netKar };
};
