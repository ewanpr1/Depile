// Données de test partagées (utilisées seulement par les fichiers *.test.ts).
import type { Game, Play } from './types';

export const NOW = new Date(2026, 11, 13, 15, 0); // 13 déc. 2026, 15 h, heure locale

let nextId = 1;
export function game(over: Partial<Game> & { name: string }): Game {
  return {
    id: nextId++,
    minPlayers: 2,
    maxPlayers: 4,
    minTime: 30,
    maxTime: 45,
    types: [],
    bggCategories: [],
    bggMechanics: [],
    favorite: false,
    owned: true,
    source: 'manual',
    addedAt: '2026-01-01T10:00:00.000Z',
    ...over,
  };
}

export const play = (gameId: number, date: string): Play => ({ gameId, date });
