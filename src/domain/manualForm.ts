// Validation du formulaire de saisie manuelle : fonction pure, testée.
import type { AppType } from './types';

export interface ManualInput {
  name: string;
  minPlayers: string;
  maxPlayers: string;
  minTime: string;
  maxTime: string;
  types: AppType[];
}

export interface ManualGame {
  name: string;
  minPlayers: number;
  maxPlayers: number;
  minTime: number;
  maxTime: number;
  types: AppType[];
}

export type ManualErrors = Partial<Record<keyof ManualInput, string>>;

const int = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);

/**
 * Valide la saisie. Un maximum vide reprend le minimum.
 * Renvoie soit le jeu prêt à enregistrer, soit les erreurs par champ.
 */
export function validateManual(
  input: ManualInput,
): { ok: true; value: ManualGame } | { ok: false; errors: ManualErrors } {
  const errors: ManualErrors = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Donne un nom à ton jeu.';

  const minP = int(input.minPlayers);
  const maxP = input.maxPlayers.trim() ? int(input.maxPlayers) : minP;
  if (!(minP >= 1 && minP <= 99)) errors.minPlayers = 'Entre 1 et 99 joueurs.';
  else if (!(maxP >= minP && maxP <= 99)) errors.maxPlayers = 'Au moins autant que le minimum.';

  const minT = int(input.minTime);
  const maxT = input.maxTime.trim() ? int(input.maxTime) : minT;
  if (!(minT >= 1 && minT <= 1440)) errors.minTime = 'Une durée en minutes, entre 1 et 1440.';
  else if (!(maxT >= minT && maxT <= 1440)) errors.maxTime = 'Au moins autant que le minimum.';

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { name, minPlayers: minP, maxPlayers: maxP, minTime: minT, maxTime: maxT, types: input.types },
  };
}
