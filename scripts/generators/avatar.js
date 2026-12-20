
'use strict';

const sharp = require('sharp');
const { mix } = require('../lib/theme');
const { pixel, staticRect, text, wrap, valueNoise } = require('../lib/svg');

const N = 40;
const PITCH = 7;
const CELL = 6;
const W = 320;
const H = 340;
const GX = 20;
const GY = 20;

let cache = null;

// Brightness of each avatar square (0..1) and whether it is opaque.
async function loadAvatar(url) {
  if (cache && cache.url === url) return cache;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'profile-readme-generator' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const { data, info } = await sharp(buf)
      .resize(N, N, { fit: 'cover' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const ch = info.channels;
    const lum = new Array(N * N).fill(0);
    const opaque = new Array(N * N).fill(false);
    const seen = [];
    for (let i = 0; i < N * N; i++) {
      const r = data[i * ch];
      const g = data[i * ch + 1];
      const b = data[i * ch + 2];
      const a = ch >= 4 ? data[i * ch + 3] / 255 : 1;
      if (a < 0.5) continue;
      opaque[i] = true;
      lum[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      seen.push(lum[i]);
    }
    seen.sort((a, b) => a - b);
    const lo = seen.length ? seen[Math.floor(seen.length * 0.05)] : 0;
    const hi = seen.length ? seen[Math.floor(seen.length * 0.95)] : 1;
    const span = Math.max(0.05, hi - lo);
    const ink = lum.map((l, i) => (opaque[i] ? Math.max(0, Math.min(1, (l - lo) / span)) : 0));
    cache = { url, ink, opaque, source: 'avatar' };
  } catch (err) {
    console.warn(`Avatar download failed (${err.message}); using a pixel pattern instead.`);
    const ink = [];
    const opaque = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        ink.push(valueNoise(c * 0.2, r * 0.2, 3));
        opaque.push(true);
      }
    }
    cache = { url, ink, opaque, source: 'fallback' };
  }
  return cache;
}

// value 0..1 -> empty -> emerald -> lime
function shade(theme, v) {
  if (v < 0.5) return mix(theme.empty, theme.emerald, v * 2);
  return mix(theme.emerald, theme.lime, (v - 0.5) * 2);
}

async function render(ctx, theme) {
  const { profile } = ctx;
  const av = await loadAvatar(profile.avatarUrl);
  let body = '';

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const i = r * N + c;
      const x = GX + c * PITCH;
      const y = GY + r * PITCH;
      if (!av.opaque[i]) {
        body += staticRect(x, y, CELL, CELL, theme.empty, { rx: 1.2 });
        continue;
      }
      // Dark mode: bright areas glow. Light mode: dark areas get the strong colour.
      const v = theme.name === 'dark' ? av.ink[i] : 1 - av.ink[i];
      if (v < 0.08) {
        body += staticRect(x, y, CELL, CELL, theme.empty, { rx: 1.2 });
        continue;
      }
      const t = (r / (N - 1)) * 0.9 + (c / (N - 1)) * 0.1;
      body += pixel(x, y, CELL, shade(theme, v), t, { rx: 1.2 });
    }
  }

  body += text(W / 2, 322, `@${profile.login}`, {
    size: 14,
    mono: true,
    fill: theme.muted,
    anchor: 'middle',
    t: 0.95,
  });

  const svg = wrap({
    width: W,
    height: H,
    theme,
    title: `GitHub avatar of ${profile.login}`,
    desc: `The GitHub avatar of ${profile.login} rebuilt from a 40 by 40 grid of squares.`,
    body,
  });
  return { avatar: svg };
}

module.exports = { render };
