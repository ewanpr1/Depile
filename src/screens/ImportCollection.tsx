import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bgg } from '../bgg/client';
import { CsvFormatError, parseCollectionCsv } from '../bgg/csv';
import { importCollection, type ImportReport } from '../bgg/importer';
import { errorMessage } from '../bgg/types';
import { ScreenHeader } from '../components/Layout';
import { Icon } from '../components/Icon';
import { useOnline } from '../components/useOnline';
import { repo } from '../db/repo';
import { gameCount, plural } from '../domain/format';
import btn from '../components/Button.module.css';
import s from './ImportCollection.module.css';

type Status =
  | { kind: 'idle' }
  | { kind: 'working'; step: string }
  | { kind: 'done'; report: ImportReport }
  | { kind: 'error'; message: string };

function reportText(r: ImportReport) {
  const parts = [];
  parts.push(
    r.added ? `${gameCount(r.added)} ajouté${r.added > 1 ? 's' : ''} à ta pile` : 'Aucun nouveau jeu',
  );
  if (r.alreadyThere) parts.push(`${plural(r.alreadyThere, 'était', 'étaient')} déjà là`);
  if (r.wishes) parts.push(`${plural(r.wishes, 'souhait', 'souhaits')} en plus`);
  return parts.join(' · ');
}

export default function ImportCollection() {
  const online = useOnline();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const abort = useRef<AbortController | null>(null);
  const busy = status.kind === 'working';

  const run = async (
    load: (signal: AbortSignal) => Promise<Parameters<typeof importCollection>[0]>,
    source: 'bgg' | 'csv',
  ) => {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      setStatus({
        kind: 'working',
        step:
          source === 'bgg'
            ? 'BGG prépare ta collection (ça peut prendre une minute)…'
            : 'Lecture du fichier…',
      });
      const items = await load(ctrl.signal);
      const report = await importCollection(items, {
        repo,
        client: bgg,
        source,
        signal: ctrl.signal,
        onProgress: (step) => setStatus({ kind: 'working', step }),
      });
      setStatus({ kind: 'done', report });
    } catch (e) {
      if (ctrl.signal.aborted) return setStatus({ kind: 'idle' });
      setStatus({ kind: 'error', message: e instanceof CsvFormatError ? e.message : errorMessage(e) });
    }
  };

  return (
    <>
      <ScreenHeader title="Importer ma collection">
        <button className={btn.iconBtn} onClick={() => navigate(-1)} aria-label="Retour">
          <Icon name="retour" />
        </button>
      </ScreenHeader>
      <p className="small">
        Tes jeux possédés rejoignent ta ludothèque, ta liste de souhaits BGG tes souhaits. Les jeux déjà
        présents ne sont pas ajoutés deux fois.
      </p>

      <section className={s.card} aria-labelledby="imp-api">
        <h2 id="imp-api">Avec ton pseudo BGG</h2>
        {bgg.demo && (
          <p className="small">
            Mode démo : essaie le pseudo <strong>demo</strong>.
          </p>
        )}
        <form
          className={s.row}
          onSubmit={(e) => {
            e.preventDefault();
            const u = username.trim();
            if (u) void run((signal) => bgg.getCollection(u, signal), 'bgg');
          }}
        >
          <label className={s.field}>
            <span className="label">Nom d’utilisateur BGG</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="off"
              required
              disabled={!online}
            />
          </label>
          <button
            type="submit"
            className={`${btn.btn} ${btn.primary}`}
            disabled={!online || busy || !username.trim()}
          >
            Importer
          </button>
        </form>
        {!online && <p className="small">Tu es hors ligne : cette option revient avec le réseau.</p>}
      </section>

      <section className={s.card} aria-labelledby="imp-csv">
        <h2 id="imp-csv">Avec le fichier CSV de BGG</h2>
        <p className="small">
          Sur boardgamegeek.com, ouvre ta collection et utilise le lien d’export pour télécharger le fichier
          CSV. Choisis-le ici : il est lu sur ton appareil, sans rien envoyer.
        </p>
        <label className={`${btn.btn} ${btn.secondary} ${s.fileBtn}`} aria-disabled={busy}>
          <Icon name="ajouter" size={20} />
          Choisir le fichier CSV
          <input
            type="file"
            accept=".csv,text/csv"
            className="visually-hidden"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void run(async () => parseCollectionCsv(await file.text()), 'csv');
            }}
          />
        </label>
      </section>

      <div aria-live="polite">
        {status.kind === 'working' && (
          <div className={`${s.status} ${s.working}`}>
            <p>{status.step}</p>
            <button
              className={`${btn.btn} ${btn.secondary} ${btn.small}`}
              onClick={() => abort.current?.abort()}
            >
              Annuler
            </button>
          </div>
        )}
        {status.kind === 'error' && <p className={`${s.status} ${s.error}`}>{status.message}</p>}
        {status.kind === 'done' && (
          <div className={`${s.status} ${s.done}`}>
            <p className={s.doneTitle}>C’est rangé !</p>
            <p>{reportText(status.report)}.</p>
            {status.report.detailsMissing && (
              <p className="small">
                Certains détails (types, images) n’ont pas pu venir de BGG. Tu peux corriger les types sur
                chaque fiche.
              </p>
            )}
            <Link to="/" className={`${btn.btn} ${btn.primary} ${btn.small}`}>
              Voir ma ludothèque
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
