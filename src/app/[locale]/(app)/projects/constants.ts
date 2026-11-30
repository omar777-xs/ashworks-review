export const PROJECT_STATUSES = [
  "active",
  "postponed",
  "completed",
  "archived",
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Colours offered on the project form (any #rrggbb is also accepted). */
export const PALETTE = {
  chrome: "#c0c4ca",
  white: "#ffffff",
  black: "#000000",
  red: "#ef4444",
  orange: "#f97316",
  yellow: "#eab308",
  green: "#22c55e",
  teal: "#14b8a6",
  blue: "#3b82f6",
  violet: "#8b5cf6",
  pink: "#ec4899",
} as const;
export type PaletteName = keyof typeof PALETTE;

// A project nobody gave a colour gets one of these, picked from its id so it never changes.
const AUTO = [
  PALETTE.red,
  PALETTE.orange,
  PALETTE.yellow,
  PALETTE.green,
  PALETTE.teal,
  PALETTE.blue,
  PALETTE.violet,
  PALETTE.pink,
];

export const isColor = (c: string) => /^#[0-9a-f]{6}$/.test(c);

/** The colour a project shows: the one picked, or a stable one from its id. */
export const colorOf = (id: string, color?: string | null) =>
  color ??
  AUTO[[...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % AUTO.length];

/** Chip background: chrome is drawn as polished metal, every other colour is flat. */
export const fillOf = (hex: string) =>
  hex === PALETTE.chrome
    ? "linear-gradient(180deg, #f4f5f7 0%, #c9ccd1 46%, #9ea3a9 54%, #e2e4e7 100%)"
    : hex;

/** Black or white text, whichever has the higher WCAG contrast on `hex`. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const linear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const luminance =
    0.2126 * linear(n >> 16) +
    0.7152 * linear((n >> 8) & 255) +
    0.0722 * linear(n & 255);
  const onWhite = 1.05 / (luminance + 0.05);
  const onBlack = (luminance + 0.05) / 0.05;
  return onBlack >= onWhite ? "#000000" : "#ffffff";
}
