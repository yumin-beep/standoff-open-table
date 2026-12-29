// Flat vector portraits of the four suspects, drawn in code (no image files).
const HOODIE = {
  juno: {main: "#4a4d52", dark: "#34363a"},
  dara: {main: "#d9a52b", dark: "#b8861a"},
  theo: {main: "#4f8a55", dark: "#3b6d41"},
  mika: {main: "#253a63", dark: "#1a2a4a"},
};
const SKIN = {juno: "#f1c9a5", dara: "#e9b98f", theo: "#d9a77c", mika: "#f3d0b0"};
const HAIR = {juno: "#1d1a1a", dara: "#4a2a1a", theo: "#2b211c", mika: "#141414"};

function body(id) {
  const h = HOODIE[id];
  return `
    <path d="M14 120 C16 92 34 80 60 80 C86 80 104 92 106 120 Z" fill="${h.main}"/>
    <path d="M38 84 C44 96 52 100 60 100 C68 100 76 96 82 84 C76 82 68 80 60 80 C52 80 44 82 38 84 Z" fill="${h.dark}"/>
    <path d="M54 100 L53 116 M66 100 L67 116" stroke="#f4efe6" stroke-width="2" stroke-linecap="round"/>
    <rect x="52" y="70" width="16" height="14" rx="5" fill="${SKIN[id]}"/>`;
}

function face(id, extras = "") {
  return `
    <ellipse cx="60" cy="52" rx="20" ry="23" fill="${SKIN[id]}"/>
    <ellipse cx="52" cy="54" rx="2.4" ry="2.8" fill="#221b18"/>
    <ellipse cx="68" cy="54" rx="2.4" ry="2.8" fill="#221b18"/>
    <path d="M55 66 Q60 68 65 66" stroke="#8a4b3c" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${extras}`;
}

const DRAW = {
  juno: () => `${body("juno")}
    ${face("juno", `
      <rect x="45" y="48" width="13" height="10" rx="3" fill="none" stroke="#1d1a1a" stroke-width="2"/>
      <rect x="62" y="48" width="13" height="10" rx="3" fill="none" stroke="#1d1a1a" stroke-width="2"/>
      <path d="M58 52 H62" stroke="#1d1a1a" stroke-width="2"/>`)}
    <path d="M38 56 C36 30 48 24 60 24 C74 24 86 30 82 58 L80 46 C72 40 54 38 44 44 Z" fill="${HAIR.juno}"/>`,
  dara: () => `${body("dara")}
    ${face("dara", `
      <circle cx="47" cy="61" r="1.2" fill="#c0805c"/><circle cx="73" cy="61" r="1.2" fill="#c0805c"/>
      <circle cx="40" cy="60" r="2.4" fill="#e8d36a"/>`)}
    <circle cx="60" cy="22" r="10" fill="${HAIR.dara}"/>
    <path d="M40 54 C38 34 48 28 60 28 C72 28 82 34 80 54 C74 42 62 38 52 42 C46 44 42 48 40 54 Z" fill="${HAIR.dara}"/>`,
  theo: () => `${body("theo")}
    <path d="M34 84 C30 70 34 62 40 60 M86 84 C90 70 86 62 80 60" stroke="#222" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect x="30" y="78" width="12" height="14" rx="5" fill="#222"/><rect x="78" y="78" width="12" height="14" rx="5" fill="#222"/>
    ${face("theo")}
    <path d="M39 52 C36 30 50 24 60 26 C64 20 76 24 76 30 C84 34 84 46 81 52 C78 42 70 38 64 40 C58 36 48 38 44 44 Z" fill="${HAIR.theo}"/>`,
  mika: () => `${body("mika")}
    <path d="M47 82 L60 104 L73 82" stroke="#c43c2f" stroke-width="2.5" fill="none"/>
    <rect x="53" y="102" width="14" height="10" rx="2" fill="#f4efe6" stroke="#c43c2f" stroke-width="1.5"/>
    <path d="M38 50 C36 30 48 24 60 24 C72 24 84 30 82 50 L84 84 L76 84 L78 52 Z" fill="${HAIR.mika}"/>
    ${face("mika")}
    <path d="M40 50 C42 34 52 30 60 30 C70 30 78 34 80 50 C72 40 60 36 48 42 Z" fill="${HAIR.mika}"/>`,
};

/** SVG markup for one suspect's portrait. */
export function portrait(id) {
  const draw = DRAW[id];
  if (!draw) {
    return "";
  }
  return `<svg viewBox="0 0 120 120" role="img" aria-label="Portrait of ${id}" xmlns="http://www.w3.org/2000/svg">
    <rect width="120" height="120" fill="#efe6d4"/>
    ${draw()}
  </svg>`;
}
