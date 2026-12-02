import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { aktarimIslendiMi, bakiyeYaniti, bankadanYatir, bankayaCek } from './aktarim';
import { bankaKokeni, hazirMesaji, istekGecerliMi, yanitMesaji } from './bankaMesaj';
import { cekilebilirTutar, gecerliNakitKaydi, gecerliPortfoyKaydi, kayitliListeyiOku, tl } from './portfoy';

const NAKIT_ANAHTARI = 'bist_nakit_hareketleri';
const nakitOku = () => kayitliListeyiOku(NAKIT_ANAHTARI, gecerliNakitKaydi);
// Bankanın sorduğu özet.
const ozetOku = () => {
  let sonFiyatlar = {};
  try {
    sonFiyatlar = JSON.parse(localStorage.getItem('bist_son_fiyatlar')) || {};
  } catch (hata) {
    console.error('Son fiyatlar okunamadı:', hata);
  }
  return bakiyeYaniti(nakitOku(), kayitliListeyiOku('bist_portfoy', gecerliPortfoyKaydi), sonFiyatlar);
};

// Banka penceresinden gelen istekleri yanıtlar, çekimi kullanıcıya onaylatır.
// Para hareketi önce localStorage'a yazılır, sonra yanıt gönderilir: banka "işlendi" yanıtı aldıysa kayıt kalıcıdır.
export default function BankaBaglantisi({ setNakitHareketleri }) {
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
  const uygula = (islem, aktarim) => {
    flushSync(() => {});
    try {
      const { hareketler, durum, neden } = islem(nakitOku(), aktarim);
      if (durum === 'ISLENDI') {
        localStorage.setItem(NAKIT_ANAHTARI, JSON.stringify(hareketler));
        flushSync(() => setNakitHareketleri(hareketler));
      }
      return { durum, neden };
    } catch (hata) {
      console.error('Aktarım kaydedilemedi:', hata);
      return { durum: 'ISLENMEDI', neden: 'Aktarım kaydedilemedi.' };
    }
  };

  const uygulaRef = useRef(uygula);
  useEffect(() => { uygulaRef.current = uygula; });

  useEffect(() => {
    const koken = bankaKokeni();
    const acan = window.opener;
    if (!koken || !acan) return;
    const gonder = (mesaj) => acan.postMessage(mesaj, koken);

    const dinle = (olay) => {
      if (!istekGecerliMi(olay, koken, acan)) return;
      const { tur, kimlik, veri } = olay.data;
      const yanitla = ({ durum, neden }) => gonder(yanitMesaji(kimlik, durum === 'ISLENDI', { durum }, neden));
      const onayBekleyen = cekimRef.current;

      if (tur === 'BAKIYE_SOR') return gonder(yanitMesaji(kimlik, true, ozetOku()));
      if (tur === 'AKTARIM_SOR') {
        const durum = onayBekleyen?.aktarim.aktarimKimligi === veri.aktarimKimligi ? 'BEKLIYOR'
          : aktarimIslendiMi(nakitOku(), veri.aktarimKimligi) ? 'ISLENDI' : 'ISLENMEDI';
        return gonder(yanitMesaji(kimlik, true, { durum }));
      }
      if (tur === 'PARA_GONDER') return yanitla(uygulaRef.current(bankadanYatir, veri));

      // PARA_CEK: yapılamayacak çekim hiç sorulmaz, zaten işlenmiş olan yeniden sorulmaz.
      if (onayBekleyen && onayBekleyen.aktarim.aktarimKimligi !== veri.aktarimKimligi) {
        return yanitla({ durum: 'ISLENMEDI', neden: 'Onay bekleyen başka bir çekim var.' });
      }
      const deneme = bankayaCek(nakitOku(), veri);
      if (deneme.durum === 'ISLENMEDI' || aktarimIslendiMi(nakitOku(), veri.aktarimKimligi)) return yanitla(deneme);
      cekimiAyarla({ aktarim: veri, yanitla });
      window.focus();
    };

    window.addEventListener('message', dinle);
    gonder(hazirMesaji());
    return () => window.removeEventListener('message', dinle);
  }, []);

  useEffect(() => { if (cekim) onayDugmesi.current?.focus(); }, [cekim]);

  if (!cekim) return null;

  const sonuclandir = (onaylandi) => {
    const { aktarim, yanitla } = cekim;
    cekimiAyarla(null);
    yanitla(onaylandi ? uygula(bankayaCek, aktarim) : { durum: 'ISLENMEDI', neden: 'Çekim onaylanmadı.' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Çekim onayı"
        onKeyDown={(e) => { if (e.key === 'Escape') sonuclandir(false); }}
        className="acilir-gecis w-full max-w-sm bg-black border border-white rounded-xl p-5 space-y-3"
      >
        <h2 className="text-lg font-bold text-white">Bankaya çekim</h2>
        <p className="text-sm text-slate-300">
          Banka Simülasyonu hesabınıza <span className="font-bold text-white">{tl(cekim.aktarim.tutarKurus / 100)}</span> çekilsin mi?
        </p>
        <p className="text-xs text-slate-500">Çekilebilir nakit: {tl(cekilebilirTutar(nakitOku()))} (satışlar iki iş günü sonra çekilebilir)</p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => sonuclandir(false)}
            className="border border-white hover:bg-white/10 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
          >
            Reddet
          </button>
          <button
            ref={onayDugmesi}
            onClick={() => sonuclandir(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
          >
            Onayla
          </button>
        </div>
      </div>
    </div>
  );
}
