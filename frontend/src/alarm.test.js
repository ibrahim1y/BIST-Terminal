// Fiyat alarmı testleri.
import { describe, expect, it } from 'vitest';
import { EN_FAZLA_ALARM, alarmMesaji, alarmOlustur, gecerliAlarm, tetiklenenAlarmlar } from './alarm';

const zaman = new Date('2026-12-03T10:00:00Z');

describe('alarmOlustur', () => {
  it('yönü güncel fiyata göre belirler', () => {
    expect(alarmOlustur([], 'THYAO', 320, 300, zaman).alarm).toMatchObject({ sembol: 'THYAO', hedef: 320, yon: 'UST' });
    expect(alarmOlustur([], 'THYAO', 280, 300, zaman).alarm.yon).toBe('ALT');
  });

  it('geçersiz hedefi, eşit fiyatı, tekrarı ve sınırı reddeder', () => {
    expect(alarmOlustur([], 'THYAO', 0, 300).hata).toBeTruthy();
    expect(alarmOlustur([], 'THYAO', NaN, 300).hata).toBeTruthy();
    expect(alarmOlustur([], 'THYAO', 300, 300).hata).toBeTruthy();
    expect(alarmOlustur([], 'THYAO', 310, undefined).hata).toBeTruthy();
    const var1 = alarmOlustur([], 'THYAO', 310, 300, zaman).alarm;
    expect(alarmOlustur([var1], 'THYAO', 310, 300).hata).toBeTruthy();
    expect(alarmOlustur([var1], 'ASELS', 310, 300).alarm).toBeTruthy();
    const dolu = Array.from({ length: EN_FAZLA_ALARM }, (_, i) => ({ ...var1, id: String(i), hedef: 400 + i }));
    expect(alarmOlustur(dolu, 'ASELS', 310, 300).hata).toBeTruthy();
  });

  it('oluşan alarm geçerli kayıttır', () => {
    expect(gecerliAlarm(alarmOlustur([], 'THYAO', 320, 300, zaman).alarm)).toBe(true);
    expect(gecerliAlarm({ id: 'x', sembol: 'THYAO', hedef: -1, yon: 'UST' })).toBe(false);
    expect(gecerliAlarm({ id: 'x', sembol: 'THYAO', hedef: 5, yon: 'YANA' })).toBe(false);
    expect(gecerliAlarm(null)).toBe(false);
  });
});

describe('tetiklenenAlarmlar', () => {
  const ust = alarmOlustur([], 'THYAO', 320, 300, zaman).alarm;
  const alt = alarmOlustur([], 'ASELS', 50, 60, zaman).alarm;

  it('hedefe ulaşan alarmları döner', () => {
    expect(tetiklenenAlarmlar([ust, alt], { THYAO: 319.99, ASELS: 50.01 })).toEqual([]);
    expect(tetiklenenAlarmlar([ust, alt], { THYAO: 320, ASELS: 49 })).toEqual([ust, alt]);
  });

  it('fiyatı bilinmeyen hissenin alarmı bekler', () => {
    expect(tetiklenenAlarmlar([ust], {})).toEqual([]);
  });

  it('mesaj yönü ve hedefi söyler', () => {
    expect(alarmMesaji(ust, 321.5)).toBe('THYAO yükseldi: 321,50 ₺ (hedef 320,00 ₺)');
    expect(alarmMesaji(alt, 49)).toBe('ASELS düştü: 49,00 ₺ (hedef 50,00 ₺)');
  });
});
