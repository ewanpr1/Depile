import { expect, it } from 'vitest';
import { mapBggTypes } from './typeMapping';

it('applique le mapping par défaut, sans doublon', () => {
  expect(
    mapBggTypes({
      mechanics: ['Cooperative Game', 'Hand Management', 'Deck, Bag, and Pool Building'],
      categories: ['Deduction', 'Party Game', 'Abstract Strategy', 'Medical'],
      subdomains: ['familygames', 'strategygames', 'partygames'],
    }),
  ).toEqual([
    'Coopératif',
    'Deckbuilding',
    'Enquête',
    'Party',
    'Abstrait',
    'Familial',
    'Stratégie',
    'Ambiance',
  ]);
});

it('tolère casse et ponctuation', () => {
  expect(
    mapBggTypes({ mechanics: ['cooperative game'], categories: [], subdomains: ['Family Games'] }),
  ).toEqual(['Coopératif', 'Familial']);
});

it('rien de connu : aucun type', () => {
  expect(mapBggTypes({ mechanics: ['Dice Rolling'], categories: ['Economic'], subdomains: [] })).toEqual([]);
});
