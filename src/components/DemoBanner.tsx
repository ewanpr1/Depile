import styles from './Layout.module.css';

/** Vrai quand aucun proxy BGG n'est configuré : l'app utilise le client simulé. */
export const IS_DEMO_BGG = !import.meta.env.VITE_BGG_PROXY_URL;

export function DemoBanner() {
  if (!IS_DEMO_BGG) return null;
  return (
    <p className={styles.demo}>
      <span className="label">Mode démo</span> · la recherche BGG utilise des données d’exemple
    </p>
  );
}
