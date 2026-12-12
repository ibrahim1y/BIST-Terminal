// Hedef portföy dağılımı (sepet) ve yeniden dengeleme için saf iş mantığı.
export const EN_FAZLA_HISSE = 20;
// Yeniden dengeleme planında komisyon ve BSMV hesabı için yardımcılar içe aktarılır.
import { alisToplami, enFazlaAlinabilirLot, islemMasrafi } from './komisyon';

const kurusaYuvarla = (tutar) => Math.round(tutar * 100) / 100;
const tutarYaz = (deger) => `${deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`;

// Kayıttan okunan hedef dağılım satırının geçerliliğini denetler.
export const gecerliHedef = (k) =>
  typeof k?.sembol === 'string'
  && k.sembol.trim().length >= 1
  && k.sembol.trim().length <= 12
  && Number.isInteger(k.oran)
  && k.oran >= 1
  && k.oran <= 100;

// Hedef listesindeki tüm hisselerin toplam yüzdesini hesaplar.
export const toplamOran = (liste) =>
  (liste ?? []).reduce((toplam, h) => toplam + (Number.isFinite(h?.oran) ? h.oran : 0), 0);

// Hedef listesine hisse ekler veya mevcut hissenin oranını günceller; kural ihlalinde { hata } döner.
export const hedefEkle = (liste, sembol, oran) => {
  const mevcutListe = Array.isArray(liste) ? liste : [];
  if (typeof sembol !== 'string') {
    return { hata: 'Hisse sembolü geçersiz.' };
  }
  const temizSembol = sembol.trim().toUpperCase();
  if (temizSembol.length === 0 || temizSembol.length > 12) {
    return { hata: 'Hisse sembolü 1 ile 12 karakter arasında olmalıdır.' };
  }
  if (!Number.isInteger(oran) || oran < 1 || oran > 100) {
    return { hata: 'Hedef oran 1 ile 100 arasında bir tam sayı olmalıdır.' };
  }

  const varMi = mevcutListe.some(h => h.sembol === temizSembol);
  if (!varMi && mevcutListe.length >= EN_FAZLA_HISSE) {
    return { hata: `Hedef dağılıma en fazla ${EN_FAZLA_HISSE} hisse eklenebilir.` };
  }

  const digerToplam = mevcutListe.reduce(
    (toplam, h) => (h.sembol === temizSembol ? toplam : toplam + h.oran),
    0,
  );
  if (digerToplam + oran > 100) {
    return { hata: 'Hedef oranların toplamı %100\'ü aşamaz.' };
  }

  const yeniListe = varMi
    ? mevcutListe.map(h => (h.sembol === temizSembol ? { ...h, oran } : h))
    : [...mevcutListe, { sembol: temizSembol, oran }];
  return { liste: yeniListe };
};

// Belirtilen sembolü hedef dağılım listesinden çıkarır.
export const hedefSil = (liste, sembol) => {
  const temizSembol = typeof sembol === 'string' ? sembol.trim().toUpperCase() : '';
  return (liste ?? []).filter(h => h.sembol !== temizSembol);
};

// Portföyün ve nakdin güncel toplam değerini ve yüzdesel dağılımını hesaplar.
export const mevcutDagilim = (portfoy, fiyatlar, nakit) => {
  const guvenliNakit = Number.isFinite(nakit) && nakit > 0 ? nakit : 0;
  const degerler = (portfoy ?? []).map(item => {
    const canliFiyat = fiyatlar?.[item.sembol];
    const fiyat = Number.isFinite(canliFiyat) && canliFiyat > 0
      ? canliFiyat
      : (Number.isFinite(item.fiyat) && item.fiyat > 0 ? item.fiyat : 0);
    const lot = Number.isFinite(item.lot) && item.lot > 0 ? item.lot : 0;
    return {
      sembol: item.sembol,
      deger: kurusaYuvarla(fiyat * lot),
    };
  });

  const hisseToplam = degerler.reduce((toplam, s) => toplam + s.deger, 0);
  const toplam = kurusaYuvarla(hisseToplam + guvenliNakit);
  const satirlar = degerler.map(({ sembol, deger }) => ({
    sembol,
    deger,
    oran: toplam > 0 ? (deger / toplam) * 100 : 0,
  }));
  const nakitOran = toplam > 0 ? (guvenliNakit / toplam) * 100 : 0;

  return { toplam, satirlar, nakitOran };
};

// Hedef dağılıma ulaşmak için satış ve alım işlemlerini planlar.
// İsteğe bağlı masrafOnbinde parametresi varsayılan 0 ile eklendi.
export const dengelemePlani = (hedefler, portfoy, fiyatlar, nakit, { esikYuzde = 1, masrafOnbinde = 0 } = {}) => {
  const guvenliNakit = Number.isFinite(nakit) && nakit > 0 ? nakit : 0;
  const hedefListesi = Array.isArray(hedefler) ? hedefler : [];
  const portfoyListesi = Array.isArray(portfoy) ? portfoy : [];

  if (hedefListesi.length === 0) {
    return { islemler: [], eksikFiyat: [], kalanNakit: kurusaYuvarla(guvenliNakit) };
  }

  const portfoyHaritasi = new Map(portfoyListesi.map(p => [p.sembol, p]));
  const hedefHaritasi = new Map(hedefListesi.map(h => [h.sembol, h.oran]));

  // Fiyatı bilinmeyen portföy hisseleri son bilinen fiyatlarıyla toplam değere katılır.
  const hisseToplam = portfoyListesi.reduce((toplam, item) => {
    const canliFiyat = fiyatlar?.[item.sembol];
    const fiyat = Number.isFinite(canliFiyat) && canliFiyat > 0
      ? canliFiyat
      : (Number.isFinite(item.fiyat) && item.fiyat > 0 ? item.fiyat : 0);
    const lot = Number.isFinite(item.lot) && item.lot > 0 ? item.lot : 0;
    return toplam + fiyat * lot;
  }, 0);
  const toplam = kurusaYuvarla(hisseToplam + guvenliNakit);

  if (toplam <= 0) {
    return { islemler: [], eksikFiyat: [], kalanNakit: kurusaYuvarla(guvenliNakit) };
  }

  const tumSemboller = [...new Set([...hedefListesi.map(h => h.sembol), ...portfoyListesi.map(p => p.sembol)])];
  const esikTutar = (toplam * esikYuzde) / 100;
  const eksikFiyat = [];
  const satislar = [];
  const alimAdaylari = [];

  for (const sembol of tumSemboller) {
    const canliFiyat = fiyatlar?.[sembol];
    if (!Number.isFinite(canliFiyat) || canliFiyat <= 0) {
      eksikFiyat.push(sembol);
      continue;
    }

    const hedefOran = hedefHaritasi.get(sembol) ?? 0;
    const eldekiLot = portfoyHaritasi.get(sembol)?.lot ?? 0;
    const mevcutDeger = eldekiLot * canliFiyat;
    const hedefDeger = (toplam * hedefOran) / 100;
    const fark = hedefDeger - mevcutDeger;

    if (Math.abs(fark) < esikTutar) continue;

    if (fark < 0) {
      const satilacakLot = Math.min(eldekiLot, Math.floor((Math.abs(fark) / canliFiyat) + 1e-9));
      if (satilacakLot > 0) {
        satislar.push({
          tip: 'SAT',
          sembol,
          lot: satilacakLot,
          fiyat: canliFiyat,
          tutar: kurusaYuvarla(satilacakLot * canliFiyat),
        });
      }
    } else {
      const istenenLot = Math.floor((fark / canliFiyat) + 1e-9);
      if (istenenLot > 0) {
        alimAdaylari.push({ sembol, lot: istenenLot, fiyat: canliFiyat, acik: fark });
      }
    }
  }

  // Önce satış gelirleri nakde eklenir, sonra en büyük açıktan başlayarak alımlar yapılır.
  // Satış gelirlerinden işlem masrafı düşülür, alımlarda nakit sınırı masraf dahil hesaplanır.
  let kullanilabilirNakit = kurusaYuvarla(
    guvenliNakit + satislar.reduce((toplamTutar, s) => toplamTutar + s.tutar - islemMasrafi(s.tutar, masrafOnbinde).toplam, 0),
  );
  const alimlar = [];
  alimAdaylari.sort((a, b) => b.acik - a.acik);

  for (const aday of alimAdaylari) {
    const enFazlaAlinabilir = enFazlaAlinabilirLot(kullanilabilirNakit, aday.fiyat, masrafOnbinde);
    const alinacakLot = Math.min(aday.lot, enFazlaAlinabilir);
    if (alinacakLot > 0) {
      const tutar = kurusaYuvarla(alinacakLot * aday.fiyat);
      alimlar.push({
        tip: 'AL',
        sembol: aday.sembol,
        lot: alinacakLot,
        fiyat: aday.fiyat,
        tutar,
      });
      kullanilabilirNakit = kurusaYuvarla(kullanilabilirNakit - alisToplami(tutar, masrafOnbinde));
    }
  }

  return {
    islemler: [...satislar, ...alimlar],
    eksikFiyat,
    kalanNakit: kurusaYuvarla(kullanilabilirNakit),
  };
};

// Yeniden dengeleme planı için onay penceresinde gösterilecek kısa özeti üretir.
export const planOzeti = (plan) => {
  const islemler = plan?.islemler ?? [];
  if (islemler.length === 0) return 'Yapılacak işlem yok.';

  const satislar = islemler.filter(i => i.tip === 'SAT');
  const alimlar = islemler.filter(i => i.tip === 'AL');
  const satisToplam = kurusaYuvarla(satislar.reduce((t, i) => t + i.tutar, 0));
  const alimToplam = kurusaYuvarla(alimlar.reduce((t, i) => t + i.tutar, 0));

  const adetler = [];
  const tutarlar = [];
  if (satislar.length > 0) {
    adetler.push(`${satislar.length} satış`);
    tutarlar.push(`Satış ${tutarYaz(satisToplam)}`);
  }
  if (alimlar.length > 0) {
    adetler.push(`${alimlar.length} alım`);
    tutarlar.push(`${satislar.length > 0 ? 'alım' : 'Alım'} ${tutarYaz(alimToplam)}`);
  }

  return `${adetler.join(', ')}. ${tutarlar.join(', ')}.`;
};
