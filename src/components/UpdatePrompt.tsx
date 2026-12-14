import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './Toast.module.css';
import btn from './Button.module.css';

/** Toast affiché quand une nouvelle version du service worker attend. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    // Une app installée sur iOS est rarement rechargée : on vérifie les mises à jour
    // au retour au premier plan et toutes les heures, sinon elle garderait l'ancienne version.
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => {});
      };
      setInterval(check, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });

  if (needRefresh) {
    return (
      <div className={`${styles.toast} ${styles.soleil}`} role="status">
        <p>Une nouvelle version de Dépile est prête !</p>
        <div className={styles.actions}>
          <button
            className={`${btn.btn} ${btn.secondary} ${btn.small}`}
            onClick={() => setNeedRefresh(false)}
          >
            Plus tard
          </button>
          <button
            className={`${btn.btn} ${btn.primary} ${btn.small}`}
            onClick={() => updateServiceWorker(true)}
          >
            Mettre à jour
          </button>
        </div>
      </div>
    );
  }

  if (offlineReady) {
    return (
      <div className={`${styles.toast} ${styles.lagon}`} role="status">
        <p>C’est bon, Dépile marche aussi hors ligne.</p>
        <div className={styles.actions}>
          <button
            className={`${btn.btn} ${btn.secondary} ${btn.small}`}
            onClick={() => setOfflineReady(false)}
          >
            Super
          </button>
        </div>
      </div>
    );
  }

  return null;
}
