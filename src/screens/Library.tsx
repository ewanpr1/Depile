import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty } from '../components/Layout';
import { LogoMark } from '../components/Logo';
import { Icon } from '../components/Icon';
import { GameList } from '../components/GameCard';
import { ChipButton } from '../components/ui';
import { useToast } from '../components/toastContext';
import { useGames, usePlays } from '../db/hooks';
import { repo } from '../db/repo';
import { loadDemo } from '../domain/demo';
import {
  QUICK_FILTERS,
  SORTS,
  applyQuickFilter,
  sortGames,
  type QuickFilter,
  type SortKey,
} from '../domain/filters';
import { gameCount, sinceShort } from '../domain/format';
import { allGameStats, resurfaced } from '../domain/stats';
import btn from '../components/Button.module.css';
import s from './Library.module.css';

const LIST_TITLES: Record<QuickFilter, string> = {
  tous: 'Tous mes jeux',
  favoris: 'Mes favoris',
  deux: 'Jouables à 2',
  court: 'Parties courtes',
};

const EMPTY_FILTER: Record<QuickFilter, string> = {
  tous: '',
  favoris: 'Pas encore de favori. Touche le cœur sur la fiche d’un jeu !',
  deux: 'Aucun jeu ne se joue à 2 pour l’instant.',
  court: 'Aucun jeu de moins de 30 minutes. Une idée pour ta liste de souhaits ?',
};

export default function Library() {
  const games = useGames();
  const plays = usePlays();
  const toast = useToast();
  const [filter, setFilter] = useState<QuickFilter>('tous');
  const [sort, setSort] = useState<SortKey>('recents');
  const [loadingDemo, setLoadingDemo] = useState(false);

  const view = useMemo(() => {
    if (!games || !plays) return null;
    const now = new Date();
    return {
      stats: allGameStats(games, plays, now),
      list: sortGames(applyQuickFilter(games, filter), sort, plays, now),
      forgotten: resurfaced(games, plays, now),
    };
  }, [games, plays, filter, sort]);

  const demo = async () => {
    setLoadingDemo(true);
    const n = await loadDemo(repo);
    setLoadingDemo(false);
    toast(`${gameCount(n)} de démo dans ta pile. Amuse-toi !`, 'lagon');
  };

  return (
    <>
      <header className={s.top}>
        <span className={s.brand} role="img" aria-label="Dépile">
          <LogoMark size={38} />
          <span className={s.word} aria-hidden="true">
            D<span className={s.accent}>é</span>pile
          </span>
        </span>
        <span className={s.right}>
          {games && games.length > 0 && <span className={s.count}>{gameCount(games.length)}</span>}
          <Link to="/reglages" className={btn.iconBtn} aria-label="Réglages, sauvegarde et à propos">
            <Icon name="reglages" />
          </Link>
        </span>
      </header>

      <h1>Ma ludothèque</h1>

      {games && games.length === 0 && (
        <Empty title="Ta pile est vide… pour l’instant !">
          <p>Ajoute ton premier jeu, ou charge une démo pour faire le tour du propriétaire.</p>
          <div className={s.emptyActions}>
            <Link to="/ajouter" className={`${btn.btn} ${btn.primary}`}>
              Ajouter un jeu
            </Link>
            <button className={`${btn.btn} ${btn.secondary}`} onClick={demo} disabled={loadingDemo}>
              Charger une démo
            </button>
            <Link to="/importer" className={`${btn.btn} ${btn.secondary}`}>
              Importer ma collection BGG
            </Link>
          </div>
        </Empty>
      )}

      {view && games && games.length > 0 && (
        <>
          <Link to="/recherche" className={s.search}>
            <Icon name="recherche" size={22} />
            Chercher un jeu, filtrer…
          </Link>

          <div className={s.chips} role="group" aria-label="Filtres rapides">
            {QUICK_FILTERS.map((f) => (
              <ChipButton
                key={f.key}
                variant="encre"
                pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </ChipButton>
            ))}
          </div>

          {view.forgotten && (
            <Link to={`/jeu/${view.forgotten.game.id}`} className={s.resurfaced}>
              <LogoMark size={58} />
              <span className={s.resurfacedBody}>
                <span className="label">Ressorti de la pile</span>
                <span className={s.resurfacedName}>{view.forgotten.game.name}</span>
                <span className={s.resurfacedText}>
                  {view.forgotten.daysSinceLast === null
                    ? 'Jamais sorti de sa boîte. On l’étrenne ?'
                    : `Pas sorti depuis ${sinceShort(view.forgotten.daysSinceLast)}. On y joue ?`}
                </span>
              </span>
            </Link>
          )}

          <section className={s.section} aria-labelledby="liste-titre">
            <div className={s.listHead}>
              <h2 id="liste-titre">{LIST_TITLES[filter]}</h2>
              <label className={s.sort}>
                <span className="visually-hidden">Trier par</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                  {SORTS.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true">▾</span>
              </label>
            </div>
            {view.list.length > 0 ? (
              <GameList games={view.list} stats={view.stats} />
            ) : (
              <p className="small">{EMPTY_FILTER[filter]}</p>
            )}
          </section>
        </>
      )}

      <Link to="/ajouter" className={btn.fab} aria-label="Ajouter un jeu">
        <Icon name="ajouter" size={28} strokeWidth={3} />
      </Link>
    </>
  );
}
