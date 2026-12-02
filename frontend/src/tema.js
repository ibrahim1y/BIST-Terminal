import { useSyncExternalStore } from 'react';

// Tuvale çizilen grafiklerin renkleri. Bu grafikler CSS değişkenlerini okuyamadığı için renkler burada da durur ve
// index.css dosyasındaki açık ve koyu tema ile aynıdır.
const TEMALAR = {
  acik: { zemin: '#ffffff', yazi: '#5a6a63', izgara: '#e7eeea', cerceve: '#dbe4df', artis: '#0b6b3f', azalis: '#a3271f', artisSoluk: 'rgba(11, 107, 63, 0.3)', azalisSoluk: 'rgba(163, 39, 31, 0.3)' },
  koyu: { zemin: '#17221d', yazi: '#8fa098', izgara: '#22302a', cerceve: '#2a3832', artis: '#5fd59b', azalis: '#ff9a8f', artisSoluk: 'rgba(95, 213, 155, 0.35)', azalisSoluk: 'rgba(255, 154, 143, 0.35)' },
};

// Varsayılan açık temadır. Terminal tek başına açıldığında kullanıcı değiştirir ve seçim bu tarayıcıda hatırlanır;
// bankanın içindeyken tema bankadan gelir ve saklanmaz. Seçili tema kök öğenin data-tema özniteliğindedir (bkz. index.css).
const ANAHTAR = 'bist_tema';
const gomulu = window.parent !== window;
const dinleyiciler = new Set();

const kayitli = () => {
  if (gomulu) return 'acik';
  try {
    return localStorage.getItem(ANAHTAR) === 'koyu' ? 'koyu' : 'acik';
  } catch {
    return 'acik';
  }
};
let secili = kayitli();
const uygula = () => { document.documentElement.dataset.tema = secili; };
uygula();

export const temaSec = (yeni) => {
  if ((yeni !== 'acik' && yeni !== 'koyu') || yeni === secili) return;
  secili = yeni;
  uygula();
  if (!gomulu) {
    try {
      localStorage.setItem(ANAHTAR, secili);
    } catch {
      // depolama kapalıysa seçim yalnızca bu sayfa açıkken geçerlidir
    }
  }
  dinleyiciler.forEach(d => d());
};
export const temaDegistir = () => temaSec(secili === 'koyu' ? 'acik' : 'koyu');

const abone = (haber) => {
  dinleyiciler.add(haber);
  return () => dinleyiciler.delete(haber);
};
export const useTemaAdi = () => useSyncExternalStore(abone, () => secili);
export const useTema = () => TEMALAR[useTemaAdi()];
