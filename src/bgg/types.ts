// Données BGG telles que reçues (jamais modifiées ; nos surcharges vivent dans Game).

export interface BggSearchResult {
  bggId: number;
  name: string;
  year?: number;
}

export interface BggThing {
  bggId: number;
  name: string;
  year?: number;
  thumbnail?: string;
  image?: string;
  minPlayers?: number;
  maxPlayers?: number;
  minPlayTime?: number;
  maxPlayTime?: number;
  playingTime?: number;
  categories: string[];
  mechanics: string[];
  /** Sous-domaines de classement (<rank type="family" name="familygames">). */
  subdomains: string[];
  /** XML brut de l'item, conservé tel quel. */
  xml: string;
}

export interface BggCollectionItem {
  bggId: number;
  name: string;
  year?: number;
  thumbnail?: string;
  image?: string;
  minPlayers?: number;
  maxPlayers?: number;
  minPlayTime?: number;
  maxPlayTime?: number;
  playingTime?: number;
  own: boolean;
  wishlist: boolean;
  /** 1 = « Must have » … 5 = « Don't buy this ». */
  wishlistPriority?: number;
  numPlays: number;
}

export interface BggPlay {
  bggId: number;
  name: string;
  /** YYYY-MM-DD */
  date: string;
  quantity: number;
  comment?: string;
}

export interface BggPlaysPage {
  total: number;
  page: number;
  plays: BggPlay[];
}

export interface BggClient {
  /** true pour le client simulé (fixtures). */
  readonly demo: boolean;
  search(query: string, signal?: AbortSignal): Promise<BggSearchResult[]>;
  getThings(ids: number[], signal?: AbortSignal): Promise<BggThing[]>;
  getCollection(username: string, signal?: AbortSignal): Promise<BggCollectionItem[]>;
  getPlays(username: string, page?: number, signal?: AbortSignal): Promise<BggPlaysPage>;
}

export type BggErrorKind =
  | 'rate-limit' // 429 : trop de requêtes
  | 'unavailable' // 500/502/503/504 : BGG indisponible
  | 'queued' // 202 répété : collection toujours en préparation
  | 'not-found' // utilisateur inconnu
  | 'offline'
  | 'network'
  | 'bad-response';

const MESSAGES: Record<BggErrorKind, string> = {
  'rate-limit': 'BGG demande de ralentir. Réessaie dans une minute.',
  unavailable: 'BoardGameGeek ne répond pas pour l’instant. Réessaie un peu plus tard.',
  queued: 'BGG prépare encore ta collection. Réessaie dans une minute, elle sera prête.',
  'not-found': 'Ce nom d’utilisateur BGG n’existe pas. Vérifie l’orthographe ?',
  offline: 'Tu es hors ligne : la recherche BGG reviendra avec le réseau.',
  network: 'Impossible de joindre BGG. Vérifie ta connexion.',
  'bad-response': 'BGG a renvoyé une réponse inattendue. Réessaie plus tard.',
};

export class BggError extends Error {
  constructor(
    readonly kind: BggErrorKind,
    readonly status?: number,
    /** Délai d'attente conseillé (secondes), pour les 429. */
    readonly retryAfter?: number,
  ) {
    super(
      kind === 'rate-limit' && retryAfter
        ? `BGG demande de ralentir. Réessaie dans ${retryAfter} s.`
        : MESSAGES[kind],
    );
    this.name = 'BggError';
  }
}

/** Message à afficher pour n'importe quelle erreur. */
/** Message à afficher, avec un détail technique court pour comprendre ce qui s'est passé. */
export const errorMessage = (e: unknown) => {
  if (e instanceof BggError) return e.status ? `${e.message} (code ${e.status})` : `${e.message} (${e.kind})`;
  const detail = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  return `Oups, quelque chose a coincé. Réessaie ? (${detail.slice(0, 120)})`;
};
