import styles from './Logo.module.css';

export function LogoMark({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <g stroke="#1D1B4C" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 44 h22 M14 64 h26 M26 84 h14" fill="none" />
        <rect x="30" y="152" width="184" height="62" rx="14" fill="#1FB5A8" />
        <path d="M30 172 h184" fill="none" />
        <rect x="48" y="96" width="156" height="58" rx="14" fill="#FF5A36" />
        <path d="M48 114 h156" fill="none" />
        <g transform="rotate(-14 140 56)">
          <rect x="78" y="28" width="128" height="52" rx="14" fill="#FFC93C" />
          <path d="M78 44 h128" fill="none" />
        </g>
      </g>
    </svg>
  );
}

/** Logo horizontal : pile + « Dépile » avec le « é » en Tomate. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <span className={styles.logo} role="img" aria-label="Dépile">
      <LogoMark size={size} />
      <span className={styles.word} style={{ fontSize: size * 0.8 }} aria-hidden="true">
        D<span className={styles.accent}>é</span>pile
      </span>
    </span>
  );
}
