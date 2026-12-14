import { expect, it } from 'vitest';
import { durationLabel, metaLine, playersLabel, playsLine, sinceLong, sinceShort, timeLabel } from './format';

it('joueurs et durée', () => {
  expect(playersLabel({ minPlayers: 2, maxPlayers: 4 })).toBe('2–4 j.');
  expect(playersLabel({ minPlayers: 2, maxPlayers: 2 }, true)).toBe('2 joueurs');
  expect(playersLabel({ minPlayers: 1, maxPlayers: 1 }, true)).toBe('1 joueur');
  expect(playersLabel({})).toBeNull();
  expect(timeLabel({ minTime: 15, maxTime: 15 })).toBe('15′');
  expect(timeLabel({ minTime: 30, maxTime: 45 }, true)).toBe('30–45 min');
  expect(metaLine({ minPlayers: 2, maxPlayers: 4, minTime: 30, maxTime: 45, types: ['Abstrait'] })).toBe(
    '2–4 j. · 30–45′ · Abstrait',
  );
});

it('parties', () => {
  expect(playsLine(0, 0)).toBe('Jamais joué');
  expect(playsLine(1, 0)).toBe('Joué 1 fois');
  expect(playsLine(12, 3)).toBe('Joué 12 fois · 3 ces 30 j');
});

it('durées de jeu', () => {
  expect(durationLabel(45)).toBe('45 min');
  expect(durationLabel(540)).toBe('9 h');
  expect(durationLabel(150)).toBe('2 h 30');
  expect(durationLabel(3490)).toBe('58 h');
});

it('ancienneté', () => {
  expect(sinceShort(0)).toBe('0 j');
  expect(sinceShort(213)).toBe('6 mois');
  expect(sinceShort(400)).toBe('1 an');
  expect(sinceShort(800)).toBe('2 ans');
  expect(sinceLong(0)).toBe('aujourd’hui');
  expect(sinceLong(1)).toBe('hier');
  expect(sinceLong(12)).toBe('depuis 12 jours');
  expect(sinceLong(400)).toBe('depuis 1 an');
});
