// Bildirim ve onay pencerelerinin sırası.
import { expect, it, vi } from 'vitest';
import { bildir, diyalogAboneligi, gorunenDiyalog, onayla } from './bildirim';

it('pencereler sırayla görünür ve onayın sonucu döner', async () => {
  const haber = vi.fn();
  const birak = diyalogAboneligi(haber);
  bildir('bir');
  const cevap = onayla('iki');
  expect(gorunenDiyalog()).toMatchObject({ mesaj: 'bir', onay: false });
  gorunenDiyalog().kapat(true);
  expect(gorunenDiyalog()).toMatchObject({ mesaj: 'iki', onay: true });
  gorunenDiyalog().kapat(false);
  expect(await cevap).toBe(false);
  expect([gorunenDiyalog(), haber.mock.calls.length]).toEqual([null, 4]);
  birak();
});
