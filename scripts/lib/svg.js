
'use strict';

const { FONT_SANS, FONT_MONO } = require('./theme');

// Animation timing: build -> hold -> clear -> rebuild.
const CYCLE = 14; // seconds for one full loop
const BUCKETS = 48; // number of different start delays
const BUILD_WINDOW = 4; // squares appear one after another over this many seconds

function esc(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function f(n) {
  return Math.round(n * 100) / 100;
}

// t is 0..1 and decides when a square starts its build, so 0 builds first.
function bucketOf(t = 0) {
  const i = Math.max(0, Math.min(BUCKETS - 1, Math.floor(t * BUCKETS)));
  return `d${i}`;
}

function baseCss() {
  let css = '';
  css += `.sans{font-family:${FONT_SANS}}.mono{font-family:${FONT_MONO}}`;
  css +=
    '@keyframes pixelcycle{' +
    '0%{opacity:0;transform:scale(.3)}' +
    '4%{opacity:1;transform:scale(1)}' +
    '74%{opacity:1;transform:scale(1)}' +
    '80%{opacity:0;transform:scale(.3)}' +
    '100%{opacity:0;transform:scale(.3)}}';
  css += '@keyframes shimmer{0%,100%{fill-opacity:1}50%{fill-opacity:.55}}';
  css += `.px{transform-box:fill-box;transform-origin:center;animation:pixelcycle ${CYCLE}s ease-in-out infinite both}`;
  css += `.px.sh{animation:pixelcycle ${CYCLE}s ease-in-out infinite both,shimmer 3.4s ease-in-out infinite}`;
  for (let i = 0; i < BUCKETS; i++) {
    css += `.px.d${i}{animation-delay:${f((i / (BUCKETS - 1)) * BUILD_WINDOW)}s}`;
  }
  css += '@media (prefers-reduced-motion:reduce){.px,.px.sh{animation:none!important;opacity:1;transform:none}}';
  return css;
}

// An animated square. t (0..1) is its build order. opts: rx, shimmer, opacity.
function pixel(x, y, size, fill, t = 0, opts = {}) {
  const { rx = 1.5, shimmer = false, opacity = 1 } = opts;
  const cls = `px ${bucketOf(t)}${shimmer ? ' sh' : ''}`;
  const fo = opacity < 1 ? ` fill-opacity="${opacity}"` : '';
  return `<rect class="${cls}" x="${f(x)}" y="${f(y)}" width="${f(size)}" height="${f(size)}" rx="${rx}" fill="${fill}"${fo}/>`;
}

// A square that never animates.
function staticRect(x, y, w, h, fill, opts = {}) {
  const { rx = 0, stroke = null, strokeWidth = 1, opacity = 1 } = opts;
  const st = stroke ? ` stroke="${stroke}" stroke-width="${strokeWidth}"` : '';
  const fo = opacity < 1 ? ` fill-opacity="${opacity}"` : '';
  return `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" fill="${fill}"${st}${fo}/>`;
}

// Text. Pass t (0..1) to make it take part in the build/clear animation.
function text(x, y, str, o = {}) {
  const {
    size = 14,
    weight = 400,
    fill = '#ffffff',
    anchor = 'start',
    mono = false,
    t = null,
    spacing = 0,
    opacity = 1,
  } = o;
  const cls = [mono ? 'mono' : 'sans'];
  if (t !== null) cls.push('px', bucketOf(t));
  const ls = spacing ? ` letter-spacing="${spacing}"` : '';
  const fo = opacity < 1 ? ` fill-opacity="${opacity}"` : '';
  return `<text class="${cls.join(' ')}" x="${f(x)}" y="${f(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${ls}${fo}>${esc(str)}</text>`;
}

// Wraps the body in a complete SVG document with background, border and CSS.
function wrap({ width, height, theme, title, desc, body, css = '' }) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d">` +
    `<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>` +
    `<style>${baseCss()}${css}</style>` +
    `<rect width="${width}" height="${height}" rx="18" fill="${theme.bg}"/>` +
    `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="17.5" fill="none" stroke="${theme.border}"/>` +
    body +
    `</svg>\n`
  );
}

// Deterministic pseudo-random helpers, used for the liquid pixel look.
function hash2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// Smooth value noise, returns 0..1. Gives the flowing "liquid" patterns.
function valueNoise(x, y, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  const u = smooth(xf);
  const v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// 1234 -> 1.2k
function compact(n) {
  const v = Number(n) || 0;
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k';
  return String(v);
}

// Splits text into at most maxLines lines of about maxChars characters.
function wrapText(str, maxChars, maxLines = 3) {
  const words = String(str || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const lines = [];
  let line = '';
  let truncated = false;
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (candidate.length <= maxChars) {
      line = candidate;
      continue;
    }
    if (line) {
      lines.push(line);
      line = '';
    }
    if (lines.length >= maxLines) {
      truncated = true;
      break;
    }
    line = w.length > maxChars ? w.slice(0, maxChars - 1) + '…' : w;
  }
  if (!truncated && line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    truncated = true;
  }
  if (truncated && lines.length) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] =
      last.length > maxChars - 1 ? last.slice(0, maxChars - 1).trimEnd() + '…' : last + '…';
  }
  return lines;
}

function truncate(str, max) {
  const s = String(str || '');
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

module.exports = {
  CYCLE,
  BUCKETS,
  BUILD_WINDOW,
  esc,
  f,
  bucketOf,
  pixel,
  staticRect,
  text,
  wrap,
  hash2,
  valueNoise,
  compact,
  wrapText,
  truncate,
};
