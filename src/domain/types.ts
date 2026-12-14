export const APP_TYPES = [
  'Coopératif',
  'Ambiance',
  'Stratégie',
  'Familial',
  'Party',
  'Abstrait',
  'Enquête',
  'Deckbuilding',
] as const;

export type AppType = (typeof APP_TYPES)[number];

export type GameSource = 'bgg' | 'manual' | 'csv';

/** Date du calendrier local, au format YYYY-MM-DD. */
export type IsoDay = string;

export interface Game {
  id?: number;
  bggId?: number;
  name: string;
  year?: number;
  thumbnail?: string;
  image?: string;
  minPlayers: number;
  maxPlayers: number;
  minTime: number;
  maxTime: number;
  /** Mes types (surcharge éditable), initialisés depuis le mapping BGG. */
  types: AppType[];
  bggCategories: string[];
  bggMechanics: string[];
  favorite: boolean;
  owned: true;
  source: GameSource;
  /** Horodatage ISO complet. */
  addedAt: string;
}

export interface Play {
  id?: number;
  gameId: number;
  date: IsoDay;
  note?: string;
}

export type Desire = 1 | 2 | 3;

export interface WishItem {
  id?: number;
  bggId?: number;
  name: string;
  thumbnail?: string;
  minPlayers?: number;
  maxPlayers?: number;
  minTime?: number;
  maxTime?: number;
  types: AppType[];
  desire: Desire;
  addedAt: string;
}

/** Réponse BGG brute, conservée telle quelle (exigence de licence : jamais modifiée). */
export interface BggRaw {
  bggId: number;
  fetchedAt: string;
  xml: string;
}
