import { colombiaTime, dayLabel } from '../colombiaTime';

const unix = iso => Date.parse(iso) / 1000;

describe('message times on phones', () => {
  const now = unix('2026-12-07T20:00:00Z'); // 15:00 in Colombia

  it('shows the Colombian time on a 24 hour clock', () => {
    expect(colombiaTime(unix('2026-12-07T21:05:00Z'))).toBe('16:05');
    expect(colombiaTime(unix('2026-12-07T05:00:00Z'))).toBe('00:00');
  });

  it('splits days at Colombian midnight', () => {
    expect(dayLabel(unix('2026-12-07T05:00:00Z'), now)).toBe('Hoy');
    expect(dayLabel(unix('2026-12-07T04:59:00Z'), now)).toBe('Ayer');
    expect(dayLabel(unix('2026-12-05T15:00:00Z'), now)).toBe('5 dic');
    expect(dayLabel(unix('2025-12-05T15:00:00Z'), now)).toBe('5 dic 2025');
  });
});
