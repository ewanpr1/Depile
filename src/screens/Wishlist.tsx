import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Cover, Stars } from '../components/ui';
import { useToast } from '../components/toastContext';
import { useWishes } from '../db/hooks';
import { repo } from '../db/repo';
import { metaLine } from '../domain/format';
import btn from '../components/Button.module.css';
import s from './Wishlist.module.css';

export default function Wishlist() {
  const wishes = useWishes();
  const toast = useToast();
  const navigate = useNavigate();

  if (!wishes) return null;
  // Plus forte envie d'abord, puis les plus anciens souhaits.
  const items = [...wishes].sort((a, b) => b.desire - a.desire || a.addedAt.localeCompare(b.addedAt));
  const n = items.length;

  return (
    <>
      <header className={s.head}>
        <h1>Liste de souhaits</h1>
        <p className="small">
          {n === 0
            ? 'Rien en vue pour l’instant.'
            : `${n} ${n > 1 ? 'jeux te font' : 'jeu te fait'} de l’œil`}
        </p>
      </header>

      {n > 0 ? (
        <ul className={s.list}>
          {items.map((w) => (
            <li key={w.id} className={s.card}>
              <Cover name={w.name} src={w.thumbnail} size={60} />
              <div className={s.body}>
                <p className={s.name}>{w.name}</p>
                <p className={s.meta}>{metaLine(w)}</p>
                <Stars value={w.desire} name={w.name} onChange={(d) => void repo.setDesire(w.id!, d)} />
              </div>
              <div className={s.actions}>
                <button
                  className={s.got}
                  onClick={async () => {
                    const id = await repo.acquireWish(w.id!);
                    toast(`${w.name} rejoint ta ludothèque !`, 'lagon');
                    navigate(`/jeu/${id}`);
                  }}
                >
                  Je l’ai !
                </button>
                <button
                  className={s.remove}
                  aria-label={`Retirer ${w.name} des souhaits`}
                  onClick={async () => {
                    await repo.deleteWish(w.id!);
                    toast(`${w.name} retiré de tes souhaits.`, 'lagon');
                  }}
                >
                  <Icon name="fermer" size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className={s.empty}>
          <h2>Plus aucune envie ?</h2>
          <p>Ajoute le prochain jeu qui te fait de l’œil avec le bouton +.</p>
        </div>
      )}

      <Link to="/souhaits/ajouter" className={`${btn.fab} ${s.fab}`} aria-label="Ajouter un souhait">
        <Icon name="ajouter" size={28} strokeWidth={3} />
      </Link>
    </>
  );
}
