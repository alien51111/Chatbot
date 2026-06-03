/** Unicode ranges used by a typical OS-style emoji grid (RGI-style coverage). */
const EMOJI_CODE_POINT_RANGES: [number, number][] = [
  [0x1f600, 0x1f64f],
  [0x1f300, 0x1f5ff],
  [0x1f680, 0x1f6ff],
  [0x1f700, 0x1f77f],
  [0x1f780, 0x1f7ff],
  [0x1f800, 0x1f8ff],
  [0x1f900, 0x1f9ff],
  [0x1fa00, 0x1fa6f],
  [0x1fa70, 0x1faff],
  [0x2600, 0x26ff],
  [0x2700, 0x27bf],
  [0x2300, 0x23ff],
];

const PICTOGRAPHIC = /\p{Extended_Pictographic}/u;

let cachedGrid: string[] | null = null;

function addFlagEmojis(out: Set<string>) {
  for (let a = 0x41; a <= 0x5a; a++) {
    for (let b = 0x41; b <= 0x5a; b++) {
      out.add(String.fromCodePoint(0x1f1e6 + (a - 0x41), 0x1f1e6 + (b - 0x41)));
    }
  }
}

/** Full default emoji grid for reply / thread pickers. */
export function getDefaultEmojiGrid(): string[] {
  if (cachedGrid) return cachedGrid;
  const seen = new Set<string>();
  for (const [start, end] of EMOJI_CODE_POINT_RANGES) {
    for (let cp = start; cp <= end; cp++) {
      const ch = String.fromCodePoint(cp);
      if (!PICTOGRAPHIC.test(ch)) continue;
      seen.add(ch);
    }
  }
  addFlagEmojis(seen);
  cachedGrid = [...seen];
  return cachedGrid;
}
