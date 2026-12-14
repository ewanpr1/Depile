import { expect, it } from 'vitest';
import { validateManual, type ManualInput } from './manualForm';

const base: ManualInput = {
  name: ' Azul ',
  minPlayers: '2',
  maxPlayers: '4',
  minTime: '30',
  maxTime: '45',
  types: [],
};

it('accepte une saisie complète et nettoie le nom', () => {
  expect(validateManual(base)).toEqual({
    ok: true,
    value: { name: 'Azul', minPlayers: 2, maxPlayers: 4, minTime: 30, maxTime: 45, types: [] },
  });
});

it('un maximum vide reprend le minimum', () => {
  const r = validateManual({ ...base, maxPlayers: '', maxTime: ' ' });
  expect(r.ok && r.value).toMatchObject({ maxPlayers: 2, maxTime: 30 });
});

it('signale chaque champ invalide', () => {
  const r = validateManual({
    name: '  ',
    minPlayers: '0',
    maxPlayers: '',
    minTime: '30',
    maxTime: '20',
    types: [],
  });
  expect(r).toEqual({
    ok: false,
    errors: {
      name: 'Donne un nom à ton jeu.',
      minPlayers: 'Entre 1 et 99 joueurs.',
      maxTime: 'Au moins autant que le minimum.',
    },
  });
  expect(validateManual({ ...base, minTime: '2.5' }).ok).toBe(false);
});
