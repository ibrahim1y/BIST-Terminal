// Banka penceresine modül düzeyinde tek yönlü mesaj göndermek için köprü.
let baglanti = null;
// Yanıt beklenen mesajların kimliği ve yanıt gelince çağrılacak fonksiyon.
const yanitBekleyenler = new Map();

// Aktif banka penceresini ve izinli kökenini köprüye kaydeder.
export const bankaBagla = (pencere, koken) => {
  if (!pencere || typeof pencere.postMessage !== 'function' || typeof koken !== 'string' || !koken) {
    baglanti = null;
    return;
  }
  baglanti = { pencere, koken };
};

// Banka bağlantısı kapandığında köprü kaydını temizler.
export const bankaBaglantisiKes = () => {
  baglanti = null;
  // Bağlantı kapanınca bekleyen yanıtlar da unutulur; hesap değişince eski hesabın işlevi çağrılmaz.
  yanitBekleyenler.clear();
};

// Terminal şu an açık bir banka penceresine bağlı mı döner.
export const bankayaBagliMi = () => baglanti !== null && !baglanti.pencere.closed;

// Banka bağlıysa verilen mesajı kayıtlı kökene gönderir; bağlı değilse hiçbir şey yapmaz.
// yanitGelince verilirse bankanın aynı kimlikle döndüğü yanıt bu fonksiyona iletilir.
export const bankayaGonder = (mesaj, yanitGelince) => {
  if (!bankayaBagliMi()) return false;
  try {
    baglanti.pencere.postMessage(mesaj, baglanti.koken);
    if (yanitGelince) yanitBekleyenler.set(mesaj.kimlik, yanitGelince);
    return true;
  } catch (hata) {
    console.error('Bankaya mesaj gönderilemedi:', hata);
    return false;
  }
};

// Bankadan gelen doğrulanmış yanıtı bekleyen işleve bir kez iletir; beklenmeyen yanıt yok sayılır.
export const bankadanYanit = (yanit) => {
  const islev = yanitBekleyenler.get(yanit.kimlik);
  if (!islev) return;
  yanitBekleyenler.delete(yanit.kimlik);
  islev(yanit);
};
