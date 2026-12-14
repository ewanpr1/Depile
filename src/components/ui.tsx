import { useState } from 'react';
import { initial } from '../domain/format';
import { Icon } from './Icon';
import s from './ui.module.css';

const COVER_COLORS = [
  'var(--lagon)',
  'var(--soleil)',
  'var(--tomate)',
  'var(--tomate-clair)',
  'var(--lagon-clair)',
  'var(--soleil-clair)',
];

function colorFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COVER_COLORS[h % COVER_COLORS.length];
}

/** Jaquette : l’image si elle existe et se charge, sinon l’initiale sur une couleur de la charte. */
export function Cover({
  name,
  src,
  size = 64,
  radius = 16,
}: {
  name: string;
  src?: string;
  size?: number;
  radius?: number;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  const style = { width: size, height: size, borderRadius: radius, background: colorFor(name) };
  if (src && broken !== src) {
    return (
      <span className={s.cover} style={style}>
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
      </span>
    );
  }
  return (
    <span className={s.cover} style={{ ...style, fontSize: size * 0.44 }} aria-hidden="true">
      {initial(name)}
    </span>
  );
}

/** Étiquette d'information (non cliquable). */
export function Tag({ children, tone = 'soleil' }: { children: React.ReactNode; tone?: 'soleil' | 'blanc' }) {
  return <span className={`${s.tag} ${tone === 'soleil' ? s.tagSoleil : ''}`}>{children}</span>;
}

/** Filtre en pilule. `variant` : « encre » pour un choix unique, « soleil » pour une multi-sélection. */
export function ChipButton({
  pressed,
  onClick,
  children,
  variant = 'soleil',
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
  variant?: 'soleil' | 'encre';
}) {
  return (
    <button
      type="button"
      className={`${s.chip} ${pressed ? (variant === 'encre' ? s.chipEncre : s.chipSoleil) : ''}`}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
      {pressed && variant === 'soleil' && <Icon name="valider" size={16} strokeWidth={3} />}
    </button>
  );
}

/** Bascule segmentée (un seul choix). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className={s.segmented} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={o.key === value}
          className={o.key === value ? s.segOn : undefined}
          onClick={() => onChange(o.key)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Tuile chiffre + libellé. */
export function StatTile({
  value,
  label,
  tone = 'blanc',
  shadow = false,
}: {
  value: React.ReactNode;
  label: string;
  tone?: 'blanc' | 'lagon' | 'lagon-clair' | 'tomate-clair';
  shadow?: boolean;
}) {
  return (
    <div className={`${s.tile} ${shadow ? s.tileShadow : ''}`} style={{ background: `var(--${tone})` }}>
      <p className={s.tileValue}>{value}</p>
      <p className={s.tileLabel}>{label}</p>
    </div>
  );
}

/** Niveau d'envie : affichage seul, ou boutons si `onChange` est fourni. */
export function Stars({
  value,
  onChange,
  name,
}: {
  value: number;
  onChange?: (v: 1 | 2 | 3) => void;
  name: string;
}) {
  const stars = ([1, 2, 3] as const).map((n) => {
    const icon = (
      <Icon name="souhaits" size={onChange ? 22 : 16} fill={n <= value ? 'var(--soleil)' : 'var(--blanc)'} />
    );
    return onChange ? (
      <button
        key={n}
        type="button"
        className={s.starBtn}
        aria-label={`Envie ${n} sur 3 pour ${name}`}
        aria-pressed={n === value}
        onClick={() => onChange(n)}
      >
        {icon}
      </button>
    ) : (
      <span key={n}>{icon}</span>
    );
  });
  return onChange ? (
    <div className={s.stars}>{stars}</div>
  ) : (
    <div className={s.stars} role="img" aria-label={`Envie : ${value} sur 3`}>
      {stars}
      <span className={s.starsText} aria-hidden="true">
        envie
      </span>
    </div>
  );
}
