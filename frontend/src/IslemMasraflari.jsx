// İşlem komisyonu oranı seçimi ve ödenen masraf özeti kartı bileşeni.
import { KOMISYON_SECENEKLERI, komisyonOrani, masrafOzeti } from './komisyon';
import { isaretliTl, karRengi, tl } from './portfoy';

// Kullanıcıya komisyon tarifesini seçtirir, toplam masraf ile brüt/net gerçekleşen kârı gösterir.
export default function IslemMasraflari({ ayarlar, ayarDegistir, islemler, nakitHareketleri }) {
  const seciliOnbinde = komisyonOrani(ayarlar);
  const ozet = masrafOzeti(islemler, nakitHareketleri);

  return (
    <section className="min-w-0 bg-yuzey rounded-3xl p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-murekkep-2 font-medium">İşlem Masrafları</h4>
        <span className="text-xs text-murekkep-3">
          {KOMISYON_SECENEKLERI.find(s => s.onbinde === seciliOnbinde)?.ad}
        </span>
      </div>

      {/* Komisyon oranı segment düğmeleri. */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="group" aria-label="Komisyon oranı">
        {KOMISYON_SECENEKLERI.map((secenek) => {
          const aktif = seciliOnbinde === secenek.onbinde;
          return (
            <button
              key={secenek.onbinde}
              type="button"
              onClick={() => ayarDegistir(secenek.onbinde)}
              aria-pressed={aktif}
              className={`py-2 px-3 rounded-full text-xs font-medium transition whitespace-nowrap ${
                aktif ? 'bg-vurgu text-white font-semibold' : 'bg-dolgu text-murekkep-2 hover:bg-dolgu-koyu'
              }`}
            >
              {secenek.ad}
            </button>
          );
        })}
      </div>

      {/* Ödenen masraf ve gerçekleşen kâr özeti. */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-dolgu rounded-2xl p-3">
          <p className="text-xs text-murekkep-3">Toplam Komisyon + BSMV</p>
          <p className="text-base font-semibold tabular-nums text-murekkep mt-1">{tl(ozet.toplam)}</p>
        </div>
        <div className="bg-dolgu rounded-2xl p-3">
          <p className="text-xs text-murekkep-3">Masraflı İşlem</p>
          <p className="text-base font-semibold tabular-nums text-murekkep mt-1">{ozet.islemSayisi}</p>
        </div>
        <div className="bg-dolgu rounded-2xl p-3">
          <p className="text-xs text-murekkep-3">Brüt Gerçekleşen Kâr</p>
          <p className={`text-base font-semibold tabular-nums mt-1 ${karRengi(ozet.brutKar)}`}>
            {isaretliTl(ozet.brutKar)}
          </p>
        </div>
        <div className="bg-dolgu rounded-2xl p-3">
          <p className="text-xs text-murekkep-3">Net Gerçekleşen Kâr</p>
          <p className={`text-base font-semibold tabular-nums mt-1 ${karRengi(ozet.netKar)}`}>
            {isaretliTl(ozet.netKar)}
          </p>
        </div>
      </div>

      <p className="text-xs text-murekkep-3">
        Oranlar kurgusaldır; BSMV komisyon tutarı üzerinden %5 olarak hesaplanır. Yurt içi bireysel yatırımcılar için pay alım-satım kazancında stopaj %0 olduğundan ayrıca kazanç vergisi kesilmez.
      </p>
    </section>
  );
}
