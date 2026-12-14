import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty } from '../components/Layout';
import { Icon } from '../components/Icon';
import { Segmented, StatTile } from '../components/ui';
import { useGames, usePlays } from '../db/hooks';
import { durationLabel, sinceLong } from '../domain/format';
import { overview, toUnpile, topPlayed, type Period } from '../domain/stats';
import btn from '../components/Button.module.css';
import s from './Stats.module.css';

const PERIODS: { key: Period; label: string }[] = [
  { key: '30j', label: '30 derniers jours' },
  { key: 'tout', label: 'Depuis toujours' },
];
const BAR_COLORS = ['var(--tomate)', 'var(--soleil)', 'var(--lagon)', 'var(--tomate-clair)'];

export default function Stats() {
  const games = useGames();
  const plays = usePlays();
  const [period, setPeriod] = useState<Period>('30j');

  const data = useMemo(() => {
    if (!games || !plays) return null;
    const now = new Date();
    return {
      k: overview(games, plays, period, now),
      top: topPlayed(games, plays, period, now, 4),
      unpile: toUnpile(games, plays, now, 3),
    };
  }, [games, plays, period]);

  if (!data || !games) return null;

  if (games.length === 0) {
    return (
      <>
        <h1>Mes stats</h1>
        <Empty title="Pas encore de stats">
          <p>Ajoute des jeux et note tes parties : les chiffres arrivent tout seuls.</p>
          <Link to="/ajouter" className={`${btn.btn} ${btn.primary}`}>
            Ajouter un jeu
          </Link>
        </Empty>
      </>
    );
  }

  const max = data.top[0]?.count ?? 1;

  return (
    <>
      <h1>Mes stats</h1>
      <Segmented label="Période" options={PERIODS} value={period} onChange={setPeriod} />

      <div className={s.tiles}>
        <StatTile
          value={data.k.plays}
          label={data.k.plays > 1 ? 'parties jouées' : 'partie jouée'}
          tone="lagon"
          shadow
        />
        <StatTile
          value={data.k.distinctGames}
          label={data.k.distinctGames > 1 ? 'jeux différents' : 'jeu différent'}
        />
        <StatTile value={durationLabel(data.k.minutes)} label="de jeu (estimé)" />
        <StatTile
          value={data.k.neverPlayed}
          label={data.k.neverPlayed > 1 ? 'jamais joués' : 'jamais joué'}
          tone="tomate-clair"
        />
      </div>

      <section className={s.section} aria-labelledby="top">
        <h2 id="top">Les plus joués</h2>
        {data.top.length === 0 ? (
          <p className="small">Aucune partie sur cette période. La prochaine, c’est quand ?</p>
        ) : (
          <ol className={s.bars}>
            {data.top.map((r, i) => (
              <li key={r.game.id}>
                <Link to={`/jeu/${r.game.id}`} className={s.barRow}>
                  <span className={s.barName}>{r.game.name}</span>
                  <span className={s.barTrack} aria-hidden="true">
                    <span
                      className={s.barFill}
                      style={{ width: `${Math.max(12, (r.count / max) * 100)}%`, background: BAR_COLORS[i] }}
                    />
                  </span>
                  <span className={s.barValue}>
                    {r.count}
                    <span className="visually-hidden"> parties</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className={s.section} aria-labelledby="depiler">
        <h2 id="depiler">À dépiler en priorité</h2>
        <ul className={s.unpile}>
          {data.unpile.map((f) => (
            <li key={f.game.id}>
              <Link to={`/jeu/${f.game.id}`} className={s.unpileRow}>
                <Icon name="duree" size={22} />
                <span className={s.unpileName}>{f.game.name}</span>
                <span className={s.unpileSince}>
                  {f.daysSinceLast === null ? 'jamais joué' : sinceLong(f.daysSinceLast)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
