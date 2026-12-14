import { HttpBggClient } from './HttpBggClient';
import { MockBggClient } from './MockBggClient';
import type { BggClient } from './types';

/** Sans VITE_BGG_PROXY_URL, l'app passe en mode démo avec le client simulé. */
export const bgg: BggClient = import.meta.env.VITE_BGG_PROXY_URL
  ? new HttpBggClient(import.meta.env.VITE_BGG_PROXY_URL)
  : new MockBggClient();
