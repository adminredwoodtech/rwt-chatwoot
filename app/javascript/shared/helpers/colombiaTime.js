// HAPPSEA: message times as the team reads them on a phone. Colombia is UTC-5
// all year, so the shifted date's UTC fields are the local ones.
const OFFSET_SECONDS = 5 * 3600;
const DAY_SECONDS = 24 * 3600;
const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const inColombia = unix => new Date((unix - OFFSET_SECONDS) * 1000);

export const colombiaTime = unix =>
  inColombia(unix).toISOString().slice(11, 16);

export const colombiaDay = unix => inColombia(unix).toISOString().slice(0, 10);

// "Hoy", "Ayer", "5 dic", or "5 dic 2025" for another year.
export function dayLabel(unix, now = Date.now() / 1000) {
  const day = colombiaDay(unix);
  if (day === colombiaDay(now)) return 'Hoy';
  if (day === colombiaDay(now - DAY_SECONDS)) return 'Ayer';
  const date = inColombia(unix);
  const year = date.getUTCFullYear();
  const label = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
  return year === inColombia(now).getUTCFullYear() ? label : `${label} ${year}`;
}
