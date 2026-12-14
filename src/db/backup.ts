// Sauvegarde JSON complète de la base, et restauration.
import { APP_TYPES, type AppType, type BggRaw, type Game, type Play, type WishItem } from '../domain/types';
import type { DepileDB } from './db';

export const BACKUP_FORMAT = 'depile-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  games: Game[];
  plays: Play[];
  wish: WishItem[];
  bggRaw: BggRaw[];
}

export async function exportBackup(db: DepileDB, now = new Date()): Promise<Backup> {
  return db.transaction('r', [db.games, db.plays, db.wish, db.bggRaw], async () => ({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    games: await db.games.toArray(),
    plays: await db.plays.toArray(),
    wish: await db.wish.toArray(),
    bggRaw: await db.bggRaw.toArray(),
  }));
}

export const backupFileName = (now = new Date()) =>
  `depile-sauvegarde-${now.toISOString().slice(0, 10)}.json`;

export class BackupError extends Error {
  constructor(detail: string) {
    super(`Ce fichier n’est pas une sauvegarde Dépile valide (${detail}).`);
    this.name = 'BackupError';
  }
}

type Rec = Record<string, unknown>;
const isObj = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown) => Number.isInteger(v);
const isStr = (v: unknown) => typeof v === 'string';
const isDay = (v: unknown) => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v as string);
const optInt = (v: unknown) => v === undefined || isInt(v);
const optStr = (v: unknown) => v === undefined || isStr(v);
const types = (v: unknown): v is AppType[] =>
  Array.isArray(v) && v.every((t) => (APP_TYPES as readonly unknown[]).includes(t));
const strings = (v: unknown) => Array.isArray(v) && v.every(isStr);

function list<T>(data: Rec, key: string, check: (r: Rec) => boolean): T[] {
  const v = data[key] ?? [];
  if (!Array.isArray(v)) throw new BackupError(`« ${key} » n’est pas une liste`);
  v.forEach((r, i) => {
    if (!isObj(r) || !check(r)) throw new BackupError(`élément ${i + 1} de « ${key} » incorrect`);
  });
  return v as T[];
}

/** Valide un contenu JSON et le transforme en sauvegarde. Lève BackupError sinon. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('JSON illisible');
  }
  if (!isObj(data) || data.format !== BACKUP_FORMAT) throw new BackupError('format inconnu');
  if (!isInt(data.version) || (data.version as number) > BACKUP_VERSION)
    throw new BackupError('version plus récente que l’app : mets Dépile à jour');

  const games = list<Game>(
    data,
    'games',
    (g) =>
      isInt(g.id) &&
      isStr(g.name) &&
      optInt(g.bggId) &&
      isInt(g.minPlayers) &&
      isInt(g.maxPlayers) &&
      isInt(g.minTime) &&
      isInt(g.maxTime) &&
      types(g.types) &&
      strings(g.bggCategories) &&
      strings(g.bggMechanics) &&
      typeof g.favorite === 'boolean' &&
      isStr(g.addedAt) &&
      optStr(g.thumbnail) &&
      optStr(g.image),
  );
  const ids = new Set(games.map((g) => g.id));
  const plays = list<Play>(data, 'plays', (p) => isInt(p.id) && ids.has(p.gameId as number) && isDay(p.date));
  const wish = list<WishItem>(
    data,
    'wish',
    (w) =>
      isInt(w.id) &&
      isStr(w.name) &&
      optInt(w.bggId) &&
      types(w.types) &&
      [1, 2, 3].includes(w.desire as number) &&
      isStr(w.addedAt),
  );
  const bggRaw = list<BggRaw>(data, 'bggRaw', (r) => isInt(r.bggId) && isStr(r.xml) && isStr(r.fetchedAt));

  const dup = (xs: (number | undefined)[]) => {
    const defined = xs.filter((x) => x !== undefined);
    return new Set(defined).size !== defined.length;
  };
  if (dup(games.map((g) => g.bggId)) || dup(wish.map((w) => w.bggId)))
    throw new BackupError('jeux en double');

  return {
    format: BACKUP_FORMAT,
    version: data.version as number,
    exportedAt: isStr(data.exportedAt) ? (data.exportedAt as string) : '',
    games: games.map((g) => ({ ...g, owned: true, source: g.source ?? 'manual' })),
    plays,
    wish,
    bggRaw,
  };
}

/** Remplace tout le contenu de la base par la sauvegarde (en une transaction : tout ou rien). */
export async function restoreBackup(db: DepileDB, b: Backup) {
  await db.transaction('rw', [db.games, db.plays, db.wish, db.bggRaw], async () => {
    await Promise.all([db.games.clear(), db.plays.clear(), db.wish.clear(), db.bggRaw.clear()]);
    await db.games.bulkAdd(b.games);
    await db.plays.bulkAdd(b.plays);
    await db.wish.bulkAdd(b.wish);
    await db.bggRaw.bulkAdd(b.bggRaw);
  });
}

export const backupSummary = (b: Pick<Backup, 'games' | 'plays' | 'wish'>) => ({
  games: b.games.length,
  plays: b.plays.length,
  wish: b.wish.length,
});
