import { Outlet } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { DemoBanner } from './DemoBanner';
import { ToastProvider } from './ToastProvider';
import { UpdatePrompt } from './UpdatePrompt';
import styles from './Layout.module.css';

export function Layout() {
  return (
    <ToastProvider>
      <div className={styles.app}>
        <DemoBanner />
        <main className={styles.main}>
          <Outlet />
        </main>
        <BottomNav />
        <UpdatePrompt />
      </div>
    </ToastProvider>
  );
}

/** En-tête d'écran : titre + actions optionnelles à droite. */
export function ScreenHeader({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className={styles.header}>
      {typeof title === 'string' ? <h1>{title}</h1> : title}
      {children && <div className={styles.headerActions}>{children}</div>}
    </header>
  );
}

/** État vide encourageant. */
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className={styles.empty}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
