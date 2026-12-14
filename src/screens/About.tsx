import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScreenHeader } from '../components/Layout';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { IS_DEMO_BGG } from '../components/DemoBanner';
import btn from '../components/Button.module.css';
import s from './Settings.module.css';

/**
 * Logo officiel « Powered by BGG ». Dépose le fichier fourni par BoardGameGeek dans
 * public/powered-by-bgg.png ; tant qu'il manque, un badge texte le remplace.
 */
function PoweredByBgg() {
  const [missing, setMissing] = useState(false);
  return (
    <a
      href="https://boardgamegeek.com"
      target="_blank"
      rel="noopener noreferrer"
      className={s.bgg}
      aria-label="Powered by BoardGameGeek (ouvre boardgamegeek.com)"
    >
      {missing ? (
        <span className={s.bggText} aria-hidden="true">
          Powered by <strong>BGG</strong>
        </span>
      ) : (
        <img
          src={`${import.meta.env.BASE_URL}powered-by-bgg.png`}
          alt=""
          height={48}
          onError={() => setMissing(true)}
        />
      )}
    </a>
  );
}

export default function About() {
  const navigate = useNavigate();
  return (
    <>
      <ScreenHeader title="À propos">
        <button className={btn.iconBtn} onClick={() => navigate(-1)} aria-label="Retour">
          <Icon name="retour" />
        </button>
      </ScreenHeader>

      <section className={`${s.card} ${s.hero}`}>
        <Logo />
        <p>Ta ludothèque de poche, pour ressortir les jeux qui dorment au fond de la pile.</p>
        <p className="small">Version {__APP_VERSION__}</p>
      </section>

      <section className={s.card} aria-labelledby="about-data">
        <h2 id="about-data">Tes données</h2>
        <p className="small">
          Tout reste sur ton appareil : pas de compte, pas de serveur, pas de pistage. Seules les recherches
          et imports BoardGameGeek passent par Internet. Pense à exporter une sauvegarde depuis les réglages.
        </p>
      </section>

      <section className={s.card} aria-labelledby="about-bgg">
        <h2 id="about-bgg">Données de jeux</h2>
        <p className="small">
          Les informations sur les jeux (noms, jaquettes, joueurs, durées…) proviennent de BoardGameGeek et
          restent leur propriété. Elles sont conservées telles quelles ; tes corrections (types, favoris) sont
          gardées à part.
          {IS_DEMO_BGG && ' Cette version utilise des données d’exemple (mode démo).'}
        </p>
        <PoweredByBgg />
      </section>
    </>
  );
}
