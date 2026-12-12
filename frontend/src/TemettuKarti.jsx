// Portföy sekmesinde temettü gelirlerini özetleyen kart bileşeni.
import { tl } from './portfoy';
import { temettuOzeti } from './temettu';

export default function TemettuKarti({ nakitHareketleri }) {
  const { toplamNet, adet, sonKayitlar } = temettuOzeti(nakitHareketleri);

  return (
    <section className="min-w-0 bg-yuzey rounded-3xl p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-murekkep-2 font-medium">Temettü Gelirleri</h4>
        <span className="text-xs text-murekkep-3">{adet} ödeme</span>
      </div>

      {adet === 0 ? (
        <p className="text-sm text-murekkep-3">
          Henüz temettü alınmadı. Elinizdeki hisseler temettü dağıttığında net tutar nakdinize otomatik eklenir.
        </p>
      ) : (
        <>
          <div className="flex items-baseline justify-between gap-3 bg-dolgu rounded-2xl px-4 py-3">
            <span className="text-xs text-murekkep-3">Toplam Net Temettü</span>
            <span className="text-lg font-bold text-artis tabular-nums">+{tl(toplamNet)}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-cizgi text-murekkep-3 text-xs">
                  <th className="py-2 pr-3 font-medium whitespace-nowrap">Tarih</th>
                  <th className="py-2 px-2 font-medium">Açıklama</th>
                  <th className="py-2 pl-2 text-right font-medium whitespace-nowrap">Net Tutar</th>
                </tr>
              </thead>
              <tbody>
                {sonKayitlar.map((kayit) => (
                  <tr key={kayit.id} className="border-b border-cizgi last:border-b-0 hover:bg-dolgu transition">
                    <td className="py-2 pr-3 text-xs text-murekkep-3 whitespace-nowrap">{kayit.tarih}</td>
                    <td className="py-2 px-2 text-murekkep-2">{kayit.aciklama}</td>
                    <td className="py-2 pl-2 text-right font-medium text-artis whitespace-nowrap tabular-nums">+{tl(kayit.tutar)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
