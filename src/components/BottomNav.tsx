import { Link, useLocation } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import styles from './BottomNav.module.css';

const TABS: { to: string; label: string; icon: IconName; match: (path: string) => boolean }[] = [
  {
    to: '/',
    label: 'Ludothèque',
    icon: 'ludotheque',
    // La fiche, l'ajout et les réglages dépendent de la ludothèque.
    match: (p) => p === '/' || /^\/(jeu|ajouter|importer|reglages|a-propos)/.test(p),
  },
  { to: '/recherche', label: 'Recherche', icon: 'recherche', match: (p) => p.startsWith('/recherche') },
  { to: '/souhaits', label: 'Souhaits', icon: 'souhaits', match: (p) => p.startsWith('/souhaits') },
  { to: '/stats', label: 'Stats', icon: 'stats', match: (p) => p.startsWith('/stats') },
];

export function BottomNav() {
  const { pathname } = useLocation();
  return (
    <nav className={styles.nav} aria-label="Navigation principale">
      <ul className={styles.list}>
        {TABS.map((t) => {
          const active = t.match(pathname);
          return (
            <li key={t.to} className={`${styles.item} ${active ? styles.itemActive : ''}`}>
              <Link
                to={t.to}
                className={active ? `${styles.tab} ${styles.active}` : styles.tab}
                aria-label={t.label}
                aria-current={active ? 'page' : undefined}
              >
                <Icon
                  name={t.icon}
                  size={active ? 22 : 24}
                  color={active ? 'var(--encre)' : 'var(--creme)'}
                />
                {active && <span aria-hidden="true">{t.label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
