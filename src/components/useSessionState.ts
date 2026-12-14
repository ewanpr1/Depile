import { useEffect, useState } from 'react';

/** Comme useState, mais conservé pendant la session (retour depuis une fiche, changement d'onglet). */
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? { ...initial, ...(JSON.parse(raw) as T) } : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Stockage indisponible (navigation privée) : on garde l'état en mémoire.
    }
  }, [key, value]);
  return [value, setValue] as const;
}
