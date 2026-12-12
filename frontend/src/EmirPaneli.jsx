// Seçili hisse için bekleyen limit ve stop emirlerini yöneten panel bileşeni.
import { useState } from 'react';
import {
  EMIR_TURLERI,
  EN_FAZLA_GUN,
  TUR_ADLARI,
  VARSAYILAN_GUN,
  ayrilanLot,
  ayrilanNakit,
  emirAciklamasi,
} from './emir';
import { lotMiktariniCoz, tl, tutarCoz } from './portfoy';
// Bekleyen emir formunda tahmini komisyon + BSMV gösterimi için içe aktarılır.
import { islemMasrafi } from './komisyon';

const TUR_ACIKLAMALARI = {
  LIMIT_AL: 'Fiyat bu seviyeye düşerse belirtilen lot piyasa fiyatından alınır.',
  LIMIT_SAT: 'Fiyat bu seviyeye çıkarsa elinizdeki lotlar piyasa fiyatından satılır.',
  STOP_SAT: 'Fiyat bu seviyeye düşerse elinizdeki lotlar piyasa fiyatından satılır.',
};

const KISA_ETIKETLER = {
  LIMIT_AL: 'Limit al',
  LIMIT_SAT: 'Limit sat',
  STOP_SAT: 'Zarar kes',
};

// Kullanıcı seçili hisse için bekleyen emir verir ve mevcut emirleri iptal edebilir.
// İsteğe bağlı komisyonOnbinde prop'u ile tahmini masraf hesaplanır.
export default function EmirPaneli({ sembol, guncelFiyat, eldekiLot, nakit, emirler, ekle, sil, komisyonOnbinde = 0 }) {
  const [tur, setTur] = useState('LIMIT_AL');
  const [hedef, setHedef] = useState('');
  const [lot, setLot] = useState('');
  const [gun, setGun] = useState(String(VARSAYILAN_GUN));

  const buHisse = emirler.filter(e => e.sembol === sembol);
  const digerleri = emirler.length - buHisse.length;
  const kalanNakit = Math.max(0, (Number.isFinite(nakit) ? nakit : 0) - ayrilanNakit(emirler));
  const kalanLot = Math.max(0, (Number.isFinite(eldekiLot) ? eldekiLot : 0) - ayrilanLot(emirler, sembol));
  const onizlemeHedef = tutarCoz(hedef.trim().replace(',', '.'));
  const onizlemeLot = lotMiktariniCoz(lot.trim());
  const tahminiMasraf = komisyonOnbinde > 0 && onizlemeHedef && onizlemeLot
    ? islemMasrafi(onizlemeHedef * onizlemeLot, komisyonOnbinde)
    : null;

  const gonder = (e) => {
    e.preventDefault();
    const cozulmusHedef = tutarCoz(hedef.trim().replace(',', '.')) ?? NaN;
    const cozulmusLot = lotMiktariniCoz(lot.trim()) ?? NaN;
    const cozulmusGun = lotMiktariniCoz(gun.trim()) ?? NaN;
    const sonuc = ekle({ tur, hedef: cozulmusHedef, lot: cozulmusLot, gun: cozulmusGun });
    if (sonuc !== false && !sonuc?.hata) {
      setHedef('');
      setLot('');
    }
  };

  return (
    <div className="p-4 border-b border-cizgi space-y-2.5">
      <h3 className="text-[11px] font-semibold tracking-widest uppercase text-murekkep-3">Bekleyen emirler</h3>
      <div className="grid grid-cols-3 gap-1">
        {EMIR_TURLERI.map(kod => (
          <button
            key={kod}
            type="button"
            onClick={() => setTur(kod)}
            aria-pressed={tur === kod}
            title={TUR_ADLARI[kod]}
            className={`py-1.5 px-2 rounded-full text-xs font-medium transition whitespace-nowrap ${
              tur === kod ? 'bg-murekkep text-zemin' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'
            }`}
          >
            {KISA_ETIKETLER[kod]}
          </button>
        ))}
      </div>
      <p className="text-xs text-murekkep-3">{TUR_ACIKLAMALARI[tur]}</p>
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-murekkep-3">
        <span>
          {tur === 'LIMIT_AL' ? 'Boştaki nakit: ' : 'Emre açık lot: '}
          <span className="font-medium text-murekkep">{tur === 'LIMIT_AL' ? tl(kalanNakit) : kalanLot}</span>
        </span>
        {Number.isFinite(guncelFiyat) && (
          <span>
            Güncel: <span className="font-medium text-murekkep">{tl(guncelFiyat)}</span>
          </span>
        )}
      </div>
      <form onSubmit={gonder} className="space-y-2">
        <div className="flex gap-2">
          <input
            inputMode="decimal"
            value={hedef}
            onChange={(e) => setHedef(e.target.value)}
            aria-label={`${sembol} emri için hedef fiyat`}
            placeholder="Hedef fiyat (₺)"
            className="min-w-0 flex-1 bg-yuzey border border-cizgi-koyu rounded-xl px-3 py-2 text-sm text-murekkep focus:outline-none focus:border-vurgu transition"
          />
          <input
            inputMode="numeric"
            value={lot}
            onChange={(e) => setLot(e.target.value)}
            aria-label={`${sembol} emri için lot miktarı`}
            placeholder="Lot"
            className="w-24 bg-yuzey border border-cizgi-koyu rounded-xl px-3 py-2 text-sm text-murekkep focus:outline-none focus:border-vurgu transition"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            min="1"
            max={EN_FAZLA_GUN}
            step="1"
            value={gun}
            onChange={(e) => setGun(e.target.value)}
            aria-label="Geçerlilik süresi (gün)"
            placeholder={`Gün (1-${EN_FAZLA_GUN})`}
            className="min-w-0 flex-1 bg-yuzey border border-cizgi-koyu rounded-xl px-3 py-2 text-sm text-murekkep focus:outline-none focus:border-vurgu transition"
          />
          <button
            type="submit"
            className="bg-dolgu hover:bg-dolgu-koyu text-murekkep px-4 rounded-xl text-sm font-medium transition whitespace-nowrap"
          >
            Emri ver
          </button>
        </div>
      </form>
      {/* Oran sıfırdan büyük ve geçerli hedef/lot girilmişse tahmini masraf gösterilir. */}
      {tahminiMasraf && (
        <p className="text-xs text-murekkep-3">
          Komisyon + BSMV: <span className="font-medium text-murekkep">{tl(tahminiMasraf.toplam)}</span>
        </p>
      )}
      {buHisse.length > 0 && (
        <ul className="space-y-1.5">
          {buHisse.map(e => (
            <li
              key={e.id}
              className="flex items-start justify-between gap-2 text-sm border-t border-cizgi pt-1.5 first:border-t-0 first:pt-0"
            >
              <div className="min-w-0">
                <p className="text-murekkep">{emirAciklamasi(e)}</p>
                <p className="text-xs text-murekkep-3">
                  Son geçerlilik: {new Date(e.sonGecerlilik).toLocaleDateString('tr-TR')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => sil(e.id)}
                aria-label={`${emirAciklamasi(e)} emrini iptal et`}
                className="shrink-0 px-2.5 py-1 rounded-full text-xs text-murekkep-3 hover:bg-dolgu hover:text-azalis transition"
              >
                İptal
              </button>
            </li>
          ))}
        </ul>
      )}
      {digerleri > 0 && <p className="text-xs text-murekkep-3">Diğer hisselerde {digerleri} bekleyen emir var.</p>}
    </div>
  );
}
