// Üst şerit: portföy değeri, maliyet ve seçilen dönemin kâr/zararı.
import { useState } from 'react';
import { donemKari, isaretliTl, isaretliYuzde, karRengi, tl } from './portfoy';

const PortfoyOzetSeridi = ({ portfoyDegeri, toplamMaliyet, donemler, donemKariVerisi, sonFiyatlar }) => {
  const [donemSirasi, setDonemSirasi] = useState(0);
  const donem = donemler[donemSirasi];
  const pozisyonlar = donemKariVerisi?.periods[donem.kod];
  const kar = pozisyonlar ? donemKari(pozisyonlar, sonFiyatlar, donemKariVerisi.last_prices) : null;

  return (
    <section className="grid sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.2fr)] items-end">
      <div className="min-w-0 px-1 py-3">
        <p className="text-murekkep-3 mb-1">Portföy Değeri</p>
        <p className="font-baslik text-4xl sm:text-6xl font-semibold tracking-tight tabular-nums text-murekkep">{tl(portfoyDegeri)}</p>
      </div>
      <div className="min-w-0 px-1 py-3 sm:px-5">
        <p className="text-murekkep-3 text-xs mb-2">Toplam Maliyet</p>
        <p className="text-xl font-semibold tabular-nums text-murekkep">{tl(toplamMaliyet)}</p>
      </div>
      <div className="min-w-0 px-1 py-3 sm:px-5">
        <div className="flex items-center gap-2 mb-2">
          <p className="text-murekkep-3 text-xs">Portföy Kâr / Zarar</p>
          <button
            onClick={() => setDonemSirasi((donemSirasi + 1) % donemler.length)}
            aria-label={`Dönemi değiştir, şu an ${donem.ad}`}
            // Dokunma alanı büyütüldü.
            className="min-h-7 min-w-9 bg-vurgu hover:bg-vurgu-koyu text-white px-2.5 py-1 rounded-full text-xs font-medium transition"
          >
            {donem.ad}
          </button>
        </div>
        {kar ? (
          <>
            <p className={`text-xl font-semibold tabular-nums ${karRengi(kar.tutar)}`}>{isaretliTl(kar.tutar)}</p>
            <p className={`text-sm font-medium mt-1 ${karRengi(kar.tutar)}`}>{isaretliYuzde(kar.yuzde)}</p>
          </>
        ) : (
          <p className="text-xl font-semibold tabular-nums text-murekkep-3">—</p>
        )}
      </div>
    </section>
  );
};

export default PortfoyOzetSeridi;
