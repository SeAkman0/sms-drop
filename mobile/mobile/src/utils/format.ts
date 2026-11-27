const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(ts: number): number {
  const date = new Date(ts);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function daysAgo(ts: number, now = Date.now()): number {
  return Math.round((startOfDay(now) - startOfDay(ts)) / DAY_MS);
}

export function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

/** Sohbet listesi için: bugün → 14:05, dün → Dün, bu hafta → Salı, daha eski → 12.11.2026 */
export function formatListTime(ts: number): string {
  const days = daysAgo(ts);
  if (days <= 0) return formatClock(ts);
  if (days === 1) return 'Dün';
  if (days < 7) return new Date(ts).toLocaleDateString('tr-TR', { weekday: 'long' });
  return new Date(ts).toLocaleDateString('tr-TR');
}

/** Sohbet içindeki gün ayraçları için: Bugün / Dün / 25 Kasım 2026 */
export function formatDayLabel(ts: number): string {
  const days = daysAgo(ts);
  if (days <= 0) return 'Bugün';
  if (days === 1) return 'Dün';
  return new Date(ts).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function isSameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}
