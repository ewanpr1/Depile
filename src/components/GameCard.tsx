import { Link } from 'react-router-dom';
import { metaLine, playsLine } from '../domain/format';
import type { GameStats } from '../domain/stats';
import type { Game } from '../domain/types';
import { Icon } from './Icon';
import { Cover } from './ui';
import s from './GameCard.module.css';

export function GameCard({ game, stats }: { game: Game; stats?: GameStats }) {
  return (
    <Link to={`/jeu/${game.id}`} className={s.card}>
      <Cover name={game.name} src={game.thumbnail} />
      <span className={s.body}>
        <span className={s.name}>{game.name}</span>
        <span className={s.meta}>{metaLine(game)}</span>
        <span className={s.plays}>{playsLine(stats?.total ?? 0, stats?.last30 ?? 0)}</span>
      </span>
      {game.favorite && (
        <span className={s.fav}>
          <Icon name="favori" fill="var(--tomate)" />
          <span className="visually-hidden">Favori</span>
        </span>
      )}
    </Link>
  );
}

export function GameList({ games, stats }: { games: Game[]; stats: Map<number, GameStats> }) {
  return (
    <ul className={s.list}>
      {games.map((g) => (
        <li key={g.id}>
          <GameCard game={g} stats={stats.get(g.id!)} />
        </li>
      ))}
    </ul>
  );
}
