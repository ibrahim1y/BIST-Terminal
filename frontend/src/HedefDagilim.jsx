// Portföy hedef dağılımı (sepet) yönetimi ve yeniden dengeleme kartı bileşeni.
import { useState } from 'react';
import { mevcutDagilim, toplamOran } from './sepet';

const yuzdeYaz = (deger) =>
  `%${deger.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;

// Fark Türkçe yüzde biçiminde ve işaretle yazılır (ör. +%5,0, −%58,2).
const farkYaz = (deger) => {
  const isaret = deger > 0.05 ? '+' : deger < -0.05 ? '−' : '';
  return `${isaret}%${Math.abs(deger).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
};

const farkRengi = (deger) => {
  if (Math.abs(deger) < 0.05) return 'text-murekkep-3';
  return deger > 0 ? 'text-artis' : 'text-azalis';
};

// Kullanıcının hedef hisse oranlarını kurmasını ve portföyü yeniden dengelemesini sağlar.
export default function HedefDagilim({ hedefler, portfoy, fiyatlar, nakit, ekle, sil, dengele }) {
  const [sembol, setSembol] = useState('');
  const [oran, setOran] = useState('');

  const dagilim = mevcutDagilim(portfoy, fiyatlar, nakit);
  const mevcutHarita = new Map(dagilim.satirlar.map(s => [s.sembol, s.oran]));
  const toplam = toplamOran(hedefler);
  const nakitHedef = Math.max(0, 100 - toplam);
  const nakitFark = dagilim.nakitOran - nakitHedef;

  const gonder = (e) => {
    e.preventDefault();
    const temizSembol = sembol.trim().toUpperCase();
    const sayiOran = Number(oran.trim());
    const sonuc = ekle(temizSembol, sayiOran);
    if (sonuc !== false && !sonuc?.hata) {
      setSembol('');
      setOran('');
    }
  };

  return (
    <section className="min-w-0 bg-yuzey rounded-3xl p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-murekkep-2 font-medium">Hedef Dağılım</h4>
        <span className="text-xs text-murekkep-3">Toplam %{toplam} · Nakit %{nakitHedef}</span>
      </div>

      <form onSubmit={gonder} className="flex flex-wrap gap-2">
        <input
          type="text"
          maxLength={12}
          value={sembol}
          onChange={(e) => setSembol(e.target.value.toUpperCase())}
          aria-label="Hedef hisse sembolü"
          placeholder="Sembol (ör. THYAO)"
          className="min-w-0 flex-1 basis-32 bg-yuzey border border-cizgi-koyu rounded-xl px-3 py-2 text-sm text-murekkep uppercase focus:outline-none focus:border-vurgu transition"
        />
        <input
          type="number"
          min="1"
          max="100"
          step="1"
          value={oran}
          onChange={(e) => setOran(e.target.value)}
          aria-label="Hedef oran yüzdesi"
          placeholder="Oran (%)"
          className="w-24 bg-yuzey border border-cizgi-koyu rounded-xl px-3 py-2 text-sm text-murekkep focus:outline-none focus:border-vurgu transition"
        />
        <button
          type="submit"
          className="bg-dolgu hover:bg-dolgu-koyu text-murekkep px-4 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap"
        >
          Ekle
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
          <thead>
            <tr className="border-b border-cizgi text-murekkep-3 text-xs">
              <th className="py-2 pr-3 font-medium">Sembol</th>
              <th className="py-2 px-2 text-right font-medium">Hedef %</th>
              <th className="py-2 px-2 text-right font-medium">Mevcut %</th>
              <th className="py-2 px-2 text-right font-medium">Fark</th>
              <th className="py-2 pl-2 text-right font-medium">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {hedefler.map(h => {
              const mevcutOran = mevcutHarita.get(h.sembol) ?? 0;
              const fark = mevcutOran - h.oran;
              return (
                <tr key={h.sembol} className="border-b border-cizgi hover:bg-dolgu transition">
                  <td className="py-2 pr-3 font-semibold text-murekkep">{h.sembol}</td>
                  <td className="py-2 px-2 text-right text-murekkep-2">{yuzdeYaz(h.oran)}</td>
                  <td className="py-2 px-2 text-right text-murekkep-2">{yuzdeYaz(mevcutOran)}</td>
                  <td className={`py-2 px-2 text-right font-medium ${farkRengi(fark)}`}>{farkYaz(fark)}</td>
                  <td className="py-2 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => sil(h.sembol)}
                      aria-label={`${h.sembol} hedefini sil`}
                      className="min-h-8 px-2.5 py-1 rounded-full text-xs text-murekkep-3 hover:bg-dolgu hover:text-azalis transition"
                    >
                      Sil
                    </button>
                  </td>
                </tr>
              );
            })}
            <tr className="border-b border-cizgi last:border-b-0">
              <td className="py-2 pr-3 font-medium text-murekkep-2">Nakit</td>
              <td className="py-2 px-2 text-right text-murekkep-2">{yuzdeYaz(nakitHedef)}</td>
              <td className="py-2 px-2 text-right text-murekkep-2">{yuzdeYaz(dagilim.nakitOran)}</td>
              <td className={`py-2 px-2 text-right font-medium ${farkRengi(nakitFark)}`}>{farkYaz(nakitFark)}</td>
              <td className="py-2 pl-2 text-right text-murekkep-3">—</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="space-y-2 pt-1">
        <p className="text-xs text-murekkep-3">
          Kalan yüzde nakit hedefi olarak ayrılır. Yeniden dengeleme önce işlem özetini gösterir, onayınızla tek seferde uygular.
        </p>
        <button
          type="button"
          onClick={dengele}
          disabled={hedefler.length === 0}
          className="w-full bg-vurgu hover:bg-vurgu-koyu text-white py-2.5 px-4 rounded-full text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Yeniden dengele
        </button>
      </div>
    </section>
  );
}
