// React kütüphanesini içe aktarma
import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react'
import { createChart } from 'lightweight-charts'; 
//Al/sat ve kâr/zarar hesapları portfoy.js dosyasından gelir.
import {
  alimUygula,
  // Yeni portföy analizi yardımcıları.
  analiziCanlandir,
  analizIslemleri,
  seriyiDonemeGoreKes,
  // Kapalı günler grafikten çıkarılır.
  kapaliGunleriCikar,
  bakiyeHesapla,
  cekilebilirTutar,
  // Kâr/Zarar grafiğini üst şeritle aynı döneme bağlar.
  donemKarSerisi,
  donemBasinaKadarDoldur,
  // Endeksten çıkan portföy hisselerini bulmak için.
  endeksDisiSemboller,
  // Bölünme ve bedelsiz sermaye artırımlarını işlemek için.
  bolunmeleriUygula,
  // Tanıtım için örnek portföy.
  demoPortfoyuOlustur,
  demoSembolleri,
  // Seçili hissenin dönem değişimi.
  donemDegisimi,
  // Yeni sayfa düzeninin yardımcıları.
  enFazlaLot,
  isaretliTl,
  isaretliYuzde,
  karRengi,
  tl,
  gecerliIslemKaydi,
  gecerliNakitKaydi,
  gecerliPortfoyKaydi,
  gerceklesenKarZarar,
  grafikSembolleri,
  islemKaydi,
  kaydiOlmayanHisseler,
  karZararHesapla,
  kayitliListeyiOku,
  lotMiktariniCoz,
  nakitHareketi,
  portfoyOzeti,
  satimUygula,
  sonFiyatBul,
  yeterliBakiyeVarMi,
} from './portfoy';
// Pasta grafiği büyük bir grafik kütüphanesi kullandığı için ayrı parça olarak, portföyde hisse varken yüklenir.
const PortfoyDagilimi = lazy(() => import('./PortfoyDagilimi'));
// Piyasa sayfasının yeni bileşenleri ve teknik göstergeler.
import GostergeSeridi from './GostergeSeridi';
// Banka aktarımları.
import { aktarimKimlikleriniSakla } from './aktarim';
import BankaBaglantisi from './BankaBaglantisi';
// Bankaya fiyat alarmı bildirimi ve para talebi göndermek için mesaj üreticileri ve köprü içe aktarılır.
import { bankaKokeni, bildirimMesaji, paraTalebiMesaji } from './bankaMesaj';
import { bankayaBagliMi, bankayaGonder } from './bankaKoprusu';
// Kayıtlar tarayıcıda veya kişisel hesapta tutulur.
import { depo } from './depo';
// Gömülü sayfada alert ve confirm çalışmadığı için uygulama içi pencereler kullanılır.
import { bildir, onayla } from './bildirim';
import { alarmMesaji, alarmOlustur, gecerliAlarm, tetiklenenAlarmlar } from './alarm';
import FiyatAlarmi from './FiyatAlarmi';
// Bekleyen limit ve stop emirleri mantığı ve panel bileşeni içe aktarılır.
import {
  emirMesaji,
  emirOlustur,
  gecerliEmir,
  suresiDolanlar,
  tetiklenenEmirler,
} from './emir';
import EmirPaneli from './EmirPaneli';
// Hedef dağılım sepet mantığı ve arayüz bileşeni içe aktarılır.
import {
  dengelemePlani,
  gecerliHedef,
  hedefEkle as sepetHedefEkle,
  hedefSil as sepetHedefSil,
  planOzeti,
} from './sepet';
import HedefDagilim from './HedefDagilim';
// İşlem komisyonu, BSMV hesapları ve masraf özeti kartı içe aktarılır.
import {
  alisToplami,
  enFazlaAlinabilirLot,
  gecerliIslemAyari,
  islemMasrafi,
  komisyonOrani,
  masrafHareketi,
} from './komisyon';
import IslemMasraflari from './IslemMasraflari';
// Düzenli yatırım talimatları mantığı ve arayüz bileşeni içe aktarılır.
// Nakit yetersizliğinde bankadan para talebi için yardımcı fonksiyonlar içe aktarılır.
import {
  donemAnahtari,
  donemiIsaretle,
  eksikTutarKurus,
  gecerliTalimat,
  talebiIsaretle,
  talebiSonlandir,
  talepBekleniyorMu,
  talepGerekliMi,
  talimatEkle,
  talimatHesabi,
  talimatSil,
  vadesiGelenler,
} from './duzenliYatirim';
import DuzenliYatirimTalimatlari from './DuzenliYatirimTalimatlari';
// Adlandırılmış izleme listeleri için saf iş mantığı içe aktarılır.
import { gecerliListe, listeOlustur, listeSil, listeYenidenAdlandir, sembolDegistir } from './izlemeListesi';
// Grafik renkleri açık ve koyu temaya göre değişir.
import { temaDegistir, useTema, useTemaAdi } from './tema';
import HisseListesi from './HisseListesi';
import { EnCokDegisenler, HisseOzeti, PiyasaGenisligi } from './PiyasaOzeti';
import { bollinger, ema, macd, rsi, sma } from './teknik';
import PortfoyGrafigi from './PortfoyGrafigi';
import PortfoyOzetSeridi from './PortfoyOzetSeridi';
// Temettü işleme yardımcısı ve kart bileşeni.
import { temettuleriUygula } from './temettu';
import TemettuKarti from './TemettuKarti';
// BIST 100'e karşı performans karşılaştırma kartı.
import PerformansKarti from './PerformansKarti';

// Grafikte dönem seçimi eklendi.
const GRAFIK_DONEMLERI = [
  { kod: '1g', ad: '1G', gunIci: true },
  { kod: '1h', ad: '1H', gunIci: true },
  { kod: '1a', ad: '1A', gunIci: false },
  { kod: '3a', ad: '3A', gunIci: false },
  { kod: '1y', ad: '1Y', gunIci: false },
  { kod: '5y', ad: '5Y', gunIci: false },
];

// Hisse grafiğinde açılıp kapatılabilen göstergeler ve renkleri.
const GRAFIK_GOSTERGELERI = [
  { kod: 'sma20', ad: 'SMA 20' },
  { kod: 'sma50', ad: 'SMA 50' },
  { kod: 'ema20', ad: 'EMA 20' },
  { kod: 'bollinger', ad: 'Bollinger' },
  { kod: 'hacim', ad: 'Hacim' },
  { kod: 'rsi', ad: 'RSI' },
  { kod: 'macd', ad: 'MACD' },
];
const GOSTERGE_RENKLERI = { sma20: '#b7791f', sma50: '#2b7fc0', ema20: '#b14fc5', bollinger: '#7b8f86', rsi: '#7c63d1', macd: '#2b7fc0', sinyal: '#b7791f' };
// Hacim, RSI ve MACD grafiğin altında üst üste bantlarda çizilir. Her bant grafik yüksekliğinin bu kadarını kaplar.
const ALT_BANT_YUKSEKLIGI = 0.18;
const fiyatYaz = (deger) => (deger == null ? '—' : deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const kisaSayi = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 });

//Boyut Duyarlı (Responsive) ve Güvenli TradingView Bileşeni
//Grafik türü ve saat gösterimi dışarıdan seçilir.
const TradingViewChart = ({ data, tip, saatGoster, gostergeler = [] }) => {
  const chartContainerRef = useRef();
  //Grafik saklanır; veri değişince baştan kurulmaz, yalnızca verisi güncellenir.
  const chartRef = useRef(null);
  const seriRef = useRef(null);
  const ekSeriRef = useRef({});
  const ilkZamanRef = useRef(null);
  const [imlec, setImlec] = useState(null);
  const gostergeAnahtari = gostergeler.join(',');
  const tema = useTema();

  // Temiz veri ve gösterge değerleri bir kez hesaplanır, grafik ve bilgi satırı aynı değerleri kullanır.
  const hazir = useMemo(() => {
    // Veri yoksa veya array boş ise grafiğin çökmemesi için
    if (!Array.isArray(data) || data.length === 0) return null;

    // API'den gelen verileri zorla sayıya çevirir. String veri gelme ihtimaline karşı alınan önlem.
    //Bozuk verileri filtreleyip eskiden yeniye sıralıyoruz.
    const temizVeri = data
      .map(d => ({
        time: d.time,
        open: Number(d.open),
        high: Number(d.high),
        low: Number(d.low),
        close: Number(d.close),
        volume: Number(d.volume ?? 0)
      }))
      .filter(d => !isNaN(d.open) && !isNaN(d.high) && !isNaN(d.low) && !isNaN(d.close))
      .filter((v, i, a) => a.findIndex(t => t.time === v.time) === i)
      .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

    if (temizVeri.length === 0) return null;
    const kapanislar = temizVeri.map(d => d.close);
    return {
      temizVeri,
      sma20: sma(kapanislar, 20),
      sma50: sma(kapanislar, 50),
      ema20: ema(kapanislar, 20),
      bollinger: bollinger(kapanislar),
      rsi: rsi(kapanislar),
      macd: macd(kapanislar),
    };
  }, [data]);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    //Kanvas oluşumu
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: 'solid', color: tema.zemin },
        textColor: tema.yazi,
      },
      grid: {
        vertLines: { color: tema.izgara, style: 1 },
        horzLines: { color: tema.izgara, style: 1 },
      },
      width: chartContainerRef.current.clientWidth || 450,
      height: chartContainerRef.current.clientHeight || 250,
      localization: { locale: 'tr-TR' },
      rightPriceScale: { borderColor: tema.cerceve },
      timeScale: {
        borderColor: tema.cerceve,
        timeVisible: saatGoster,
        secondsVisible: false,
        // Grafik büyüyüp küçülünce mum aralığı değil görünen tarih aralığı korunur, tam ekranda boş alan kalmaz.
        lockVisibleTimeRangeOnResize: true,
      },
    });

    if (tip === 'cizgi') {
      seriRef.current = chart.addLineSeries({ lineWidth: 2 });
    } else {
      //Yeşil ve kırmızı mumları oluşturma.
      seriRef.current = chart.addCandlestickSeries({
        upColor: tema.artis,
        downColor: tema.azalis,
        borderVisible: false,
        wickUpColor: tema.artis,
        wickDownColor: tema.azalis,
      });
    }

    // Açık göstergelerin serileri. Hacim, RSI ve MACD kendi bantlarında, diğerleri fiyatın üstünde çizilir.
    const acik = new Set(gostergeAnahtari ? gostergeAnahtari.split(',') : []);
    const altBantlar = ['hacim', 'rsi', 'macd'].filter(kod => acik.has(kod));
    chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.12, bottom: altBantlar.length * ALT_BANT_YUKSEKLIGI + 0.04 } });
    const bant = (kod) => {
      const sira = altBantlar.length - 1 - altBantlar.indexOf(kod);
      return { top: 1 - (sira + 1) * ALT_BANT_YUKSEKLIGI + 0.03, bottom: sira * ALT_BANT_YUKSEKLIGI };
    };
    const cizgi = (renk, ek = {}) => chart.addLineSeries({ color: renk, lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, ...ek });
    const ekler = {};
    if (acik.has('hacim')) {
      ekler.hacim = chart.addHistogramSeries({ priceScaleId: 'hacim', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
      chart.priceScale('hacim').applyOptions({ scaleMargins: bant('hacim') });
    }
    if (acik.has('sma20')) ekler.sma20 = cizgi(GOSTERGE_RENKLERI.sma20, { lineWidth: 1.5 });
    if (acik.has('sma50')) ekler.sma50 = cizgi(GOSTERGE_RENKLERI.sma50, { lineWidth: 1.5 });
    if (acik.has('ema20')) ekler.ema20 = cizgi(GOSTERGE_RENKLERI.ema20, { lineWidth: 1.5 });
    if (acik.has('bollinger')) {
      ekler.bbUst = cizgi(GOSTERGE_RENKLERI.bollinger, { lineStyle: 2 });
      ekler.bbOrta = cizgi(GOSTERGE_RENKLERI.bollinger);
      ekler.bbAlt = cizgi(GOSTERGE_RENKLERI.bollinger, { lineStyle: 2 });
    }
    if (acik.has('rsi')) {
      ekler.rsi = cizgi(GOSTERGE_RENKLERI.rsi, { priceScaleId: 'rsi', lineWidth: 1.5 });
      chart.priceScale('rsi').applyOptions({ scaleMargins: bant('rsi') });
      // 70 üstü aşırı alım, 30 altı aşırı satım bölgesi.
      [70, 30].forEach(seviye => ekler.rsi.createPriceLine({ price: seviye, color: '#64748b', lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
    }
    if (acik.has('macd')) {
      ekler.macdHistogram = chart.addHistogramSeries({ priceScaleId: 'macd', lastValueVisible: false, priceLineVisible: false });
      ekler.macd = cizgi(GOSTERGE_RENKLERI.macd, { priceScaleId: 'macd' });
      ekler.sinyal = cizgi(GOSTERGE_RENKLERI.sinyal, { priceScaleId: 'macd' });
      chart.priceScale('macd').applyOptions({ scaleMargins: bant('macd') });
    }
    ekSeriRef.current = ekler;
    chartRef.current = chart;
    ilkZamanRef.current = null;

    // Bilgi satırı imlecin altındaki mumu gösterir, imleç yoksa son mumu.
    chart.subscribeCrosshairMove(olay => setImlec(olay.point && olay.logical !== undefined ? Math.round(olay.logical) : null));

    //Pencere boyutu değiştiğinde grafik otomatik yeniden boyutlandırılır. Grafiğin taşmaması sağlandı.
    const resizeObserver = new ResizeObserver(entries => {
      if (entries.length === 0 || entries[0].target !== chartContainerRef.current) return;
      const newRect = entries[0].contentRect;
      if (newRect.width > 0 && newRect.height > 0) {
        chart.applyOptions({ width: newRect.width, height: newRect.height });
      }
    });

    resizeObserver.observe(chartContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      seriRef.current = null;
      ekSeriRef.current = {};
    };
  }, [tip, saatGoster, gostergeAnahtari, tema]);

  //Veri değişince mevcut grafiğin verisi güncellenir.
  useEffect(() => {
    if (!seriRef.current || !hazir) return;
    const { temizVeri } = hazir;

    try {
      if (tip === 'cizgi') {
        //Çizgi grafik kapanış fiyatlarını kullanır, dönem başına göre yeşil veya kırmızı olur.
        const yukseliste = temizVeri[temizVeri.length - 1].close >= temizVeri[0].close;
        //Tek nokta çizgi olarak görünmediği için az veride noktalar da gösterilir.
        seriRef.current.applyOptions({ color: yukseliste ? tema.artis : tema.azalis, pointMarkersVisible: temizVeri.length <= 2 });
        seriRef.current.setData(temizVeri.map(d => ({ time: d.time, value: d.close })));
      } else {
        seriRef.current.setData(temizVeri);
      }

      // Gösterge verileri. Hesaplanamayan başlangıç noktaları boş bırakılır.
      const zamanlar = temizVeri.map(d => d.time);
      const yaz = (seri, degerler) => seri?.setData(degerler.map((v, i) => (v === null ? { time: zamanlar[i] } : { time: zamanlar[i], value: v })));
      const ek = ekSeriRef.current;
      ek.hacim?.setData(temizVeri.map(d => ({ time: d.time, value: d.volume, color: d.close >= d.open ? tema.artisSoluk : tema.azalisSoluk })));
      yaz(ek.sma20, hazir.sma20);
      yaz(ek.sma50, hazir.sma50);
      yaz(ek.ema20, hazir.ema20);
      yaz(ek.bbUst, hazir.bollinger.ust);
      yaz(ek.bbOrta, hazir.bollinger.orta);
      yaz(ek.bbAlt, hazir.bollinger.alt);
      yaz(ek.rsi, hazir.rsi);
      ek.macdHistogram?.setData(hazir.macd.histogram.map((v, i) => (v === null
        ? { time: zamanlar[i] }
        : { time: zamanlar[i], value: v, color: v >= 0 ? tema.artisSoluk : tema.azalisSoluk })));
      yaz(ek.macd, hazir.macd.macd);
      yaz(ek.sinyal, hazir.macd.sinyal);

      //Her güncellemede değil, grafiğin başlangıcı değişince sığdırılır. Kullanıcının yakınlaştırması bozulmaz.
      if (ilkZamanRef.current !== temizVeri[0].time) {
        chartRef.current.timeScale().fitContent();
        ilkZamanRef.current = temizVeri[0].time;
      }
    } catch (e) {
      console.error("TradingView Çizim Hatası:", e);
    }
  }, [hazir, tip, saatGoster, gostergeAnahtari, tema]);

  // Açılış, yüksek, düşük, kapanış, değişim, hacim ve açık göstergelerin değerleri.
  const sira = hazir ? (imlec !== null && imlec >= 0 && imlec < hazir.temizVeri.length ? imlec : hazir.temizVeri.length - 1) : null;
  const mum = sira !== null ? hazir.temizVeri[sira] : null;
  const oncekiKapanis = sira > 0 ? hazir.temizVeri[sira - 1].close : null;
  const acikGostergeler = new Set(gostergeler);
  const gostergeDegeri = (kod, ad, deger, ondalik = 2) => (acikGostergeler.has(kod) && deger != null
    ? <span key={ad} style={{ color: GOSTERGE_RENKLERI[ad === 'Sinyal' ? 'sinyal' : kod] }}>{ad} {deger.toLocaleString('tr-TR', { maximumFractionDigits: ondalik, minimumFractionDigits: ondalik })}</span>
    : null);

  return (
    <div className="relative w-full h-full">
      {mum && (
        <div className="absolute left-2 top-1 right-20 z-10 pointer-events-none flex flex-wrap gap-x-3 text-xs text-murekkep-3">
          <span>A <b className="text-murekkep">{fiyatYaz(mum.open)}</b></span>
          <span>Y <b className="text-murekkep">{fiyatYaz(mum.high)}</b></span>
          <span>D <b className="text-murekkep">{fiyatYaz(mum.low)}</b></span>
          <span>K <b className="text-murekkep">{fiyatYaz(mum.close)}</b></span>
          {oncekiKapanis > 0 && <b className={karRengi(mum.close - oncekiKapanis)}>{isaretliYuzde(((mum.close - oncekiKapanis) / oncekiKapanis) * 100)}</b>}
          {mum.volume > 0 && <span>Hacim <b className="text-murekkep">{kisaSayi.format(mum.volume)}</b></span>}
          {gostergeDegeri('sma20', 'SMA20', hazir.sma20[sira])}
          {gostergeDegeri('sma50', 'SMA50', hazir.sma50[sira])}
          {gostergeDegeri('ema20', 'EMA20', hazir.ema20[sira])}
          {gostergeDegeri('bollinger', 'BB', hazir.bollinger.orta[sira])}
          {gostergeDegeri('rsi', 'RSI', hazir.rsi[sira], 1)}
          {gostergeDegeri('macd', 'MACD', hazir.macd.macd[sira])}
          {gostergeDegeri('macd', 'Sinyal', hazir.macd.sinyal[sira])}
        </div>
      )}
      <div ref={chartContainerRef} className="w-full h-full" />
    </div>
  );
};

// hesapAdi yalnızca bankanın içinde, kişisel hesapla açıldığında verilir.
// Gelen fiyatlarla hedefe ulaşan alarmlar bildirilir ve silinir. Yalnızca piyasadan yeni gelen fiyatlarla
// çağrılır, eski kayıtlı fiyatla alarm çalışmaz. Fiyatlar zamanlayıcıyla geldiği için alarm listesi ref'ten okunur.
const alarmlariDenetle = (alarmlarRef, setFiyatAlarmlari, gelenler) => {
  const fiyatlar = Object.fromEntries(gelenler.map(h => [h.sembol, h.fiyat]));
  const tetiklenen = tetiklenenAlarmlar(alarmlarRef.current, fiyatlar);
  if (tetiklenen.length === 0) return;
  const silinecek = new Set(tetiklenen.map(a => a.id));
  alarmlarRef.current = alarmlarRef.current.filter(a => !silinecek.has(a.id));
  setFiyatAlarmlari(onceki => onceki.filter(a => !silinecek.has(a.id)));
  bildir(tetiklenen.map(a => alarmMesaji(a, fiyatlar[a.sembol])).join('\n'));
  // Tetiklenen her fiyat alarmı banka bağlıysa bankaya da bildirilir.
  for (const alarm of tetiklenen) {
    bankayaGonder(bildirimMesaji({
      tur: 'FIYAT_ALARMI',
      sembol: alarm.sembol,
      hedef: alarm.hedef,
      fiyat: fiyatlar[alarm.sembol],
      yon: alarm.yon,
    }));
  }
};
// Gelen güncel fiyatlarla süresi dolan ve tetiklenen bekleyen emirleri denetler.
// Bekleyen emir gerçekleşmelerinde komisyon ve BSMV hesaplanıp kaydedilir.
const emirleriDenetle = (
  { emirlerRef, portfoyRef, islemlerRef, nakitRef, islemAyarlariRef },
  { setEmirler, setPortfoy, setIslemGecmisi, setNakitHareketleri },
  gelenler,
) => {
  if (!Array.isArray(gelenler) || gelenler.length === 0) return;

  const calistir = async () => {
    const simdi = new Date();
    emirlerRef.current = kayitliListeyiOku('bist_emirler', gecerliEmir);
    if (emirlerRef.current.length === 0) return;

    const dolanlar = suresiDolanlar(emirlerRef.current, simdi);
    const dolanIdler = new Set(dolanlar.map(e => e.id));
    const aktifEmirler = emirlerRef.current.filter(e => !dolanIdler.has(e.id));

    const gelenHarita = new Map(gelenler.map(h => [h.sembol, h]));
    const fiyatlar = Object.fromEntries(gelenler.map(h => [h.sembol, h.fiyat]));
    const tetiklenen = tetiklenenEmirler(aktifEmirler, fiyatlar);
    if (dolanlar.length === 0 && tetiklenen.length === 0) return;

    const donem = donemAnahtari(simdi);
    const komisyonOnbinde = komisyonOrani(islemAyarlariRef?.current);
    const silinecek = new Set(dolanIdler);
    let guncelPortfoy = portfoyRef.current;
    let guncelIslemler = islemlerRef.current;
    let guncelNakit = nakitRef.current;
    const kullanilanIdler = new Set([...guncelIslemler, ...guncelNakit].map(k => k.id));
    const benzersizZaman = () => {
      let ms = simdi.getTime();
      while (kullanilanIdler.has(ms)) ms += 1;
      kullanilanIdler.add(ms);
      return new Date(ms);
    };

    const degisiklikler = [];
    const bildirimler = dolanlar.map(e => `Emir süresi doldu: ${e.sembol} (${e.lot} lot)`);

    for (const emir of tetiklenen) {
      const hisse = gelenHarita.get(emir.sembol);
      if (!hisse || !Number.isFinite(hisse.fiyat) || hisse.fiyat <= 0) continue;

      const sahip = await depo.donemAl(emir.id, donem, 'EMIR');
      if (sahip === null) continue;
      if (sahip === false) {
        silinecek.add(emir.id);
        continue;
      }

      silinecek.add(emir.id);

      if (emir.tur === 'LIMIT_AL') {
        const tutar = emir.lot * hisse.fiyat;
        const masraf = islemMasrafi(tutar, komisyonOnbinde);
        if (!yeterliBakiyeVarMi(bakiyeHesapla(guncelNakit), alisToplami(tutar, komisyonOnbinde))) {
          bildirimler.push(`Limit emir iptal edildi: ${emir.sembol} için yeterli nakit yok`);
          continue;
        }
        const islemZamani = benzersizZaman();
        const kayit = { ...islemKaydi('AL', emir.sembol, emir.lot, hisse.fiyat, islemZamani), masraf: masraf.toplam };
        const hareket = nakitHareketi('ALIM', -kayit.tutar, `Limit emir: ${emir.sembol}`, islemZamani);
        const masrafKaydi = masrafHareketi(emir.sembol, 'AL', masraf, benzersizZaman());
        const hareketler = masrafKaydi ? [hareket, masrafKaydi] : [hareket];
        guncelPortfoy = alimUygula(guncelPortfoy, hisse, emir.lot, hisse.fiyat);
        guncelIslemler = [kayit, ...guncelIslemler];
        guncelNakit = [...hareketler.slice().reverse(), ...guncelNakit];
        degisiklikler.push({ tip: 'AL', hisse, lot: emir.lot, fiyat: hisse.fiyat, kayit, hareketler });
        bildirimler.push(emirMesaji(emir, hisse.fiyat, emir.lot));
      } else {
        const mevcut = guncelPortfoy.find(p => p.sembol === emir.sembol);
        const satilacakLot = Math.min(emir.lot, mevcut?.lot ?? 0);
        const turEtiketi = emir.tur === 'STOP_SAT' ? 'Stop emir' : 'Limit emir';
        if (satilacakLot <= 0) {
          bildirimler.push(`${turEtiketi} iptal edildi: ${emir.sembol} için portföyde lot yok`);
          continue;
        }
        const yeniPortfoy = satimUygula(guncelPortfoy, emir.sembol, satilacakLot);
        if (yeniPortfoy === null) {
          bildirimler.push(`${turEtiketi} iptal edildi: ${emir.sembol} için portföyde lot yok`);
          continue;
        }
        const islemZamani = benzersizZaman();
        const hamKayit = islemKaydi('SAT', emir.sembol, satilacakLot, hisse.fiyat, islemZamani);
        const masraf = islemMasrafi(hamKayit.tutar, komisyonOnbinde);
        const kayit = { ...hamKayit, karZarar: gerceklesenKarZarar(mevcut, hisse.fiyat, satilacakLot), masraf: masraf.toplam };
        const hareket = nakitHareketi('SATIM', kayit.tutar, `${turEtiketi}: ${emir.sembol}`, islemZamani);
        const masrafKaydi = masrafHareketi(emir.sembol, 'SAT', masraf, benzersizZaman());
        const hareketler = masrafKaydi ? [hareket, masrafKaydi] : [hareket];
        guncelPortfoy = yeniPortfoy;
        guncelIslemler = [kayit, ...guncelIslemler];
        guncelNakit = [...hareketler.slice().reverse(), ...guncelNakit];
        degisiklikler.push({ tip: 'SAT', sembol: emir.sembol, lot: satilacakLot, kayit, hareketler });
        bildirimler.push(emirMesaji(emir, hisse.fiyat, satilacakLot));
      }
    }

    if (silinecek.size === 0) return;
    const kalanEmirler = emirlerRef.current.filter(e => !silinecek.has(e.id));
    emirlerRef.current = kalanEmirler;
    depo.setItem('bist_emirler', JSON.stringify(kalanEmirler));
    setEmirler(kalanEmirler);

    if (degisiklikler.length > 0) {
      portfoyRef.current = guncelPortfoy;
      islemlerRef.current = guncelIslemler;
      nakitRef.current = guncelNakit;
      // İşlemler güncel duruma eklenir; aynı anda yapılan elle işlem varsa üzerine yazılmaz.
      setPortfoy(onceki => degisiklikler.reduce((p, d) => {
        if (d.tip === 'AL') return alimUygula(p, d.hisse, d.lot, d.fiyat);
        return satimUygula(p, d.sembol, d.lot) ?? p;
      }, onceki));
      setIslemGecmisi(onceki => [...degisiklikler.map(d => d.kayit).reverse(), ...onceki]);
      setNakitHareketleri(onceki => [...degisiklikler.flatMap(d => d.hareketler).reverse(), ...onceki]);
    }
    if (bildirimler.length > 0) bildir(bildirimler.join('\n'));
  };

  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('bist-emirler', calistir);
  }
  return calistir();
};

// Gelen güncel fiyatlarla vadesi gelen düzenli yatırım talimatlarını çalıştırır, alım veya atlama bildirir.
// Düzenli yatırım alımlarında komisyon oranı islemAyarlariRef üzerinden okunur.
const talimatlariDenetle = (
  { talimatlarRef, portfoyRef, islemlerRef, nakitRef, islemAyarlariRef },
  { setDuzenliYatirimlar, setPortfoy, setIslemGecmisi, setNakitHareketleri },
  gelenler,
) => {
  if (!Array.isArray(gelenler) || gelenler.length === 0) return;

  // İki sekmede aynı anda çift alımı önlemek için denetim gövdesi kilit içinde çalışacak şekilde ayrılır.
  // Kişisel hesapta her alım ve para talebi önce sunucuda üstlenildiği için gövde asenkrondur.
  const calistir = async () => {
    const simdi = new Date();
    // Talimatlar kayıttan taze okunur ve işaretlenince hemen yazılır. Terminal iki sekmede açıksa
    // ikinci sekme aynı ayın talimatını çalıştırılmış görür; aynı alım iki kez yapılmaz.
    talimatlarRef.current = kayitliListeyiOku('bist_duzenli_yatirimlar', gecerliTalimat);
    const vadeliler = vadesiGelenler(talimatlarRef.current, simdi);
    if (vadeliler.length === 0) return;

    const gelenHarita = new Map(gelenler.map(h => [h.sembol, h]));
    const donem = donemAnahtari(simdi);
    // Güncel komisyon oranı düzenli yatırım lot ve nakit hesabına geçirilir.
    const komisyonOnbinde = komisyonOrani(islemAyarlariRef?.current);
    let guncelTalimatlar = talimatlarRef.current;
    let guncelPortfoy = portfoyRef.current;
    let guncelIslemler = islemlerRef.current;
    let guncelNakit = nakitRef.current;
    const kullanilanIdler = new Set([...guncelIslemler, ...guncelNakit].map(k => k.id));
    const benzersizZaman = () => {
      let ms = simdi.getTime();
      while (kullanilanIdler.has(ms)) ms += 1;
      kullanilanIdler.add(ms);
      return new Date(ms);
    };

    let talimatDegisti = false;
    let alimYapildi = false;
    // Bankadan para bekleyen talimatın kullanacağı mevcut nakit ayrılır; aynı anda vadesi gelen
    // ikinci talimat bu nakdi kendi payı sanıp eksik tutarı az istemez.
    let ayrilanNakit = 0;
    const alimlar = [];
    const bildirimler = [];

    for (const talimat of vadeliler) {
      const hisse = gelenHarita.get(talimat.sembol);
      if (!hisse || !Number.isFinite(hisse.fiyat) || hisse.fiyat <= 0) continue;

      const bakiye = Math.max(bakiyeHesapla(guncelNakit) - ayrilanNakit, 0);
      const hesap = talimatHesabi(talimat, hisse.fiyat, bakiye, komisyonOnbinde);

      // Nakit yetersizse ve banka bağlıysa eksik tutar bankadan istenir; bekleme süresinde talimat atlanmaz.
      if (hesap.hata === 'Nakit yetersiz') {
        const simdiMs = simdi.getTime();
        const ayir = () => {
          const hedefLot = enFazlaAlinabilirLot(talimat.tutar, hisse.fiyat, komisyonOnbinde);
          ayrilanNakit += Math.min(bakiye, alisToplami(hedefLot * hisse.fiyat, komisyonOnbinde));
        };
        if (talepGerekliMi(talimat, hesap, bankayaBagliMi(), donem)) {
          const tutarKurus = eksikTutarKurus(talimat, hisse.fiyat, bakiye, komisyonOnbinde);
          // Talep başka sekmede gönderildiyse burada gönderilmez, para beklenir.
          const talepSahibi = tutarKurus > 0 ? await depo.donemAl(talimat.id, donem, 'TALEP') : true;
          if (talepSahibi === null) continue;
          if (talepSahibi === false) {
            guncelTalimatlar = talebiIsaretle(guncelTalimatlar, talimat.id, donem, simdiMs);
            talimatDegisti = true;
            ayir();
            continue;
          }
          if (tutarKurus > 0 && bankayaGonder(paraTalebiMesaji(crypto.randomUUID(), {
            tutarKurus,
            aciklama: `Düzenli yatırım: ${talimat.sembol}`,
            talimatId: talimat.id,
          }), (yanit) => {
            // Banka parayı göndermediyse iki dakika boşuna beklenmez; neden kullanıcıya bildirilir.
            if (yanit.basarili) return;
            const liste = talebiSonlandir(kayitliListeyiOku('bist_duzenli_yatirimlar', gecerliTalimat), talimat.id);
            talimatlarRef.current = liste;
            depo.setItem('bist_duzenli_yatirimlar', JSON.stringify(liste));
            setDuzenliYatirimlar(liste);
            bildir(`Düzenli yatırım: ${talimat.sembol} için banka para göndermedi${typeof yanit.hata === 'string' ? `: ${yanit.hata.slice(0, 120)}` : ''}`);
          })) {
            ayir();
            guncelTalimatlar = talebiIsaretle(guncelTalimatlar, talimat.id, donem, simdiMs);
            talimatDegisti = true;
            bildirimler.push(`Düzenli yatırım: ${talimat.sembol} için bankadan ${fiyatYaz(tutarKurus / 100)} ₺ istendi`);
            continue;
          }
        } else if (talepBekleniyorMu(talimat, donem, simdiMs)) {
          ayir();
          continue;
        }
      }

      // Bu ayın alımı başka sekmede yapıldıysa burada yapılmaz; sunucuya ulaşılamazsa sonraki fiyatta
      // yeniden denenir.
      if (!hesap.hata) {
        const alimSahibi = await depo.donemAl(talimat.id, donem, 'ALIM');
        if (alimSahibi === null) continue;
        if (alimSahibi === false) {
          guncelTalimatlar = donemiIsaretle(guncelTalimatlar, talimat.id, donem);
          talimatDegisti = true;
          continue;
        }
      }

      guncelTalimatlar = donemiIsaretle(guncelTalimatlar, talimat.id, donem);
      talimatDegisti = true;

      if (hesap.hata) {
        bildirimler.push(`Düzenli yatırım atlandı: ${talimat.sembol}, ${hesap.hata}`);
        continue;
      }

      // Düzenli yatırım işlem kaydına masraf eklenir ve MASRAF hareketi yazılır.
      const islemZamani = benzersizZaman();
      const hamKayit = islemKaydi('AL', talimat.sembol, hesap.lot, hisse.fiyat, islemZamani);
      const masraf = islemMasrafi(hamKayit.tutar, komisyonOnbinde);
      const kayit = { ...hamKayit, masraf: masraf.toplam };
      guncelPortfoy = alimUygula(guncelPortfoy, hisse, hesap.lot, hisse.fiyat);
      guncelIslemler = [kayit, ...guncelIslemler];
      const hareket = nakitHareketi('ALIM', -kayit.tutar, `Düzenli yatırım: ${talimat.sembol}`, islemZamani);
      const masrafKaydi = masrafHareketi(talimat.sembol, 'AL', masraf, benzersizZaman());
      const hareketler = masrafKaydi ? [hareket, masrafKaydi] : [hareket];
      guncelNakit = [...hareketler.slice().reverse(), ...guncelNakit];
      alimlar.push({ hisse, lot: hesap.lot, fiyat: hisse.fiyat, kayit, hareketler });
      alimYapildi = true;
      bildirimler.push(`Düzenli yatırım: ${talimat.sembol} ${hesap.lot} lot alındı`);
    }

    if (!talimatDegisti) return;
    talimatlarRef.current = guncelTalimatlar;
    depo.setItem('bist_duzenli_yatirimlar', JSON.stringify(guncelTalimatlar));
    setDuzenliYatirimlar(guncelTalimatlar);
    if (alimYapildi) {
      portfoyRef.current = guncelPortfoy;
      islemlerRef.current = guncelIslemler;
      nakitRef.current = guncelNakit;
      // Alımlar güncel duruma eklenir; aynı anda yapılan elle işlem varsa üzerine yazılmaz.
      setPortfoy(onceki => alimlar.reduce((p, a) => alimUygula(p, a.hisse, a.lot, a.fiyat), onceki));
      setIslemGecmisi(onceki => [...alimlar.map(a => a.kayit).reverse(), ...onceki]);
      setNakitHareketleri(onceki => [...alimlar.flatMap(a => a.hareketler).reverse(), ...onceki]);
    }
    if (bildirimler.length > 0) bildir(bildirimler.join('\n'));
  };

  // Tarayıcı Web Locks destekliyorsa denetim özel kilit altında, değilse doğrudan çalıştırılır.
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('bist-duzenli-yatirim', calistir);
  }
  return calistir();
};

// Gömülü modda banka kökeni BankaBaglantisi bileşenine iletilmek üzere alınır.
function App({ hesapAdi = null, bankaKoken = null }) {
  const koyuTema = useTemaAdi() === 'koyu';
  // Uygulama portföy sekmesiyle açılır.
  const [aktifSekme, setAktifSekme] = useState('portfoy'); 
  const [hisseler, setHisseler] = useState([]);
  // Portföyde olup endekste olmayan hisselerin piyasa bilgisi.
  const [ekHisseler, setEkHisseler] = useState([]);
  //Piyasa verisi alınmamasını bu state kontrol edecek.
  const [piyasaHatasi, setPiyasaHatasi] = useState(false);
  const [aramaMetni, setAramaMetni] = useState('');
  
  const [seciliHisse, setSeciliHisse] = useState(null);
  const [islemTipi, setIslemTipi] = useState('AL');
  const [lotMiktari, setLotMiktari] = useState('');
  // Grafik verisi artık ait olduğu hisse ile tutulacak.
  //Sonuç hangi hisse ve döneme aitse onunla tutulur; grafik türü ve dönem seçimi eklendi.
  const [grafikSonucu, setGrafikSonucu] = useState({ sembol: null, donem: null, veri: [] });
  const [grafikTipi, setGrafikTipi] = useState('mum');
  // Hisse grafiği varsayılan olarak 1G (gün içi) dönemiyle açılır.
  const [grafikDonemi, setGrafikDonemi] = useState('1g');
  // Hisse grafiğinde açık göstergeler ve tarayıcıda saklanan favori hisseler.
  const [grafikGostergeleri, setGrafikGostergeleri] = useState(['sma20', 'hacim']);
  // Hisse grafiği tam ekran açılabilir. Tarayıcı izin verirse pencere de tam ekrana geçer, vermezse grafik sayfayı kaplar.
  const [grafikTamEkran, setGrafikTamEkran] = useState(false);
  const tamEkranDegistir = () => {
    if (grafikTamEkran) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setGrafikTamEkran(false);
    } else {
      setGrafikTamEkran(true);
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };
  const gostergeDegistir = (kod) => setGrafikGostergeleri(onceki => (onceki.includes(kod) ? onceki.filter(k => k !== kod) : [...onceki, kod]));
  const [favoriler, setFavoriler] = useState(() => {
    try {
      const kayit = JSON.parse(depo.getItem('bist_favoriler'));
      return Array.isArray(kayit) ? kayit.filter(s => typeof s === 'string') : [];
    } catch {
      return [];
    }
  });
  const favoriDegistir = (sembol) => setFavoriler(onceki => (onceki.includes(sembol) ? onceki.filter(s => s !== sembol) : [...onceki, sembol]));
  // Portföy grafiğinin dönemi ve verisi, hisse grafiğinden ayrı tutulmalı.
  // Portföy grafiği de varsayılan olarak 1G ile açılır.
  const [portfoyDonemi, setPortfoyDonemi] = useState('1g');
  // Sonuç ait olduğu hisselerle ve dönemle tutulur, dönem değişince eski seri gösterilmez.
  const [portfoyGrafikSonucu, setPortfoyGrafikSonucu] = useState({ semboller: null, anahtar: null, veri: null });
  // 5Y dışındaki dönemler gün içi sıklıkta ayrı ayrı çekilir, 5Y günlük geçmişten kesilir.
  const portfoyGunIci = portfoyDonemi !== '5y';
  const portfoyVeriAnahtari = portfoyGunIci ? portfoyDonemi : 'gunluk';
  // Özet şeridindeki dönem kâr/zararının verisi.
  const [donemKariVerisi, setDonemKariVerisi] = useState(null);

  // 1. Portföy başlatılırken önce kayıt deposu (tarayıcı veya kişisel hesap) kontrol edilir.
  // Eğer kayıtlı veri varsa JSON.parse ile okunur.
  //Portföy kaydı güvenli şekilde okunacak.
  const [portfoy, setPortfoy] = useState(() => kayitliListeyiOku('bist_portfoy', gecerliPortfoyKaydi));

  //İşlem geçmişi özelliği eklendi. Kullanıcı işlemlerini görebilecek.
  //İşlem geçmişi kaydı güvenli şekilde okunacak.
  const [islemGecmisi, setIslemGecmisi] = useState(() => kayitliListeyiOku('bist_islem_gecmisi', gecerliIslemKaydi));

  //Her hissenin en son alınan fiyatı saklanır. Sayfa yenilense de korunacak.
  const [sonFiyatlar, setSonFiyatlar] = useState(() => {
    try {
      return JSON.parse(depo.getItem('bist_son_fiyatlar')) || {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    depo.setItem('bist_son_fiyatlar', JSON.stringify(sonFiyatlar));
  }, [sonFiyatlar]);

  //Nakit hareketleri saklanır, bakiye bunlardan hesaplanır.
  const [nakitHareketleri, setNakitHareketleri] = useState(() => kayitliListeyiOku('bist_nakit_hareketleri', gecerliNakitKaydi));
  // Zamanlayıcıdaki düzenli yatırım denetimi güncel portföy, işlem ve nakit kayıtlarını ref üzerinden okur.
  const portfoyRef = useRef(portfoy);
  const islemlerRef = useRef(islemGecmisi);
  const nakitRef = useRef(nakitHareketleri);
  // Para yatırma alanı üst menüden açılır.
  const [paraPaneliAcik, setParaPaneliAcik] = useState(false);
  const nakitBakiye = bakiyeHesapla(nakitHareketleri);

  useEffect(() => {
    // Nakit hareketleri değiştiğinde ref de güncellenir.
    nakitRef.current = nakitHareketleri;
    depo.setItem('bist_nakit_hareketleri', JSON.stringify(nakitHareketleri));
  }, [nakitHareketleri]);

  // İşlenmiş bölünmeler saklanır, aynı bölünme ikinci kez uygulanmaz.
  const [uygulananBolunmeler, setUygulananBolunmeler] = useState(() => {
    try {
      const kayit = JSON.parse(depo.getItem('bist_bolunmeler'));
      return Array.isArray(kayit) ? kayit.filter(s => typeof s === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    depo.setItem('bist_bolunmeler', JSON.stringify(uygulananBolunmeler));
  }, [uygulananBolunmeler]);

  // İşlenmiş temettüler saklanır, aynı temettü ikinci kez nakde eklenmez.
  const [uygulananTemettuler, setUygulananTemettuler] = useState(() => {
    try {
      const kayit = JSON.parse(depo.getItem('bist_temettuler'));
      return Array.isArray(kayit) ? kayit.filter(s => typeof s === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    depo.setItem('bist_temettuler', JSON.stringify(uygulananTemettuler));
  }, [uygulananTemettuler]);

  useEffect(() => {
    depo.setItem('bist_favoriler', JSON.stringify(favoriler));
  }, [favoriler]);

  // Esc ile ya da tarayıcının tam ekranından çıkınca grafik de normale döner.
  useEffect(() => {
    if (!grafikTamEkran) return;
    const tusla = (olay) => { if (olay.key === 'Escape') setGrafikTamEkran(false); };
    const pencereCikti = () => { if (!document.fullscreenElement) setGrafikTamEkran(false); };
    window.addEventListener('keydown', tusla);
    document.addEventListener('fullscreenchange', pencereCikti);
    return () => {
      window.removeEventListener('keydown', tusla);
      document.removeEventListener('fullscreenchange', pencereCikti);
    };
  }, [grafikTamEkran]);

  // 2. Portföy state'i her değiştiğinde hafıza otomatik güncellenir.
  useEffect(() => {
    // Portföy değiştiğinde düzenli yatırım denetimi için ref güncellenir.
    portfoyRef.current = portfoy;
    depo.setItem('bist_portfoy', JSON.stringify(portfoy));
  }, [portfoy]);
  
  // 3. İşlem geçmişi state'i her değiştiğinde hafıza otomatik güncellenir.
  useEffect(() => {
    // İşlem geçmişi değiştiğinde düzenli yatırım denetimi için ref güncellenir.
    islemlerRef.current = islemGecmisi;
    depo.setItem('bist_islem_gecmisi', JSON.stringify(islemGecmisi));
  }, [islemGecmisi]);

  // Fiyat alarmları da kayıt deposunda (tarayıcı veya kişisel hesap) tutulur.
  const [fiyatAlarmlari, setFiyatAlarmlari] = useState(() => kayitliListeyiOku('bist_fiyat_alarmlari', gecerliAlarm));
  // Fiyatlar zamanlayıcıyla gelir; denetim her zaman güncel alarm listesini görsün diye liste ayrıca ref'te tutulur.
  const alarmlarRef = useRef(fiyatAlarmlari);
  useEffect(() => {
    alarmlarRef.current = fiyatAlarmlari;
    depo.setItem('bist_fiyat_alarmlari', JSON.stringify(fiyatAlarmlari));
  }, [fiyatAlarmlari]);

  // Adlandırılmış izleme listeleri kayıt deposundan yüklenir ve her değişiklikte kaydedilir.
  const [izlemeListeleri, setIzlemeListeleri] = useState(() => kayitliListeyiOku('bist_izleme_listeleri', gecerliListe));
  useEffect(() => {
    depo.setItem('bist_izleme_listeleri', JSON.stringify(izlemeListeleri));
  }, [izlemeListeleri]);

  // Düzenli yatırım talimatları kayıt deposundan yüklenir, ref ile senkronize edilip kaydedilir.
  const [duzenliYatirimlar, setDuzenliYatirimlar] = useState(() => kayitliListeyiOku('bist_duzenli_yatirimlar', gecerliTalimat));
  const talimatlarRef = useRef(duzenliYatirimlar);
  useEffect(() => {
    talimatlarRef.current = duzenliYatirimlar;
    depo.setItem('bist_duzenli_yatirimlar', JSON.stringify(duzenliYatirimlar));
  }, [duzenliYatirimlar]);
  // Bekleyen limit ve stop emirleri kayıt deposundan yüklenir, ref ile senkronize edilip kaydedilir.
  const [emirler, setEmirler] = useState(() => kayitliListeyiOku('bist_emirler', gecerliEmir));
  const emirlerRef = useRef(emirler);
  useEffect(() => {
    emirlerRef.current = emirler;
    depo.setItem('bist_emirler', JSON.stringify(emirler));
  }, [emirler]);
  // Hedef dağılım kayıt deposundan yüklenir ve her değişiklikte kaydedilir.
  const [hedefDagilim, setHedefDagilim] = useState(() => kayitliListeyiOku('bist_hedef_dagilim', gecerliHedef));
  useEffect(() => {
    depo.setItem('bist_hedef_dagilim', JSON.stringify(hedefDagilim));
  }, [hedefDagilim]);
  // İşlem komisyonu ayarları kayıt deposundan yüklenir, ref ile senkronize edilip kaydedilir.
  const [islemAyarlari, setIslemAyarlari] = useState(() => kayitliListeyiOku('bist_islem_ayarlari', gecerliIslemAyari));
  const islemAyarlariRef = useRef(islemAyarlari);
  useEffect(() => {
    islemAyarlariRef.current = islemAyarlari;
    depo.setItem('bist_islem_ayarlari', JSON.stringify(islemAyarlari));
  }, [islemAyarlari]);
  const komisyonOnbinde = komisyonOrani(islemAyarlari);
  const ayarDegistir = (onbinde) => setIslemAyarlari([{ komisyonOnbinde: onbinde }]);

  // Terminal birden fazla sekmede açıksa biri değişince diğerleri de yenilenir. Yoksa eski bilgiyle kalan sekme,
  // ilk kaydında diğerinin yazdığını (ör. bankadan gelen parayı) silerdi.
  useEffect(() => {
    const oku = {
      bist_portfoy: () => setPortfoy(kayitliListeyiOku('bist_portfoy', gecerliPortfoyKaydi)),
      bist_islem_gecmisi: () => setIslemGecmisi(kayitliListeyiOku('bist_islem_gecmisi', gecerliIslemKaydi)),
      bist_nakit_hareketleri: () => setNakitHareketleri(kayitliListeyiOku('bist_nakit_hareketleri', gecerliNakitKaydi)),
      bist_bolunmeler: () => setUygulananBolunmeler(kayitliListeyiOku('bist_bolunmeler', s => typeof s === 'string')),
      // Diğer sekmede işlenen temettüler bu sekmeye eşitlenir.
      bist_temettuler: () => setUygulananTemettuler(kayitliListeyiOku('bist_temettuler', s => typeof s === 'string')),
      bist_fiyat_alarmlari: () => setFiyatAlarmlari(kayitliListeyiOku('bist_fiyat_alarmlari', gecerliAlarm)),
      // Diğer sekmede değişen izleme listeleri bu sekmeye eşitlenir.
      bist_izleme_listeleri: () => setIzlemeListeleri(kayitliListeyiOku('bist_izleme_listeleri', gecerliListe)),
      // Diğer sekmede değişen düzenli yatırım talimatları bu sekmeye eşitlenir.
      bist_duzenli_yatirimlar: () => setDuzenliYatirimlar(kayitliListeyiOku('bist_duzenli_yatirimlar', gecerliTalimat)),
      // Diğer sekmede değişen bekleyen emirler bu sekmeye eşitlenir.
      bist_emirler: () => setEmirler(kayitliListeyiOku('bist_emirler', gecerliEmir)),
      // Diğer sekmede değişen hedef dağılım bu sekmeye eşitlenir.
      bist_hedef_dagilim: () => setHedefDagilim(kayitliListeyiOku('bist_hedef_dagilim', gecerliHedef)),
      // Diğer sekmede değişen işlem komisyonu ayarları bu sekmeye eşitlenir.
      bist_islem_ayarlari: () => setIslemAyarlari(kayitliListeyiOku('bist_islem_ayarlari', gecerliIslemAyari)),
    };
    const esitle = (olay) => {
      // Kişisel hesap tarayıcı kaydından beslenmez.
      if (depo.kisiselMi() || olay.storageArea !== localStorage) return;
      if (olay.key === null) Object.values(oku).forEach(yenile => yenile());
      else oku[olay.key]?.();
    };
    window.addEventListener('storage', esitle);
    return () => window.removeEventListener('storage', esitle);
  }, []);

  // VERİ GÜNCELLEME DÖNGÜSÜ (POLLING)
  // Bütün istekler göreli /api adresine gider. Yayında site ve API aynı sunucudadır,
  // geliştirmede Vite bu istekleri 8000 portundaki backend'e yönlendirir.
  const piyasaVerileriniGetir = () => {
    //Python backend API'sinden verileri çeker.
    fetch('/api/hisseler')
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(data => {
        if (!Array.isArray(data) || data.length === 0) throw new Error('Piyasa verisi boş geldi');
        setHisseler(data);
        //Gelen fiyatlar sonFiyatlar state'ine işlenir.
        setSonFiyatlar(onceki => ({ ...onceki, ...Object.fromEntries(data.map(h => [h.sembol, h.fiyat])) }));
        // Piyasa sayfasındaki panel boş kalmasın diye ilk hisse seçili gelir.
        setSeciliHisse(onceki => onceki ?? data[0]);
        setPiyasaHatasi(false);
        alarmlariDenetle(alarmlarRef, setFiyatAlarmlari, data);
        // Piyasa fiyatları güncellendiğinde bekleyen limit ve stop emirleri denetlenir.
        // Bekleyen emir ve düzenli yatırım denetimlerine komisyon ayarı ref'i geçirilir.
        emirleriDenetle(
          { emirlerRef, portfoyRef, islemlerRef, nakitRef, islemAyarlariRef },
          { setEmirler, setPortfoy, setIslemGecmisi, setNakitHareketleri },
          data,
        );
        // Piyasa fiyatları güncellendiğinde vadesi gelen düzenli yatırım talimatları denetlenir.
        talimatlariDenetle(
          { talimatlarRef, portfoyRef, islemlerRef, nakitRef, islemAyarlariRef },
          { setDuzenliYatirimlar, setPortfoy, setIslemGecmisi, setNakitHareketleri },
          data,
        );
      })
      .catch(error => {
        console.error("Arka plan veri güncelleme hatası:", error);
        setPiyasaHatasi(true);
      });
  };

  useEffect(() => {
    piyasaVerileriniGetir(); // İlk açılışta hemen çalıştır
    const intervalId = setInterval(() => {
      piyasaVerileriniGetir(); 
    }, 15000);
    //Sayfa kapatıldığında bu saat durur.
    return () => clearInterval(intervalId); // Bellek sızıntısını önle
  }, []);

  // Endeksten çıkan ama portföyde duran hisseler piyasa listesinde gelmez.
  // Bu hisseler her piyasa güncellemesinden sonra ayrıca sorulur, fiyatları ve satış bilgileri güncel kalır.
  // Alarm kurulu ama endekste olmayan hisselerin fiyatı da sorulur, yoksa alarmları hiç çalışmazdı.
  // İzleme listelerindeki endeks dışı hisselerin fiyatları da çekilir.
  const izlemeSembolKayitlari = izlemeListeleri.flatMap(l => l.semboller.map(sembol => ({ sembol })));
  // Düzenli yatırım talimatlarındaki endeks dışı hisselerin fiyatları da sorgulanır.
  // Bekleyen emirlerdeki endeks dışı hisselerin fiyatları da sorgulanır.
  // Hedef dağılımdaki endeks dışı hisselerin fiyatları da sorgulanır.
  const endeksDisi = endeksDisiSemboller([...portfoy, ...fiyatAlarmlari, ...izlemeSembolKayitlari, ...duzenliYatirimlar, ...emirler, ...hedefDagilim], hisseler).join(',');
  useEffect(() => {
    if (!endeksDisi) return;
    let iptal = false;
    fetch(`/api/hisseler/ek?semboller=${encodeURIComponent(endeksDisi)}`)
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(data => {
        if (iptal || !Array.isArray(data)) return;
        setEkHisseler(data);
        alarmlariDenetle(alarmlarRef, setFiyatAlarmlari, data);
        // Endeks dışı hisselerin fiyatları geldiğinde bekleyen limit ve stop emirleri denetlenir.
        // Endeks dışı fiyat denetimlerine komisyon ayarı ref'i geçirilir.
        emirleriDenetle(
          { emirlerRef, portfoyRef, islemlerRef, nakitRef, islemAyarlariRef },
          { setEmirler, setPortfoy, setIslemGecmisi, setNakitHareketleri },
          data,
        );
        // Endeks dışı hisselerin fiyatları geldiğinde bekleyen düzenli yatırım talimatları denetlenir.
        talimatlariDenetle(
          { talimatlarRef, portfoyRef, islemlerRef, nakitRef, islemAyarlariRef },
          { setDuzenliYatirimlar, setPortfoy, setIslemGecmisi, setNakitHareketleri },
          data,
        );
        setSonFiyatlar(onceki => ({ ...onceki, ...Object.fromEntries(data.map(h => [h.sembol, h.fiyat])) }));
      })
      .catch(error => {
        if (!iptal) console.error('Endeks dışı hisse verisi alınamadı:', error);
      });
    return () => { iptal = true; };
  }, [endeksDisi, hisseler]);

  // İşlem geçmişindeki hisselerin bölünmeleri sorulur, yeni bir bölünme varsa eski işlemler düzeltilir.
  // Kayıtlar her değiştiğinde yeniden kontrol edilir; backend sonucu önbellekte tuttuğu için bu istek hafiftir.
  const islemSembolleri = [...new Set(islemGecmisi.map(islem => islem.sembol))].sort().join(',');
  useEffect(() => {
    if (!islemSembolleri) return;
    let iptal = false;
    fetch(`/api/bolunmeler?semboller=${encodeURIComponent(islemSembolleri)}`)
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(bolunmeler => {
        if (iptal) return;
        const sonuc = bolunmeleriUygula(
          { portfoy, islemler: islemGecmisi, nakit: nakitHareketleri, uygulananlar: uygulananBolunmeler },
          bolunmeler,
        );
        if (!sonuc) return;
        setPortfoy(sonuc.portfoy);
        setIslemGecmisi(sonuc.islemler);
        setNakitHareketleri(sonuc.nakit);
        setUygulananBolunmeler(sonuc.uygulananlar);
        if (sonuc.islenenler.length > 0) {
          bildir(sonuc.islenenler.map(({ sembol, tarih, oran, kusurat }) =>
            `${sembol}: ${tarih} tarihli bölünme işlendi, 1 lot ${oran.toLocaleString('tr-TR')} lot oldu.`
            + (kusurat > 0 ? ` ${kusurat.toLocaleString('tr-TR', { maximumFractionDigits: 4 })} lot küsurat nakde çevrildi.` : '')).join('\n'));
        }
      })
      .catch(error => {
        if (!iptal) console.error('Bölünme verisi alınamadı:', error);
      });
    return () => { iptal = true; };
  }, [islemSembolleri, portfoy, islemGecmisi, nakitHareketleri, uygulananBolunmeler]);

  // İşlem geçmişindeki hisselerin temettüleri sorulur, yeni ödemeler stopaj düşülerek nakde eklenir.
  useEffect(() => {
    if (!islemSembolleri) return;
    let iptal = false;
    // Bölünmeler de sorulur. Temettüler bölünmeye göre düzeltilmiş geldiği için ve iki etki aynı anda
    // nakdi yazıp birbirinin kaydını silmesin diye, işlenecek bölünme kaldıysa temettü bölünmeden sonraki tura bırakılır.
    const jsonAl = adres => fetch(adres).then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });
    Promise.all([
      jsonAl(`/api/temettuler?semboller=${encodeURIComponent(islemSembolleri)}`),
      jsonAl(`/api/bolunmeler?semboller=${encodeURIComponent(islemSembolleri)}`),
    ])
      .then(([temettuler, bolunmeler]) => {
        if (iptal) return;
        const bolunmeBekliyor = bolunmeleriUygula(
          { portfoy, islemler: islemGecmisi, nakit: nakitHareketleri, uygulananlar: uygulananBolunmeler },
          bolunmeler,
        ) !== null;
        if (bolunmeBekliyor) return;
        const sonuc = temettuleriUygula(
          { islemler: islemGecmisi, nakit: nakitHareketleri, uygulananlar: uygulananTemettuler },
          temettuler,
        );
        if (!sonuc) return;
        setNakitHareketleri(sonuc.nakit);
        setUygulananTemettuler(sonuc.uygulananlar);
        if (sonuc.islenenler.length > 0) {
          bildir(sonuc.islenenler.map(({ sembol, lot, tutar, net }) =>
            `${sembol}: ${tutar.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ₺ brüt temettü, ${lot.toLocaleString('tr-TR', { maximumFractionDigits: 4 })} lot için net ${tl(net)} nakde eklendi.`).join('\n'));
        }
      })
      .catch(error => {
        if (!iptal) console.error('Temettü verisi alınamadı:', error);
      });
    return () => { iptal = true; };
  }, [islemSembolleri, portfoy, islemGecmisi, nakitHareketleri, uygulananTemettuler, uygulananBolunmeler]);

  // Fiyat ve satış için kullanılan liste. Piyasa listesi ve sekmeler yalnızca endeks hisselerini gösterir.
  // Artık portföyde olmayan ya da endekse geri dönen hisselerin eski kaydı kullanılmaz.
  const tumHisseler = useMemo(() => {
    const disarida = new Set(endeksDisi.split(','));
    return [...hisseler, ...ekHisseler.filter(h => disarida.has(h.sembol))];
  }, [hisseler, ekHisseler, endeksDisi]);

  // Seçili hisseye alarm kurma ve silme.
  const alarmEkle = (hedef) => {
    const { alarm, hata } = alarmOlustur(fiyatAlarmlari, seciliHisse.sembol, hedef, seciliFiyat);
    if (hata) {
      bildir(hata);
      return false;
    }
    setFiyatAlarmlari(onceki => [...onceki, alarm]);
    return true;
  };
  const alarmSil = (id) => setFiyatAlarmlari(onceki => onceki.filter(a => a.id !== id));
  // Seçili hisseye bekleyen limit ve stop emri ekleme ve iptal etme.
  const emirEkle = ({ tur, hedef, lot, gun }) => {
    const { emir, hata } = emirOlustur(
      emirlerRef.current,
      { sembol: seciliHisse.sembol, tur, hedef, lot, gun },
      { guncelFiyat: seciliFiyat, eldekiLot, nakit: nakitBakiye },
    );
    if (hata) {
      bildir(hata);
      return false;
    }
    const yeniListe = [...emirlerRef.current, emir];
    emirlerRef.current = yeniListe;
    depo.setItem('bist_emirler', JSON.stringify(yeniListe));
    setEmirler(yeniListe);
    return true;
  };
  const emirSil = (id) => {
    const yeniListe = emirlerRef.current.filter(e => e.id !== id);
    emirlerRef.current = yeniListe;
    depo.setItem('bist_emirler', JSON.stringify(yeniListe));
    setEmirler(yeniListe);
  };
  // Hedef dağılıma hisse ekleme, silme ve portföyü yeniden dengeleme işleyicileri.
  const hedefEkle = (sembol, oran) => {
    const sonuc = sepetHedefEkle(hedefDagilim, sembol, oran);
    if (sonuc.hata) {
      bildir(sonuc.hata);
      return false;
    }
    setHedefDagilim(sonuc.liste);
    return true;
  };
  const hedefSil = (sembol) => setHedefDagilim(onceki => sepetHedefSil(onceki, sembol));

  const yenidenDengele = async () => {
    // Yeniden dengeleme planına geçerli komisyon oranı geçirilir.
    const plan = dengelemePlani(hedefDagilim, portfoy, sonFiyatlar, nakitBakiye, { masrafOnbinde: komisyonOnbinde });
    const eksikNotu = plan.eksikFiyat.length > 0
      ? ` Fiyatı alınamayan hisseler atlandı: ${plan.eksikFiyat.join(', ')}.`
      : '';
    if (plan.islemler.length === 0) {
      return bildir(`Portföy zaten hedefe yakın.${eksikNotu}`);
    }
    // Onay penceresinde her işlem ayrı satırda gösterilir.
    const satirlar = plan.islemler.map(i => `${i.tip === 'AL' ? 'Al' : 'Sat'}: ${i.sembol} ${i.lot} lot (${tl(i.tutar)})`).join('\n');
    if (!await onayla(`${planOzeti(plan)}${eksikNotu}\n\n${satirlar}\n\nUygulansın mı?`)) return;

    // Onay beklenirken portföy veya nakit değiştiyse işlem iptal edilir.
    const guncelPortfoyKaydi = kayitliListeyiOku('bist_portfoy', gecerliPortfoyKaydi);
    const guncelNakitKaydi = kayitliListeyiOku('bist_nakit_hareketleri', gecerliNakitKaydi);
    if (guncelPortfoyKaydi.length !== portfoy.length || guncelNakitKaydi.length !== nakitHareketleri.length) {
      return bildir('Onay beklenirken portföy veya nakit değişti. Yeniden dengeleme iptal edildi.');
    }

    const simdi = new Date();
    const kullanilanIdler = new Set([...islemGecmisi, ...nakitHareketleri].map(k => k.id));
    const benzersizZaman = () => {
      let ms = simdi.getTime();
      while (kullanilanIdler.has(ms)) ms += 1;
      kullanilanIdler.add(ms);
      return new Date(ms);
    };

    let yeniPortfoy = portfoy;
    const yeniIslemler = [];
    const yeniNakit = [];

    for (const islem of plan.islemler) {
      if (islem.tip === 'SAT') {
        const mevcut = yeniPortfoy.find(p => p.sembol === islem.sembol);
        const sonraki = satimUygula(yeniPortfoy, islem.sembol, islem.lot);
        if (!mevcut || sonraki === null) continue;
        // Yeniden dengeleme satış kaydına masraf eklenir ve MASRAF hareketi yazılır.
        const zaman = benzersizZaman();
        const hamKayit = islemKaydi('SAT', islem.sembol, islem.lot, islem.fiyat, zaman);
        const masraf = islemMasrafi(hamKayit.tutar, komisyonOnbinde);
        const kayit = { ...hamKayit, karZarar: gerceklesenKarZarar(mevcut, islem.fiyat, islem.lot), masraf: masraf.toplam };
        const hareket = nakitHareketi('SATIM', kayit.tutar, `Yeniden dengeleme: ${islem.sembol}`, zaman);
        const masrafKaydi = masrafHareketi(islem.sembol, 'SAT', masraf, benzersizZaman());
        yeniPortfoy = sonraki;
        yeniIslemler.push(kayit);
        yeniNakit.push(hareket);
        if (masrafKaydi) yeniNakit.push(masrafKaydi);
      } else {
        const hisse = tumHisseler.find(h => h.sembol === islem.sembol) ?? {
          sembol: islem.sembol,
          ad: islem.sembol,
          fiyat: islem.fiyat,
        };
        // Yeniden dengeleme alış kaydına masraf eklenir ve MASRAF hareketi yazılır.
        const zaman = benzersizZaman();
        const hamKayit = islemKaydi('AL', islem.sembol, islem.lot, islem.fiyat, zaman);
        const masraf = islemMasrafi(hamKayit.tutar, komisyonOnbinde);
        const kayit = { ...hamKayit, masraf: masraf.toplam };
        const hareket = nakitHareketi('ALIM', -kayit.tutar, `Yeniden dengeleme: ${islem.sembol}`, zaman);
        const masrafKaydi = masrafHareketi(islem.sembol, 'AL', masraf, benzersizZaman());
        yeniPortfoy = alimUygula(yeniPortfoy, hisse, islem.lot, islem.fiyat);
        yeniIslemler.push(kayit);
        yeniNakit.push(hareket);
        if (masrafKaydi) yeniNakit.push(masrafKaydi);
      }
    }

    setPortfoy(yeniPortfoy);
    setIslemGecmisi(onceki => [...yeniIslemler.reverse(), ...onceki]);
    setNakitHareketleri(onceki => [...yeniNakit.reverse(), ...onceki]);
    bildir(`Yeniden dengeleme tamamlandı. ${planOzeti(plan)}`);
  };

  // Düzenli yatırım talimatı ekleme ve silme işleyicileri.
  // Değişiklik kayda ve ref'e hemen yazılır; araya giren fiyat güncellemesi eski listeyle çalışmaz.
  const talimatlariYaz = (liste) => {
    talimatlarRef.current = liste;
    depo.setItem('bist_duzenli_yatirimlar', JSON.stringify(liste));
    setDuzenliYatirimlar(liste);
  };
  const duzenliTalimatEkle = (girdi) => {
    const sonuc = talimatEkle(talimatlarRef.current, girdi);
    if (!Array.isArray(sonuc)) return sonuc;
    talimatlariYaz(sonuc);
    return { tamam: true };
  };
  const duzenliTalimatSil = (id) => talimatlariYaz(talimatSil(talimatlarRef.current, id));

  // İzleme listesi oluşturma, yeniden adlandırma, silme ve sembol ekle/çıkar işlemleri.
  const izlemeListesiOlustur = (ad) => {
    const sonuc = listeOlustur(izlemeListeleri, ad);
    if (!Array.isArray(sonuc)) return sonuc;
    setIzlemeListeleri(sonuc);
    return { liste: sonuc[sonuc.length - 1] };
  };
  const izlemeListesiYenidenAdlandir = (id, yeniAd) => {
    const sonuc = listeYenidenAdlandir(izlemeListeleri, id, yeniAd);
    if (!Array.isArray(sonuc)) return sonuc;
    setIzlemeListeleri(sonuc);
    return { tamam: true };
  };
  const izlemeListesiSil = (id) => {
    const sonuc = listeSil(izlemeListeleri, id);
    if (!Array.isArray(sonuc)) return sonuc;
    setIzlemeListeleri(sonuc);
    return { tamam: true };
  };
  const izlemeListesiSembolDegistir = (id, sembol) => {
    const sonuc = sembolDegistir(izlemeListeleri, id, sembol);
    if (!Array.isArray(sonuc)) return sonuc;
    setIzlemeListeleri(sonuc);
    return { tamam: true };
  };

  useEffect(() => {
    if (seciliHisse) {
      const sembol = seciliHisse.sembol;
      //Seçilen dönem backend'e gönderilir, dönem değişince veri yeniden çekilir.
      const donem = grafikDonemi;
      let iptal = false;
      fetch(`/api/grafik/${sembol}?donem=${donem}`)
        .then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then(data => {
          if (!iptal) setGrafikSonucu({ sembol, donem, veri: Array.isArray(data) ? data : [] });
        })
        .catch(() => {
          if (!iptal) setGrafikSonucu({ sembol, donem, veri: [] });
        });
      return () => { iptal = true; };
    }
  }, [seciliHisse, grafikDonemi]);

  const portfoySembolleri = grafikSembolleri(portfoy, islemGecmisi);

  useEffect(() => {
    if (aktifSekme === 'portfoy' && portfoySembolleri !== '') {
      const semboller = portfoySembolleri;
      const anahtar = portfoyVeriAnahtari;
      // İşlemler tarayıcıda tutulduğu için analiz isteğinin gövdesinde gönderilir.
      const govde = JSON.stringify(analizIslemleri(islemGecmisi));
      let iptal = false;
      //Yenileme başarısız olursa eldeki grafik silinmez.
      const sonucuYaz = (veri) => setPortfoyGrafikSonucu(onceki => (
        veri === null && onceki.semboller === semboller && onceki.anahtar === anahtar ? onceki : { semboller, anahtar, veri }
      ));
      const veriyiGetir = () => fetch(`/api/portfoy-analiz${anahtar === 'gunluk' ? '' : `/gun-ici?donem=${anahtar}`}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: govde,
      })
        .then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then(data => {
          if (!iptal) sonucuYaz(data);
        })
        .catch(() => {
          if (!iptal) sonucuYaz(null);
        });

      veriyiGetir();
      //Yeni mumlar grafiğe eklensin diye geçmiş veri dakikada bir yenilenir.
      const intervalId = setInterval(veriyiGetir, 60000);
      return () => {
        iptal = true;
        clearInterval(intervalId);
      };
    }
  }, [aktifSekme, portfoySembolleri, islemGecmisi, portfoyVeriAnahtari]);

  // İşlem değişince ve dakikada bir yenilenir. Yenileme başarısız olursa eldeki değer silinmez.
  useEffect(() => {
    if (aktifSekme === 'portfoy') {
      const govde = JSON.stringify(analizIslemleri(islemGecmisi));
      let iptal = false;
      const veriyiGetir = () => fetch('/api/portfoy-donem-kari', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: govde,
      })
        .then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then(data => {
          if (!iptal) setDonemKariVerisi(data);
        })
        .catch(error => console.error('Dönem kârı alınamadı:', error));

      veriyiGetir();
      const intervalId = setInterval(veriyiGetir, 60000);
      return () => {
        iptal = true;
        clearInterval(intervalId);
      };
    }
  }, [aktifSekme, islemGecmisi]);

  // Seçilen hissenin fiyatı güncel piyasadan okunur, işlem panelindeki fiyat da güncel kalır.
  // Seçili hissenin fiyatı, günlük değişimi ve özeti endeks dışı hisseler için de ek listeden okunur.
  const seciliFiyat = tumHisseler.find(h => h.sembol === seciliHisse?.sembol)?.fiyat ?? seciliHisse?.fiyat;

  // Pencere kalktığı için işlemden sonra hisse seçili kalır, yalnızca form temizlenir.
  const islemFormunuTemizle = () => {
    setLotMiktari('');
    setIslemTipi('AL');
  };

  const hisseSec = (hisse) => {
    setSeciliHisse(hisse);
    setLotMiktari('');
  };

  // Dar ekranda liste grafiğin altında kaldığı için seçimden sonra sayfa başa kayar.
  const listedenSec = (hisse) => {
    hisseSec(hisse);
    if (window.innerWidth < 1280) window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const seciliGuncel = tumHisseler.find(h => h.sembol === seciliHisse?.sembol) ?? seciliHisse;
  const enCokYukselenler = [...hisseler].filter(h => h.degisim > 0).sort((a, b) => b.degisim - a.degisim).slice(0, 5);
  const enCokDusenler = [...hisseler].filter(h => h.degisim < 0).sort((a, b) => a.degisim - b.degisim).slice(0, 5);

  const eldekiLot = portfoy.find(p => p.sembol === seciliHisse?.sembol)?.lot ?? 0;
  const seciliDegisim = tumHisseler.find(h => h.sembol === seciliHisse?.sembol)?.degisim ?? seciliHisse?.degisim ?? 0;
  // Seçili hisse dönem değişimini gösterir. 1G önceki kapanışa göre günlük değişimdir, grafik yüklenirken değer gösterilmez.
  const grafikHazir = grafikSonucu.sembol === seciliHisse?.sembol && grafikSonucu.donem === grafikDonemi;
  const seciliDonemDegisimi = grafikDonemi === '1g' ? seciliDegisim : (grafikHazir ? donemDegisimi(grafikSonucu.veri, seciliFiyat) : null);
  const seciliDonemAdi = GRAFIK_DONEMLERI.find(d => d.kod === grafikDonemi).ad;
  const degisimYaz = (degisim) => (degisim === null ? '—' : isaretliYuzde(degisim));
  const degisimRengi = (degisim) => (degisim === null ? 'text-murekkep-3' : karRengi(degisim));

  // Örnek portföy, demo hisselerinin son 3 aylık gerçek kapanışlarıyla kurulur.
  // Yalnızca portföy ve geçmiş boşken sunulur, böylece kullanıcının kendi kayıtlarına karışmaz.
  const [demoYukleniyor, setDemoYukleniyor] = useState(false);
  const demoYukle = async () => {
    setDemoYukleniyor(true);
    try {
      const grafikler = Object.fromEntries(await Promise.all(demoSembolleri().map(async sembol => {
        const yanit = await fetch(`/api/grafik/${sembol}?donem=3a`);
        return [sembol, yanit.ok ? await yanit.json() : []];
      })));
      const demo = demoPortfoyuOlustur(grafikler);
      if (!demo) throw new Error('Demo için fiyat verisi alınamadı');
      // Yükleme sürerken bankadan para geldiyse demo onu silmesin.
      if (kayitliListeyiOku('bist_nakit_hareketleri', gecerliNakitKaydi).length > 0) {
        return bildir('Yükleme sırasında hesabınıza para geldi. Demo portföy, para silinmesin diye yüklenmedi.');
      }
      setPortfoy(demo.portfoy);
      setIslemGecmisi(demo.islemler);
      setNakitHareketleri(demo.nakit);
    } catch (error) {
      console.error('Demo portföy yüklenemedi:', error);
      bildir('Demo portföy için fiyat verisi alınamadı, biraz sonra tekrar deneyin.');
    } finally {
      setDemoYukleniyor(false);
    }
  };

  // Portföy, işlem geçmişi ve nakit hareketleri silinir. Demoyu deneyen biri baştan başlayabilir.
  const portfoyuSifirla = async () => {
    // Nakit varsa bankadan gelen paranın da silineceği söylenir.
    const nakitUyarisi = nakitBakiye > 0 ? ` ${tl(nakitBakiye)} nakdiniz de silinir ve bankaya geri dönmez; önce bankaya çekebilirsiniz.` : '';
    if (!await onayla(`Portföy, işlem geçmişi ve nakit hareketleri silinecek.${nakitUyarisi} Emin misiniz?`)) return;
    // Onay beklenirken bankayla aktarım olduysa silinmez; kullanıcı yeni bakiyeyi görerek karar verir.
    if (kayitliListeyiOku('bist_nakit_hareketleri', gecerliNakitKaydi).length !== nakitHareketleri.length) {
      return bildir('Bu sırada hesabınızda para hareketi oldu. Portföy sıfırlanmadı.');
    }
    aktarimKimlikleriniSakla(nakitHareketleri);
    setPortfoy([]);
    setIslemGecmisi([]);
    setNakitHareketleri([]);
    setUygulananBolunmeler([]);
    // Portföy sıfırlanırken işlenmiş temettü anahtarları da temizlenir.
    setUygulananTemettuler([]);
    // Portföy sıfırlanırken bekleyen emirler de temizlenir.
    emirlerRef.current = [];
    depo.setItem('bist_emirler', '[]');
    setEmirler([]);
  };
  const kayitVar = portfoy.length > 0 || islemGecmisi.length > 0 || nakitHareketleri.length > 0;

  const islemOnayla = () => {
    //Küsuratlı lotlar artık yuvarlanmayacak, doğrudan reddedilecek. 
    const miktar = lotMiktariniCoz(lotMiktari);
    if (miktar === null) return bildir('Lot miktarı pozitif bir tam sayı olmalıdır.');


    // Kayıt objesi 
    //Kayıt portfoy.js dosyasındaki islemKaydi fonksiyonuyla oluşturulur.
    // İşlem zamanı ve komisyon + BSMV masrafı hesaplanır; masraf hareketi +1 ms ile çakışmaz.
    const zaman = new Date();
    const masrafZamani = new Date(zaman.getTime() + 1);
    const hamIslemKaydi = islemKaydi(islemTipi, seciliHisse.sembol, miktar, seciliFiyat, zaman);
    const masraf = islemMasrafi(hamIslemKaydi.tutar, komisyonOnbinde);
    const yeniIslemKaydi = { ...hamIslemKaydi, masraf: masraf.toplam };

    if (islemTipi === 'AL') {
      //Bakiye yetmiyorsa alım reddedilir, yetiyorsa tutar bakiyeden düşülür.
      const gerekenTutar = alisToplami(yeniIslemKaydi.tutar, komisyonOnbinde);
      if (!yeterliBakiyeVarMi(nakitBakiye, gerekenTutar)) {
        return bildir(`Yetersiz bakiye. Gereken: ${gerekenTutar.toLocaleString('tr-TR', {minimumFractionDigits: 2})} ₺, mevcut: ${nakitBakiye.toLocaleString('tr-TR', {minimumFractionDigits: 2})} ₺`);
      }
      const masrafKaydi = masrafHareketi(seciliHisse.sembol, 'AL', masraf, masrafZamani);
      setNakitHareketleri([
        ...(masrafKaydi ? [masrafKaydi] : []),
        nakitHareketi('ALIM', -yeniIslemKaydi.tutar, seciliHisse.sembol, zaman),
        ...nakitHareketleri,
      ]);

      //Alım hesabı alimUygula fonksiyonuna taşındı.
      setPortfoy(alimUygula(portfoy, seciliHisse, miktar, seciliFiyat));

      //Alım işlemlerini geçmişe kaydet
      setIslemGecmisi([yeniIslemKaydi, ...islemGecmisi])
      bildir(`${miktar} lot ${seciliHisse.sembol} başarıyla alındı!`);
    } 
    else if (islemTipi === 'SAT') {
      //Satım hesabı satimUygula fonksiyonuna taşındı.
      const yeniPortfoy = satimUygula(portfoy, seciliHisse.sembol, miktar);
      if (yeniPortfoy === null) {
        return bildir('Portföyünüzde yeterli lot bulunmuyor!');
      }
      setPortfoy(yeniPortfoy);
      //Satış tutarı bakiyeye eklenir.
      const masrafKaydi = masrafHareketi(seciliHisse.sembol, 'SAT', masraf, masrafZamani);
      setNakitHareketleri([
        ...(masrafKaydi ? [masrafKaydi] : []),
        nakitHareketi('SATIM', yeniIslemKaydi.tutar, seciliHisse.sembol, zaman),
        ...nakitHareketleri,
      ]);

      //Satım işlemlerini geçmişe kaydet
      //Satış kaydına gerçekleşen kâr/zarar ekleniyor.
      const satilanHisse = portfoy.find(p => p.sembol === seciliHisse.sembol);
      setIslemGecmisi([{ ...yeniIslemKaydi, karZarar: gerceklesenKarZarar(satilanHisse, seciliFiyat, miktar) }, ...islemGecmisi])
      bildir(`${miktar} lot ${seciliHisse.sembol} başarıyla satıldı!`);
    }
    islemFormunuTemizle();
  };

  //Portföy değeri otomatik olarak güncellenir.
  //Tüm hisseler en son alınan fiyatla hesaplanır; kayıt yoksa son işlem fiyatı kullanılır.
  // Endeks dışı hisse ayrıca güncellendiyse "son veri" sayılmaz.
  const fiyatEskiMi = item => piyasaHatasi || !tumHisseler.some(h => h.sembol === item.sembol);
  const eskiFiyatSayisi = portfoy.filter(fiyatEskiMi).length;

  //Toplamlar portfoyOzeti fonksiyonundan geliyor.
  const { toplamPortfoyDegeri, toplamMaliyet } = portfoyOzeti(portfoy, sonFiyatlar);

  //Pasta grafiği eklendi.
  const pastaGrafikVerisi = portfoy.map(item => {
    return {
      name: item.sembol,
      value: sonFiyatBul(item, sonFiyatlar) * item.lot
    };
  }).filter(item => item.value > 0);

  //Seri işlem geçmişi ve güncel fiyatlarla da yenilenir, son nokta güncel değeri gösterir.
  // Backend sonucunun son günü canlı fiyatlarla güncellenir, seri seçilen döneme göre kesilir.
  const portfoyAnalizi = useMemo(
    () => analiziCanlandir(portfoyGrafikSonucu.veri, sonFiyatlar),
    [portfoyGrafikSonucu.veri, sonFiyatlar]
  );
  const portfoyGrafikSerisi = useMemo(
    () => {
      // 5Y'de ilk alımdan önceki kısım sıfırla doldurulur, gün içi dönemlerde bunu backend yapar.
      const seri = portfoyGunIci ? (portfoyAnalizi?.series ?? []) : donemBasinaKadarDoldur(kapaliGunleriCikar(seriyiDonemeGoreKes(portfoyAnalizi?.series ?? [], portfoyDonemi)), portfoyDonemi);
      const pozisyonlar = donemKariVerisi?.periods[portfoyDonemi];
      return pozisyonlar ? donemKarSerisi(seri, pozisyonlar) : seri;
    },
    [portfoyAnalizi, portfoyDonemi, portfoyGunIci, donemKariVerisi]
  );
  const portfoyGrafikYukleniyor = portfoyGrafikSonucu.semboller !== portfoySembolleri || portfoyGrafikSonucu.anahtar !== portfoyVeriAnahtari;
  //Alım kaydı olmayan lotlar için uyarı gösterilir.
  const kayitsizHisseler = kaydiOlmayanHisseler(portfoy, islemGecmisi);

  const sekmeStili = (sekme) => `min-h-10 px-3 sm:px-5 rounded-full text-sm whitespace-nowrap transition ${aktifSekme === sekme ? 'bg-yuzey text-murekkep font-semibold' : 'text-murekkep-2 font-medium hover:bg-dolgu-koyu'}`;

  // Site şablonları ve arayüzü oluşturuldu.
  // Tema: açık ve koyu temada görev adlı renkler kullanılır (bkz. index.css). Kartlar çerçevesizdir, tablo satır ayraçları kalabalık olmasın diye soluktur.
  return (
    <div className="min-h-screen bg-zemin text-murekkep font-sans relative">
      {/* Banka penceresinden gelen istekler ve çekim onayı. */}
      {/* Banka kökeni köprü kaydı için BankaBaglantisi'na geçirilir. */}
      <BankaBaglantisi setNakitHareketleri={setNakitHareketleri} bankaKoken={bankaKoken} />
      {/* Sekmeler altı çizili, nakit bakiye ve para yatırma her sayfada sağ üstte. */}
      <nav className="bg-zemin px-4 sm:px-7 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 sticky top-0 z-20">
        <h1 className="text-xl font-semibold tracking-tight cursor-pointer" onClick={() => setAktifSekme('portfoy')}>
          {/* Ürün adında Borsa İstanbul'un markası (BIST) kullanılmaz. */}
          Borsa <span className="text-murekkep-3 font-medium">Terminal</span>
        </h1>
        <div className="order-3 lg:order-none w-fit max-w-full overflow-x-auto flex gap-1 p-1 rounded-full bg-dolgu">
          <button onClick={() => setAktifSekme('portfoy')} className={sekmeStili('portfoy')}>Portföyüm ({portfoy.length})</button>
          <button onClick={() => setAktifSekme('piyasa')} className={sekmeStili('piyasa')}>Piyasa</button>
          <button onClick={() => setAktifSekme('gecmis')} className={sekmeStili('gecmis')}>İşlem Geçmişi</button>
        </div>
        {/* Açık olan kişisel hesabın sahibi. */}
        {hesapAdi && <p className="order-2 lg:order-none text-sm text-murekkep-3">Yatırım hesabı: <span className="text-murekkep font-medium">{hesapAdi}</span></p>}
        <div className="ml-auto flex items-center gap-3 relative">
          {/* Bankanın içindeyken temayı banka belirler. */}
          {hesapAdi === null && (
            <button
              onClick={temaDegistir}
              aria-label={koyuTema ? 'Açık temaya geç' : 'Koyu temaya geç'}
              title={koyuTema ? 'Açık temaya geç' : 'Koyu temaya geç'}
              className="size-10 flex items-center justify-center rounded-full bg-dolgu hover:bg-dolgu-koyu text-murekkep transition"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={koyuTema ? 'M12 4V2M12 22v-2M4 12H2M22 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M17.7 6.3l1.4-1.4M4.9 19.1l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0' : 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5'} />
              </svg>
            </button>
          )}
          <div className="text-right">
            <p className="text-murekkep-3 text-xs">Nakit Bakiye</p>
            <p className="font-bold text-murekkep whitespace-nowrap">{tl(nakitBakiye)}</p>
          </div>
          <button
            onClick={() => setParaPaneliAcik(!paraPaneliAcik)}
            aria-expanded={paraPaneliAcik}
            className="bg-vurgu hover:bg-vurgu-koyu text-white px-5 py-2.5 rounded-full text-sm font-semibold transition whitespace-nowrap"
          >
            Para Yatır
          </button>
          {paraPaneliAcik && (
            <div className="acilir-gecis absolute right-0 top-full mt-3 w-72 bg-yuzey shadow-xl rounded-3xl p-5 space-y-2">
              {/* Yatırım hesabına para yalnızca bankadan gelir. Aktarım banka uygulamasından başlatılır. */}
              <p className="text-sm text-murekkep-2">Çekilebilir: <span className="font-medium text-murekkep">{tl(cekilebilirTutar(nakitHareketleri))}</span></p>
              {/* Bankanın içindeyken yeni pencere açılmaz. */}
              {hesapAdi !== null ? (
                <p className="text-xs text-murekkep-3">Para yatırmak veya çekmek için bu sayfanın üstündeki aktarım alanını kullanın.</p>
              ) : bankaKokeni() ? (
                <>
                  <p className="text-xs text-murekkep-3">Para yatırmak veya çekmek için Banka Simülasyonu'nda Hesabım sayfasındaki Yatırım hesabı bölümünü kullanın.</p>
                  <button
                    onClick={() => window.open(bankaKokeni(), 'banka-simulasyonu')}
                    className="w-full bg-vurgu hover:bg-vurgu-koyu text-white px-4 py-2.5 rounded-full font-semibold transition"
                  >
                    Bankayı aç
                  </button>
                </>
              ) : (
                <p className="text-xs text-murekkep-3">Banka bağlantısı tanımlı değil.</p>
              )}
              <p className="text-xs text-murekkep-3">Simülasyon: gerçek para değildir.</p>
            </div>
          )}
        </div>
      </nav>
      <GostergeSeridi />

      {/* key sayesinde her sekme değişiminde perde yeniden açılır. Tıklamaları engellemez. */}
      <div key={aktifSekme} className="perde-gecisi fixed inset-0 z-10 bg-zemin pointer-events-none" aria-hidden="true" />
      <main className={`p-4 sm:p-7 mx-auto space-y-5 ${aktifSekme === 'piyasa' ? 'max-w-[1800px]' : 'max-w-[1400px]'}`}>
        {/* Ücretsiz sunucu uykudan uyanırken ilk veri bir dakika kadar gecikebilir, ziyaretçi bunu bilsin. */}
        {hisseler.length === 0 && (
          <div className="rounded-xl border border-uyari/40 bg-uyari/10 px-4 py-3 text-sm text-uyari">
            {piyasaHatasi
              ? 'Sunucuya ulaşılamadı, yeniden deneniyor...'
              : 'Piyasa verileri yükleniyor. Sunucu uyku modundaysa ilk açılış bir dakika kadar sürebilir.'}
          </div>
        )}
        {/* Solda hisse listesi, ortada göstergeli grafik, sağda al/sat ve piyasa özeti. Geniş ekranda sayfa kaydırmadan sığar. */}
        {aktifSekme === 'piyasa' && (
          // Orta genişlikte liste solda sabit durur, grafik ve al/sat sağda alt alta. Telefonda liste grafiğin hemen altına gelir.
          <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)_330px] xl:h-[calc(100vh-11rem)] xl:min-h-[640px]">
            <section className="@container order-2 lg:order-none lg:row-span-2 xl:row-span-1 min-w-0 bg-yuzey rounded-3xl flex flex-col h-[60vh] lg:h-[calc(100vh-6rem)] lg:sticky lg:top-20 lg:self-start xl:static xl:h-auto xl:self-auto xl:min-h-0 overflow-hidden">
              {/* İzleme listeleri ve endeks dışı hisseler HisseListesi bileşenine aktarılır. */}
              <HisseListesi
                hisseler={hisseler}
                ekHisseler={ekHisseler}
                aramaMetni={aramaMetni}
                setAramaMetni={setAramaMetni}
                seciliSembol={seciliHisse?.sembol}
                hisseSec={listedenSec}
                favoriler={favoriler}
                favoriDegistir={favoriDegistir}
                izlemeListeleri={izlemeListeleri}
                izlemeListesiOlustur={izlemeListesiOlustur}
                izlemeListesiYenidenAdlandir={izlemeListesiYenidenAdlandir}
                izlemeListesiSil={izlemeListesiSil}
                izlemeListesiSembolDegistir={izlemeListesiSembolDegistir}
                seciliDegisim={{ deger: seciliDonemDegisimi, ad: seciliDonemAdi }}
                piyasaHatasi={piyasaHatasi}
              />
            </section>

            <section className={`min-w-0 bg-yuzey flex flex-col overflow-hidden ${grafikTamEkran ? 'fixed inset-0 z-50 rounded-none' : 'order-1 lg:order-none rounded-3xl h-[560px] xl:h-auto xl:min-h-0'}`}>
              {seciliHisse ? (
                <>
                  <div className="px-5 py-3 border-b border-cizgi flex flex-wrap items-center gap-x-6 gap-y-2 shrink-0">
                    <div className="min-w-0">
                      <h3 className="text-2xl font-bold text-murekkep">{seciliHisse.sembol}</h3>
                      <p className="text-xs text-murekkep-3 truncate">{[seciliGuncel.ad !== seciliGuncel.sembol && seciliGuncel.ad, seciliGuncel.sektor].filter(Boolean).join(' · ')}</p>
                    </div>
                    <div className="flex items-baseline gap-3">
                      {/* Panelde fiyat güncel kalır. */}
                      <span className="text-3xl font-bold tabular-nums">{fiyatYaz(seciliFiyat)}</span>
                      <span className={`text-sm font-semibold ${degisimRengi(seciliDonemDegisimi)}`}>{seciliDonemAdi} {degisimYaz(seciliDonemDegisimi)}</span>
                    </div>
                    <div className="ml-auto flex gap-1">
                      <button
                        onClick={() => setGrafikTipi('mum')}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${grafikTipi === 'mum' ? 'bg-murekkep text-zemin' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'}`}
                      >
                        Mum
                      </button>
                      <button
                        onClick={() => setGrafikTipi('cizgi')}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${grafikTipi === 'cizgi' ? 'bg-murekkep text-zemin' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'}`}
                      >
                        Çizgi
                      </button>
                      <button
                        onClick={tamEkranDegistir}
                        aria-label={grafikTamEkran ? 'Tam ekrandan çık' : 'Grafiği tam ekran aç'}
                        title={grafikTamEkran ? 'Tam ekrandan çık (Esc)' : 'Tam ekran'}
                        className="ml-1 px-3 py-1.5 rounded-full text-xs font-medium transition bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu"
                      >
                        {grafikTamEkran ? '✕ Küçült' : '⛶ Tam Ekran'}
                      </button>
                    </div>
                  </div>
                  <div className="px-5 pt-3 pb-1 flex flex-wrap items-center gap-1.5 shrink-0">
                    {GRAFIK_DONEMLERI.map((secenek) => (
                      <button
                        key={secenek.kod}
                        onClick={() => setGrafikDonemi(secenek.kod)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${grafikDonemi === secenek.kod ? 'bg-murekkep text-zemin' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'}`}
                      >
                        {secenek.ad}
                      </button>
                    ))}
                    <span className="mx-2 h-5 w-px bg-cizgi" />
                    {GRAFIK_GOSTERGELERI.map((g) => (
                      <button
                        key={g.kod}
                        onClick={() => gostergeDegistir(g.kod)}
                        aria-pressed={grafikGostergeleri.includes(g.kod)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${grafikGostergeleri.includes(g.kod) ? 'text-uyari ring-1 ring-uyari' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'}`}
                      >
                        {g.ad}
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 min-h-0 w-full px-2 pb-2 overflow-hidden relative">
                      {/* Grafik için yükleniyor ve veri yok durumları ayrıldı. */}
                      {grafikSonucu.sembol !== seciliHisse.sembol || grafikSonucu.donem !== grafikDonemi ? (
                          <div className="icerik-gecisi w-full h-full flex items-center justify-center text-murekkep-3 text-sm">
                              Grafik Yükleniyor...
                          </div>
                      ) : grafikSonucu.veri.length > 0 ? (
                          <div className="icerik-gecisi w-full h-full">
                            <TradingViewChart
                              data={grafikSonucu.veri}
                              tip={grafikTipi}
                              saatGoster={GRAFIK_DONEMLERI.find(d => d.kod === grafikDonemi).gunIci}
                              gostergeler={grafikGostergeleri}
                            />
                          </div>
                      ) : (
                          <div className="w-full h-full flex items-center justify-center text-murekkep-3 text-sm">
                              Grafik verisi alınamadı.
                          </div>
                      )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-murekkep-3 text-sm">Piyasa Verileri Yükleniyor...</div>
              )}
            </section>

            <div className="order-3 lg:order-none min-w-0 bg-yuzey rounded-3xl xl:min-h-0 xl:overflow-y-auto">
              {seciliHisse && (
                <div className="p-4 border-b border-cizgi space-y-2.5">
                  <h3 className="text-[11px] font-semibold tracking-widest text-murekkep-3">AL / SAT</h3>
                  <div className="flex gap-2">
                    <button
                      className={`flex-1 py-2.5 rounded-full font-semibold transition ${islemTipi === 'AL' ? 'bg-vurgu text-white' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'}`}
                      onClick={() => setIslemTipi('AL')}
                    >
                      ALIŞ
                    </button>
                    <button
                      className={`flex-1 py-2.5 rounded-full font-semibold transition ${islemTipi === 'SAT' ? 'bg-[#a3271f] text-white' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'}`}
                      onClick={() => setIslemTipi('SAT')}
                    >
                      SATIŞ
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={lotMiktari}
                      onChange={(e) => setLotMiktari(e.target.value)}
                      aria-label="Lot miktarı"
                      className="min-w-0 flex-1 bg-yuzey border border-cizgi-koyu rounded-xl px-4 py-2 text-murekkep focus:outline-none focus:border-vurgu transition"
                      placeholder="Lot miktarı"
                    />
                    <button
                      onClick={() => setLotMiktari(String(
                        islemTipi === 'SAT'
                          ? enFazlaLot(islemTipi, nakitBakiye, seciliFiyat, eldekiLot)
                          : enFazlaAlinabilirLot(nakitBakiye, seciliFiyat, komisyonOnbinde),
                      ))}
                      className="bg-dolgu hover:bg-dolgu-koyu text-murekkep px-3 rounded-xl text-sm transition whitespace-nowrap"
                    >
                      En fazla
                    </button>
                  </div>

                  {/*İşlem panelinde nakit bakiye gösterilecek.*/}
                  <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                    <span><span className="text-murekkep-3">Nakit </span><span className="font-medium text-murekkep">{tl(nakitBakiye)}</span></span>
                    <span><span className="text-murekkep-3">Portföydeki Lot </span><span className="font-medium text-murekkep">{eldekiLot}</span></span>
                  </div>

                  {/* Oran sıfırdan büyükse işlem öncesi tahmini komisyon + BSMV gösterilir. */}
                  {komisyonOnbinde > 0 && (
                    <div className="flex justify-between items-center text-xs text-murekkep-3">
                      <span>Komisyon + BSMV:</span>
                      <span className="font-medium text-murekkep">
                        {tl(lotMiktariniCoz(lotMiktari) ? islemMasrafi(seciliFiyat * lotMiktariniCoz(lotMiktari), komisyonOnbinde).toplam : 0)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center">
                    <span className="text-sm text-murekkep-3">
                      {islemTipi === 'AL' && komisyonOnbinde > 0 ? 'Toplam Tutar (masraf dahil)' : 'Toplam Tutar'}
                    </span>
                    <span className="text-lg font-bold text-murekkep">
                      {lotMiktariniCoz(lotMiktari)
                        ? tl(islemTipi === 'AL'
                          ? alisToplami(seciliFiyat * lotMiktariniCoz(lotMiktari), komisyonOnbinde)
                          : seciliFiyat * lotMiktariniCoz(lotMiktari))
                        : tl(0)}
                    </span>
                  </div>

                  <button
                    onClick={islemOnayla}
                    className={`w-full py-3 rounded-full font-semibold text-white transition ${islemTipi === 'AL' ? 'bg-vurgu hover:bg-vurgu-koyu' : 'bg-[#a3271f] hover:bg-[#86201a]'}`}
                  >
                    {islemTipi === 'AL' ? 'ALIŞ EMRİ GÖNDER' : 'SATIŞ EMRİ GÖNDER'}
                  </button>
                </div>
              )}
              {seciliHisse && <FiyatAlarmi sembol={seciliHisse.sembol} alarmlar={fiyatAlarmlari} ekle={alarmEkle} sil={alarmSil} />}
              {/* Bekleyen limit ve stop emirleri paneli fiyat alarmının hemen altında gösterilir. */}
              {/* Bekleyen emir paneline güncel komisyon oranı geçirilir. */}
              {seciliHisse && (
                <EmirPaneli
                  sembol={seciliHisse.sembol}
                  guncelFiyat={seciliFiyat}
                  eldekiLot={eldekiLot}
                  nakit={nakitBakiye}
                  emirler={emirler}
                  ekle={emirEkle}
                  sil={emirSil}
                  komisyonOnbinde={komisyonOnbinde}
                />
              )}
              {/* Düzenli yatırım talimatı yönetimi fiyat alarmı panelinin altında gösterilir. */}
              <DuzenliYatirimTalimatlari
                hisseler={tumHisseler}
                seciliSembol={seciliHisse?.sembol ?? ''}
                talimatlar={duzenliYatirimlar}
                ekle={duzenliTalimatEkle}
                sil={duzenliTalimatSil}
              />
              {seciliGuncel && <HisseOzeti hisse={seciliGuncel} fiyat={seciliFiyat} />}
              {hisseler.length > 0 && (
                <>
                  <PiyasaGenisligi hisseler={hisseler} />
                  <EnCokDegisenler baslik="EN ÇOK YÜKSELENLER" hisseler={enCokYukselenler} hisseSec={listedenSec} />
                  <EnCokDegisenler baslik="EN ÇOK DÜŞENLER" hisseler={enCokDusenler} hisseSec={listedenSec} />
                </>
              )}
            </div>
          </div>
        )}

        {/* Dış çerçeve kalktı. Özet tek şeritte, grafik ve dağılım yan yana. */}
        {aktifSekme === 'portfoy' && (
          <>
            {/* Hiç kaydı olmayan ziyaretçi için kısa tanıtım ve örnek portföy. */}
            {!kayitVar && (
              <section className="rounded-3xl bg-yuzey p-6 flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1 basis-80">
                  <h2 className="text-lg font-bold text-murekkep">Borsa Terminal'e hoş geldiniz</h2>
                  <p className="text-sm text-murekkep-2 mt-1">
                    {/* Kişisel hesapta örnek portföy önerilmez. */}
                    {hesapAdi !== null ? 'Borsa İstanbul hisseleriyle sanal alım-satım simülasyonu. Bankadan para yatırıp kendi portföyünüzü oluşturun.'
                      : 'Borsa İstanbul hisseleriyle sanal alım-satım simülasyonu. Hızlıca görmek için son 3 ayın gerçek fiyatlarıyla kurulmuş örnek portföyü yükleyin ya da bankadan para yatırıp kendi portföyünüzü oluşturun.'}
                  </p>
                </div>
                <div className="flex gap-2">
                  {/* Kişisel hesaba örnek para girmez; yoksa bankaya gerçek bakiyeymiş gibi çekilebilirdi. */}
                  {hesapAdi === null && <button
                    onClick={demoYukle}
                    disabled={demoYukleniyor}
                    className="bg-vurgu hover:bg-vurgu-koyu disabled:opacity-60 text-white px-4 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap"
                  >
                    {demoYukleniyor ? 'Yükleniyor...' : 'Demo portföyü yükle'}
                  </button>}
                  <button
                    onClick={() => setAktifSekme('piyasa')}
                    className="bg-dolgu hover:bg-dolgu-koyu text-murekkep px-5 py-2.5 rounded-full text-sm font-semibold transition whitespace-nowrap"
                  >
                    Piyasaya git
                  </button>
                </div>
              </section>
            )}
             {eskiFiyatSayisi > 0 && (
               <div className="rounded-xl border border-uyari/40 bg-uyari/10 px-4 py-2 text-sm text-uyari">
                 {hisseler.length === 0 && !piyasaHatasi
                   ? 'Güncel fiyatlar yükleniyor, son alınan fiyatlar gösteriliyor.'
                   : `${eskiFiyatSayisi} hisse güncel fiyat yerine son alınan fiyatla hesaplandı.`}
               </div>
             )}

            <PortfoyOzetSeridi
              portfoyDegeri={toplamPortfoyDegeri}
              toplamMaliyet={toplamMaliyet}
              donemler={GRAFIK_DONEMLERI}
              donemKariVerisi={donemKariVerisi}
              sonFiyatlar={sonFiyatlar}
            />

            <div className={`grid gap-5 ${pastaGrafikVerisi.length > 0 ? 'lg:grid-cols-[minmax(0,2.3fr)_minmax(280px,1fr)]' : ''}`}>
              {/*Portföy çizgi grafiği. */}
              {portfoySembolleri !== '' && (
                <PortfoyGrafigi
                  analiz={portfoyAnalizi}
                  seri={portfoyGrafikSerisi}
                  yukleniyor={portfoyGrafikYukleniyor}
                  donemKariHazir={donemKariVerisi !== null}
                  donemler={GRAFIK_DONEMLERI}
                  donem={portfoyDonemi}
                  donemDegistir={setPortfoyDonemi}
                  kayitsizHisseler={kayitsizHisseler}
                />
              )}

              {/* Portföyün BIST 100'e karşı performans karşılaştırması. */}
              <PerformansKarti islemler={islemGecmisi} />

              {pastaGrafikVerisi.length > 0 && (
                <Suspense fallback={<section className="min-w-0 bg-yuzey rounded-3xl p-5 h-72" aria-busy="true" />}>
                  <PortfoyDagilimi veri={pastaGrafikVerisi} />
                </Suspense>
              )}
              {/* Portföy boş olsa da nakitle hedef kurulup alım yapılabilmesi için gösterilir. */}
              <HedefDagilim
                hedefler={hedefDagilim}
                portfoy={portfoy}
                fiyatlar={sonFiyatlar}
                nakit={nakitBakiye}
                ekle={hedefEkle}
                sil={hedefSil}
                dengele={yenidenDengele}
              />

              {/* Temettü gelirleri özeti ve son ödemeler. */}
              <TemettuKarti nakitHareketleri={nakitHareketleri} />
              {/* İşlem komisyonu oranı seçimi ve ödenen masraf özeti kartı. */}
              <IslemMasraflari
                ayarlar={islemAyarlari}
                ayarDegistir={ayarDegistir}
                islemler={islemGecmisi}
                nakitHareketleri={nakitHareketleri}
              />
            </div>

            <section className="bg-yuzey rounded-3xl">
              {/* Kayıt varsa portföyü sıfırlama düğmesi. */}
              <div className="flex items-center justify-between gap-3 p-5 pb-3">
                <h3 className="font-medium">Hisselerim</h3>
                {kayitVar && (
                  // Dokunma alanı büyütüldü.
                  <button onClick={portfoyuSifirla} className="min-h-8 px-2 -mr-2 rounded-lg text-xs text-murekkep-3 hover:text-azalis transition">
                    Portföyü sıfırla
                  </button>
                )}
              </div>
              {portfoy.length === 0 ? (
                <div className="text-center pb-8 pt-3 text-murekkep-3">Portföyünüzde hisse bulunmuyor.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse whitespace-nowrap">
                    <thead>
                      <tr className="border-b border-cizgi text-murekkep-3 text-sm">
                        <th className="py-3 pl-5 pr-4 font-medium">Sembol</th>
                        <th className="py-3 px-4 text-right font-medium">Lot</th>
                        <th className="py-3 px-4 text-right font-medium">Maliyet</th>
                        <th className="py-3 px-4 text-right font-medium">Güncel</th>
                        <th className="py-3 px-4 text-right font-medium">Değer</th>
                        <th className="py-3 px-4 text-right font-medium">Kâr/Zarar</th>
                        <th className="py-3 pl-4 pr-5 text-right font-medium">İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {portfoy.map((item, index) => {
                        // Endeksten çıkan hisse de satılabilsin diye ek liste de aranır.
                        const guncelVeri = tumHisseler.find(h => h.sembol === item.sembol);
                        //Satırın fiyatı ve kâr/zararı portfoy.js dosyasından gelir.
                        const guncelFiyat = sonFiyatBul(item, sonFiyatlar);
                        const { karZarar, karZararYuzde } = karZararHesapla(item, guncelFiyat);

                        return (
                          <tr key={index} className="border-b border-cizgi last:border-b-0 hover:bg-dolgu transition">
                            <td className="py-3 pl-5 pr-4 font-bold text-artis">{item.sembol}</td>
                            <td className="py-3 px-4 text-right text-murekkep-2 font-medium">{item.lot}</td>
                            <td className="py-3 px-4 text-right">{tl(item.maliyet)}</td>
                            <td className="py-3 px-4 text-right">
                              {tl(guncelFiyat)}
                              {fiyatEskiMi(item) && <span className="ml-2 text-xs text-uyari">son veri</span>}
                            </td>
                            <td className="py-3 px-4 text-right">{tl(guncelFiyat * item.lot)}</td>
                            <td className={`py-3 px-4 text-right font-medium ${karRengi(karZarar)}`}>
                              {isaretliTl(karZarar)} ({isaretliYuzde(karZararYuzde)})
                            </td>
                            <td className="py-3 pl-4 pr-5 text-right">
                              <button
                                onClick={() => { hisseSec(guncelVeri); setIslemTipi('SAT'); setAktifSekme('piyasa'); }}
                                disabled={!guncelVeri}
                                title={guncelVeri ? undefined : 'Güncel fiyat alınamadı'}
                                className="bg-dolgu hover:bg-[#a3271f] hover:text-white text-murekkep px-4 py-1.5 rounded-full text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-dolgu"
                              >
                                Sat
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {aktifSekme === 'gecmis' && (
          <section className="bg-yuzey rounded-3xl p-6">
            <h3 className="text-lg font-medium border-b border-cizgi pb-4 mb-4">İşlem Kayıtları (Trade Logs)</h3>

            
            {islemGecmisi.length === 0 ? (
              <div className="text-center py-8 text-murekkep-3">Henüz hiçbir alım/satım yapmadınız.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-cizgi text-murekkep-3 text-sm">
                      <th className="pb-3 pl-2">Tarih / Saat</th>
                      <th className="pb-3 text-center">İşlem</th>
                      <th className="pb-3">Sembol</th>
                      <th className="pb-3 text-right">Fiyat</th>
                      <th className="pb-3 text-right">Lot</th>
                      <th className="pb-3 text-right pr-2">Toplam Tutar</th>
                      {/*Geçmişe gerçekleşen kâr/zarar sütunu eklendi. */}
                      <th className="pb-3 text-right pr-2">Kâr/Zarar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {islemGecmisi.map((islem) => (
                      <tr key={islem.id} className="border-b border-cizgi hover:bg-dolgu transition">
                        <td className="py-4 pl-2 text-sm text-murekkep-2">{islem.tarih}</td>
                        <td className="py-4 text-center">
                          <span className={`px-2 py-1 text-xs font-bold rounded-full ${islem.tip === 'AL' ? 'bg-artis/10 text-artis' : 'bg-azalis/10 text-azalis'}`}>
                            {islem.tip}
                          </span>
                        </td>
                        <td className="py-4 font-bold text-murekkep">
                          {islem.sembol}
                          {/* Bölünmeyle düzeltilen ve bölünme küsuratı olarak satılan kayıtlar işaretlenir. */}
                          {islem.bolunme > 1 && <span className="ml-2 text-xs font-normal text-uyari">bölünme ×{islem.bolunme.toLocaleString('tr-TR')}</span>}
                          {islem.kusurat && <span className="ml-2 text-xs font-normal text-uyari">küsurat</span>}
                        </td>
                        <td className="py-4 text-right text-sm">{islem.fiyat.toFixed(2)} ₺</td>
                        <td className="py-4 text-right text-sm">{islem.lot.toLocaleString('tr-TR', { maximumFractionDigits: 4 })}</td>
                        <td className="py-4 text-right pr-2 font-medium">
                          {islem.tutar.toLocaleString('tr-TR', {minimumFractionDigits: 2})} ₺
                          {/* Masraf kesilen işlemlerde tutarın altında masraf bilgisi gösterilir. */}
                          {islem.masraf > 0 && (
                            <div className="text-xs font-normal text-murekkep-3">masraf {tl(islem.masraf)}</div>
                          )}
                        </td>
                        {Number.isFinite(islem.karZarar) ? (
                          <td className={`py-4 text-right pr-2 font-medium ${islem.karZarar >= 0 ? 'text-artis' : 'text-azalis'}`}>
                            {islem.karZarar > 0 ? '+' : ''}{islem.karZarar.toLocaleString('tr-TR', {minimumFractionDigits: 2})} ₺
                          </td>
                        ) : (
                          <td className="py-4 text-right pr-2 font-medium text-murekkep-3">—</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/*Nakit hareketleri tablosu. */}
            <h3 className="text-lg font-medium border-b border-cizgi pb-4 mb-4 mt-8">Nakit Hareketleri</h3>
            {nakitHareketleri.length === 0 ? (
              <div className="text-center py-8 text-murekkep-3">Henüz nakit hareketi yok.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-cizgi text-murekkep-3 text-sm">
                      <th className="pb-3 pl-2">Tarih / Saat</th>
                      <th className="pb-3">Tür</th>
                      <th className="pb-3">Açıklama</th>
                      <th className="pb-3 text-right pr-2">Tutar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nakitHareketleri.map((hareket) => (
                      <tr key={hareket.id} className="border-b border-cizgi hover:bg-dolgu transition">
                        <td className="py-4 pl-2 text-sm text-murekkep-2">{hareket.tarih}</td>
                        <td className="py-4 text-sm">{hareket.tip}</td>
                        <td className="py-4 text-sm text-murekkep-2">{hareket.aciklama}</td>
                        <td className={`py-4 text-right pr-2 font-medium ${hareket.tutar >= 0 ? 'text-artis' : 'text-azalis'}`}>
                          {hareket.tutar > 0 ? '+' : ''}{hareket.tutar.toLocaleString('tr-TR', {minimumFractionDigits: 2})} ₺
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
      {/* Her sayfada görünen uyarı ve kaynak kod bağlantısı. */}
      {/* Veri kaynakları, bağımsızlık ve marka bildirimi eklendi. */}
      <footer className="border-t border-cizgi px-4 sm:px-7 py-4 text-xs text-murekkep-3 flex flex-wrap justify-between gap-x-6 gap-y-2">
        <div className="space-y-1 max-w-4xl">
          <p>Eğitim amaçlı, ticari olmayan bir simülasyondur. Gerçek emir gönderilmez, gerçek para kullanılmaz, yatırım tavsiyesi değildir.</p>
          <p>Fiyatlar Yahoo Finance'ten gecikmeli alınır ve doğruluğu garanti edilmez. Şirket adları İş Yatırım'dan, endeks üyeleri ve sektörler KAP'tan alınır.</p>
          <p>Bu site Borsa İstanbul, Yahoo, KAP veya İş Yatırım ile bağlantılı değildir. BIST ve BIST 100, Borsa İstanbul A.Ş.'nin markalarıdır.</p>
        </div>
        <a href="https://github.com/ibrahim1y/BIST-Terminal" target="_blank" rel="noreferrer" className="hover:text-murekkep transition">Kaynak kod: GitHub</a>
      </footer>
    </div>
  )
}


export default App