// Fiyat alarmı. Kullanıcı bir hisse için hedef fiyat girer; fiyat hedefe ulaşınca uygulama içi bildirim
// gösterilir ve alarm silinir. Yön, alarm kurulurken güncel fiyata göre belirlenir: hedef güncel fiyatın üstündeyse
// fiyat hedefe çıkınca, altındaysa hedefe inince çalışır.
export const EN_FAZLA_ALARM = 50;

export const gecerliAlarm = a =>
  typeof a?.id === 'string' && typeof a.sembol === 'string' && Number.isFinite(a.hedef) && a.hedef > 0 && (a.yon === 'UST' || a.yon === 'ALT');

// Yeni alarmı döner; kurulamıyorsa nedenini { hata } olarak döner.
export const alarmOlustur = (alarmlar, sembol, hedef, guncelFiyat, zaman = new Date()) => {
  if (!Number.isFinite(hedef) || hedef <= 0) return { hata: 'Hedef fiyat pozitif bir sayı olmalıdır.' };
  if (!Number.isFinite(guncelFiyat)) return { hata: 'Güncel fiyat alınamadı, biraz sonra tekrar deneyin.' };
  if (hedef === guncelFiyat) return { hata: 'Hedef fiyat güncel fiyattan farklı olmalıdır.' };
  if (alarmlar.length >= EN_FAZLA_ALARM) return { hata: `En fazla ${EN_FAZLA_ALARM} alarm kurulabilir.` };
  if (alarmlar.some(a => a.sembol === sembol && a.hedef === hedef)) return { hata: 'Bu hisse için aynı fiyata alarm zaten var.' };
  return { alarm: { id: `${zaman.getTime()}-${sembol}-${hedef}`, sembol, hedef, yon: hedef > guncelFiyat ? 'UST' : 'ALT', olusturma: zaman.getTime() } };
};

// Fiyatı hedefe ulaşan alarmlar. Fiyatı bilinmeyen hissenin alarmı bekler.
export const tetiklenenAlarmlar = (alarmlar, fiyatlar) =>
  alarmlar.filter(a => {
    const fiyat = fiyatlar[a.sembol];
    if (!Number.isFinite(fiyat)) return false;
    return a.yon === 'UST' ? fiyat >= a.hedef : fiyat <= a.hedef;
  });

export const alarmMesaji = (a, fiyat) =>
  `${a.sembol} ${a.yon === 'UST' ? 'yükseldi' : 'düştü'}: ${fiyat.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺ ` +
  `(hedef ${a.hedef.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺)`;
