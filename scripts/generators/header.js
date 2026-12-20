'use strict';

const { gradient } = require('../lib/theme');
const { pixel, staticRect, text, wrap, valueNoise } = require('../lib/svg');
const { glyph, GLYPH_W, GLYPH_H } = require('../lib/font');

const COLS = 40;
const ROWS = 40;
const PITCH = 7;
const CELL = 6;
const W = 960;
const H = 320;
const GX = 24;
const GY = 20;
const SCALE = 3;
const TEXT_X = 344;

function initialsOf(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .filter((ch) => glyph(ch));
}

// Returns the set of grid cells (row * COLS + col) that spell the initials.
function litCells(letters) {
  const lit = new Set();
  if (!letters.length) return lit;
  const gap = SCALE;
  const totalW = letters.length * GLYPH_W * SCALE + (letters.length - 1) * gap;
  const totalH = GLYPH_H * SCALE;
  const startC = Math.floor((COLS - totalW) / 2);
  const startR = Math.floor((ROWS - totalH) / 2);

  letters.forEach((ch, i) => {
    const g = glyph(ch);
    const ox = startC + i * (GLYPH_W * SCALE + gap);
    g.forEach((row, gy) => {
      for (let gx = 0; gx < GLYPH_W; gx++) {
        if (row[gx] !== '#') continue;
        for (let dy = 0; dy < SCALE; dy++) {
          for (let dx = 0; dx < SCALE; dx++) {
            const c = ox + gx * SCALE + dx;
            const r = startR + gy * SCALE + dy;
            lit.add(r * COLS + c);
          }
        }
      }
    });
  });
  return lit;
}

function nearLit(lit, c, r) {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= COLS || rr >= ROWS) continue;
      if (lit.has(rr * COLS + cc)) return true;
    }
  }
  return false;
}

async function render(ctx, theme) {
  const { cfg } = ctx;
  const lit = litCells(initialsOf(cfg.name));
  let body = '';

  // 40 x 40 liquid pixel field with the initials carved into it.
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = GX + c * PITCH;
      const y = GY + r * PITCH;
      const t = (c + r) / (COLS + ROWS - 2);
      const key = r * COLS + c;

      if (lit.has(key)) {
        body += pixel(x, y, CELL, theme.lime, t, { rx: 1.2, shimmer: true });
        continue;
      }
      if (nearLit(lit, c, r)) {
        body += staticRect(x, y, CELL, CELL, theme.empty, { rx: 1.2 });
        continue;
      }
      const n =
        valueNoise(c * 0.16, r * 0.16, 7) * 0.65 + valueNoise(c * 0.35 + 10, r * 0.35 + 3, 11) * 0.35;
      if (n < 0.46) {
        body += staticRect(x, y, CELL, CELL, theme.empty, { rx: 1.2 });
        continue;
      }
      const k = (n - 0.46) / 0.54;
      body += pixel(x, y, CELL, gradient(theme, k * 0.9), t, {
        rx: 1.2,
        opacity: 0.35 + 0.55 * k,
      });
    }
  }

  // Typography.
  const name = cfg.name;
  const maxW = W - TEXT_X - 24;
  const nameSize = Math.max(26, Math.min(56, Math.floor(maxW / (Math.max(name.length, 1) * 0.6))));

  body += text(TEXT_X, 92, 'GITHUB PROFILE', {
    size: 13,
    mono: true,
    fill: theme.emerald,
    spacing: 4,
    t: 0.15,
  });
  body += text(TEXT_X, 92 + 28 + nameSize * 0.55, name, {
    size: nameSize,
    weight: 800,
    fill: theme.text,
    t: 0.2,
  });
  body += text(TEXT_X, 92 + 28 + nameSize * 0.55 + 42, cfg.role, {
    size: 22,
    weight: 600,
    fill: theme.lime,
    t: 0.3,
  });
  body += text(TEXT_X, 92 + 28 + nameSize * 0.55 + 76, `@${cfg.user}`, {
    size: 16,
    mono: true,
    fill: theme.muted,
    t: 0.4,
  });

  // Decorative strip of squares under the text.
  for (let i = 0; i < 32; i++) {
    const x = TEXT_X + i * 12;
    const y = 268;
    const k = i / 31;
    if (valueNoise(i * 0.35, 4.2, 5) > 0.35) {
      body += pixel(x, y, 8, gradient(theme, k), 0.5 + k * 0.4, { rx: 1.5 });
    } else {
      body += staticRect(x, y, 8, 8, theme.empty, { rx: 1.5 });
    }
  }

  const svg = wrap({
    width: W,
    height: H,
    theme,
    title: `${name}, ${cfg.role}`,
    desc: `Animated 40 by 40 pixel grid header for ${name}, ${cfg.role}.`,
    body,
  });
  return { header: svg };
}

module.exports = { render };
