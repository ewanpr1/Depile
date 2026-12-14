import { describe, expect, it } from 'vitest';
import thingsXml from './fixtures/things.xml?raw';
import searchXml from './fixtures/search.xml?raw';
import collectionXml from './fixtures/collection.xml?raw';
import queuedXml from './fixtures/collection-queued.xml?raw';
import errorXml from './fixtures/error-user.xml?raw';
import playsXml from './fixtures/plays.xml?raw';
import { isQueuedMessage, parseCollection, parsePlays, parseSearch, parseThings } from './parse';
import { BggError } from './types';

describe('parseThings', () => {
  const things = parseThings(thingsXml);
  const byId = (id: number) => things.find((t) => t.bggId === id)!;

  it('lit tous les items de la fixture', () => {
    expect(things).toHaveLength(11);
  });

  it('extrait nom primaire, année, images, joueurs, durées, catégories, mécaniques, sous-domaines', () => {
    expect(byId(230802)).toMatchObject({
      name: 'Azul',
      year: 2017,
      thumbnail: 'https://cf.geekdo-images.com/fixture/azul-thumb.jpg',
      image: 'https://cf.geekdo-images.com/fixture/azul.jpg',
      minPlayers: 2,
      maxPlayers: 4,
      minPlayTime: 30,
      maxPlayTime: 45,
      playingTime: 45,
      categories: ['Abstract Strategy', 'Puzzle'],
      mechanics: ['Pattern Building', 'Set Collection', 'Tile Placement'],
      subdomains: ['abstracts', 'familygames'],
    });
  });

  it('préfère le nom primaire aux noms alternatifs', () => {
    expect(byId(30549).name).toBe('Pandemic');
    expect(byId(9209).name).toBe('Ticket to Ride');
  });

  it('ignore les liens éditeur et garde le XML brut de l’item', () => {
    expect(byId(230802).categories).not.toContain('Éditeur de démo');
    expect(byId(230802).xml).toMatch(/^<item[^>]*id="230802"/);
    expect(byId(230802).xml).toContain('Description de démonstration pour Azul.');
  });

  it('traite 0 comme une valeur inconnue', () => {
    const [t] = parseThings(
      '<items><item type="boardgame" id="1"><name type="primary" value="X"/><yearpublished value="0"/><minplayers value="0"/></item></items>',
    );
    expect(t).toMatchObject({ year: undefined, minPlayers: undefined, categories: [] });
  });

  it('rejette un XML invalide', () => {
    expect(() => parseThings('<items><item')).toThrow(BggError);
  });
});

describe('parseSearch', () => {
  it('liste les résultats sans doublon', () => {
    const r = parseSearch(searchXml);
    expect(r).toHaveLength(11);
    expect(r[1]).toEqual({ bggId: 178900, name: 'Codenames', year: 2015 });
  });
  it('accepte une recherche vide', () => {
    expect(parseSearch('<items total="0"></items>')).toEqual([]);
  });
});

describe('parseCollection', () => {
  const items = parseCollection(collectionXml);
  it('lit possédés, souhaits et priorité', () => {
    expect(items).toHaveLength(9);
    expect(items.filter((i) => i.own).map((i) => i.name)).toEqual([
      'Azul',
      'Codenames',
      'Pandémie',
      'Splendor',
      'Dixit',
      'Carcassonne',
    ]);
    expect(items.find((i) => i.bggId === 295947)).toMatchObject({
      own: false,
      wishlist: true,
      wishlistPriority: 1,
      minPlayers: 1,
      maxPlayers: 4,
    });
    expect(items[0]).toMatchObject({ numPlays: 12, year: 2017, thumbnail: expect.stringContaining('azul') });
  });
  it('« requête mise en file » (202) → erreur queued', () => {
    expect(isQueuedMessage(queuedXml)).toBe(true);
    expect(() => parseCollection(queuedXml)).toThrow(expect.objectContaining({ kind: 'queued' }));
  });
  it('utilisateur inconnu → not-found', () => {
    expect(() => parseCollection(errorXml)).toThrow(expect.objectContaining({ kind: 'not-found' }));
  });
});

describe('parsePlays', () => {
  it('lit les parties et ignore les dates inconnues', () => {
    const p = parsePlays(playsXml);
    expect(p.total).toBe(4);
    expect(p.plays).toHaveLength(3);
    expect(p.plays[0]).toEqual({
      bggId: 230802,
      name: 'Azul',
      date: '2026-12-10',
      quantity: 2,
      comment: 'Revanche gagnée',
    });
  });
});
