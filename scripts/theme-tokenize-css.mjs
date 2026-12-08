// Replaces hard-coded colours in the app's CSS with palette tokens
// (app/styles/venture-palette.css), so light and dark mode both work.
//
//   node scripts/theme-tokenize-css.mjs          preview: counts per file
//   node scripts/theme-tokenize-css.mjs --write  rewrite the files
//
// It reads each declaration's property (text, border, background, shadow) and
// the colour's lightness and hue, then picks a token. Shadows, dark
// see-through scrims and light text on dark artwork are left as they are.

import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import postcss from "postcss";

const WRITE = process.argv.includes("--write");
const SKIP = new Set(["app/styles/venture-palette.css"]);

const files = execSync("git ls-files 'app/**/*.css' 'app/*.css' 'components/**/*.css' 'components/*.css'", { encoding: "utf8" })
  .split("\n")
  .filter((file) => file && !SKIP.has(file));

const COLOR_RE = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\([^()]*\)|(?<![-\w])(?:white|black)(?![-\w])/g;

const ON_PRIMARY_VARS = /var\(--(?:purple|purple-dark|venture-red|venture-red-dark|venture-coral|venture-polish-red|green|venture-green|v-primary|v-primary-strong|v-open|v-warning|v-error)\)/;
const INK_VARS = /var\(--(?:ink|venture-ink|venture-navy|venture-polish-ink|v-ink)\)/;
const ON_INVERSE_VARS = /var\(--(?:ink|venture-ink|venture-navy|venture-polish-ink|v-inverse|v-ink)\)/;

function parseColor(text) {
  const lower = text.toLowerCase();
  if (lower === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (lower === "black") return { r: 0, g: 0, b: 0, a: 1 };

  if (lower.startsWith("#")) {
    let hex = lower.slice(1);
    if (hex.length <= 4) hex = [...hex].map((c) => c + c).join("");
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }

  const inner = lower.replace(/^rgba?\(/, "").replace(/\)$/, "");
  if (inner.includes("var(")) return null;
  const parts = inner.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const channel = (value) => value.endsWith("%") ? parseFloat(value) * 2.55 : parseFloat(value);
  const [r, g, b] = parts.slice(0, 3).map(channel);
  let a = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
  if ([r, g, b, a].some(Number.isNaN)) return null;
  return { r, g, b, a };
}

function describe({ r, g, b }) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  const chroma = (max - min) * 255;
  const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max !== min) {
    const d = max - min;
    const rn = r / 255, gn = g / 255, bn = b / 255;
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  let hue = "neutral";
  if (chroma > 24 && (sat >= 0.22 || l >= 0.85)) {
    if (h >= 330 || h < 12) hue = "red";
    else if (h < 48) hue = "orange";
    else if (h < 70) hue = "yellow";
    else if (h < 175) hue = "green";
    else if (h < 255) hue = "blue";
    else hue = "purple";
  }
  return { l, chroma, hue };
}

function kindOf(prop) {
  const p = prop.toLowerCase();
  if (/shadow|^filter$|backdrop-filter/.test(p)) return "shadow";
  if (/^(color|fill|stroke|caret-color|text-decoration-color|-webkit-text-fill-color|-webkit-text-stroke-color|text-emphasis-color)$/.test(p)) return "text";
  if (/^(border|outline|column-rule)/.test(p)) return "border";
  return "background";
}

function customKind(prop) {
  if (/shadow/.test(prop)) return "shadow";
  if (/ink|text|muted|fg|foreground|copy/.test(prop)) return "text";
  if (/line|border|stroke|outline|rule/.test(prop)) return "border";
  return "background";
}

function withAlpha(token, alpha) {
  const v = `var(--v-${token})`;
  if (alpha >= 0.995) return v;
  const pct = Math.round(alpha * 1000) / 10;
  return `color-mix(in srgb, ${v} ${pct}%, transparent)`;
}

// Returns a token name, or null to keep the colour as written.
function pickToken(color, kind, ctx) {
  const { l, chroma, hue } = describe(color);
  const navy = hue === "blue" && l < 0.45;
  const dark = l < 0.2 || navy;
  const semantic =
    /error|danger|invalid|destructive|delete/i.test(ctx.selector) ? "error" :
    /warn|amber|caution|holiday|stale|pending/i.test(ctx.selector) ? "warning" : null;

  if (kind === "shadow") {
    if (dark || hue === "neutral" && l < 0.5) return null;
    if (l >= 0.9 && chroma <= 24) return "surface";
    if (l >= 0.75) {
      if (hue === "red" || hue === "purple") return "primary-soft";
      if (hue === "green") return "open-soft";
      if (hue === "orange" || hue === "yellow") return "accent-soft";
      return "surface-2";
    }
    if (hue === "red" || hue === "purple") return "primary";
    if (hue === "green") return "open";
    if (hue === "orange" || hue === "yellow") return "accent";
    return null;
  }

  if (l >= 0.9 || l >= 0.85 && chroma > 24 && !dark) {
    if (kind === "text") {
      if (ctx.onToken) return ctx.onToken;
      return null; // light text over dark artwork or photos
    }
    const nearWhite = chroma <= 6;
    const warmWhite = chroma <= 22 && l >= 0.95;
    if (kind === "border") {
      if (chroma > 40 && (hue === "red" || hue === "purple")) return "primary-soft";
      if (chroma > 40 && hue === "green") return "open-soft";
      if (chroma > 40 && (hue === "orange" || hue === "yellow")) return semantic === "warning" ? "warning-soft" : "accent-soft";
      return nearWhite ? "surface" : "line";
    }
    if (nearWhite) return "surface";
    if (warmWhite) return "base";
    if (semantic) return `${semantic}-soft`;
    if (hue === "red" || hue === "purple") return "primary-soft";
    if (hue === "orange" || hue === "yellow") return "accent-soft";
    if (hue === "green") return "open-soft";
    return "surface-2";
  }

  if (dark) {
    if (kind === "text") return l < 0.2 ? "ink" : "ink-soft";
    if (kind === "border") return "ink";
    if (color.a < 0.995) return null; // scrims over photos stay dark
    return ctx.gradient ? "deep" : "inverse";
  }

  if (hue === "neutral" || chroma <= 40 && l > 0.6) {
    if (kind === "text") return l < 0.4 ? "ink-soft" : "muted";
    if (kind === "border") return l >= 0.7 ? "line" : "line-strong";
    if (l >= 0.8) return "line";
    if (l >= 0.65) return "line-strong";
    return "muted";
  }

  if (semantic) return semantic;
  if (hue === "red" || hue === "purple") return l < 0.35 ? "primary-strong" : "primary";
  if (hue === "green") return "open";
  if (hue === "orange" || hue === "yellow") return l < 0.3 ? "accent-strong" : "accent";
  // blue
  if (kind === "text") return "ink-soft";
  if (kind === "border") return "line-strong";
  return "accent";
}

const SOLID_ON = {
  primary: "on-primary",
  "primary-strong": "on-primary",
  open: "on-primary",
  warning: "on-primary",
  error: "on-primary",
  accent: "on-accent",
  "accent-strong": "on-accent",
  inverse: "on-inverse"
};

function backgroundOnToken(rule) {
  let found = null;
  rule.each((node) => {
    if (found || node.type !== "decl" || !/^background(-color|-image)?$/.test(node.prop)) return;
    const value = node.value;
    if (ON_INVERSE_VARS.test(value)) { found = "on-inverse"; return; }
    if (ON_PRIMARY_VARS.test(value)) { found = "on-primary"; return; }
    const first = value.match(COLOR_RE)?.[0];
    const color = first && parseColor(first);
    if (!color || color.a < 0.9) return;
    const token = pickToken(color, "background", { selector: rule.selector || "", gradient: false });
    if (token && SOLID_ON[token]) found = SOLID_ON[token];
  });
  return found;
}

let total = 0;
for (const file of files) {
  const source = readFileSync(file, "utf8");
  const root = postcss.parse(source, { from: file });
  let changed = 0;

  root.walkDecls((decl) => {
    if (/url\(/i.test(decl.value) && /data:/i.test(decl.value)) return;
    if (kindOf(decl.prop) === "shadow" && INK_VARS.test(decl.value)) {
      // Hard "sticker" shadows drawn in ink would turn light in dark mode.
      decl.value = decl.value.replace(new RegExp(INK_VARS.source, "g"), "var(--v-sticker)");
      changed += 1;
    }
    if (!COLOR_RE.test(decl.value)) return;
    COLOR_RE.lastIndex = 0;

    const rule = decl.parent;
    const selector = rule && rule.type === "rule" ? rule.selector : "";
    const kind = decl.prop.startsWith("--") ? customKind(decl.prop) : kindOf(decl.prop);
    const ctx = {
      selector,
      gradient: /gradient\(/i.test(decl.value),
      onToken: kind === "text" && rule && rule.type === "rule" ? backgroundOnToken(rule) : null
    };

    decl.value = decl.value.replace(COLOR_RE, (match) => {
      const color = parseColor(match);
      if (!color) return match;
      if (color.a === 0) return "transparent";
      const token = pickToken(color, kind, ctx);
      if (!token) return match;
      changed += 1;
      return withAlpha(token, color.a);
    });
  });

  if (changed) {
    total += changed;
    console.log(`${String(changed).padStart(5)}  ${file}`);
    if (WRITE) writeFileSync(file, root.toString());
  }
}

console.log(`${total} colours ${WRITE ? "replaced" : "would be replaced"} in ${files.length} files.`);
