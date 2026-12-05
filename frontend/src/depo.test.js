// Kişisel hesap deposunun testleri. Sahte sunucu, gerçek sunucunun sürüm kurallarını uygular.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { depo, depoSec, sunucuDeposu } from './depo';

const NAKIT = 'bist_nakit_hareketleri';
let sunucu, ag;

const getir = async (yol, { method, body, keepalive }) => {
  ag.istekler.push(method);
  ag.keepalive = keepalive;
  if (ag.bekle) await ag.bekle;
  if (ag.kopuk) throw new Error('ağ');
  let yanit;
  if (method === 'GET') yanit = { status: 200, govde: { ...sunucu } };
  else {
    const gelen = JSON.parse(body);
    if (gelen.surum === sunucu.surum) {
      sunucu = { surum: sunucu.surum + 1, veri: gelen.veri };
      yanit = { status: 200, govde: { surum: sunucu.surum } };
    } else yanit = { status: 409, govde: { detail: 'değişti', ...sunucu } };
  }
  if (ag.yanitKayip) throw new Error('yanıt gelmedi');
  return { ok: yanit.status === 200, status: yanit.status, json: async () => JSON.parse(JSON.stringify(yanit.govde)) };
};
const ac = async () => {
  const d = sunucuDeposu('a'.repeat(64), { getir, gecikme: 20, tekrar: 50 });
  await d.yukle();
  return d;
};
const yaz = (d, ...kimlikler) => d.setItem(NAKIT, JSON.stringify(kimlikler.map(id => ({ id }))));
const oku = (d) => JSON.parse(d.getItem(NAKIT)).map(k => k.id);
const sunucuda = () => sunucu.veri?.nakitHareketleri.map(k => k.id) ?? [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  sunucu = { surum: 0, veri: null };
  ag = { istekler: [], kopuk: false, yanitKayip: false };
});
afterEach(() => {
  depoSec(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('depo', () => {
  it('kişisel hesap yoksa localStorage kullanır', async () => {
    const kayitlar = new Map();
    vi.stubGlobal('localStorage', { getItem: k => kayitlar.get(k) ?? null, setItem: (k, v) => kayitlar.set(k, v) });
    depo.setItem('x', '1');
    expect([depo.getItem('x'), kayitlar.get('x'), depo.kisiselMi(), await depo.kaydet()]).toEqual(['1', '1', false, 'TAMAM']);
  });

  it('kişisel hesapta localStorage alanına hiç dokunmaz', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('engelli'); }, setItem: () => { throw new Error('engelli'); } });
    depoSec(await ac());
    depo.setItem(NAKIT, '[{"id":1}]');
    expect(depo.getItem(NAKIT)).toBe('[{"id":1}]');
    expect(await depo.kaydet()).toBe('TAMAM');
  });
});

describe('sunucuDeposu', () => {
  it('kaydedilen, yeniden açılınca geri gelir', async () => {
    const d = await ac();
    yaz(d, 1);
    expect(await d.kaydet()).toBe('TAMAM');
    expect(oku(await ac())).toEqual([1]);
  });

  it('yeni hesabı açmak veya aynı değeri yazmak sunucuya kayıt göndermez', async () => {
    const d = await ac();
    yaz(d);
    d.setItem('bist_son_fiyatlar', '{"THYAO":5}');
    await vi.advanceTimersByTimeAsync(500);
    expect(ag.istekler).toEqual(['GET']);
    expect(d.getItem('bist_son_fiyatlar')).toBe('{"THYAO":5}');
  });

  it('art arda değişiklikleri kendiliğinden tek kayıtta gönderir', async () => {
    const d = await ac();
    yaz(d, 1);
    yaz(d, 2, 1);
    d.setItem('bist_favoriler', '["THYAO"]');
    await vi.advanceTimersByTimeAsync(30);
    expect(ag.istekler).toEqual(['GET', 'PUT']);
    expect([sunucuda(), sunucu.veri.favoriler, d.anlik().durum]).toEqual([[2, 1], ['THYAO'], 'HAZIR']);
  });

  it('yazma sürerken yapılan değişiklik de kaydedilir', async () => {
    const d = await ac();
    yaz(d, 1);
    const ilk = d.kaydet();
    await Promise.resolve();
    yaz(d, 2, 1);
    await ilk;
    await vi.advanceTimersByTimeAsync(30);
    expect(sunucuda()).toEqual([2, 1]);
  });

  it('ağ kopuksa bildirir, düzelince yeniden dener', async () => {
    const d = await ac();
    ag.kopuk = true;
    yaz(d, 1);
    expect(await d.kaydet()).toBe('HATA');
    expect(d.anlik().durum).toBe('KAYDEDILEMEDI');
    ag.kopuk = false;
    await vi.advanceTimersByTimeAsync(60);
    expect([sunucuda(), d.anlik().durum]).toEqual([[1], 'HAZIR']);
  });

  it('yanıtı kaybolan yazma çakışma sayılmaz', async () => {
    const d = await ac();
    ag.yanitKayip = true;
    yaz(d, 1);
    expect(await d.kaydet()).toBe('HATA');
    ag.yanitKayip = false;
    expect(await d.kaydet()).toBe('TAMAM');
    expect([sunucu.surum, d.anlik().nesil]).toEqual([1, 0]);
  });

  it('yanıtı kaybolan yazmadan sonra yapılan değişiklik de kaybolmaz', async () => {
    const d = await ac();
    ag.yanitKayip = true;
    yaz(d, 1);
    await d.kaydet();
    ag.yanitKayip = false;
    yaz(d, 2, 1);
    expect(await d.kaydet()).toBe('TAMAM');
    expect([sunucuda(), d.anlik().nesil]).toEqual([[2, 1], 0]);
  });

  it('başka yerde değişen hesabın üzerine yazmaz, güncel kaydı yükler ve bildirir', async () => {
    const [a, b] = [await ac(), await ac()];
    yaz(a, 1);
    await a.kaydet();
    yaz(b, 2);
    const haber = vi.fn();
    b.abone(haber);
    expect(await b.kaydet()).toBe('CAKISMA');
    expect([sunucuda(), oku(b), b.anlik().nesil, b.anlik().kayipVar]).toEqual([[1], [1], 1, true]);
    expect(haber).toHaveBeenCalled();
    yaz(b, 2, 1);
    expect(await b.kaydet()).toBe('TAMAM');
    expect(sunucuda()).toEqual([2, 1]);
  });

  it('zorla kaydetmek, önceden yola çıkmış eski yazmayı geçersiz kılar', async () => {
    const [eski, yeni] = [await ac(), await ac()];
    expect(await yeni.kaydet(true)).toBe('TAMAM');
    yaz(eski, 1);
    expect(await eski.kaydet()).toBe('CAKISMA');
    expect(sunucuda()).toEqual([]);
  });

  it('eşitleme başka yerdeki değişikliği alır, kaydedilmemiş değişikliğe dokunmaz', async () => {
    const [a, b] = [await ac(), await ac()];
    yaz(a, 1);
    await a.kaydet();
    await b.esitle();
    expect([oku(b), b.anlik().nesil, b.anlik().kayipVar]).toEqual([[1], 1, false]);
    ag.kopuk = true;
    yaz(b, 2, 1);
    await b.kaydet();
    ag.kopuk = false;
    await b.esitle();
    expect(oku(b)).toEqual([2, 1]);
  });

  // Yazma sürerken eklenen aktarım, o yazma çakışınca silinir; "kaydedildi" denmemeli.
  it('çakışmayla silinen değişiklik için kaydedildi demez', async () => {
    const [a, b] = [await ac(), await ac()];
    yaz(a, 1);
    await a.kaydet();
    let birak;
    ag.bekle = new Promise(c => { birak = c; });
    b.setItem('bist_favoriler', '["THYAO"]');
    const ilk = b.kaydet();
    await Promise.resolve();
    yaz(b, 2);
    const aktarim = b.kaydet();
    birak();
    ag.bekle = null;
    expect([await ilk, await aktarim]).toEqual(['CAKISMA', 'CAKISMA']);
    expect([sunucuda(), oku(b)]).toEqual([[1], [1]]);
  });

  // Yanıtı kaybolan yazmadan sonra ikinci yazma da kopsa ilk yazmanın bizim olduğu unutulmaz.
  it('art arda kopan yazmalardan sonra son değişiklik kaybolmaz', async () => {
    const d = await ac();
    ag.yanitKayip = true;
    yaz(d, 1);
    await d.kaydet();
    ag.yanitKayip = false;
    ag.kopuk = true;
    yaz(d, 2, 1);
    await d.kaydet();
    ag.kopuk = false;
    expect(await d.kaydet()).toBe('TAMAM');
    expect([sunucuda(), d.anlik().nesil]).toEqual([[2, 1], 0]);
  });

  // Tarayıcının keepalive sınırı karakter değil bayttır.
  it('baytı sınırı aşan kayıt keepalive ile gönderilmez', async () => {
    const d = await ac();
    d.setItem('bist_favoriler', JSON.stringify(['ş'.repeat(40_000)]));
    await d.kaydet();
    expect(ag.keepalive).toBe(false);
    d.setItem('bist_favoriler', '["THYAO"]');
    await d.kaydet();
    expect(ag.keepalive).toBe(true);
  });

  it('hesap yüklenemezse hata verir ve boş kayıt göndermez', async () => {
    sunucu = { surum: 3, veri: { nakitHareketleri: [{ id: 9 }] } };
    ag.kopuk = true;
    await expect(ac()).rejects.toThrow('ağ');
    expect(sunucuda()).toEqual([9]);
  });
});

// Talimat dönemi kişisel hesapta sunucuya sorulur; ulaşılamazsa null döner.
describe('donemAl', () => {
  afterEach(() => depoSec(null));

  it('tarayıcı kaydında her zaman üstlenir', async () => {
    depoSec(null);
    expect(await depo.donemAl('t', '2026-12', 'ALIM')).toBe(true);
  });

  it('sunucunun yanıtını döner, hata ve bozuk yanıtta null döner', async () => {
    const yanitlar = [
      { ok: true, json: async () => ({ alindi: true }) },
      { ok: true, json: async () => ({ alindi: false }) },
      { ok: false, json: async () => ({}) },
      { ok: true, json: async () => ({ alindi: 'evet' }) },
    ];
    const getir = vi.fn(async () => yanitlar.shift());
    depoSec(sunucuDeposu('a'.repeat(64), { getir }));
    expect(await depo.donemAl('t', '2026-12', 'ALIM')).toBe(true);
    expect(await depo.donemAl('t', '2026-12', 'ALIM')).toBe(false);
    expect(await depo.donemAl('t', '2026-12', 'ALIM')).toBe(null);
    expect(await depo.donemAl('t', '2026-12', 'ALIM')).toBe(null);
    getir.mockRejectedValueOnce(new Error('ağ'));
    expect(await depo.donemAl('t', '2026-12', 'ALIM')).toBe(null);
    expect(JSON.parse(getir.mock.calls[0][1].body)).toEqual({ talimat: 't', donem: '2026-12', tur: 'ALIM' });
  });
});
