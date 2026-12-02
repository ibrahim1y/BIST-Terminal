import { useEffect, useRef, useSyncExternalStore } from 'react';
import { diyalogAboneligi, gorunenDiyalog } from './bildirim';

// Bildirim ve onay pencerelerinin görünümü.
export default function Diyalog() {
  const pencere = useSyncExternalStore(diyalogAboneligi, gorunenDiyalog);
  const dugme = useRef(null);
  useEffect(() => { if (pencere) dugme.current?.focus(); }, [pencere]);
  if (!pencere) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={pencere.onay ? 'Onay' : 'Bilgi'}
        onKeyDown={(e) => { if (e.key === 'Escape') pencere.kapat(false); }}
        className="acilir-gecis w-full max-w-sm bg-yuzey rounded-3xl p-6 space-y-4"
      >
        <p className="text-sm text-murekkep whitespace-pre-line">{pencere.mesaj}</p>
        <div className="flex gap-2 justify-end">
          {pencere.onay && (
            <button
              onClick={() => pencere.kapat(false)}
              className="bg-dolgu hover:bg-dolgu-koyu text-murekkep px-5 py-2.5 rounded-full text-sm font-semibold transition"
            >
              Vazgeç
            </button>
          )}
          <button
            ref={dugme}
            onClick={() => pencere.kapat(true)}
            className="bg-vurgu hover:bg-vurgu-koyu text-white px-5 py-2.5 rounded-full text-sm font-semibold transition"
          >
            Tamam
          </button>
        </div>
      </div>
    </div>
  );
}
