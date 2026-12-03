// Kullanıcının adlandırılmış izleme listeleri için saf iş mantığı ve sınır sabitleri.
export const EN_FAZLA_LISTE = 10;
export const EN_FAZLA_AD = 30;
export const EN_FAZLA_SEMBOL = 100;

// Türkçe karakter duyarlı büyük/küçük harf karşılaştırması için adı normalize eder.
const adAnahtari = (ad) => ad.toLocaleLowerCase('tr-TR');

// Liste adını kırpar, uzunluk ve benzersizlik kurallarını denetler.
const adiDenetle = (listeler, ad, haricId = null) => {
  if (typeof ad !== 'string') return { hata: 'Liste adı boş olamaz.' };
  const temiz = ad.trim();
  if (temiz.length === 0) return { hata: 'Liste adı boş olamaz.' };
  if (temiz.length > EN_FAZLA_AD) return { hata: `Liste adı en fazla ${EN_FAZLA_AD} karakter olabilir.` };
  const anahtar = adAnahtari(temiz);
  if (listeler.some(l => l.id !== haricId && adAnahtari(l.ad) === anahtar)) {
    return { hata: 'Bu adda bir izleme listesi zaten var.' };
  }
  return { ad: temiz };
};

// Yeni izleme listesi için kısa zaman tabanlı ve çakışmayan kimlik üretir.
const yeniKimlik = (listeler, zaman) => {
  const temel = zaman.getTime().toString(36);
  let kimlik = `${temel}-${Math.random().toString(36).slice(2, 6)}`;
  let sayac = 1;
  while (listeler.some(l => l.id === kimlik)) {
    kimlik = `${temel}-${sayac}`;
    sayac += 1;
  }
  return kimlik;
};

// Kayıttan okunan bir izleme listesi nesnesinin geçerli yapıda olup olmadığını denetler.
export const gecerliListe = (liste) =>
  typeof liste?.id === 'string' && liste.id.length > 0
  && typeof liste.ad === 'string' && liste.ad.trim().length >= 1 && liste.ad.trim().length <= EN_FAZLA_AD
  && Array.isArray(liste.semboller) && liste.semboller.length <= EN_FAZLA_SEMBOL
  && liste.semboller.every(s => typeof s === 'string' && s.length > 0);

// Yeni adlandırılmış izleme listesi ekler; kural ihlalinde { hata } döner.
export const listeOlustur = (listeler, ad, zaman = new Date()) => {
  if (listeler.length >= EN_FAZLA_LISTE) {
    return { hata: `En fazla ${EN_FAZLA_LISTE} izleme listesi oluşturulabilir.` };
  }
  const sonuc = adiDenetle(listeler, ad);
  if (sonuc.hata) return sonuc;
  return [...listeler, { id: yeniKimlik(listeler, zaman), ad: sonuc.ad, semboller: [] }];
};

// Var olan bir izleme listesinin adını günceller; kural ihlalinde { hata } döner.
export const listeYenidenAdlandir = (listeler, id, yeniAd) => {
  if (!listeler.some(l => l.id === id)) return { hata: 'İzleme listesi bulunamadı.' };
  const sonuc = adiDenetle(listeler, yeniAd, id);
  if (sonuc.hata) return sonuc;
  return listeler.map(l => (l.id === id ? { ...l, ad: sonuc.ad } : l));
};

// Verilen kimlikteki izleme listesini siler; bulunamazsa { hata } döner.
export const listeSil = (listeler, id) => {
  if (!listeler.some(l => l.id === id)) return { hata: 'İzleme listesi bulunamadı.' };
  return listeler.filter(l => l.id !== id);
};

// Sembol listede varsa çıkarır, yoksa ekler; sınır aşılırsa { hata } döner.
export const sembolDegistir = (listeler, id, sembol) => {
  if (typeof sembol !== 'string' || !sembol.trim()) return { hata: 'Geçerli bir hisse sembolü gerekli.' };
  const hedef = listeler.find(l => l.id === id);
  if (!hedef) return { hata: 'İzleme listesi bulunamadı.' };
  if (hedef.semboller.includes(sembol)) {
    return listeler.map(l => (l.id === id ? { ...l, semboller: l.semboller.filter(s => s !== sembol) } : l));
  }
  if (hedef.semboller.length >= EN_FAZLA_SEMBOL) {
    return { hata: `Bir izleme listesinde en fazla ${EN_FAZLA_SEMBOL} sembol olabilir.` };
  }
  return listeler.map(l => (l.id === id ? { ...l, semboller: [...l.semboller, sembol] } : l));
};
