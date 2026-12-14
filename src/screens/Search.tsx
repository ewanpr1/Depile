import { useMemo, useRef } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { GameList } from '../components/GameCard';
import { ChipButton } from '../components/ui';
import { useSessionState } from '../components/useSessionState';
import { useGames, usePlays } from '../db/hooks';
import {
  DURATION_BANDS,
  EMPTY_SEARCH,
  MAX_PLAYERS_FILTER,
  emptyHint,
  isEmptySearch,
  search,
  type SearchCriteria,
} from '../domain/filters';
import { gameCount } from '../domain/format';
import { allGameStats } from '../domain/stats';
import { APP_TYPES, type AppType } from '../domain/types';
import btn from '../components/Button.module.css';
import s from './Search.module.css';

const PLAYER_CHOICES = Array.from({ length: MAX_PLAYERS_FILTER }, (_, i) => i + 1);

function Heading({ icon, id, children }: { icon: IconName; id: string; children: React.ReactNode }) {
  return (
    <h2 className={s.heading} id={id}>
      <Icon name={icon} size={20} />
      {children}
    </h2>
  );
}

export default function Search() {
  const games = useGames();
  const plays = usePlays();
  const [c, setC] = useSessionState<SearchCriteria>('depile.recherche', EMPTY_SEARCH);
  const resultsRef = useRef<HTMLHeadingElement>(null);

  const update = (patch: Partial<SearchCriteria>) => setC((prev) => ({ ...prev, ...patch }));
  const toggleType = (t: AppType) =>
    update({ types: c.types.includes(t) ? c.types.filter((x) => x !== t) : [...c.types, t] });

  const { results, stats } = useMemo(() => {
    if (!games || !plays) return { results: [], stats: new Map() };
    const list = search(games, c).sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
    return { results: list, stats: allGameStats(list, plays, new Date()) };
  }, [games, plays, c]);

  const showResults = () => {
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    resultsRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <h1>Recherche</h1>

      <form className={s.form} role="search" onSubmit={(e) => (e.preventDefault(), showResults())}>
        <label className={s.searchField}>
          <Icon name="recherche" size={22} />
          <span className="visually-hidden">Rechercher un jeu par son nom</span>
          <input
            type="search"
            value={c.text}
            onChange={(e) => update({ text: e.target.value })}
            placeholder="Le nom d’un jeu…"
            enterKeyHint="search"
            autoComplete="off"
          />
        </label>

        <section className={s.block} aria-labelledby="f-joueurs">
          <Heading icon="joueurs" id="f-joueurs">
            Nombre de joueurs
          </Heading>
          <div className={s.players} role="group" aria-labelledby="f-joueurs">
            {PLAYER_CHOICES.map((n) => {
              const label = n === MAX_PLAYERS_FILTER ? `${n}+` : String(n);
              return (
                <button
                  key={n}
                  type="button"
                  className={c.players === n ? s.on : undefined}
                  aria-pressed={c.players === n}
                  aria-label={
                    n === MAX_PLAYERS_FILTER ? '6 joueurs ou plus' : `${n} joueur${n > 1 ? 's' : ''}`
                  }
                  onClick={() => update({ players: c.players === n ? null : n })}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>

        <section className={s.block} aria-labelledby="f-duree">
          <Heading icon="duree" id="f-duree">
            Durée de partie
          </Heading>
          <div className={s.durations} role="group" aria-labelledby="f-duree">
            {DURATION_BANDS.map((d) => (
              <button
                key={d.key}
                type="button"
                className={c.duration === d.key ? s.on : undefined}
                aria-pressed={c.duration === d.key}
                onClick={() => update({ duration: c.duration === d.key ? null : d.key })}
              >
                {d.label}
              </button>
            ))}
          </div>
        </section>

        <section className={s.block} aria-labelledby="f-types">
          <Heading icon="type" id="f-types">
            Type de jeu
          </Heading>
          <div className={s.types} role="group" aria-labelledby="f-types">
            {APP_TYPES.map((t) => (
              <ChipButton key={t} pressed={c.types.includes(t)} onClick={() => toggleType(t)}>
                {t}
              </ChipButton>
            ))}
          </div>
        </section>

        <div className={s.switchRow}>
          <span id="f-fav">Seulement mes favoris</span>
          <button
            type="button"
            role="switch"
            aria-checked={c.favoritesOnly}
            aria-labelledby="f-fav"
            className={`${s.switch} ${c.favoritesOnly ? s.switchOn : ''}`}
            onClick={() => update({ favoritesOnly: !c.favoritesOnly })}
          >
            <span className={s.knob} />
          </button>
        </div>

        <div className={s.actions}>
          <button type="submit" className={`${btn.btn} ${btn.primary} ${s.cta}`} disabled={!games}>
            {results.length === 0
              ? 'Aucun jeu'
              : `Voir ${results.length > 1 ? 'les' : 'le'} ${gameCount(results.length)}`}
          </button>
          {!isEmptySearch(c) && (
            <button type="button" className={s.reset} onClick={() => setC(EMPTY_SEARCH)}>
              Tout effacer
            </button>
          )}
        </div>
      </form>

      <section className={s.results} aria-labelledby="resultats">
        <h2 id="resultats" ref={resultsRef} tabIndex={-1}>
          {isEmptySearch(c) ? 'Tous tes jeux' : 'Résultats'}
          <span className={s.count} aria-live="polite">
            {' '}
            · {gameCount(results.length)}
          </span>
        </h2>
        {games && games.length === 0 ? (
          <p className="small">Ta ludothèque est vide : ajoute un jeu pour pouvoir le retrouver ici.</p>
        ) : results.length > 0 ? (
          <GameList games={results} stats={stats} />
        ) : (
          <div className={s.empty}>
            <p>{emptyHint(c)}</p>
            <button
              type="button"
              className={`${btn.btn} ${btn.secondary} ${btn.small}`}
              onClick={() => setC(EMPTY_SEARCH)}
            >
              Tout effacer
            </button>
          </div>
        )}
      </section>
    </>
  );
}
