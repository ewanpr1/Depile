import type { IsoDay } from './types';

const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');

/** Jour local de `d` au format YYYY-MM-DD. */
export function toIsoDay(d: Date): IsoDay {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Numéro de jour indépendant du fuseau et des changements d'heure. */
function dayNumber(day: IsoDay): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** Nombre de jours entre `day` et `now` (0 = aujourd'hui, positif = passé). */
export function daysAgo(day: IsoDay, now: Date): number {
  return dayNumber(toIsoDay(now)) - dayNumber(day);
}

/** Clé de mois YYYY-MM. */
export function monthKey(day: IsoDay): string {
  return day.slice(0, 7);
}

/** Les `count` derniers mois (le plus ancien d'abord), mois courant inclus. */
export function lastMonths(now: Date, count: number): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  }
  return out;
}

const MONTHS_FR = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

export function monthLabel(key: string): string {
  return MONTHS_FR[Number(key.slice(5, 7)) - 1] ?? key;
}
