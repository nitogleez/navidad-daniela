// Ilustraciones propias en SVG: corazones con brazos y piernas (estilo dibujo
// animado antiguo), corazón con flecha, destellos y corazones sueltos.
const HEART = 'M50 88C20 68 6 50 10 32 14 14 36 10 50 28 64 10 86 14 90 32 94 50 80 68 50 88Z';
const INK = '#1d0b11';

// Un trazo de «tubo de goma»: negro por debajo y color encima
const limb = (d, color = '#e3233b') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>`;
const glove = (x, y) => `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
const shoe = (x, y, flip = 1) => `<path d="M${x - 9 * flip} ${y}c0-6 ${5 * flip}-9 ${11 * flip}-9s${9 * flip} 4 ${9 * flip} 9z" fill="${INK}"/>`;
const face = ({ wink = false, blush = '#ff8fb0' } = {}) => `
  <ellipse cx="38" cy="44" rx="5.5" ry="8" fill="${INK}"/><circle cx="36.5" cy="41" r="2" fill="#fff"/>
  ${wink ? `<path d="M56 45q6-6 12 0" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` : `<ellipse cx="62" cy="44" rx="5.5" ry="8" fill="${INK}"/><circle cx="60.5" cy="41" r="2" fill="#fff"/>`}
  <ellipse cx="28" cy="57" rx="6" ry="3.5" fill="${blush}" opacity=".85"/><ellipse cx="72" cy="57" rx="6" ry="3.5" fill="${blush}" opacity=".85"/>
  <path d="M40 58q10 10 20 0" fill="#7a0f22" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
const body = (fill = '#e3233b') => `<path d="${HEART}" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M24 30q4-10 14-10" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>`;

// Corazón que camina saludando
export function heartWalker({ color = '#e3233b', cls = '' } = {}) {
  return `<svg class="art ${cls}" viewBox="-20 -10 150 160" aria-hidden="true">
    ${limb('M30 52C14 50 4 40 0 28', color)}${glove(0, 26)}
    ${limb('M72 48C88 40 96 24 100 10', color)}${glove(100, 8)}
    ${limb('M42 82C40 100 34 112 30 128', color)}${shoe(30, 136, -1)}
    ${limb('M60 82C66 100 74 110 82 124', color)}${shoe(84, 132)}
    <g transform="translate(5 0)">${body(color)}${face()}</g>
  </svg>`;
}

// Corazón rosa que abraza una carta
export function heartHug({ cls = '' } = {}) {
  return `<svg class="art ${cls}" viewBox="-10 -6 120 140" aria-hidden="true">
    ${limb('M44 86C42 100 40 108 38 118', '#ff5c8d')}${shoe(38, 126, -1)}
    ${limb('M58 86C60 100 62 108 64 118', '#ff5c8d')}${shoe(64, 126)}
    ${body('#ff7aa2')}${face({ wink: true, blush: '#e3233b' })}
    <g transform="rotate(-6 50 76)"><rect x="34" y="64" width="32" height="22" rx="2" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M35 65l15 11 15-11" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M50 72c-3-4-8-1-5 3l5 4 5-4c3-4-2-7-5-3z" fill="#e3233b"/></g>
    ${limb('M18 54C22 66 30 72 36 72', '#ff5c8d')}${limb('M82 54C78 66 70 72 64 72', '#ff5c8d')}
  </svg>`;
}

// Corazón atravesado por una flecha
export function heartArrow({ cls = '', color = '#ff5c8d' } = {}) {
  return `<svg class="art ${cls}" viewBox="-6 -4 112 100" aria-hidden="true">
    <path d="M-2 78L102 14" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M-2 78L102 14" stroke="#c1122b" stroke-width="3" stroke-linecap="round"/>
    <path d="${HEART}" transform="translate(10 4) scale(.8)" fill="${color}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M92 8l12 4-6 10z" fill="#c1122b" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M4 70l-8 10M10 74l-8 10M0 66l-9 6" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`;
}

export function sparkle({ cls = '', color = '#fff' } = {}) {
  return `<svg class="art sparkle ${cls}" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2c1.5 10 6 16 18 18-12 2-16.5 8-18 18-1.5-10-6-16-18-18 12-2 16.5-8 18-18z" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}

export function heartSolid({ cls = '', color = '#e3233b', outline = true } = {}) {
  return `<svg class="art ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${HEART}" fill="${color}" ${outline ? `stroke="${INK}" stroke-width="5"` : ''} stroke-linejoin="round"/></svg>`;
}

export const HEART_PATH = HEART;
