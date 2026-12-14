import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Empty } from '../components/Layout';
import { Icon } from '../components/Icon';
import { ChipButton, Cover, StatTile, Tag } from '../components/ui';
import { useToast } from '../components/toastContext';
import { useGame, useGamePlays } from '../db/hooks';
import { repo } from '../db/repo';
import { toIsoDay } from '../domain/dates';
import { longDate, playersLabel, sinceShort, timeLabel } from '../domain/format';
import { gameStats, monthlyHistogram } from '../domain/stats';
import { APP_TYPES, type AppType, type Game } from '../domain/types';
import btn from '../components/Button.module.css';
import s from './GameDetail.module.css';

export default function GameDetail() {
  const id = Number(useParams().id);
  const game = useGame(id);
  const plays = useGamePlays(id);

  if (game === undefined || plays === undefined) return null;
  if (game === null) {
    return (
      <Empty title="Ce jeu n’est plus dans la pile">
        <Link to="/" className={`${btn.btn} ${btn.primary}`}>
          Retour à la ludothèque
        </Link>
      </Empty>
    );
  }
  return <Detail game={game} plays={plays} />;
}

function Detail({ game, plays }: { game: Game; plays: { id?: number; date: string; note?: string }[] }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [otherDate, setOtherDate] = useState<string | null>(null);
  const today = toIsoDay(new Date());

  const { stats, months, history } = useMemo(() => {
    const now = new Date();
    const list = plays.map((p) => ({ ...p, gameId: game.id! }));
    return {
      stats: gameStats(list, now),
      months: monthlyHistogram(list, now),
      history: [...plays].sort((a, b) => b.date.localeCompare(a.date) || (b.id ?? 0) - (a.id ?? 0)),
    };
  }, [plays, game.id]);
  const maxMonth = Math.max(1, ...months.map((m) => m.count));

  const logPlay = async (date: string) => {
    const total = await repo.addPlay(game.id!, date);
    toast(`+1 partie ! ${game.name} en est à ${total}.`);
    setOtherDate(null);
  };

  const toggleType = (t: AppType) => {
    const next = game.types.includes(t) ? game.types.filter((x) => x !== t) : [...game.types, t];
    void repo.setTypes(
      game.id!,
      APP_TYPES.filter((x) => next.includes(x)),
    );
  };

  const remove = async () => {
    if (!window.confirm(`Retirer ${game.name} et ses ${plays.length} parties de ta ludothèque ?`)) return;
    await repo.deleteGame(game.id!);
    toast(`${game.name} a quitté la pile.`, 'lagon');
    navigate('/', { replace: true });
  };

  return (
    <article className={s.page}>
      <div className={s.hero}>
        <svg
          className={s.confetti}
          viewBox="0 0 390 240"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <g stroke="var(--encre)" strokeWidth="3">
            <rect
              x="34"
              y="150"
              width="40"
              height="40"
              rx="10"
              fill="var(--soleil)"
              transform="rotate(-12 54 170)"
            />
            <rect
              x="300"
              y="132"
              width="46"
              height="46"
              rx="12"
              fill="var(--tomate)"
              transform="rotate(14 323 155)"
            />
            <rect
              x="318"
              y="66"
              width="28"
              height="28"
              rx="8"
              fill="var(--creme)"
              transform="rotate(-8 332 80)"
            />
            <rect
              x="58"
              y="88"
              width="26"
              height="26"
              rx="8"
              fill="var(--tomate)"
              transform="rotate(10 71 101)"
            />
          </g>
        </svg>
        <span className={s.heroCover}>
          <Cover name={game.name} src={game.image ?? game.thumbnail} size={132} radius={32} />
        </span>
        <button className={`${btn.iconBtn} ${s.back}`} onClick={() => navigate(-1)} aria-label="Retour">
          <Icon name="retour" strokeWidth={3} />
        </button>
        <button
          className={`${btn.iconBtn} ${s.fav}`}
          style={{ background: game.favorite ? 'var(--tomate-clair)' : undefined }}
          aria-pressed={game.favorite}
          aria-label={game.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          onClick={() => void repo.toggleFavorite(game.id!)}
        >
          <Icon name="favori" fill={game.favorite ? 'var(--tomate)' : 'none'} />
        </button>
      </div>

      <div className={s.content}>
        <header className={s.titleBlock}>
          <h1 className={s.title}>{game.name}</h1>
          <div className={s.tags}>
            <Tag>{playersLabel(game, true)}</Tag>
            <Tag>{timeLabel(game, true)}</Tag>
            {game.year && <Tag tone="blanc">{game.year}</Tag>}
          </div>
        </header>

        <div className={s.tiles}>
          <StatTile value={stats.total} label={stats.total > 1 ? 'parties au total' : 'partie au total'} />
          <StatTile value={stats.last30} label="ces 30 derniers jours" tone="lagon-clair" />
          <StatTile
            value={stats.daysSinceLast === null ? '—' : sinceShort(stats.daysSinceLast)}
            label={stats.daysSinceLast === null ? 'jamais joué' : 'depuis la dernière'}
          />
        </div>

        <div className={s.playActions}>
          <button className={`${btn.btn} ${btn.primary} ${s.playBtn}`} onClick={() => void logPlay(today)}>
            <Icon name="partie" />
            J’ai joué une partie !
          </button>
          {otherDate === null ? (
            <button className={s.linkBtn} onClick={() => setOtherDate(today)}>
              <Icon name="calendrier" size={20} />
              C’était un autre jour
            </button>
          ) : (
            <form
              className={s.dateForm}
              onSubmit={(e) => {
                e.preventDefault();
                if (otherDate) void logPlay(otherDate);
              }}
            >
              <label className={s.field}>
                <span className="label">Date de la partie</span>
                <input
                  type="date"
                  required
                  max={today}
                  value={otherDate}
                  onChange={(e) => setOtherDate(e.target.value)}
                />
              </label>
              <div className={s.dateBtns}>
                <button
                  type="button"
                  className={`${btn.btn} ${btn.secondary} ${btn.small}`}
                  onClick={() => setOtherDate(null)}
                >
                  Annuler
                </button>
                <button type="submit" className={`${btn.btn} ${btn.primary} ${btn.small}`}>
                  Enregistrer
                </button>
              </div>
            </form>
          )}
        </div>

        <section className={s.card} aria-labelledby="histo">
          <h2 id="histo" className={s.cardTitle}>
            Parties par mois
          </h2>
          <ol className={s.histogram}>
            {months.map((m, i) => (
              <li key={m.key} className={s.bar}>
                <span className={s.barValue}>{m.count}</span>
                <span
                  className={s.barFill}
                  style={{
                    height: `${Math.max(6, (m.count / maxMonth) * 64)}px`,
                    background: i === months.length - 1 ? 'var(--tomate)' : 'var(--lagon)',
                  }}
                  aria-hidden="true"
                />
                <span className={s.barLabel}>
                  {m.label}
                  <span className="visually-hidden"> : {m.count} parties</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className={s.section} aria-labelledby="types">
          <h2 id="types" className={s.cardTitle}>
            Types de jeu
          </h2>
          <p className="small">Touche un type pour corriger le classement.</p>
          <div className={s.chips}>
            {APP_TYPES.map((t) => (
              <ChipButton key={t} pressed={game.types.includes(t)} onClick={() => toggleType(t)}>
                {t}
              </ChipButton>
            ))}
          </div>
        </section>

        <section className={s.section} aria-labelledby="historique">
          <h2 id="historique" className={s.cardTitle}>
            Historique
          </h2>
          {history.length === 0 ? (
            <p className="small">Aucune partie pour l’instant. La première, c’est quand ?</p>
          ) : (
            <ul className={s.history}>
              {history.map((p) => (
                <li key={p.id} className={s.historyItem}>
                  <span>
                    {longDate(p.date)}
                    {p.note && <span className="small"> · {p.note}</span>}
                  </span>
                  <button
                    className={s.deletePlay}
                    aria-label={`Supprimer la partie du ${longDate(p.date)}`}
                    onClick={async () => {
                      await repo.deletePlay(p.id!);
                      toast('Partie supprimée.', 'lagon');
                    }}
                  >
                    <Icon name="fermer" size={20} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button className={`${btn.btn} ${btn.secondary} ${s.remove}`} onClick={() => void remove()}>
          Retirer de ma ludothèque
        </button>
      </div>
    </article>
  );
}
