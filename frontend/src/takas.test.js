// Takas tarihleri, Borsa İstanbul'un Pay Piyasası 2026 tatil tablosundaki örneklerle birebir denetlenir.
import { describe, expect, it } from 'vitest';
import { istanbulGunu, takasGunuMu, takasiBittiMi, takasTarihi } from './takas';

describe('takasTarihi', () => {
  it.each([
    ['2025-12-30', '2026-01-02'], ['2025-12-31', '2026-01-05'],
    ['2026-03-17', '2026-03-23'], ['2026-03-18', '2026-03-24'], ['2026-03-19', '2026-03-24'],
    ['2026-04-21', '2026-04-24'], ['2026-04-22', '2026-04-27'],
    ['2026-04-29', '2026-05-04'], ['2026-04-30', '2026-05-05'],
    ['2026-05-15', '2026-05-20'], ['2026-05-18', '2026-05-21'],
    ['2026-05-22', '2026-06-01'], ['2026-05-25', '2026-06-02'], ['2026-05-26', '2026-06-02'],
    ['2026-07-13', '2026-07-16'], ['2026-07-14', '2026-07-17'],
    ['2026-10-26', '2026-10-30'], ['2026-10-27', '2026-11-02'], ['2026-10-28', '2026-11-02'],
  ])('%s tarihli işlemin takası %s', (islem, takas) => {
    expect(takasTarihi(islem)).toBe(takas);
  });

  it('tatil yoksa iki iş günü, araya hafta sonu girerse onu atlar', () => {
    expect(takasTarihi('2026-12-01')).toBe('2026-12-03');
    expect(takasTarihi('2026-12-03')).toBe('2026-12-07');
    expect(takasTarihi('2026-12-05')).toBe('2026-12-08');
  });
});

describe('takas günleri', () => {
  it('arife yarım günü takas günü değildir', () => {
    expect(takasGunuMu('2026-05-26')).toBe(false);
    expect(takasGunuMu('2026-05-25')).toBe(true);
  });

  it('gün İstanbul saatine göre değişir', () => {
    expect(istanbulGunu(Date.parse('2026-12-01T20:59:59Z'))).toBe('2026-12-01');
    expect(istanbulGunu(Date.parse('2026-12-01T21:00:00Z'))).toBe('2026-12-02');
  });

  it('para takas günü başlayınca serbest kalır', () => {
    const islem = Date.parse('2026-12-01T12:00:00Z');
    expect(takasiBittiMi(islem, Date.parse('2026-12-02T20:59:00Z'))).toBe(false);
    expect(takasiBittiMi(islem, Date.parse('2026-12-02T21:00:00Z'))).toBe(true);
  });
});
