import type { AppType } from '../domain/types';

/**
 * Correspondance BGG → types de l'app. Fichier fait pour être modifié à la main.
 * Les noms BGG sont comparés sans tenir compte de la casse.
 */
export const TYPE_MAPPING: {
  mechanics: Record<string, AppType>;
  categories: Record<string, AppType>;
  /** Sous-domaines de classement (attribut `name` des <rank type="family">). */
  subdomains: Record<string, AppType>;
} = {
  mechanics: {
    'Cooperative Game': 'Coopératif',
    'Deck, Bag, and Pool Building': 'Deckbuilding',
  },
  categories: {
    'Party Game': 'Party',
    'Abstract Strategy': 'Abstrait',
    Deduction: 'Enquête',
  },
  subdomains: {
    familygames: 'Familial',
    strategygames: 'Stratégie',
    partygames: 'Ambiance',
  },
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function lookup(table: Record<string, AppType>, values: string[]): AppType[] {
  const index = new Map(Object.entries(table).map(([k, v]) => [norm(k), v]));
  return values.flatMap((v) => index.get(norm(v)) ?? []);
}

/** Déduit les types de l'app à partir des métadonnées BGG (sans doublon, ordre stable). */
export function mapBggTypes(input: {
  categories: string[];
  mechanics: string[];
  subdomains: string[];
}): AppType[] {
  const found = [
    ...lookup(TYPE_MAPPING.mechanics, input.mechanics),
    ...lookup(TYPE_MAPPING.categories, input.categories),
    ...lookup(TYPE_MAPPING.subdomains, input.subdomains),
  ];
  return [...new Set(found)];
}
