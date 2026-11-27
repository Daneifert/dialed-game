// Original flat illustrations for each pack, drawn over the tile's patterned background.
// viewBox 0 0 120 96. Colours: ink, cream, plus each pack's own two colours via CSS vars.
const INK = "#1a1230", CREAM = "#fff4e0", RED = "#ff5a4f";
window.PACK_ART = {
  // A little dial with a needle: the game's own symbol.
  classics: `
    <path d="M22 72 A38 38 0 0 1 98 72 Z" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
    <path d="M60 72 L60 34 A38 38 0 0 1 93 53 Z" fill="${RED}"/>
    <line x1="60" y1="72" x2="82" y2="42" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="60" cy="72" r="7" fill="${INK}"/>`,
  // Steaming mug.
  everyday: `
    <path d="M38 18 q-6 8 0 14 q6 6 0 12" fill="none" stroke="${CREAM}" stroke-width="4" stroke-linecap="round"/>
    <path d="M56 14 q-6 8 0 14 q6 6 0 12" fill="none" stroke="${CREAM}" stroke-width="4" stroke-linecap="round"/>
    <rect x="28" y="44" width="46" height="38" rx="8" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
    <path d="M74 52 h6 a10 10 0 0 1 0 20 h-6" fill="none" stroke="${INK}" stroke-width="4"/>
    <rect x="34" y="52" width="34" height="8" rx="4" fill="${RED}"/>`,
  // Two balloons.
  family: `
    <path d="M48 62 q-4 14 4 26" fill="none" stroke="${INK}" stroke-width="2.5"/>
    <path d="M72 58 q6 14 -2 30" fill="none" stroke="${INK}" stroke-width="2.5"/>
    <ellipse cx="46" cy="40" rx="18" ry="22" fill="${RED}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="74" cy="36" rx="16" ry="20" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
    <path d="M38 30 q4 -8 10 -8" fill="none" stroke="${CREAM}" stroke-width="3" stroke-linecap="round"/>`,
  // Two glasses clinking.
  grownups: `
    <g transform="rotate(-14 44 50)">
      <path d="M30 18 h28 l-4 30 a10 10 0 0 1 -20 0 Z" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
      <path d="M33 30 h22 l-2 16 a8 8 0 0 1 -18 0 Z" fill="${RED}"/>
      <line x1="44" y1="58" x2="44" y2="80" stroke="${INK}" stroke-width="4"/><line x1="34" y1="82" x2="54" y2="82" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    </g>
    <g transform="rotate(14 76 50)">
      <path d="M62 18 h28 l-4 30 a10 10 0 0 1 -20 0 Z" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
      <path d="M65 30 h22 l-2 16 a8 8 0 0 1 -18 0 Z" fill="${RED}"/>
      <line x1="76" y1="58" x2="76" y2="80" stroke="${INK}" stroke-width="4"/><line x1="66" y1="82" x2="86" y2="82" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    </g>
    <path d="M60 8 v8 M52 11 l3 6 M68 11 l-3 6" stroke="${CREAM}" stroke-width="3" stroke-linecap="round"/>`,
  // Pizza slice.
  snacks: `
    <path d="M26 22 Q60 8 94 22 L60 88 Z" fill="#ffd43b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M26 22 Q60 8 94 22 L90 30 Q60 17 30 30 Z" fill="#e8590c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="52" cy="40" r="7" fill="${RED}" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="70" cy="46" r="6" fill="${RED}" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="60" cy="64" r="5" fill="${RED}" stroke="${INK}" stroke-width="2.5"/>`,
  // Old TV with a play button.
  screen: `
    <line x1="50" y1="20" x2="40" y2="8" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <line x1="70" y1="20" x2="82" y2="8" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <rect x="20" y="20" width="80" height="58" rx="12" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
    <rect x="28" y="28" width="52" height="42" rx="7" fill="${INK}"/>
    <path d="M48 39 l14 10 l-14 10 Z" fill="${RED}"/>
    <circle cx="90" cy="38" r="4" fill="${INK}"/><circle cx="90" cy="52" r="4" fill="${INK}"/>
    <line x1="34" y1="78" x2="30" y2="88" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><line x1="86" y1="78" x2="90" y2="88" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  // Sun over mountains.
  wild: `
    <circle cx="80" cy="30" r="14" fill="${RED}" stroke="${INK}" stroke-width="4"/>
    <path d="M10 84 L42 34 L60 60 L74 44 L110 84 Z" fill="${CREAM}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M42 34 L50 46 L44 50 L36 44 Z" fill="${INK}"/>
    <path d="M18 84 q8 -10 16 0 q8 -10 16 0" fill="#2b8a3e" stroke="${INK}" stroke-width="3"/>`,
  // Giant paperclip on a sheet.
  office: `
    <rect x="30" y="14" width="56" height="72" rx="6" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
    <line x1="40" y1="34" x2="74" y2="34" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <line x1="40" y1="46" x2="70" y2="46" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <line x1="40" y1="58" x2="66" y2="58" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M82 8 v44 a10 10 0 0 1 -20 0 v-36 a6 6 0 0 1 12 0 v32" fill="none" stroke="${RED}" stroke-width="5" stroke-linecap="round"/>`,
  // Cassette tape.
  throwback: `
    <rect x="14" y="22" width="92" height="58" rx="8" fill="${CREAM}" stroke="${INK}" stroke-width="4"/>
    <rect x="26" y="32" width="68" height="26" rx="5" fill="${RED}" stroke="${INK}" stroke-width="3"/>
    <circle cx="44" cy="45" r="7" fill="${CREAM}" stroke="${INK}" stroke-width="3"/>
    <circle cx="76" cy="45" r="7" fill="${CREAM}" stroke="${INK}" stroke-width="3"/>
    <path d="M34 80 l6 -12 h40 l6 12" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
  // Crescent moon and stars.
  deep: `
    <path d="M68 14 A34 34 0 1 0 98 66 A28 28 0 1 1 68 14 Z" fill="${CREAM}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M24 22 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" fill="${RED}"/>
    <path d="M96 20 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2 Z" fill="${CREAM}"/>
    <circle cx="22" cy="70" r="3" fill="${CREAM}"/>`,
};
window.packArtSvg = (id) => {
  const body = window.PACK_ART[id];
  return body ? `<svg viewBox="0 0 120 96" class="pack-svg" aria-hidden="true">${body}</svg>` : null;
};
