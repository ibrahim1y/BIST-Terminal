// Uygulama içi bildirim ve onay pencereleri. Tarayıcılar gömülü sayfalarda alert ve confirm pencerelerini
// göstermediği için onların yerine kullanılır.
let sira = [];
const dinleyiciler = new Set();
const degistir = (yeni) => {
  sira = yeni;
  dinleyiciler.forEach(d => d());
};
const ac = (icerik) => new Promise((coz) => {
  const pencere = { ...icerik, kapat: (sonuc) => { degistir(sira.filter(p => p !== pencere)); coz(sonuc); } };
  degistir([...sira, pencere]);
});

export const bildir = (mesaj) => { ac({ mesaj, onay: false }); };
// Kullanıcı onaylarsa true döner.
export const onayla = (mesaj) => ac({ mesaj, onay: true });

export const diyalogAboneligi = (dinleyici) => {
  dinleyiciler.add(dinleyici);
  return () => dinleyiciler.delete(dinleyici);
};
// Aynı anda tek pencere görünür, sıradakiler bekler.
export const gorunenDiyalog = () => sira[0] ?? null;
