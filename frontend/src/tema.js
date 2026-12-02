import { useSyncExternalStore } from 'react';

// Tuvale çizilen grafiklerin renkleri. Bu grafikler CSS değişkenlerini okuyamadığı için renkler burada da durur ve
// index.css dosyasındaki açık ve koyu tema ile aynıdır.
const TEMALAR = {
  acik: { zemin: '#ffffff', yazi: '#5a6a63', izgara: '#e7eeea', cerceve: '#dbe4df', artis: '#0b6b3f', azalis: '#a3271f', artisSoluk: 'rgba(11, 107, 63, 0.3)', azalisSoluk: 'rgba(163, 39, 31, 0.3)' },
  koyu: { zemin: '#17221d', yazi: '#8fa098', izgara: '#22302a', cerceve: '#2a3832', artis: '#5fd59b', azalis: '#ff9a8f', artisSoluk: 'rgba(95, 213, 155, 0.35)', azalisSoluk: 'rgba(255, 154, 143, 0.35)' },
};

const sorgu = () => window.matchMedia?.('(prefers-color-scheme: dark)');
const abone = (haber) => {
  const m = sorgu();
  m?.addEventListener('change', haber);
  return () => m?.removeEventListener('change', haber);
};

export const useTema = () => (useSyncExternalStore(abone, () => Boolean(sorgu()?.matches)) ? TEMALAR.koyu : TEMALAR.acik);
