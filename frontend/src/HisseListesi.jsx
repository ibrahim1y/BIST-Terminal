// Piyasa sayfasının sol sütunu: sekmeler, arama, favoriler ve mini grafikli hisse listesi.
import { useState } from 'react';
import { GRAFIK_KIRMIZI, GRAFIK_YESIL, isaretliYuzde } from './portfoy';

const SEKMELER = [
  { kod: 'tumu', ad: 'Tümü' },
  { kod: 'favori', ad: 'Favoriler' },
  { kod: 'yukselen', ad: 'Yükselen' },
  { kod: 'dusen', ad: 'Düşen' },
];

const MiniGrafik = ({ degerler, yukseliste }) => {
  if (!degerler || degerler.length < 2) return <span />;
  const enKucuk = Math.min(...degerler);
  const aralik = Math.max(...degerler) - enKucuk || 1;
  const noktalar = degerler.map((d, i) => `${(i / (degerler.length - 1)) * 64},${22 - ((d - enKucuk) / aralik) * 20}`).join(' ');
  return (
    <svg width="64" height="24" viewBox="0 0 64 24" aria-hidden="true">
      <polyline points={noktalar} fill="none" stroke={yukseliste ? GRAFIK_YESIL : GRAFIK_KIRMIZI} strokeWidth="1.4" />
    </svg>
  );
};

const degisimKutusu = (degisim) => (degisim === null
  ? 'text-murekkep-3 bg-dolgu'
  : degisim >= 0 ? 'text-artis bg-artis/10' : 'text-azalis bg-azalis/10');

// İzleme listeleri ve endeks dışı hisseler için bileşen parametreleri ve durumları eklendi.
const HisseListesi = ({
  hisseler,
  ekHisseler = [],
  aramaMetni,
  setAramaMetni,
  seciliSembol,
  hisseSec,
  favoriler,
  favoriDegistir,
  izlemeListeleri = [],
  izlemeListesiOlustur,
  izlemeListesiYenidenAdlandir,
  izlemeListesiSil,
  izlemeListesiSembolDegistir,
  seciliDegisim,
  piyasaHatasi,
}) => {
  const [sekme, setSekme] = useState('tumu');
  const [seciliListeId, setSeciliListeId] = useState(() => izlemeListeleri[0]?.id ?? null);
  const [formModu, setFormModu] = useState(null);
  const [listeAdi, setListeAdi] = useState('');
  const [hataMesaji, setHataMesaji] = useState('');
  const arama = aramaMetni.toLocaleLowerCase('tr-TR');

  // Seçili kullanıcı listesi silindiyse ilk listeye veya Tümü sekmesine güvenli geçiş yapılır.
  const seciliListe = izlemeListeleri.find(l => l.id === seciliListeId) ?? izlemeListeleri[0] ?? null;
  const etkinSekme = sekme === 'liste' && !seciliListe ? 'tumu' : sekme;

  // İzleme listesi sekmesinde endeks dışı hisseler de güncel fiyatlarıyla gösterilir.
  const kaynakHisseler = etkinSekme === 'liste'
    ? [...hisseler, ...ekHisseler.filter(ek => !hisseler.some(h => h.sembol === ek.sembol))]
    : hisseler;

  let liste = kaynakHisseler.filter(h => h.sembol.toLocaleLowerCase('tr-TR').includes(arama) || h.ad.toLocaleLowerCase('tr-TR').includes(arama));
  if (etkinSekme === 'favori') liste = liste.filter(h => favoriler.includes(h.sembol));
  if (etkinSekme === 'liste' && seciliListe) liste = liste.filter(h => seciliListe.semboller.includes(h.sembol));
  if (etkinSekme === 'yukselen') liste = liste.filter(h => h.degisim > 0).sort((a, b) => b.degisim - a.degisim);
  if (etkinSekme === 'dusen') liste = liste.filter(h => h.degisim < 0).sort((a, b) => a.degisim - b.degisim);

  // İzleme listesi oluşturma, yeniden adlandırma ve onaylı silme yardımcıları.
  const formuKapat = () => {
    setFormModu(null);
    setListeAdi('');
    setHataMesaji('');
  };
  const olusturmaAc = () => {
    setFormModu('olustur');
    setListeAdi('');
    setHataMesaji('');
  };
  const adlandirmaAc = () => {
    if (!seciliListe) return;
    setFormModu('adlandir');
    setListeAdi(seciliListe.ad);
    setHataMesaji('');
  };
  const formuKaydet = (e) => {
    e.preventDefault();
    if (formModu === 'olustur') {
      const sonuc = izlemeListesiOlustur?.(listeAdi);
      if (sonuc?.hata) return setHataMesaji(sonuc.hata);
      if (sonuc?.liste) {
        setSeciliListeId(sonuc.liste.id);
        setSekme('liste');
      }
      formuKapat();
    } else if (formModu === 'adlandir' && seciliListe) {
      const sonuc = izlemeListesiYenidenAdlandir?.(seciliListe.id, listeAdi);
      if (sonuc?.hata) return setHataMesaji(sonuc.hata);
      formuKapat();
    }
  };
  const seciliListeyiSil = () => {
    if (!seciliListe) return;
    if (!window.confirm(`"${seciliListe.ad}" izleme listesi silinsin mi?`)) return;
    const sonuc = izlemeListesiSil?.(seciliListe.id);
    if (sonuc?.hata) return setHataMesaji(sonuc.hata);
    const kalanlar = izlemeListeleri.filter(l => l.id !== seciliListe.id);
    setSeciliListeId(kalanlar[0]?.id ?? null);
    if (kalanlar.length === 0 && sekme === 'liste') setSekme('tumu');
    formuKapat();
  };

  // Seçili izleme listesi varken satır başındaki yıldız ve liste düğmesi için sütun genişliği ayarlanır.
  const satirSutunlari = seciliListe
    ? 'grid-cols-[40px_minmax(0,1fr)_60px_92px] @[340px]:grid-cols-[40px_minmax(0,1fr)_64px_60px_92px]'
    : 'grid-cols-[18px_minmax(0,1fr)_60px_92px] @[340px]:grid-cols-[18px_minmax(0,1fr)_64px_60px_92px]';

  return (
    <>
      <div className="flex border-b border-cizgi shrink-0">
        {SEKMELER.map(s => (
          <button
            key={s.kod}
            onClick={() => setSekme(s.kod)}
            className={`flex-1 py-3 text-sm font-medium border-b-[3px] transition ${etkinSekme === s.kod ? 'text-murekkep border-vurgu' : 'text-murekkep-2 border-transparent hover:text-murekkep'}`}
          >
            {s.ad}
          </button>
        ))}
      </div>
      {/* Kullanıcı izleme listeleri seçimi ve yönetim çubuğu (dar ekranda taşmaz). */}
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-cizgi shrink-0">
        {izlemeListeleri.length > 0 ? (
          <>
            <select
              aria-label="İzleme listesi seç"
              value={seciliListe?.id ?? ''}
              onChange={(e) => { setSeciliListeId(e.target.value); setSekme('liste'); setHataMesaji(''); }}
              className={`min-w-0 flex-1 bg-yuzey border rounded-lg px-2 py-1 text-xs text-murekkep focus:outline-none focus:border-vurgu ${etkinSekme === 'liste' ? 'border-vurgu font-semibold' : 'border-cizgi'}`}
            >
              {izlemeListeleri.map(l => (
                <option key={l.id} value={l.id}>{l.ad} ({l.semboller.length})</option>
              ))}
            </select>
            {etkinSekme !== 'liste' && (
              <button
                type="button"
                onClick={() => setSekme('liste')}
                className="px-2 py-1 rounded-lg text-xs bg-dolgu text-murekkep hover:bg-dolgu-koyu transition shrink-0"
              >
                Göster
              </button>
            )}
            <button
              type="button"
              onClick={adlandirmaAc}
              aria-label={`${seciliListe.ad} listesini yeniden adlandır`}
              title="Listeyi yeniden adlandır"
              className="px-2 py-1 rounded-lg text-xs bg-dolgu text-murekkep-2 hover:text-murekkep hover:bg-dolgu-koyu transition shrink-0"
            >
              ✎
            </button>
            <button
              type="button"
              onClick={seciliListeyiSil}
              aria-label={`${seciliListe.ad} listesini sil`}
              title="Listeyi sil"
              className="px-2 py-1 rounded-lg text-xs bg-dolgu text-murekkep-2 hover:text-azalis hover:bg-dolgu-koyu transition shrink-0"
            >
              ✕
            </button>
          </>
        ) : (
          <span className="min-w-0 flex-1 text-xs text-murekkep-3 truncate">İzleme listeleri</span>
        )}
        <button
          type="button"
          onClick={olusturmaAc}
          aria-label="Yeni izleme listesi oluştur"
          title="Yeni izleme listesi"
          className="min-h-8 px-2.5 py-1 rounded-lg text-xs font-medium bg-vurgu text-white hover:bg-vurgu-koyu transition shrink-0"
        >
          {/* Dokunma alanı en az 32 piksel yüksekliğe çıkarıldı. */}
          + Liste
        </button>
      </div>
      {/* Yeni izleme listesi oluşturma veya yeniden adlandırma satır içi formu. */}
      {formModu && (
        <form onSubmit={formuKaydet} className="flex items-center gap-1.5 px-3 py-2 border-b border-cizgi bg-dolgu/40 shrink-0">
          {/* Form açılınca imleç doğrudan ad kutusuna gelir. */}
          <input
            autoFocus
            type="text"
            maxLength={30}
            value={listeAdi}
            onChange={(e) => { setListeAdi(e.target.value); setHataMesaji(''); }}
            placeholder={formModu === 'adlandir' ? 'Yeni liste adı...' : 'Liste adı (ör. Uzun vade)'}
            aria-label={formModu === 'adlandir' ? 'Yeni liste adı' : 'Liste adı'}
            className="min-w-0 flex-1 bg-yuzey border border-cizgi-koyu rounded-lg px-2.5 py-1 text-xs text-murekkep focus:outline-none focus:border-vurgu"
          />
          <button type="submit" className="px-2.5 py-1 rounded-lg text-xs font-medium bg-vurgu text-white hover:bg-vurgu-koyu transition shrink-0">
            Kaydet
          </button>
          <button type="button" onClick={formuKapat} className="px-2 py-1 rounded-lg text-xs bg-dolgu text-murekkep-2 hover:text-murekkep transition shrink-0">
            İptal
          </button>
        </form>
      )}
      {hataMesaji && (
        <p role="alert" className="px-3 py-1.5 text-xs text-azalis border-b border-cizgi shrink-0">
          {hataMesaji}
        </p>
      )}
      <div className="p-3 shrink-0">
        <input
          type="text"
          // Ekran okuyucular için arama kutusunun adı.
          aria-label="Hisse ara"
          placeholder="Hisse Ara..."
          value={aramaMetni}
          onChange={(e) => setAramaMetni(e.target.value)}
          className="w-full bg-yuzey border border-cizgi-koyu rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-vurgu"
        />
      </div>
      {piyasaHatasi && hisseler.length > 0 && (
        <div className="mx-3 mb-3 rounded-xl border border-uyari/40 bg-uyari/10 px-3 py-2 text-xs text-uyari shrink-0">
          Veriler güncellenemedi, son alınan fiyatlar gösteriliyor.
        </div>
      )}
      {/* Başlık ve satır ızgarası seçili izleme listesi düğmesine göre hizalanır. */}
      <div className={`grid ${satirSutunlari} gap-2 px-3 pb-2 text-[11px] text-murekkep-3 border-b border-cizgi shrink-0`}>
        <span /><span>SEMBOL</span><span className="hidden @[340px]:block" /><span className="text-right">SON</span><span className="text-center">DEĞ. %</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {liste.map(hisse => {
          const secili = hisse.sembol === seciliSembol;
          const favori = favoriler.includes(hisse.sembol);
          // Hissenin seçili kullanıcı listesinde yer alıp almadığı belirlenir.
          const listede = seciliListe ? seciliListe.semboller.includes(hisse.sembol) : false;
          // Seçili hissede dönem değişimi, diğerlerinde günlük değişim gösterilir.
          // Yükselen ve Düşen sekmeleri günlük değişime göre sıralandığı için orada seçili hisse de günlük değişimi gösterir.
          const donemGoster = secili && etkinSekme !== 'yukselen' && etkinSekme !== 'dusen';
          const degisim = donemGoster ? seciliDegisim.deger : hisse.degisim;
          return (
            <div
              key={hisse.id ?? hisse.sembol}
              onClick={() => hisseSec(hisse)}
              className={`grid ${satirSutunlari} gap-2 items-center px-3 py-2 border-b border-cizgi cursor-pointer transition ${secili ? 'bg-dolgu ' : 'hover:bg-dolgu'}`}
            >
              {/* Mevcut favori yıldızı korunur, yanında seçili kullanıcı listesine ekle/çıkar düğmesi yer alır. */}
              <div className="flex items-center gap-1">
                <button
                  onClick={(e) => { e.stopPropagation(); favoriDegistir(hisse.sembol); }}
                  aria-label={favori ? `${hisse.sembol} favorilerden çıkar` : `${hisse.sembol} favorilere ekle`}
                  className={`text-sm leading-none ${favori ? 'text-uyari' : 'text-murekkep-3 hover:text-murekkep-2'}`}
                >
                  {favori ? '★' : '☆'}
                </button>
                {seciliListe && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const sonuc = izlemeListesiSembolDegistir?.(seciliListe.id, hisse.sembol);
                      setHataMesaji(sonuc?.hata ?? '');
                    }}
                    aria-label={listede ? `${hisse.sembol} hissesini ${seciliListe.ad} listesinden çıkar` : `${hisse.sembol} hissesini ${seciliListe.ad} listesine ekle`}
                    title={listede ? `${seciliListe.ad} listesinden çıkar` : `${seciliListe.ad} listesine ekle`}
                    className={`w-4 h-4 flex items-center justify-center rounded text-xs font-semibold leading-none transition ${listede ? 'bg-vurgu text-white' : 'text-murekkep-3 hover:text-murekkep hover:bg-dolgu'}`}
                  >
                    {listede ? '✓' : '+'}
                  </button>
                )}
              </div>
              <div className="min-w-0">
                <button className="block font-semibold text-murekkep text-sm" aria-pressed={secili}>{hisse.sembol}</button>
                <p className="text-[11px] text-murekkep-3 truncate">{hisse.ad}</p>
              </div>
              {/* Liste 340 pikselden darsa mini grafik sembolün üstüne binmesin diye gizlenir. */}
              <span className="hidden @[340px]:block"><MiniGrafik degerler={hisse.gecmis} yukseliste={hisse.degisim >= 0} /></span>
              <span className="text-right font-semibold text-sm tabular-nums">{hisse.fiyat.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span className={`text-center rounded-md py-1 text-xs font-semibold tabular-nums ${degisimKutusu(degisim)}`}>
                {donemGoster && <span className="mr-1 font-normal text-murekkep-3">{seciliDegisim.ad}</span>}
                {degisim === null ? '—' : isaretliYuzde(degisim)}
              </span>
            </div>
          );
        })}
        {liste.length === 0 && (
          <div className="text-center py-8 px-4 text-murekkep-3 text-sm">
            {/* Boş kullanıcı izleme listesi için yol gösteren yönlendirme metni. */}
            {hisseler.length === 0
              ? (piyasaHatasi ? 'Piyasa verileri alınamadı. Yeniden deneniyor...' : 'Piyasa Verileri Yükleniyor...')
              : etkinSekme === 'favori' && favoriler.length === 0
                ? 'Favori eklemek için yıldıza tıklayın.'
                : etkinSekme === 'liste' && seciliListe && seciliListe.semboller.length === 0
                  ? 'Bu izleme listesi henüz boş. Tümü sekmesinden hisselerin yanındaki + düğmesiyle hisse ekleyebilirsiniz.'
                  : 'Bu listede hisse yok.'}
          </div>
        )}
      </div>
      <p className="px-3 py-2 text-xs text-murekkep-3 border-t border-cizgi shrink-0">{liste.length} / {hisseler.length} hisse</p>
    </>
  );
};

export default HisseListesi;
