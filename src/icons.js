const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  wand: svg(
    '<path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8 19 13"/><path d="M15 9h.01"/><path d="M17.8 6.2 19 5"/><path d="m3 21 9-9"/><path d="M12.2 6.2 11 5"/>',
  ),
  shovel: svg('<path d="M2 22v-5l5-5 5 5-5 5z"/><path d="M9.5 14.5 16 8"/><path d="m17 2 5 5-.5.5a3.54 3.54 0 0 1-5 0a3.54 3.54 0 0 1 0-5L17 2"/>'),
  snowman: svg(
    '<circle cx="12" cy="8.2" r="3"/><circle cx="12" cy="16.5" r="5"/><path d="M8.6 4.6h6.8"/><path d="M10 4.6V2.4h4v2.2"/><path d="M7.4 13.6 4.2 11.4"/><path d="m16.6 13.6 3.2-2.2"/>',
  ),
  gift: svg(
    '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  ),
  snowflake: svg(
    '<path d="m10 20-1.25-2.5L6 18"/><path d="M10 4 8.75 6.5 6 6"/><path d="m14 20 1.25-2.5L18 18"/><path d="m14 4 1.25 2.5L18 6"/><path d="m17 21-3-6h-4"/><path d="m17 3-3 6 1.5 3"/><path d="M2 12h6.5L10 9"/><path d="m20 10-1.5 2 1.5 2"/><path d="M22 12h-6.5L14 15"/><path d="m4 10 1.5 2L4 14"/><path d="m7 21 3-6-1.5-3"/><path d="m7 3 3 6h4"/>',
  ),
  tree: svg(
    '<path d="m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z"/><path d="M12 22v-3"/>',
  ),
  music: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  pause: svg('<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>'),
  help: svg('<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'),
  next: svg('<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>'),
  sparkles: svg(
    '<path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/>',
  ),
};

function starPoints(cx, cy, R, r, n = 5) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(2)},${(cy + Math.sin(a) * rad).toFixed(2)}`);
  }
  return pts.join(' ');
}

// Cursors: 64x64 viewBox. hotspot = fraction of size where the "tip" is.
export const CURSORS = {
  wand: {
    hotspot: [48 / 64, 15 / 64],
    svg: `<svg viewBox="0 0 64 64">
      <defs>
        <radialGradient id="cgGlow"><stop offset="0" stop-color="#fff7cf"/><stop offset=".45" stop-color="#ffd76a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb43a" stop-opacity="0"/></radialGradient>
        <linearGradient id="cgRod" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2a1d14"/><stop offset="1" stop-color="#5a3c22"/></linearGradient>
      </defs>
      <circle cx="48" cy="15" r="16" fill="url(#cgGlow)"/>
      <line x1="9" y1="55" x2="42" y2="22" stroke="url(#cgRod)" stroke-width="5.5" stroke-linecap="round"/>
      <line x1="9" y1="55" x2="15" y2="49" stroke="#f3e7c9" stroke-width="5.5" stroke-linecap="round"/>
      <line x1="37" y1="27" x2="42" y2="22" stroke="#f3e7c9" stroke-width="5.5" stroke-linecap="round"/>
      <polygon points="${starPoints(48, 15, 10, 4.2)}" fill="#ffd54a" stroke="#fff4c2" stroke-width="1.4" stroke-linejoin="round"/>
      <circle cx="46" cy="13" r="1.6" fill="#fff"/>
    </svg>`,
  },
  shovel: {
    hotspot: [10 / 64, 54 / 64],
    svg: `<svg viewBox="0 0 64 64">
      <defs>
        <linearGradient id="cgBlade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9e6f2"/><stop offset=".5" stop-color="#8ea6bd"/><stop offset="1" stop-color="#55697e"/></linearGradient>
        <linearGradient id="cgWood" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#7a4a22"/><stop offset="1" stop-color="#b9783c"/></linearGradient>
      </defs>
      <line x1="23" y1="41" x2="50" y2="14" stroke="url(#cgWood)" stroke-width="5" stroke-linecap="round"/>
      <g transform="rotate(-45 54 10)"><rect x="46.5" y="4" width="15" height="10" rx="4.5" fill="none" stroke="#c0392b" stroke-width="3.6"/></g>
      <g transform="rotate(45 20 44)">
        <path d="M11 37 h18 v10 q0 11 -9 15 q-9 -4 -9 -15z" fill="url(#cgBlade)" stroke="#eef5fb" stroke-width="1.4" stroke-linejoin="round"/>
        <rect x="17" y="33" width="6" height="6" rx="1.5" fill="#6d7f92"/>
        <g id="shovelLoad" style="transform: scale(0)">
          <circle cx="15" cy="47" r="4.6" fill="#f7fbff"/>
          <circle cx="21" cy="44.5" r="5.6" fill="#ffffff"/>
          <circle cx="26" cy="47.5" r="4" fill="#eef5ff"/>
          <circle cx="19" cy="49" r="4" fill="#f2f7ff"/>
        </g>
      </g>
    </svg>`,
  },
  snowman: {
    hotspot: [0.5, 60 / 64],
    svg: `<svg viewBox="0 0 64 64">
      <defs><radialGradient id="cgSnow" cx=".35" cy=".3"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#bcd3ee"/></radialGradient></defs>
      <circle cx="32" cy="48" r="12" fill="url(#cgSnow)"/>
      <circle cx="32" cy="30" r="9" fill="url(#cgSnow)"/>
      <circle cx="32" cy="16" r="7" fill="url(#cgSnow)"/>
      <rect x="23.5" y="8" width="17" height="2.6" rx="1.2" fill="#1c1c22"/>
      <rect x="27" y="0.5" width="10" height="8.5" rx="1.4" fill="#1c1c22"/>
      <rect x="27" y="6" width="10" height="2" fill="#d8344a"/>
      <circle cx="29.5" cy="15" r="1.2" fill="#1c1c22"/><circle cx="34.5" cy="15" r="1.2" fill="#1c1c22"/>
      <path d="M32 17.2 l8 1.6 -8 1.3z" fill="#ff8a2a"/>
      <path d="M24.5 23.5 q7.5 4 15 0 v3 q-7.5 4 -15 0z" fill="#d8344a"/>
      <path d="M36 25 l3 8 3-1 -2.5-7.5z" fill="#b8243a"/>
      <circle cx="32" cy="29" r="1.2" fill="#1c1c22"/><circle cx="32" cy="33.5" r="1.2" fill="#1c1c22"/>
      <path d="M23.5 29 l-9-6 M17.5 25 l-2-4.5" stroke="#6b4423" stroke-width="2" stroke-linecap="round"/>
      <path d="M40.5 29 l9-6 M46.5 25 l2-4.5" stroke="#6b4423" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
  },
  gift: {
    hotspot: [0.5, 58 / 64],
    svg: `<svg viewBox="0 0 64 64">
      <defs><linearGradient id="cgBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2414f"/><stop offset="1" stop-color="#9e1c2c"/></linearGradient></defs>
      <rect x="13" y="30" width="38" height="28" rx="3" fill="url(#cgBox)"/>
      <rect x="10" y="22" width="44" height="11" rx="3" fill="#c22a3b"/>
      <rect x="28.5" y="22" width="7" height="36" fill="#f2c46d"/>
      <rect x="10" y="25.5" width="44" height="4" fill="#f2c46d" opacity=".0"/>
      <path d="M32 22 C 24 8, 12 14, 20 21 Z" fill="#f2c46d" stroke="#ffe7a8" stroke-width="1.2"/>
      <path d="M32 22 C 40 8, 52 14, 44 21 Z" fill="#f2c46d" stroke="#ffe7a8" stroke-width="1.2"/>
      <circle cx="32" cy="21.5" r="3.4" fill="#ffd77c"/>
      <rect x="15" y="33" width="4" height="22" rx="2" fill="#fff" opacity=".18"/>
    </svg>`,
  },
};
