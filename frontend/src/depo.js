// Kayıtların nerede tutulduğunu belirleyen katman.
//
// - Terminal tek başına açıldığında kayıtlar eskisi gibi tarayıcının localStorage alanındadır.
// - Kişisel hesapla açıldığında kayıtlar sunucudan yüklenir, bellekte tutulur ve her değişiklikte sunucuya kaydedilir.
//   Gömülü sayfaların localStorage alanı tarayıcı tarafından ayrıldığı veya engellendiği için burada hiç kullanılmaz.
let secili = null;

export const depoSec = (yeni) => { secili = yeni; };

export const depo = {
  getItem: (ad) => (secili ?? localStorage).getItem(ad),
  setItem: (ad, deger) => (secili ?? localStorage).setItem(ad, deger),
  kisiselMi: () => secili !== null,
  // Bekleyen değişiklikler kalıcı olunca TAMAM döner. Tarayıcı kaydı zaten anında kalıcıdır.
  kaydet: (zorla = false) => (secili ? secili.kaydet(zorla) : Promise.resolve('TAMAM')),
  // Düzenli yatırımın bu ayki işini (ALIM veya TALEP) üstlenir. Tarayıcı kaydında tek sekme kilidi
  // yeterlidir, hep true döner. Kişisel hesapta sunucuya sorulur: true üstlenildi, false başka sekme yaptı,
  // null sunucuya ulaşılamadı (iş sonraki denemeye kalır).
  donemAl: (talimat, donem, tur) => (secili ? secili.donemAl(talimat, donem, tur) : Promise.resolve(true)),
};

// Sunucuda saklanan alanlar ve tarayıcıdaki adları. Son fiyatlar piyasadan yenilendiği için sunucuya gönderilmez.
const ALANLAR = {
  portfoy: 'bist_portfoy',
  islemGecmisi: 'bist_islem_gecmisi',
  nakitHareketleri: 'bist_nakit_hareketleri',
  favoriler: 'bist_favoriler',
  bolunmeler: 'bist_bolunmeler',
  islenenAktarimlar: 'bist_islenen_aktarimlar',
  fiyatAlarmlari: 'bist_fiyat_alarmlari',
  // Adlandırılmış izleme listeleri hesap kaydında ayrı alanda saklanır.
  izlemeListeleri: 'bist_izleme_listeleri',
  // Düzenli yatırım talimatları hesap kaydında ayrı alanda saklanır.
  duzenliYatirimlar: 'bist_duzenli_yatirimlar',
  // Bekleyen limit ve stop emirleri hesap kaydında ayrı alanda saklanır.
  emirler: 'bist_emirler',
  // Hedef dağılım (sepet) hesap kaydında ayrı alanda saklanır.
  hedefDagilim: 'bist_hedef_dagilim',
  // Komisyon oranı gibi işlem ayarları.
  islemAyarlari: 'bist_islem_ayarlari',
  // İşlenmiş temettü olayları.
  temettuler: 'bist_temettuler',
};
const SUNUCU_ADLARI = new Set(Object.values(ALANLAR));
// Tarayıcı, sayfa kapanırken süren istekleri ancak bu boyuta kadar tamamlar.
const KAPANIRKEN_SINIR = 60_000;

// Sunucudaki kişisel hesap. Kayıt sürümlüdür: hesap başka bir yerde değiştiyse sunucu yazmayı reddeder, buradaki kaydedilmemiş
// değişiklik bırakılır ve güncel kayıt yüklenir (nesil artar, arayüz baştan kurulur).
// Durumlar: HAZIR, KAYDEDILIYOR, KAYDEDILEMEDI (yeniden denenir).
export const sunucuDeposu = (anahtar, { getir = (...p) => fetch(...p), gecikme = 250, tekrar = 10_000, sure = 12_000 } = {}) => {
  const kayitlar = new Map();
  const dinleyiciler = new Set();
  let surum = 0;
  let degisti = false;
  let zamanlayici = null;
  // Yanıtı alınamamış yazmalar. Herhangi biri sunucuya ulaşmış olabilir, o yüzden hepsi hatırlanır.
  const belirsizler = new Set();
  let sira = Promise.resolve();
  let anlik = { durum: 'HAZIR', nesil: 0, kayipVar: false };

  const bildir = (degisen) => {
    anlik = { ...anlik, ...degisen };
    dinleyiciler.forEach(d => d());
  };
  const goruntu = () => Object.fromEntries(Object.entries(ALANLAR).map(([alan, ad]) => [alan, JSON.parse(kayitlar.get(ad))]));
  const doldur = (veri) => {
    for (const [alan, ad] of Object.entries(ALANLAR)) kayitlar.set(ad, JSON.stringify(Array.isArray(veri?.[alan]) ? veri[alan] : []));
  };
  doldur(null);

  const istek = async (yontem, govde) => {
    const metin = govde && JSON.stringify(govde);
    const yanit = await getir('/api/hesap', {
      method: yontem,
      headers: { 'X-Yatirim-Anahtari': anahtar, ...(metin && { 'Content-Type': 'application/json' }) },
      body: metin,
      cache: 'no-store',
      // Sınır bayttır; Türkçe harfler birden fazla bayt tutar.
      keepalive: Boolean(metin) && new TextEncoder().encode(metin).length < KAPANIRKEN_SINIR,
      signal: AbortSignal.timeout(sure),
    });
    if (!yanit.ok && yanit.status !== 409) {
      // Sunucunun açıklaması varsa kullanıcıya o gösterilir.
      const detay = (await yanit.json().catch(() => null))?.detail;
      throw new Error(typeof detay === 'string' ? detay : `HTTP ${yanit.status}`);
    }
    return { durum: yanit.status, ...(await yanit.json()) };
  };

  const benimse = (yanit, kayipVar) => {
    surum = yanit.surum;
    degisti = false;
    belirsizler.clear();
    doldur(yanit.veri);
    bildir({ durum: 'HAZIR', nesil: anlik.nesil + 1, kayipVar });
  };

  const zamanla = (ms) => {
    clearTimeout(zamanlayici);
    zamanlayici = setTimeout(() => siraya(() => yaz(false)), ms);
  };

  // İşler birbirini beklesin diye sıraya konur; aynı anda iki yazma sürmez.
  const siraya = (is) => {
    const sonuc = sira.then(is);
    sira = sonuc.catch(() => {});
    return sonuc;
  };

  const yaz = async (zorla) => {
    if (!degisti && !zorla) return 'TAMAM';
    clearTimeout(zamanlayici);
    degisti = false;
    const veri = goruntu();
    const metin = JSON.stringify(veri);
    belirsizler.add(metin);
    bildir({ durum: 'KAYDEDILIYOR' });
    let yanit;
    try {
      yanit = await istek('PUT', { surum, veri });
    } catch (hata) {
      console.error('Hesap kaydedilemedi:', hata);
      degisti = true;
      bildir({ durum: 'KAYDEDILEMEDI' });
      zamanla(tekrar);
      return 'HATA';
    }
    if (yanit.durum === 409) {
      const sunucudaki = JSON.stringify(yanit.veri);
      // Sunucudaki kayıt bizim yazdığımızsa çakışma yoktur, yalnızca önceki yanıt yolda kaybolmuştur.
      if (sunucudaki !== metin && belirsizler.has(sunucudaki)) {
        surum = yanit.surum;
        degisti = true;
        return yaz(zorla);
      }
      if (sunucudaki !== metin) {
        benimse(yanit, true);
        return 'CAKISMA';
      }
    }
    surum = yanit.surum;
    belirsizler.clear();
    bildir({ durum: degisti ? 'KAYDEDILIYOR' : 'HAZIR' });
    if (degisti) zamanla(gecikme);
    return 'TAMAM';
  };

  return {
    getItem: (ad) => kayitlar.get(ad) ?? null,
    setItem: (ad, deger) => {
      if (kayitlar.get(ad) === deger) return;
      kayitlar.set(ad, deger);
      if (!SUNUCU_ADLARI.has(ad)) return;
      degisti = true;
      zamanla(gecikme);
    },
    yukle: () => siraya(async () => {
      const yanit = await istek('GET');
      surum = yanit.surum;
      doldur(yanit.veri);
    }),
    // zorla: değişiklik yoksa da yazar. Sürüm arttığı için daha önce yola çıkmış eski bir yazma artık geçersiz kalır.
    // Sırada beklerken hesap yeniden yüklendiyse buradaki değişiklik silinmiştir; "kaydedildi" denmez.
    kaydet: (zorla = false) => {
      const { nesil } = anlik;
      return siraya(() => (!zorla && anlik.nesil !== nesil ? 'CAKISMA' : yaz(zorla)));
    },
    // Pencereye dönülünce başka yerde yapılan değişiklikler alınır. Burada kaydedilmemiş değişiklik varsa dokunulmaz.
    esitle: () => siraya(async () => {
      if (degisti || belirsizler.size > 0) return;
      const yanit = await istek('GET');
      if (!degisti && yanit.surum !== surum) benimse(yanit, false);
    }).catch(hata => console.error('Hesap eşitlenemedi:', hata)),
    abone: (dinleyici) => {
      dinleyiciler.add(dinleyici);
      return () => dinleyiciler.delete(dinleyici);
    },
    anlik: () => anlik,
    kaybiGordum: () => bildir({ kayipVar: false }),
    // Talimat dönemini sunucuda üstlenir.
    donemAl: async (talimat, donem, tur) => {
      try {
        const yanit = await getir('/api/hesap/donem', {
          method: 'POST',
          headers: { 'X-Yatirim-Anahtari': anahtar, 'Content-Type': 'application/json' },
          body: JSON.stringify({ talimat, donem, tur }),
          cache: 'no-store',
          signal: AbortSignal.timeout(sure),
        });
        if (!yanit.ok) return null;
        const { alindi } = await yanit.json();
        return typeof alindi === 'boolean' ? alindi : null;
      } catch {
        return null;
      }
    },
  };
};
