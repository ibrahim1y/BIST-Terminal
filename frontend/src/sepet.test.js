// Hedef dağılım (sepet) ve yeniden dengeleme iş mantığı birim testleri.
import { describe, expect, it } from 'vitest';
import {
  EN_FAZLA_HISSE,
  dengelemePlani,
  gecerliHedef,
  hedefEkle,
  hedefSil,
  mevcutDagilim,
  planOzeti,
  toplamOran,
} from './sepet';

describe('gecerliHedef', () => {
  it('geçerli hedef kaydını kabul eder', () => {
    expect(gecerliHedef({ sembol: 'THYAO', oran: 25 })).toBe(true);
    expect(gecerliHedef({ sembol: 'A', oran: 1 })).toBe(true);
    expect(gecerliHedef({ sembol: 'ABCDEFGHIJKL', oran: 100 })).toBe(true);
  });

  it('geçersiz sembol veya oranları reddeder', () => {
    expect(gecerliHedef(null)).toBe(false);
    expect(gecerliHedef({ sembol: '', oran: 20 })).toBe(false);
    expect(gecerliHedef({ sembol: '   ', oran: 20 })).toBe(false);
    expect(gecerliHedef({ sembol: 'COKUZUNSEMBOL', oran: 20 })).toBe(false);
    expect(gecerliHedef({ sembol: 'THYAO', oran: 0 })).toBe(false);
    expect(gecerliHedef({ sembol: 'THYAO', oran: 101 })).toBe(false);
    expect(gecerliHedef({ sembol: 'THYAO', oran: 12.5 })).toBe(false);
  });
});

describe('hedefEkle, hedefSil ve toplamOran', () => {
  it('yeni hisse ekler, sembolü büyütür ve aynı sembolün oranını günceller', () => {
    const ilk = hedefEkle([], ' thyao ', 40);
    expect(ilk.liste).toEqual([{ sembol: 'THYAO', oran: 40 }]);

    const ikinci = hedefEkle(ilk.liste, 'garan', 30);
    expect(ikinci.liste).toEqual([
      { sembol: 'THYAO', oran: 40 },
      { sembol: 'GARAN', oran: 30 },
    ]);
    expect(toplamOran(ikinci.liste)).toBe(70);

    const guncel = hedefEkle(ikinci.liste, 'THYAO', 60);
    expect(guncel.liste).toEqual([
      { sembol: 'THYAO', oran: 60 },
      { sembol: 'GARAN', oran: 30 },
    ]);
    expect(toplamOran(guncel.liste)).toBe(90);
  });

  it('toplam oranı 100 üstüne çıkaran eklemeyi reddeder', () => {
    const baslangic = [{ sembol: 'THYAO', oran: 60 }, { sembol: 'GARAN', oran: 30 }];
    const sonuc = hedefEkle(baslangic, 'ASELS', 11);
    expect(sonuc.hata).toBeTruthy();
    expect(sonuc.liste).toBeUndefined();
  });

  it('en fazla hisse sınırını uygular ancak mevcut hisseyi güncellemeye izin verir', () => {
    let liste = [];
    for (let i = 1; i <= EN_FAZLA_HISSE; i += 1) {
      liste = hedefEkle(liste, `HISSE${i}`, 1).liste;
    }
    expect(liste).toHaveLength(EN_FAZLA_HISSE);

    const asim = hedefEkle(liste, 'YENI', 1);
    expect(asim.hata).toBeTruthy();

    const guncelle = hedefEkle(liste, 'HISSE1', 5);
    expect(guncelle.hata).toBeUndefined();
    expect(toplamOran(guncelle.liste)).toBe(EN_FAZLA_HISSE + 4);
  });

  it('hedefSil belirtilen hisseyi kaldırır', () => {
    const liste = [{ sembol: 'THYAO', oran: 40 }, { sembol: 'GARAN', oran: 20 }];
    expect(hedefSil(liste, 'thyao')).toEqual([{ sembol: 'GARAN', oran: 20 }]);
  });
});

describe('mevcutDagilim', () => {
  it('canlı fiyatlar ve nakit ile toplam ve yüzdeleri hesaplar', () => {
    const portfoy = [
      { sembol: 'THYAO', lot: 10, fiyat: 200, maliyet: 200 },
      { sembol: 'GARAN', lot: 20, fiyat: 100, maliyet: 90 },
    ];
    const fiyatlar = { THYAO: 300 };
    const dagilim = mevcutDagilim(portfoy, fiyatlar, 5000);

    expect(dagilim.toplam).toBe(10000);
    expect(dagilim.satirlar).toEqual([
      { sembol: 'THYAO', deger: 3000, oran: 30 },
      { sembol: 'GARAN', deger: 2000, oran: 20 },
    ]);
    expect(dagilim.nakitOran).toBe(50);
  });

  it('portföy ve nakit sıfırken sıfır oran döner', () => {
    expect(mevcutDagilim([], {}, 0)).toEqual({ toplam: 0, satirlar: [], nakitOran: 0 });
  });
});

describe('dengelemePlani', () => {
  it('hedef listesi boşken hiçbir işlem üretmez', () => {
    const portfoy = [{ sembol: 'THYAO', lot: 10, fiyat: 100, maliyet: 100 }];
    const plan = dengelemePlani([], portfoy, { THYAO: 100 }, 5000);
    expect(plan).toEqual({ islemler: [], eksikFiyat: [], kalanNakit: 5000 });
  });

  it('önce satışları, sonra satış geliriyle birlikte alımları planlar', () => {
    const hedefler = [
      { sembol: 'THYAO', oran: 50 },
      { sembol: 'GARAN', oran: 50 },
    ];
    const portfoy = [{ sembol: 'THYAO', lot: 100, fiyat: 100, maliyet: 80 }];
    const fiyatlar = { THYAO: 100, GARAN: 50 };
    const plan = dengelemePlani(hedefler, portfoy, fiyatlar, 0);

    expect(plan.islemler).toEqual([
      { tip: 'SAT', sembol: 'THYAO', lot: 50, fiyat: 100, tutar: 5000 },
      { tip: 'AL', sembol: 'GARAN', lot: 100, fiyat: 50, tutar: 5000 },
    ]);
    expect(plan.eksikFiyat).toEqual([]);
    expect(plan.kalanNakit).toBe(0);
  });

  it('hedefte olmayan portföy hissesinin tamamını satar', () => {
    const hedefler = [{ sembol: 'GARAN', oran: 50 }];
    const portfoy = [{ sembol: 'THYAO', lot: 10, fiyat: 200, maliyet: 150 }];
    const fiyatlar = { THYAO: 200, GARAN: 100 };
    const plan = dengelemePlani(hedefler, portfoy, fiyatlar, 0);

    expect(plan.islemler).toEqual([
      { tip: 'SAT', sembol: 'THYAO', lot: 10, fiyat: 200, tutar: 2000 },
      { tip: 'AL', sembol: 'GARAN', lot: 10, fiyat: 100, tutar: 1000 },
    ]);
    expect(plan.kalanNakit).toBe(1000);
  });

  it('fark eşik yüzdesinin altındaysa işlem üretmez', () => {
    const hedefler = [{ sembol: 'THYAO', oran: 50 }];
    const portfoy = [{ sembol: 'THYAO', lot: 495, fiyat: 10, maliyet: 10 }];
    const fiyatlar = { THYAO: 10 };
    const plan = dengelemePlani(hedefler, portfoy, fiyatlar, 5050, { esikYuzde: 1 });

    expect(plan.islemler).toEqual([]);
    expect(plan.kalanNakit).toBe(5050);
  });

  it('fiyatı bilinmeyen hisseyi değiştirmez, eksikFiyat listesine ekler ve son bilinen fiyatını toplama katar', () => {
    const hedefler = [
      { sembol: 'THYAO', oran: 50 },
      { sembol: 'GARAN', oran: 50 },
    ];
    const portfoy = [{ sembol: 'THYAO', lot: 10, fiyat: 500, maliyet: 400 }];
    const fiyatlar = { GARAN: 100 };
    const plan = dengelemePlani(hedefler, portfoy, fiyatlar, 5000);

    expect(plan.eksikFiyat).toEqual(['THYAO']);
    expect(plan.islemler).toEqual([
      { tip: 'AL', sembol: 'GARAN', lot: 50, fiyat: 100, tutar: 5000 },
    ]);
    expect(plan.kalanNakit).toBe(0);
  });

  it('nakit sınırında en büyük açıktan başlayarak lotları azaltır', () => {
    // Eksik fiyatlı hisse satılamadığı için nakit iki alım adayının toplam açığından az kalır.
    const hedefler = [
      { sembol: 'GARAN', oran: 40 },
      { sembol: 'ASELS', oran: 30 },
    ];
    const portfoy = [{ sembol: 'ESKI', lot: 50, fiyat: 100, maliyet: 100 }];
    const fiyatlar = { GARAN: 100, ASELS: 100 };
    const plan = dengelemePlani(hedefler, portfoy, fiyatlar, 5000);

    expect(plan.eksikFiyat).toEqual(['ESKI']);
    expect(plan.islemler).toEqual([
      { tip: 'AL', sembol: 'GARAN', lot: 40, fiyat: 100, tutar: 4000 },
      { tip: 'AL', sembol: 'ASELS', lot: 10, fiyat: 100, tutar: 1000 },
    ]);
    expect(plan.kalanNakit).toBe(0);
  });
});

describe('planOzeti', () => {
  it('satış ve alım özetini Türkçe biçimde üretir', () => {
    const metin = planOzeti({
      islemler: [
        { tip: 'SAT', sembol: 'THYAO', lot: 10, fiyat: 1000, tutar: 10000 },
        { tip: 'SAT', sembol: 'AKBNK', lot: 20, fiyat: 100, tutar: 2000 },
        { tip: 'AL', sembol: 'GARAN', lot: 100, fiyat: 115, tutar: 11500 },
      ],
    });
    expect(metin).toContain('2 satış, 1 alım.');
    expect(metin).toContain('12.000,00 ₺');
    expect(metin).toContain('11.500,00 ₺');
  });

  it('boş planda açıklayıcı metin döner', () => {
    expect(planOzeti({ islemler: [] })).toBe('Yapılacak işlem yok.');
  });
});
