// Banka ile para aktarımları. Her aktarımın bankanın verdiği tek kullanımlık bir kimliği vardır; aynı kimlik ikinci kez
// gelirse nakit ikinci kez değişmez. İşlenen kimlikler nakit hareketlerinin içinde durur. Portföy sıfırlanınca hareketler silindiği
// için kimlikler ayrıca saklanır; yoksa banka "bu aktarımı işledin mi?" diye sorduğunda yanlış yanıt verilirdi.
// Kayıtlar tarayıcıda veya kişisel hesapta tutulur.
import { depo } from './depo';
import { bakiyeHesapla, cekilebilirTutar, kayitliListeyiOku, paraCek, paraYatir, sonFiyatBul } from './portfoy';

const ISLENENLER_ANAHTARI = 'bist_islenen_aktarimlar';

export const islenenAktarimlariOku = () => kayitliListeyiOku(ISLENENLER_ANAHTARI, k => typeof k === 'string');

// Nakit hareketleri silinmeden önce çağrılır.
export const aktarimKimlikleriniSakla = (hareketler) => {
  const kimlikler = new Set(islenenAktarimlariOku());
  hareketler.forEach(h => { if (typeof h.aktarimKimligi === 'string') kimlikler.add(h.aktarimKimligi); });
  depo.setItem(ISLENENLER_ANAHTARI, JSON.stringify([...kimlikler]));
};

export const aktarimIslendiMi = (hareketler, kimlik, islenenler = islenenAktarimlariOku()) =>
  islenenler.includes(kimlik) || hareketler.some(h => h.aktarimKimligi === kimlik);

const gecerliAktarim = ({ aktarimKimligi, tutarKurus }) =>
  typeof aktarimKimligi === 'string' && aktarimKimligi.length > 0 && Number.isSafeInteger(tutarKurus) && tutarKurus > 0;

// Sonuç: hareketler her zaman döner (değişmediyse aynı liste), durum ISLENDI veya ISLENMEDI, reddedildiyse neden.
export const bankadanYatir = (hareketler, aktarim, zaman = new Date(), islenenler = islenenAktarimlariOku()) => {
  if (!gecerliAktarim(aktarim)) return { hareketler, durum: 'ISLENMEDI', neden: 'Aktarım geçersiz.' };
  if (aktarimIslendiMi(hareketler, aktarim.aktarimKimligi, islenenler)) return { hareketler, durum: 'ISLENDI' };
  return { hareketler: paraYatir(hareketler, aktarim.tutarKurus / 100, 'Banka', aktarim.aktarimKimligi, zaman), durum: 'ISLENDI' };
};

export const bankayaCek = (hareketler, aktarim, zaman = new Date(), islenenler = islenenAktarimlariOku()) => {
  if (!gecerliAktarim(aktarim)) return { hareketler, durum: 'ISLENMEDI', neden: 'Aktarım geçersiz.' };
  if (aktarimIslendiMi(hareketler, aktarim.aktarimKimligi, islenenler)) return { hareketler, durum: 'ISLENDI' };
  const yeni = paraCek(hareketler, aktarim.tutarKurus / 100, 'Banka', aktarim.aktarimKimligi, zaman);
  if (yeni === null) return { hareketler, durum: 'ISLENMEDI', neden: 'Çekilebilir nakit yetersiz.' };
  return { hareketler: yeni, durum: 'ISLENDI' };
};

// Bankadaki özet için hisselerin son fiyatla değeri de bildirilir.
export const bakiyeYaniti = (hareketler, portfoy = [], sonFiyatlar = {}, zaman = new Date()) => ({
  nakitKurus: Math.round(bakiyeHesapla(hareketler) * 100),
  cekilebilirKurus: Math.round(cekilebilirTutar(hareketler, zaman) * 100),
  portfoyDegeriKurus: Math.round(portfoy.reduce((toplam, p) => toplam + p.lot * sonFiyatBul(p, sonFiyatlar), 0) * 100),
});
