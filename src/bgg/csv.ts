// Lecture du fichier CSV exporté depuis la page « Collection » de BGG.
import type { BggCollectionItem } from './types';

/** Découpe un CSV (RFC 4180 : guillemets, "" échappés, retours à la ligne dans les champs). */
export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = input.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

export class CsvFormatError extends Error {
  constructor() {
    super(
      'Ce fichier ne ressemble pas à un export de collection BGG (colonnes « objectid » et « objectname » introuvables).',
    );
    this.name = 'CsvFormatError';
  }
}

const pos = (v: string | undefined) => {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : undefined;
};

/**
 * Convertit l'export CSV en éléments de collection.
 * Les extensions (itemtype = expansion) sont ignorées, comme pour l'import par API.
 */
export function parseCollectionCsv(input: string): BggCollectionItem[] {
  const [header, ...rows] = parseCsv(input);
  if (!header) throw new CsvFormatError();
  const col = new Map(header.map((h, i) => [h.trim().toLowerCase(), i]));
  if (!col.has('objectid') || !col.has('objectname')) throw new CsvFormatError();
  const get = (r: string[], name: string) => {
    const i = col.get(name);
    return i == null ? undefined : r[i]?.trim();
  };
  const seen = new Set<number>();
  const out: BggCollectionItem[] = [];
  for (const r of rows) {
    const bggId = pos(get(r, 'objectid'));
    if (bggId == null || seen.has(bggId)) continue;
    if ((get(r, 'itemtype') ?? '').toLowerCase() === 'expansion') continue;
    seen.add(bggId);
    out.push({
      bggId,
      name: get(r, 'objectname') ?? '',
      year: pos(get(r, 'yearpublished')),
      minPlayers: pos(get(r, 'minplayers')),
      maxPlayers: pos(get(r, 'maxplayers')),
      minPlayTime: pos(get(r, 'minplaytime')),
      maxPlayTime: pos(get(r, 'maxplaytime')),
      playingTime: pos(get(r, 'playingtime')),
      own: get(r, 'own') === '1',
      wishlist: get(r, 'wishlist') === '1',
      wishlistPriority: pos(get(r, 'wishlistpriority')),
      numPlays: pos(get(r, 'numplays')) ?? 0,
    });
  }
  return out;
}
