import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { aktarimIslendiMi, aktarimiKapat, bakiyeYaniti, bankadanYatir, bankayaCek } from './aktarim';
import { bankaKokenleri, bankaYanitiMi, hazirMesaji, istekGecerliMi, yanitMesaji } from './bankaMesaj';
// Bankaya tek yönlü mesaj gönderebilmek için modül düzeyinde köprü içe aktarılır.
import { bankaBagla, bankaBaglantisiKes, bankadanYanit } from './bankaKoprusu';
// Kayıtlar tarayıcıda veya kişisel hesapta tutulur.
import { depo } from './depo';
import { cekilebilirTutar, gecerliNakitKaydi, gecerliPortfoyKaydi, kayitliListeyiOku, tl } from './portfoy';

const NAKIT_ANAHTARI = 'bist_nakit_hareketleri';
const nakitOku = () => kayitliListeyiOku(NAKIT_ANAHTARI, gecerliNakitKaydi);
// Bankanın sorduğu özet.
const ozetOku = () => {
  let sonFiyatlar = {};
  try {
    sonFiyatlar = JSON.parse(depo.getItem('bist_son_fiyatlar')) || {};
  } catch (hata) {
    console.error('Son fiyatlar okunamadı:', hata);
  }
  return bakiyeYaniti(nakitOku(), kayitliListeyiOku('bist_portfoy', gecerliPortfoyKaydi), sonFiyatlar);
};

// Banka penceresinden gelen istekleri yanıtlar, çekimi kullanıcıya onaylatır.
// Para hareketi önce kayıt deposuna yazılır (kişisel hesapta sunucuya da kaydedilir), sonra yanıt gönderilir: banka "işlendi"
// yanıtı aldıysa kayıt kalıcıdır.
// Gömülü açılışta HesapKapisi'ndan gelen banka kökeni köprü için alınır.
export default function BankaBaglantisi({ setNakitHareketleri, bankaKoken = null }) {
  // Onay bekleyen çekim: { aktarim, yanitla }
  const [cekim, setCekim] = useState(null);
  const cekimRef = useRef(null);
  const onayDugmesi = useRef(null);

  const cekimiAyarla = (yeni) => {
    cekimRef.current = yeni;
    setCekim(yeni);
  };

  // flushSync: ekrandaki liste de hemen yenilenir. Yoksa eski listeyle çalışan bir hesap (ör. bölünme düzeltmesi) araya girip
  // gelen parayı silebilirdi.
  // Kişisel hesapta "işlendi" demeden önce sunucunun kaydettiği beklenir. Kaydın sonucu bilinmiyorsa kesin yanıt
  // verilmez (BEKLIYOR): banka parayı iade ederken kayıt sonradan sunucuya ulaşırsa para iki yerde birden olurdu.
  const uygula = async (islem, aktarim) => {
    flushSync(() => {});
    try {
      const { hareketler, durum, neden } = islem(nakitOku(), aktarim);
      if (durum === 'ISLENDI') {
        depo.setItem(NAKIT_ANAHTARI, JSON.stringify(hareketler));
        flushSync(() => setNakitHareketleri(hareketler));
        if (await depo.kaydet() !== 'TAMAM') return { durum: 'BEKLIYOR' };
      }
      return { durum, neden };
    } catch (hata) {
      console.error('Aktarım kaydedilemedi:', hata);
      return { durum: 'ISLENMEDI', neden: 'Aktarım kaydedilemedi.' };
    }
  };

  // Kişisel hesapta yanıt sunucudaki kayda göre verilir. Kayıt zorla yazıldığı için, "işlemedim" dendikten sonra
  // eski bir yazmanın sunucuya ulaşıp parayı eklemesi mümkün değildir.
  // kapat verilirse işlenmemiş aktarım aynı kayıtla kapatılır.
  const aktarimDurumu = async (kimlik, kapat = false) => {
    if (kapat && !depo.kisiselMi()) aktarimiKapat(nakitOku(), kimlik);
    for (let deneme = 0; depo.kisiselMi() && deneme < 3; deneme += 1) {
      if (kapat) aktarimiKapat(nakitOku(), kimlik);
      const sonuc = await depo.kaydet(true);
      if (sonuc === 'TAMAM') break;
      if (sonuc === 'HATA' || deneme === 2) return 'BEKLIYOR';
    }
    return aktarimIslendiMi(nakitOku(), kimlik) ? 'ISLENDI' : 'ISLENMEDI';
  };

  const uygulaRef = useRef(uygula);
  useEffect(() => { uygulaRef.current = uygula; });

  useEffect(() => {
    // Gömülü açıldıysa banka üst penceredir, yeni pencerede açıldıysa açan penceredir. Yanıt, isteğin geldiği adrese
    // gider.
    const kokenler = bankaKokenleri();
    const gomulu = window.parent !== window;
    const acan = gomulu ? window.parent : window.opener;
    if (kokenler.length === 0 || !acan) return;
    // Köprü yalnızca doğrulanmış bir bankaya bağlanır: gömülüyken hesabı açan bankanın kökeni izinliyse
    // hemen, değilse bankadan ilk geçerli istek geldiğinde. Banka olmayan bir pencere terminali açtıysa hiç bağlanmaz.
    if (gomulu && bankaKoken && kokenler.includes(bankaKoken)) bankaBagla(acan, bankaKoken);

    const dinle = (olay) => {
      // Bankanın para talebine verdiği yanıt bekleyen işleve iletilir.
      if (bankaYanitiMi(olay, kokenler, acan)) return bankadanYanit(olay.data);
      if (!istekGecerliMi(olay, kokenler, acan)) return;
      // Geçerli istek geldiğinde köprünün hedef kökeni isteğin geldiği kökenle güncellenir.
      bankaBagla(acan, olay.origin);
      const gonder = (mesaj) => acan.postMessage(mesaj, olay.origin);
      const { tur, kimlik, veri } = olay.data;
      const yanitla = ({ durum, neden }) => gonder(yanitMesaji(kimlik, durum === 'ISLENDI', { durum }, neden));
      const onayBekleyen = cekimRef.current;

      if (tur === 'BAKIYE_SOR') return gonder(yanitMesaji(kimlik, true, ozetOku()));
      if (tur === 'AKTARIM_SOR') {
        if (onayBekleyen?.aktarim.aktarimKimligi === veri.aktarimKimligi) return gonder(yanitMesaji(kimlik, true, { durum: 'BEKLIYOR' }));
        aktarimDurumu(veri.aktarimKimligi, veri.kapat === true).then(durum => gonder(yanitMesaji(kimlik, true, { durum })));
        return;
      }
      if (tur === 'PARA_GONDER') {
        uygulaRef.current(bankadanYatir, veri).then(yanitla);
        return;
      }

      // Hesabı açma isteğiyle HesapKapisi ilgilenir.
      if (tur !== 'PARA_CEK') return;
      // PARA_CEK: yapılamayacak çekim hiç sorulmaz, zaten işlenmiş olan yeniden sorulmaz.
      if (onayBekleyen && onayBekleyen.aktarim.aktarimKimligi !== veri.aktarimKimligi) {
        return yanitla({ durum: 'ISLENMEDI', neden: 'Onay bekleyen başka bir çekim var.' });
      }
      const deneme = bankayaCek(nakitOku(), veri);
      if (deneme.durum === 'ISLENMEDI') return yanitla(deneme);
      if (aktarimIslendiMi(nakitOku(), veri.aktarimKimligi)) {
        aktarimDurumu(veri.aktarimKimligi).then(durum => yanitla({ durum }));
        return;
      }
      cekimiAyarla({ aktarim: veri, yanitla });
      window.focus();
    };

    window.addEventListener('message', dinle);
    // Gömülüyken hazır bilgisini HesapKapisi verir.
    if (!gomulu) acan.postMessage(hazirMesaji(), kokenler[0]);
    // Bileşen kalkarken dinleyiciyle birlikte banka köprüsü de temizlenir.
    return () => {
      window.removeEventListener('message', dinle);
      bankaBaglantisiKes();
    };
  }, [bankaKoken]);

  useEffect(() => { if (cekim) onayDugmesi.current?.focus(); }, [cekim]);

  if (!cekim) return null;

  const sonuclandir = async (onaylandi) => {
    const { aktarim, yanitla } = cekim;
    cekimiAyarla(null);
    yanitla(onaylandi ? await uygula(bankayaCek, aktarim) : { durum: 'ISLENMEDI', neden: 'Çekim onaylanmadı.' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Çekim onayı"
        onKeyDown={(e) => { if (e.key === 'Escape') sonuclandir(false); }}
        className="acilir-gecis w-full max-w-sm bg-yuzey rounded-3xl p-6 space-y-3"
      >
        <h2 className="text-lg font-bold text-murekkep">Bankaya çekim</h2>
        <p className="text-sm text-murekkep-2">
          Banka Simülasyonu hesabınıza <span className="font-bold text-murekkep">{tl(cekim.aktarim.tutarKurus / 100)}</span> çekilsin mi?
        </p>
        <p className="text-xs text-murekkep-3">Çekilebilir nakit: {tl(cekilebilirTutar(nakitOku()))} (satışlar iki iş günü sonra çekilebilir)</p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => sonuclandir(false)}
            className="bg-dolgu hover:bg-dolgu-koyu text-murekkep px-5 py-2.5 rounded-full text-sm font-semibold transition"
          >
            Reddet
          </button>
          <button
            ref={onayDugmesi}
            onClick={() => sonuclandir(true)}
            className="bg-vurgu hover:bg-vurgu-koyu text-white px-5 py-2.5 rounded-full text-sm font-semibold transition"
          >
            Onayla
          </button>
        </div>
      </div>
    </div>
  );
}
