// Portföyün BIST 100 endeksine karşı zaman ağırlıklı performans grafiği ve ölçüleri.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createChart, LineStyle } from 'lightweight-charts';
import { analizIslemleri, karRengi } from './portfoy';
import { PERFORMANS_DONEMLERI, olcuBicimle, ozetCumlesi } from './performans';
import { useTema } from './tema';

const tarihYaz = (tarih) => new Date(`${tarih}T00:00:00`).toLocaleDateString('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const endeksYaz = (deger) => deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const vurguRengi = (yedek) => {
  if (typeof window === 'undefined') return yedek;
  return getComputedStyle(document.documentElement).getPropertyValue('--color-vurgu').trim() || yedek;
};

const Mesaj = ({ children }) => (
  <div className="icerik-gecisi w-full h-full flex items-center justify-center text-murekkep-3 text-sm">{children}</div>
);

const OlcuKutusu = ({ baslik, deger, alt, renk = 'text-murekkep' }) => (
  <div className="bg-dolgu rounded-2xl px-3.5 py-2.5 min-w-0">
    <p className="text-xs text-murekkep-3 truncate">{baslik}</p>
    <p className={`text-sm font-semibold tabular-nums mt-0.5 ${renk}`}>{deger}</p>
    {alt && <p className="text-[11px] text-murekkep-3 tabular-nums mt-0.5">{alt}</p>}
  </div>
);

// Portföy ve BIST 100 serilerini 100 tabanında aynı çizelgede gösterir.
const PerformansCizelgesi = ({ seri }) => {
  const kapsayiciRef = useRef(null);
  const chartRef = useRef(null);
  const portfoySeriRef = useRef(null);
  const endeksSeriRef = useRef(null);
  const [imlec, setImlec] = useState(null);
  const tema = useTema();

  useEffect(() => {
    const kapsayici = kapsayiciRef.current;
    const portfoyRengi = vurguRengi(tema.artis);
    const chart = createChart(kapsayici, {
      layout: { background: { type: 'solid', color: tema.zemin }, textColor: tema.yazi },
      grid: { vertLines: { color: tema.izgara, style: 1 }, horzLines: { color: tema.izgara, style: 1 } },
      width: kapsayici.clientWidth || 450,
      height: kapsayici.clientHeight || 250,
      localization: {
        locale: 'tr-TR',
        priceFormatter: (deger) => deger.toLocaleString('tr-TR', { maximumFractionDigits: 2 }),
      },
      rightPriceScale: { borderColor: tema.cerceve },
      timeScale: { borderColor: tema.cerceve, timeVisible: false, secondsVisible: false },
    });

    const portfoySerisi = chart.addLineSeries({
      color: portfoyRengi,
      lineWidth: 2,
      priceLineVisible: false,
    });
    portfoySerisi.createPriceLine({
      price: 100,
      color: tema.cerceve,
      lineWidth: 1,
      lineStyle: LineStyle.Dotted,
      axisLabelVisible: false,
    });

    const endeksSerisi = chart.addLineSeries({
      color: tema.yazi,
      lineWidth: 1.5,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
    });

    chartRef.current = chart;
    portfoySeriRef.current = portfoySerisi;
    endeksSeriRef.current = endeksSerisi;

    chart.subscribeCrosshairMove((olay) => {
      setImlec(olay.point && olay.logical !== undefined ? { sira: olay.logical, x: olay.point.x, genislik: kapsayici.clientWidth } : null);
    });

    const resizeObserver = new ResizeObserver((girdiler) => {
      const { width, height } = girdiler[0].contentRect;
      if (width > 0 && height > 0) chart.applyOptions({ width, height });
    });
    resizeObserver.observe(kapsayici);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
    };
  }, [tema]);

  useEffect(() => {
    if (!portfoySeriRef.current || !endeksSeriRef.current) return;
    const noktaGoster = seri.length <= 2;
    portfoySeriRef.current.applyOptions({ pointMarkersVisible: noktaGoster });
    endeksSeriRef.current.applyOptions({ pointMarkersVisible: noktaGoster });
    portfoySeriRef.current.setData(seri.map((g) => ({ time: g.date, value: g.portfoy })));
    endeksSeriRef.current.setData(seri.map((g) => ({ time: g.date, value: g.endeks })));
    chartRef.current.timeScale().fitContent();
  }, [seri, tema]);

  const gun = imlec && Number.isInteger(imlec.sira) ? seri[imlec.sira] : null;

  return (
    <div className="icerik-gecisi relative w-full h-full">
      <div ref={kapsayiciRef} className="w-full h-full" />
      {gun && (
        <div
          className="absolute top-2 z-10 w-52 pointer-events-none bg-yuzey border border-cizgi rounded-2xl p-3 text-xs space-y-1 shadow-lg"
          style={{ left: imlec.x < imlec.genislik / 2 ? imlec.x + 16 : imlec.x - 224 }}
        >
          <p className="font-medium text-murekkep mb-1.5">{tarihYaz(gun.date)}</p>
          <div className="flex justify-between gap-4">
            <span className="text-murekkep-3">Portföy</span>
            <span className="font-medium text-murekkep tabular-nums">{endeksYaz(gun.portfoy)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-murekkep-3">BIST 100</span>
            <span className="font-medium text-murekkep-2 tabular-nums">{endeksYaz(gun.endeks)}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default function PerformansKarti({ islemler }) {
  const [donem, setDonem] = useState('tum');
  const govde = useMemo(() => JSON.stringify(analizIslemleri(islemler)), [islemler]);
  const islemVar = govde !== '[]';
  const istekAnahtari = `${donem}|${govde}`;
  // Sonuç dönem ve işlem anahtarıyla tutulur; geciken eski yanıt yeni seçimin üzerine yazılmaz.
  const [sonuc, setSonuc] = useState({ anahtar: null, veri: null, hata: false });

  useEffect(() => {
    if (!islemVar) return;
    let iptal = false;
    fetch(`/api/performans?donem=${donem}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: govde,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((veri) => {
        if (!iptal) setSonuc({ anahtar: istekAnahtari, veri, hata: false });
      })
      .catch(() => {
        if (!iptal) setSonuc({ anahtar: istekAnahtari, veri: null, hata: true });
      });
    return () => { iptal = true; };
  }, [donem, govde, islemVar, istekAnahtari]);

  const yukleniyor = islemVar && sonuc.anahtar !== istekAnahtari;
  const hata = islemVar && sonuc.anahtar === istekAnahtari && sonuc.hata;
  const veri = islemVar && sonuc.anahtar === istekAnahtari ? sonuc.veri : null;
  const seri = veri?.seri ?? [];
  const olculer = veri?.olculer ?? null;
  const eksikFiyatlar = veri?.uyarilar?.eksik_fiyatlar ?? [];
  const ozet = ozetCumlesi(olculer);

  const dugmeStili = (secili) =>
    `px-3 py-1.5 rounded-full text-xs font-medium transition ${secili ? 'bg-murekkep text-zemin' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'}`;

  return (
    <section className="min-w-0 bg-yuzey rounded-3xl">
      <div className="flex flex-wrap justify-between items-start gap-2 p-5 pb-3">
        <div>
          <h4 className="text-murekkep-2 font-medium">BIST 100&apos;e Karşı Performans</h4>
          <p className="text-xs text-murekkep-3 mt-1">
            Zaman ağırlıklı getiri (100 tabanlı). Nakit giriş ve çıkışları getiriyi bozmaz.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {PERFORMANS_DONEMLERI.map((secenek) => (
            <button key={secenek.kod} onClick={() => setDonem(secenek.kod)} className={dugmeStili(donem === secenek.kod)}>
              {secenek.ad}
            </button>
          ))}
        </div>
      </div>

      {!islemVar ? (
        <div className="h-44 px-5 pb-5">
          <Mesaj>BIST 100 karşılaştırması için işlem kaydı bulunamadı.</Mesaj>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4 px-5 pb-2 text-xs text-murekkep-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-vurgu rounded-full" />
              Portföy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-murekkep-3" />
              BIST 100
            </span>
          </div>

          <div className="h-72 w-full px-2 pb-2 overflow-hidden">
            {yukleniyor ? (
              <Mesaj>Performans verisi yükleniyor...</Mesaj>
            ) : hata ? (
              <Mesaj>Performans verisi alınamadı.</Mesaj>
            ) : seri.length > 0 ? (
              <PerformansCizelgesi key={donem} seri={seri} />
            ) : (
              <Mesaj>Bu dönem için karşılaştırma verisi bulunamadı.</Mesaj>
            )}
          </div>

          {olculer && (
            <div className="px-5 pb-5 pt-2 space-y-3">
              {ozet && <p className="text-sm text-murekkep-2">{ozet}</p>}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <OlcuKutusu
                  baslik="Portföy Getirisi"
                  deger={olcuBicimle(olculer.portfoy_getiri_yuzde, 'yuzde')}
                  alt={`BIST 100: ${olcuBicimle(olculer.endeks_getiri_yuzde, 'yuzde')}`}
                  renk={karRengi(olculer.portfoy_getiri_yuzde)}
                />
                <OlcuKutusu
                  baslik="Endekse Fark"
                  deger={`${olcuBicimle(olculer.fark_yuzde, 'yuzde')} puan`}
                  renk={karRengi(olculer.fark_yuzde)}
                />
                <OlcuKutusu
                  baslik="Yıllık Oynaklık"
                  deger={olcuBicimle(olculer.yillik_oynaklik_yuzde?.portfoy, 'yuzde')}
                  alt={`BIST 100: ${olcuBicimle(olculer.yillik_oynaklik_yuzde?.endeks, 'yuzde')}`}
                />
                <OlcuKutusu
                  baslik="En Büyük Düşüş"
                  deger={olcuBicimle(olculer.en_buyuk_dusus_yuzde?.portfoy, 'yuzde')}
                  alt={`BIST 100: ${olcuBicimle(olculer.en_buyuk_dusus_yuzde?.endeks, 'yuzde')}`}
                  renk="text-azalis"
                />
                <OlcuKutusu
                  baslik="Beta"
                  deger={olcuBicimle(olculer.beta, 'sayi')}
                />
                <OlcuKutusu
                  baslik="Korelasyon"
                  deger={olcuBicimle(olculer.korelasyon, 'sayi')}
                  alt={`${olculer.gun_sayisi} işlem günü`}
                />
              </div>
            </div>
          )}

          {!yukleniyor && eksikFiyatlar.length > 0 && (
            <p className="text-xs text-uyari px-5 pb-4">
              Kapanış fiyatı alınamayan günlerde son işlem fiyatıyla hesaplandı: {eksikFiyatlar.map((t) => t.replace(/\.IS$/, '')).join(', ')}
            </p>
          )}
        </>
      )}
    </section>
  );
}
