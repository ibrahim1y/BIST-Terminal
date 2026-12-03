// Banka mesaj köprüsünün bağlantı ve gönderim davranışları için birim testleri.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bankaBagla, bankaBaglantisiKes, bankadanYanit, bankayaBagliMi, bankayaGonder } from './bankaKoprusu';

const KOKEN = 'https://banka.ornek.test';

afterEach(() => {
  bankaBaglantisiKes();
});

describe('bankaKoprusu', () => {
  it('bağlı değilken hiçbir şey göndermez ve false döner', () => {
    expect(bankayaBagliMi()).toBe(false);
    expect(bankayaGonder({ tur: 'BILDIRIM' })).toBe(false);
  });

  it('bağlıyken mesajı kayıtlı kökene iletir ve kesilince durur', () => {
    const postMessage = vi.fn();
    const pencere = { closed: false, postMessage };
    bankaBagla(pencere, KOKEN);
    expect(bankayaBagliMi()).toBe(true);
    const mesaj = { tur: 'BILDIRIM', veri: { sembol: 'THYAO' } };
    expect(bankayaGonder(mesaj)).toBe(true);
    expect(postMessage).toHaveBeenCalledWith(mesaj, KOKEN);

    bankaBaglantisiKes();
    expect(bankayaBagliMi()).toBe(false);
    expect(bankayaGonder(mesaj)).toBe(false);
    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it('kapalı pencereye veya geçersiz bağlantıya mesaj göndermez', () => {
    const postMessage = vi.fn();
    bankaBagla({ closed: true, postMessage }, KOKEN);
    expect(bankayaBagliMi()).toBe(false);
    expect(bankayaGonder({ tur: 'BILDIRIM' })).toBe(false);
    expect(postMessage).not.toHaveBeenCalled();

    bankaBagla(null, KOKEN);
    expect(bankayaBagliMi()).toBe(false);
    bankaBagla({ closed: false, postMessage }, '');
    expect(bankayaBagliMi()).toBe(false);
  });
});

// Yanıt yalnızca bekleyen kimliğe ve yalnızca bir kez iletilir; bağlantı kesilince unutulur.
describe('bankadanYanit', () => {
  const pencere = () => ({ postMessage: vi.fn(), closed: false });

  it('aynı kimlikli yanıtı bir kez iletir', () => {
    bankaBagla(pencere(), KOKEN);
    const islev = vi.fn();
    bankayaGonder({ kimlik: 'a' }, islev);
    bankadanYanit({ kimlik: 'b', basarili: false });
    bankadanYanit({ kimlik: 'a', basarili: false });
    bankadanYanit({ kimlik: 'a', basarili: false });
    expect(islev).toHaveBeenCalledTimes(1);
  });

  it('bağlantı kesilince bekleyen yanıt unutulur', () => {
    bankaBagla(pencere(), KOKEN);
    const islev = vi.fn();
    bankayaGonder({ kimlik: 'a' }, islev);
    bankaBaglantisiKes();
    bankadanYanit({ kimlik: 'a', basarili: true });
    expect(islev).not.toHaveBeenCalled();
  });
});
