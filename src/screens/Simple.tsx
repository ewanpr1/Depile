import { Link } from 'react-router-dom';
import { Empty } from '../components/Layout';
import btn from '../components/Button.module.css';

export function NotFound() {
  return (
    <Empty title="Cette page s’est perdue sous la pile">
      <Link to="/" className={`${btn.btn} ${btn.primary}`}>
        Retour à la ludothèque
      </Link>
    </Empty>
  );
}
