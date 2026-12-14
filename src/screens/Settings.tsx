import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ScreenHeader } from '../components/Layout';
import { Icon } from '../components/Icon';
import { useToast } from '../components/toastContext';
import { db } from '../db/db';
import {
  backupFileName,
  backupSummary,
  exportBackup,
  parseBackup,
  restoreBackup,
  BackupError,
} from '../db/backup';
import { useGames, usePlays, useWishes } from '../db/hooks';
import { gameCount, plural } from '../domain/format';
import btn from '../components/Button.module.css';
import s from './Settings.module.css';

function BackButton() {
  const navigate = useNavigate();
  return (
    <button className={btn.iconBtn} onClick={() => navigate(-1)} aria-label="Retour">
      <Icon name="retour" />
    </button>
  );
}

const summaryText = (n: { games: number; plays: number; wish: number }) =>
  `${gameCount(n.games)}, ${plural(n.plays, 'partie', 'parties')} et ${plural(n.wish, 'souhait', 'souhaits')}`;

/** Partage le fichier (feuille de partage iOS/Android) si possible, sinon téléchargement. */
async function saveFile(file: File) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Settings() {
  const toast = useToast();
  const games = useGames();
  const plays = usePlays();
  const wishes = useWishes();
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    setBusy(true);
    try {
      const backup = await exportBackup(db);
      const file = new File([JSON.stringify(backup, null, 2)], backupFileName(), {
        type: 'application/json',
      });
      await saveFile(file);
      setMessage({ tone: 'ok', text: `Sauvegarde prête : ${summaryText(backupSummary(backup))}.` });
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (file: File) => {
    setMessage(null);
    try {
      const backup = parseBackup(await file.text());
      const n = summaryText(backupSummary(backup));
      const ok = window.confirm(
        `Remplacer tout ce qu’il y a dans Dépile par cette sauvegarde (${n}) ? Ce qui n’y est pas sera perdu.`,
      );
      if (!ok) return;
      setBusy(true);
      await restoreBackup(db, backup);
      toast('Sauvegarde restaurée !', 'lagon');
      setMessage({ tone: 'ok', text: `C’est revenu : ${n}.` });
    } catch (e) {
      setMessage({
        tone: 'error',
        text: e instanceof BackupError ? e.message : 'Impossible de lire ce fichier. Réessaie ?',
      });
    } finally {
      setBusy(false);
    }
  };

  const loaded = games && plays && wishes;

  return (
    <>
      <ScreenHeader title="Réglages">
        <BackButton />
      </ScreenHeader>

      <section className={s.card} aria-labelledby="set-backup">
        <h2 id="set-backup">Sauvegarde</h2>
        <p className="small">
          Tout est rangé sur cet appareil, nulle part ailleurs. Fais une sauvegarde de temps en temps, et
          garde-la en lieu sûr.
          {loaded && (
            <> Là, tu as {summaryText({ games: games.length, plays: plays.length, wish: wishes.length })}.</>
          )}
        </p>
        <div className={s.actions}>
          <button className={`${btn.btn} ${btn.primary}`} onClick={() => void doExport()} disabled={busy}>
            Exporter (JSON)
          </button>
          <label className={`${btn.btn} ${btn.secondary} ${s.fileBtn}`} aria-disabled={busy}>
            Restaurer
            <input
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void doImport(f);
              }}
            />
          </label>
        </div>
        <div aria-live="polite">
          {message && (
            <p className={`${s.message} ${message.tone === 'error' ? s.error : s.ok}`}>{message.text}</p>
          )}
        </div>
      </section>

      <nav className={s.links} aria-label="Autres réglages">
        <Link to="/importer" className={s.link}>
          <Icon name="ludotheque" size={22} />
          Importer ma collection BGG
          <span className={s.chevron} aria-hidden="true">
            <Icon name="retour" size={18} />
          </span>
        </Link>
        <Link to="/a-propos" className={s.link}>
          <Icon name="reglages" size={22} />À propos de Dépile
          <span className={s.chevron} aria-hidden="true">
            <Icon name="retour" size={18} />
          </span>
        </Link>
      </nav>
    </>
  );
}
