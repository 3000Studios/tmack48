/**
 * V3 background refresh (Boss order 2026-12-03).
 *
 * Every route gets its OWN background: unique palette, unique display
 * font, unique procedural scene — varied but always answering to that
 * page's subject. UWS-4.0 was used as a style guide only; nothing here
 * forces a shared house theme. All scenes are procedural Canvas 2D,
 * self-authored — no external assets, no hotlinks.
 *
 * Slug pages (tracks, news posts) derive a seed + palette/font rotation
 * from the slug hash, so no two slug pages share the exact same art.
 */

export type V3Mode =
  | "stage" // home — stage-light beams + waveform ribbon
  | "eq" // music — spectral equalizer bars
  | "film" // videos — cinematic light streaks + grain
  | "streak" // shorts — fast vertical light streaks
  | "cones" // gallery — quiet picture-light cones
  | "bands" // news — editorial diagonal light bands
  | "marquee" // tour — chasing marquee bulbs
  | "wave" // request — microphone waveform line
  | "spot" // about — single portrait spotlight
  | "flash" // press — camera flash pops
  | "ember" // stories — rising embers
  | "vinyl" // merch — rotating vinyl sheen arcs
  | "vu" // contact — soft VU-meter glow arcs
  | "pulse" // support — warm breathing glow
  | "rings" // links — radiating signal rings
  | "orbs" // community — rising conversation orbs
  | "lines" // legal — sober fine rule lines
  | "grid"; // admin / fallback — console grid scan

export interface V3Config {
  id: string;
  mode: V3Mode;
  subject: string;
  /** [primary, secondary, rim] hex colors */
  colors: [string, string, string];
  /** CSS gradient shown before / without JS (fallback layer) */
  base: string;
  /** Display font family name (Google Fonts, display=swap) */
  fontName: string;
  fontStack: string;
  seed: number;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const F = {
  anton: `"Anton", "Arial Narrow", sans-serif`,
  bebas: `"Bebas Neue", "Arial Narrow", sans-serif`,
  archivo: `"Archivo Black", "Arial Black", sans-serif`,
  oswald: `"Oswald", "Arial Narrow", sans-serif`,
  cormorant: `"Cormorant Garamond", Georgia, serif`,
  playfair: `"Playfair Display", Georgia, serif`,
  fraunces: `"Fraunces", Georgia, serif`,
  alfa: `"Alfa Slab One", Georgia, serif`,
  caveat: `"Caveat", cursive`,
  franklin: `"Libre Franklin", "Helvetica Neue", sans-serif`,
  lora: `"Lora", Georgia, serif`,
  monoton: `"Monoton", cursive`,
  quicksand: `"Quicksand", "Segoe UI", sans-serif`,
  grotesk: `"Space Grotesk", "Segoe UI", sans-serif`,
  mono: `"IBM Plex Mono", "Courier New", monospace`,
  nunito: `"Nunito", "Segoe UI", sans-serif`,
  sourceSerif: `"Source Serif 4", Georgia, serif`,
};

function cfg(
  id: string,
  mode: V3Mode,
  subject: string,
  colors: [string, string, string],
  fontName: string,
  fontStack: string,
  seed = 7
): V3Config {
  const [a, b, c] = colors;
  return {
    id,
    mode,
    subject,
    colors,
    fontName,
    fontStack,
    seed,
    base: `radial-gradient(ellipse 110% 75% at 50% -10%, ${a}26, transparent 55%), radial-gradient(ellipse 80% 55% at 85% 105%, ${b}1f, transparent 50%), radial-gradient(ellipse 55% 40% at 10% 85%, ${c}14, transparent 55%), linear-gradient(180deg, #050505 0%, #030304 100%)`,
  };
}

/** Track-slug palettes — rotated by slug hash so each song page differs. */
const TRACK_PALETTES: [string, string, string][] = [
  ["#ffb020", "#ff5e3a", "#ffe29a"],
  ["#22d3ee", "#818cf8", "#b9f2ff"],
  ["#f472b6", "#a855f7", "#ffd1e8"],
  ["#34d399", "#facc15", "#a7f3d0"],
  ["#fb923c", "#ef4444", "#fde68a"],
];
const TRACK_FONTS: [string, string][] = [
  ["Bebas Neue", F.bebas],
  ["Anton", F.anton],
  ["Archivo Black", F.archivo],
];

export function v3ConfigForPath(pathname: string): V3Config {
  const path = pathname.replace(/\/+$/, "") || "/";
  const seed = hashStr(path);

  if (path === "/")
    return cfg("home", "stage", "the live stage — beams + waveform ribbon", ["#ffd25e", "#ff8a3a", "#7fdbff"], "Anton", F.anton, seed);
  if (path === "/music")
    return cfg("music", "eq", "the catalog as a mixing desk — spectral EQ bars", ["#ffb020", "#ff5e3a", "#22d3ee"], "Bebas Neue", F.bebas, seed);
  if (path.startsWith("/music/")) {
    const pal = TRACK_PALETTES[seed % TRACK_PALETTES.length];
    const [fname, fstack] = TRACK_FONTS[seed % TRACK_FONTS.length];
    return cfg(`track-${seed % 997}`, "eq", "one song's own spectrum — EQ bars in a slug-derived palette", pal, fname, fstack, seed);
  }
  if (path === "/videos")
    return cfg("videos", "film", "the cinema — horizontal light streaks + film grain", ["#7fdbff", "#b9f2ff", "#ffd25e"], "Oswald", F.oswald, seed);
  if (path === "/shorts")
    return cfg("shorts", "streak", "vertical video energy — fast rising streaks", ["#ff2daa", "#9d4dff", "#ffe29a"], "Archivo Black", F.archivo, seed);
  if (path === "/gallery")
    return cfg("gallery", "cones", "the gallery wall — quiet picture-light cones", ["#e8e4da", "#c9b896", "#9fd4ff"], "Cormorant Garamond", F.cormorant, seed);
  if (path === "/news")
    return cfg("news", "bands", "the newsroom — editorial diagonal bands", ["#fb923c", "#facc15", "#818cf8"], "Fraunces", F.fraunces, seed);
  if (path.startsWith("/news/"))
    return cfg(`news-${seed % 997}`, "bands", "one story's own edition — bands in a slug-derived palette", [
      ["#fb923c", "#facc15", "#818cf8"],
      ["#facc15", "#fb923c", "#34d399"],
      ["#fda4af", "#fb923c", "#facc15"],
    ][seed % 3] as [string, string, string], "Fraunces", F.fraunces, seed);
  if (path === "/tour")
    return cfg("tour", "marquee", "the venue marquee — chasing bulbs", ["#ffcf5c", "#ff4d4d", "#fff3c4"], "Alfa Slab One", F.alfa, seed);
  if (path === "/request")
    return cfg("request", "wave", "the request line — a live microphone waveform", ["#34d399", "#a7f3d0", "#ffd25e"], "Caveat", F.caveat, seed);
  if (path === "/about")
    return cfg("about", "spot", "the portrait stage — one warm spotlight, dust in the beam", ["#ffb3c6", "#ff4d6d", "#ffe29a"], "Playfair Display", F.playfair, seed);
  if (path === "/press")
    return cfg("press", "flash", "the press pit — camera flash pops", ["#e5e4e2", "#34d399", "#ffffff"], "Libre Franklin", F.franklin, seed);
  if (path === "/stories")
    return cfg("stories", "ember", "stories told by firelight — rising embers", ["#ff8a3a", "#ffb020", "#ff5e3a"], "Lora", F.lora, seed);
  if (path.startsWith("/stories/"))
    return cfg(`story-${seed % 997}`, "ember", "one tale's own firelight — embers, slug-seeded", ["#ff8a3a", "#ffd25e", "#ff5e3a"], "Lora", F.lora, seed);
  if (path === "/merch")
    return cfg("merch", "vinyl", "the record store — rotating vinyl sheen", ["#ffd25e", "#e5e4e2", "#ff2daa"], "Monoton", F.monoton, seed);
  if (path === "/support")
    return cfg("support", "pulse", "a helping hand — warm breathing glow", ["#34d399", "#a7f3d0", "#7fdbff"], "Quicksand", F.quicksand, seed);
  if (path === "/contact")
    return cfg("contact", "vu", "the studio talkback — soft VU-meter glow", ["#9fd4ff", "#7fdbff", "#ffd25e"], "Space Grotesk", F.grotesk, seed);
  if (path === "/links")
    return cfg("links", "rings", "the signal out — radiating rings", ["#22d3ee", "#818cf8", "#b9f2ff"], "IBM Plex Mono", F.mono, seed);
  if (path === "/community")
    return cfg("community", "orbs", "the crowd talking — rising conversation orbs", ["#a78bfa", "#f472b6", "#7fdbff"], "Nunito", F.nunito, seed);
  if (path === "/privacy")
    return cfg("privacy", "lines", "the fine print — sober rule lines, slate", ["#94a3b8", "#cbd5e1", "#64748b"], "Libre Franklin", F.franklin, seed);
  if (path === "/terms")
    return cfg("terms", "lines", "the fine print — sober rule lines, stone", ["#a8a29e", "#d6d3d1", "#78716c"], "Source Serif 4", F.sourceSerif, seed);
  if (path === "/cookies")
    return cfg("cookies", "lines", "the fine print — sober rule lines, sand", ["#d6c08a", "#e7d8ac", "#a3905e"], "Libre Franklin", F.franklin, seed);
  if (path === "/disclaimer")
    return cfg("disclaimer", "lines", "the fine print — sober rule lines, ash blue", ["#93a7bd", "#c3d2e2", "#5f748c"], "Source Serif 4", F.sourceSerif, seed);
  if (path === "/refunds")
    return cfg("refunds", "lines", "the fine print — sober rule lines, muted copper", ["#c99a6b", "#e3c39c", "#8f6a45"], "Libre Franklin", F.franklin, seed);
  if (path.startsWith("/admin"))
    return cfg("admin", "grid", "the control room — console grid scan", ["#ff4d6d", "#ffb3c6", "#7fdbff"], "IBM Plex Mono", F.mono, seed);

  return cfg("fallback", "grid", "off the map — a quiet console grid", ["#ffd25e", "#7fdbff", "#e5e4e2"], "Space Grotesk", F.grotesk, seed);
}
