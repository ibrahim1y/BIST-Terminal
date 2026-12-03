import { useState } from 'react';

const fiyatYaz = (deger) => deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Seçili hissenin fiyat alarmları. Hedef fiyat girilir; fiyat hedefe ulaşınca bildirim gelir ve alarm silinir.
// Diğer hisselerde kurulu alarmların sayısı da gösterilir; hepsi aynı listede saklanır.
export default function FiyatAlarmi({ sembol, alarmlar, ekle, sil }) {
  const [hedef, setHedef] = useState('');
  const buHisse = alarmlar.filter(a => a.sembol === sembol).sort((a, b) => b.hedef - a.hedef);
  const digerleri = alarmlar.length - buHisse.length;

  const kur = (e) => {
    e.preventDefault();
    if (ekle(Number(hedef.replace(',', '.')))) setHedef('');
  };

  return (
    <div className="p-4 border-b border-cizgi space-y-2.5">
      <h3 className="text-[11px] font-semibold tracking-widest text-murekkep-3">FİYAT ALARMI</h3>
      <form onSubmit={kur} className="flex gap-2">
        <input
          inputMode="decimal"
          value={hedef}
          onChange={(e) => setHedef(e.target.value)}
          aria-label={`${sembol} için hedef fiyat`}
          placeholder="Hedef fiyat (₺)"
          className="min-w-0 flex-1 bg-yuzey border border-cizgi-koyu rounded-xl px-4 py-2 text-murekkep focus:outline-none focus:border-vurgu transition"
        />
        <button type="submit" className="bg-dolgu hover:bg-dolgu-koyu text-murekkep px-4 rounded-xl text-sm font-medium transition whitespace-nowrap">
          Alarm kur
        </button>
      </form>
      {buHisse.length > 0 && (
        <ul className="space-y-1">
          {buHisse.map(a => (
            <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="text-murekkep">
                {a.yon === 'UST' ? '▲' : '▼'} {fiyatYaz(a.hedef)} ₺
                <span className="text-murekkep-3"> {a.yon === 'UST' ? 've üstüne çıkınca' : 've altına inince'}</span>
              </span>
              <button
                type="button"
                onClick={() => sil(a.id)}
                aria-label={`${fiyatYaz(a.hedef)} ₺ alarmını sil`}
                className="px-2 py-1 rounded-full text-murekkep-3 hover:bg-dolgu hover:text-murekkep transition"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {digerleri > 0 && <p className="text-xs text-murekkep-3">Diğer hisselerde {digerleri} alarm kurulu.</p>}
    </div>
  );
}
