// Génère les icônes PNG de la PWA à partir du logo SVG (variante « icône d'app » de la charte).
// Usage : npm run icons
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const pile = (fill2, fill3) => `
  <g stroke="#1D1B4C" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
    <rect x="30" y="152" width="184" height="62" rx="14" fill="#1FB5A8"/>
    <rect x="48" y="96" width="156" height="58" rx="14" fill="${fill2}"/>
    <g transform="rotate(-14 140 56)"><rect x="78" y="28" width="128" height="52" rx="14" fill="${fill3}"/></g>
  </g>`;

/** scale = part de l'icône occupée par la pile (plus petit pour le format maskable). */
const appIcon = (scale, rounded) => {
  const size = 240 * scale;
  const offset = (240 - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <rect width="240" height="240" ${rounded ? 'rx="56"' : ''} fill="#FF5A36"/>
  <g transform="translate(${offset} ${offset + 4}) scale(${scale})">${pile('#FFC93C', '#FFF6E5')}</g>
</svg>`;
};

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <rect x="6" y="6" width="228" height="228" rx="56" fill="#FF5A36" stroke="#1D1B4C" stroke-width="10"/>
  <g transform="translate(36 38) scale(0.7)">${pile('#FFC93C', '#FFF6E5')}</g>
</svg>`;

const outputs = [
  ['public/icon-192.png', appIcon(0.74, false), 192],
  ['public/icon-512.png', appIcon(0.74, false), 512],
  ['public/icon-maskable-512.png', appIcon(0.6, false), 512],
  ['public/apple-touch-icon.png', appIcon(0.74, false), 180],
];

for (const [file, svg, px] of outputs) {
  await sharp(Buffer.from(svg)).resize(px, px).png().toFile(file);
  console.log('✓', file);
}
await writeFile('public/favicon.svg', favicon);
console.log('✓ public/favicon.svg');
