// Düzenli yatırım talimatlarını listeleyen, ekleyen ve silen arayüz bileşeni.
import { useState } from 'react';

const tutarYaz = (deger) => deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const GUNLER = Array.from({ length: 28 }, (_, i) => i + 1);

// Kullanıcı aylık düzenli alım talimatı tanımlar; mevcut talimatlar listelenip silinebilir.
export default function DuzenliYatirimTalimatlari({ hisseler, seciliSembol, talimatlar, ekle, sil }) {
  const [sembol, setSembol] = useState('');
  const [tutar, setTutar] = useState('');
  const [gun, setGun] = useState('1');
  const [hata, setHata] = useState('');

  const siraliSemboller = [...new Set(hisseler.map(h => h.sembol))].sort();
  const etkinSembol = sembol || (siraliSemboller.includes(seciliSembol) ? seciliSembol : (siraliSemboller[0] ?? ''));

  const gonder = (e) => {
    e.preventDefault();
    const sayisalTutar = Number(tutar.trim().replace(',', '.'));
    const sayisalGun = Number(gun);
    const sonuc = ekle({ sembol: etkinSembol, tutar: sayisalTutar, gun: sayisalGun });
    if (sonuc?.hata) {
      setHata(sonuc.hata);
      return;
    }
    setHata('');
    setTutar('');
  };

  const kaldir = (talimat) => {
    if (window.confirm(`${talimat.sembol} için ayın ${talimat.gun}. günündeki düzenli yatırım talimatı silinsin mi?`)) {
      sil(talimat.id);
    }
  };

  return (
    <div className="p-4 border-b border-cizgi space-y-2.5">
      <h3 className="text-[11px] font-semibold tracking-widest text-murekkep-3">DÜZENLİ YATIRIM</h3>
      {/* Banka bağlantısında otomatik para talebi bilgisi eklenir. */}
      <p className="text-xs text-murekkep-3">
        Talimat, terminal açıkken vadesi gelince nakit bakiyenizle o anki fiyattan alım yapar. Terminal bankanın içinde açıkken nakit yetmezse eksik tutar, bankada verdiğiniz otomatik yatırım izni sınırında bankadan istenir.
      </p>
      <form onSubmit={gonder} className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <select
            value={etkinSembol}
            onChange={(e) => { setSembol(e.target.value); setHata(''); }}
            aria-label="Düzenli yatırım hissesi"
            disabled={siraliSemboller.length === 0}
            className="min-w-0 flex-1 basis-28 bg-yuzey border border-cizgi-koyu rounded-xl px-3 py-2 text-sm text-murekkep focus:outline-none focus:border-vurgu transition"
          >
            {siraliSemboller.length === 0 ? (
              <option value="">Hisse yükleniyor...</option>
            ) : (
              siraliSemboller.map(s => <option key={s} value={s}>{s}</option>)
            )}
          </select>
          <select
            value={gun}
            onChange={(e) => { setGun(e.target.value); setHata(''); }}
            aria-label="Talimat günü"
            className="min-w-0 flex-1 basis-28 bg-yuzey border border-cizgi-koyu rounded-xl px-3 py-2 text-sm text-murekkep focus:outline-none focus:border-vurgu transition"
          >
            {GUNLER.map(g => (
              <option key={g} value={g}>Ayın {g}. günü</option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <input
            inputMode="decimal"
            value={tutar}
            onChange={(e) => { setTutar(e.target.value); setHata(''); }}
            aria-label="Düzenli yatırım tutarı (₺)"
            placeholder="Tutar (100 - 100.000 ₺)"
            className="min-w-0 flex-1 bg-yuzey border border-cizgi-koyu rounded-xl px-4 py-2 text-sm text-murekkep focus:outline-none focus:border-vurgu transition"
          />
          <button
            type="submit"
            disabled={siraliSemboller.length === 0}
            className="bg-vurgu hover:bg-vurgu-koyu disabled:opacity-50 text-white px-4 rounded-xl text-sm font-medium transition whitespace-nowrap"
          >
            Ekle
          </button>
        </div>
        {hata && <p role="alert" className="text-xs text-azalis">{hata}</p>}
      </form>
      {talimatlar.length > 0 && (
        <ul className="space-y-1.5">
          {talimatlar.map(t => (
            <li key={t.id} className="flex items-start justify-between gap-2 text-sm border-t border-cizgi pt-1.5 first:border-t-0 first:pt-0">
              <div className="min-w-0">
                <p className="text-murekkep truncate">
                  <span className="font-semibold">{t.sembol}</span> · {tutarYaz(t.tutar)} ₺
                </p>
                <p className="text-xs text-murekkep-3 truncate">
                  Ayın {t.gun}. günü · {t.sonDonem ? `Son: ${t.sonDonem}` : 'Henüz çalışmadı'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => kaldir(t)}
                aria-label={`${t.sembol} düzenli yatırım talimatını sil`}
                className="shrink-0 px-2 py-1 rounded-full text-murekkep-3 hover:bg-dolgu hover:text-murekkep transition"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
