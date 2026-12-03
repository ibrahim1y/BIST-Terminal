import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import App from './App';
import { bankaKokenleri, hazirMesaji, istekGecerliMi, yanitMesaji } from './bankaMesaj';
import { depoSec, sunucuDeposu } from './depo';
import Diyalog from './Diyalog';
import { temaSec } from './tema';

const BOS_ANLIK = { durum: 'HAZIR', nesil: 0, kayipVar: false };
const bosAbonelik = () => () => {};
const bosAnlik = () => BOS_ANLIK;

// Terminal bankanın içinde gömülü açıldığında kişisel hesap açılmadan arayüz gösterilmez.
// Sıra: terminal HAZIR der, banka HESAP_AC ile müşterinin yatırım anahtarını verir, hesap sunucudan yüklenir, arayüz kurulur
// ve bankaya yanıt verilir. Hesap yüklenemezse boş bir portföy gösterilmez; yeniden denemeyi banka başlatır.
export default function HesapKapisi() {
  // { kimlik, deposu, ad, yanitla }
  const [hesap, setHesap] = useState(null);
  const [mesaj, setMesaj] = useState('Bankadan hesap bilgisi bekleniyor...');
  const acikRef = useRef(null);
  const anlik = useSyncExternalStore(hesap?.deposu.abone ?? bosAbonelik, hesap?.deposu.anlik ?? bosAnlik);

  useEffect(() => {
    const kokenler = bankaKokenleri();
    let sonIstek = null;

    const ac = async (olay) => {
      const { kimlik, veri } = olay.data;
      const { yatirimAnahtari, ad } = veri;
      const yanitla = (basarili, hata) => window.parent.postMessage(yanitMesaji(kimlik, basarili, {}, hata), olay.origin);
      if (typeof yatirimAnahtari !== 'string' || !/^[0-9a-f]{64}$/.test(yatirimAnahtari)) return yanitla(false, 'Yatırım anahtarı geçersiz.');
      sonIstek = kimlik;
      if (acikRef.current?.anahtar === yatirimAnahtari) return yanitla(true);

      setMesaj('Hesap yükleniyor...');
      // Önceki müşterinin bekleyen kaydı yeni hesap açılmadan tamamlanır.
      // Ekranı da hemen kapanır; yeni hesap açılamazsa başkasının portföyü görünür ve kullanılabilir kalmamalı.
      const onceki = acikRef.current;
      acikRef.current = null;
      setHesap(null);
      await onceki?.deposu.kaydet();
      const deposu = sunucuDeposu(yatirimAnahtari);
      try {
        await deposu.yukle();
      } catch (hata) {
        console.error('Hesap yüklenemedi:', hata);
        if (sonIstek === kimlik) setMesaj(`Hesap açılamadı. ${hata.message}`);
        return yanitla(false, hata.message);
      }
      // Bu arada başka bir hesap istendiyse bu sonuç kullanılmaz.
      if (sonIstek !== kimlik) return yanitla(false, 'Başka bir hesap açıldı.');
      depoSec(deposu);
      acikRef.current = { anahtar: yatirimAnahtari, deposu };
      // Hesap açan banka kökeni, gömülü modda köprünün doğru hedefe bağlanması için saklanır.
      setHesap({ kimlik, deposu, ad: typeof ad === 'string' ? ad.slice(0, 80) : '', koken: olay.origin, yanitla });
    };

    const dinle = (olay) => {
      if (!istekGecerliMi(olay, kokenler, window.parent)) return;
      // Terminal bankayla aynı temada görünür.
      if (olay.data.tur === 'TEMA') temaSec(olay.data.veri.tema);
      if (olay.data.tur === 'HESAP_AC') ac(olay);
    };
    window.addEventListener('message', dinle);
    // Bu mesajda gizli bilgi yoktur. Hangi banka adresinin gömdüğü bilinmediği için hedef belirtilmez.
    window.parent.postMessage(hazirMesaji(), '*');
    return () => window.removeEventListener('message', dinle);
  }, []);

  // Arayüz kurulduktan sonra yanıt verilir; banka yanıtı alınca para mesajlarını dinleyen taraf hazırdır.
  useEffect(() => { hesap?.yanitla(true); }, [hesap]);

  // Pencereye dönülünce başka yerdeki değişiklikler alınır, sayfa kapanırken bekleyen kayıt gönderilir.
  useEffect(() => {
    if (!hesap) return;
    const { deposu } = hesap;
    const donuldu = () => { if (document.visibilityState === 'visible') deposu.esitle(); };
    const kapaniyor = () => { deposu.kaydet(); };
    window.addEventListener('focus', donuldu);
    document.addEventListener('visibilitychange', donuldu);
    window.addEventListener('pagehide', kapaniyor);
    return () => {
      window.removeEventListener('focus', donuldu);
      document.removeEventListener('visibilitychange', donuldu);
      window.removeEventListener('pagehide', kapaniyor);
    };
  }, [hesap]);

  if (!hesap) {
    return (
      <div className="min-h-screen bg-zemin text-murekkep-2 flex items-center justify-center p-6 text-center text-sm" role="status">
        {mesaj}
      </div>
    );
  }
  return (
    <>
      {anlik.kayipVar && (
        <div role="alert" className="bg-uyari/10 border-b border-uyari/40 text-uyari text-sm px-4 py-2 flex flex-wrap gap-3 items-center">
          Hesabınız başka bir pencerede değişti. Güncel hali yüklendi; buradaki son işleminiz kaydedilmediyse yeniden yapın.
          <button onClick={hesap.deposu.kaybiGordum} className="underline">Tamam</button>
        </div>
      )}
      {anlik.durum === 'KAYDEDILEMEDI' && (
        <div role="alert" className="bg-azalis/10 border-b border-azalis/40 text-azalis text-sm px-4 py-2">
          Değişiklikler kaydedilemedi, yeniden deneniyor. Bu yazı kaybolmadan sayfayı kapatmayın.
        </div>
      )}
      {/* Gömülü modda banka kökeni App üzerinden BankaBaglantisi'na aktarılır. */}
      <App key={`${hesap.kimlik}-${anlik.nesil}`} hesapAdi={hesap.ad} bankaKoken={hesap.koken} />
      <Diyalog />
    </>
  );
}
