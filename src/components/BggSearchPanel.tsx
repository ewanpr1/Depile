import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bgg } from '../bgg/client';
import { addThingAsGame, addThingAsWish, thingToGame } from '../bgg/importer';
import { errorMessage, type BggSearchResult, type BggThing } from '../bgg/types';
import { repo } from '../db/repo';
import { metaLine } from '../domain/format';
import { Icon } from './Icon';
import { useOnline } from './useOnline';
import { useToast } from './toastContext';
import { Cover, Stars, Tag } from './ui';
import type { Desire } from '../domain/types';
import btn from './Button.module.css';
import s from './BggSearchPanel.module.css';

type State =
  | { kind: 'idle' }
  | { kind: 'searching' }
  | { kind: 'results'; results: BggSearchResult[] }
  | { kind: 'loading'; result: BggSearchResult }
  | { kind: 'preview'; thing: BggThing }
  | { kind: 'error'; message: string };

/** Recherche BGG → choix → import des métadonnées. */
export function BggSearchPanel({ mode }: { mode: 'jeu' | 'souhait' }) {
  const online = useOnline();
  const navigate = useNavigate();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [desire, setDesire] = useState<Desire>(2);
  const abort = useRef<AbortController | null>(null);
  const isWish = mode === 'souhait';

  // Recherche différée : on attend que la saisie se calme (BGG demande d'espacer les requêtes).
  useEffect(() => {
    const q = query.trim();
    abort.current?.abort();
    if (q.length < 2 || !online) return;
    const ctrl = new AbortController();
    abort.current = ctrl;
    const t = window.setTimeout(async () => {
      setState({ kind: 'searching' });
      try {
        const results = await bgg.search(q, ctrl.signal);
        if (!ctrl.signal.aborted) setState({ kind: 'results', results: results.slice(0, 30) });
      } catch (e) {
        if (!ctrl.signal.aborted) setState({ kind: 'error', message: errorMessage(e) });
      }
    }, 500);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [query, online]);

  const choose = async (result: BggSearchResult) => {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setState({ kind: 'loading', result });
    try {
      const [thing] = await bgg.getThings([result.bggId], ctrl.signal);
      if (!thing) throw new Error('introuvable');
      setState({ kind: 'preview', thing });
    } catch (e) {
      if (!ctrl.signal.aborted) setState({ kind: 'error', message: errorMessage(e) });
    }
  };

  const confirm = async (thing: BggThing) => {
    if (isWish) {
      const { created } = await addThingAsWish(repo, thing, desire);
      toast(
        created ? `${thing.name} rejoint tes souhaits !` : `${thing.name} est déjà dans tes souhaits.`,
        'lagon',
      );
      navigate('/souhaits', { replace: true });
    } else {
      const { id, created } = await addThingAsGame(repo, thing);
      toast(created ? `${thing.name} rejoint ta pile !` : `${thing.name} est déjà dans ta pile.`, 'lagon');
      navigate(`/jeu/${id}`, { replace: true });
    }
  };

  if (!online) {
    return (
      <p className={s.note}>
        <Icon name="recherche" size={20} />
        Tu es hors ligne : la recherche BoardGameGeek reviendra avec le réseau. Tu peux le saisir à la main.
      </p>
    );
  }

  if (state.kind === 'preview') {
    const g = thingToGame(state.thing);
    return (
      <section className={s.preview} aria-labelledby="bgg-preview">
        <div className={s.previewHead}>
          <Cover name={g.name} src={g.thumbnail} size={88} radius={18} />
          <div className={s.previewText}>
            <h2 id="bgg-preview">{g.name}</h2>
            {g.year && <p className="small">{g.year}</p>}
          </div>
        </div>
        <div className={s.tags}>
          <Tag>{metaLine({ ...g, types: [] })}</Tag>
          {g.types.map((t) => (
            <Tag key={t} tone="blanc">
              {t}
            </Tag>
          ))}
        </div>
        {g.types.length === 0 && (
          <p className="small">Pas de type reconnu : tu pourras le choisir sur la fiche du jeu.</p>
        )}
        {isWish && (
          <div className={s.desire}>
            <span className="label">Niveau d’envie</span>
            <Stars value={desire} onChange={setDesire} name={g.name} />
          </div>
        )}
        <div className={s.actions}>
          <button
            className={`${btn.btn} ${btn.secondary} ${btn.small}`}
            onClick={() => setState({ kind: 'idle' })}
          >
            Autre jeu
          </button>
          <button className={`${btn.btn} ${btn.primary}`} onClick={() => void confirm(state.thing)}>
            {isWish ? 'Ajouter à mes souhaits' : 'Ajouter à ma pile'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={s.panel} aria-labelledby="bgg-title">
      <h2 id="bgg-title" className={s.title}>
        Chercher sur BoardGameGeek
      </h2>
      <label className={s.field}>
        <Icon name="recherche" size={22} />
        <span className="visually-hidden">Nom du jeu sur BoardGameGeek</span>
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 2) setState({ kind: 'idle' });
          }}
          placeholder="Ex. : Cascadia"
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>

      <div aria-live="polite" className={s.status}>
        {state.kind === 'searching' && <p className="small">Je fouille BGG…</p>}
        {state.kind === 'loading' && <p className="small">Je récupère {state.result.name}…</p>}
        {state.kind === 'error' && <p className={s.error}>{state.message}</p>}
        {state.kind === 'results' && state.results.length === 0 && (
          <p className="small">Rien trouvé sur BGG. Essaie le nom anglais, ou saisis-le à la main.</p>
        )}
      </div>

      {state.kind === 'results' && state.results.length > 0 && (
        <ul className={s.results}>
          {state.results.map((r) => (
            <li key={r.bggId}>
              <button className={s.result} onClick={() => void choose(r)}>
                <span className={s.resultName}>{r.name}</span>
                {r.year && <span className="small">{r.year}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
