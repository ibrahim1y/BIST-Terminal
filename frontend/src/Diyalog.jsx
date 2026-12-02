import { useEffect, useRef, useSyncExternalStore } from 'react';
import { diyalogAboneligi, gorunenDiyalog } from './bildirim';

// Bildirim ve onay pencerelerinin görünümü.
export default function Diyalog() {
  const pencere = useSyncExternalStore(diyalogAboneligi, gorunenDiyalog);
  const dugme = useRef(null);
  useEffect(() => { if (pencere) dugme.current?.focus(); }, [pencere]);
  if (!pencere) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={pencere.onay ? 'Onay' : 'Bilgi'}
        onKeyDown={(e) => { if (e.key === 'Escape') pencere.kapat(false); }}
        className="acilir-gecis w-full max-w-sm bg-black border border-white rounded-xl p-5 space-y-4"
      >
        <p className="text-sm text-slate-200 whitespace-pre-line">{pencere.mesaj}</p>
        <div className="flex gap-2 justify-end">
          {pencere.onay && (
            <button
              onClick={() => pencere.kapat(false)}
              className="border border-white hover:bg-white/10 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
            >
              Vazgeç
            </button>
          )}
          <button
            ref={dugme}
            onClick={() => pencere.kapat(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
          >
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
}
