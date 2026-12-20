'use strict';

const { pixel, staticRect, text, wrap } = require('../lib/svg');

const W = 960;
const H = 344;
const PAD = 32;
const GRID_X = 32;
const GRID_Y = 76;
const PITCH = 24;
const CELL = 20;
const LEGEND_X = 330;
const MAX_NAMED = 7;

const PALETTES = {
  dark: ['#a3ff12', '#10b981', '#2dd4bf', '#84cc16', '#34d399', '#bef264', '#059669'],
  light: ['#4d7c0f', '#059669', '#0d9488', '#65a30d', '#047857', '#84cc16', '#10b981'],
};
const OTHER = { dark: '#4b6358', light: '#8aa89a' };

// Splits 100 squares between the items using the largest remainder method.
function allocate(items) {
  const sum = items.reduce((s, i) => s + i.percent, 0);
  if (sum <= 0) return items.map(() => 0);
  const raw = items.map((i) => (i.percent / sum) * 100);
  const squares = raw.map((r) => Math.floor(r));
  let left = 100 - squares.reduce((s, n) => s + n, 0);
  const order = raw
    .map((r, i) => ({ i, rem: r - Math.floor(r) }))
    .sort((a, b) => b.rem - a.rem);
  for (let k = 0; left > 0 && order.length; k++, left--) {
    squares[order[k % order.length].i] += 1;
  }
  return squares;
}

function build(languages) {
  let named = languages.slice(0, MAX_NAMED).map((l) => ({ name: l.name, percent: l.percent }));
  let otherPercent = languages.slice(MAX_NAMED).reduce((s, l) => s + l.percent, 0);

  for (let guard = 0; guard < 10; guard++) {
    const items = [...named];
    if (otherPercent > 0) items.push({ name: 'Other', percent: otherPercent, other: true });
    const squares = allocate(items);
    const zero = items.findIndex((it, i) => squares[i] === 0 && !it.other);
    if (zero === -1) {
      return items.map((it, i) => ({ ...it, squares: squares[i] }));
    }
    otherPercent += named[zero].percent;
    named = named.filter((_, i) => i !== zero);
  }
  return [];
}

async function render(ctx, theme) {
  const { languages, repos, profile } = ctx;
  const palette = PALETTES[theme.name];
  let body = '';

  body += text(PAD, 44, 'LANGUAGES', { size: 13, mono: true, fill: theme.emerald, spacing: 4, t: 0.02 });

  if (!languages.length) {
    for (let i = 0; i < 100; i++) {
      const c = i % 10;
      const r = Math.floor(i / 10);
      body += staticRect(GRID_X + c * PITCH, GRID_Y + r * PITCH, CELL, CELL, theme.empty, { rx: 3 });
    }
    body += text(LEGEND_X, 150, 'No code to measure yet.', { size: 20, weight: 700, fill: theme.text, t: 0.3 });
    body += text(LEGEND_X, 182, 'Public repositories you create (not forks) will show up here', {
      size: 14,
      fill: theme.muted,
      t: 0.4,
    });
    body += text(LEGEND_X, 204, 'after the next scheduled update.', { size: 14, fill: theme.muted, t: 0.45 });
  } else {
    const items = build(languages);
    const cells = [];
    items.forEach((it, idx) => {
      const color = it.other ? OTHER[theme.name] : palette[idx % palette.length];
      it.color = color;
      for (let n = 0; n < it.squares; n++) cells.push(color);
    });

    cells.forEach((color, i) => {
      const c = i % 10;
      const r = Math.floor(i / 10);
      body += pixel(GRID_X + c * PITCH, GRID_Y + r * PITCH, CELL, color, i / 100, { rx: 3 });
    });

    items.forEach((it, i) => {
      const y = 104 + i * 30;
      const t = 0.15 + i * 0.05;
      body += pixel(LEGEND_X, y - 13, 14, it.color, t, { rx: 3 });
      body += text(LEGEND_X + 26, y, it.name, { size: 16, weight: 600, fill: theme.text, t });
      body += text(W - PAD, y, `${it.percent.toFixed(1)}%`, {
        size: 14,
        mono: true,
        fill: theme.muted,
        anchor: 'end',
        t,
      });
    });

    body += text(LEGEND_X, H - 22, `Share of code bytes across ${repos.length} public repositories. Each square is 1%.`, {
      size: 11,
      mono: true,
      fill: theme.muted,
      t: 0.9,
    });
  }

  const svg = wrap({
    width: W,
    height: H,
    theme,
    title: `Programming languages used by ${profile.login}`,
    desc: languages.length
      ? 'A 10 by 10 grid of 100 squares showing language share: ' +
        languages
          .slice(0, MAX_NAMED)
          .map((l) => `${l.name} ${l.percent.toFixed(1)} percent`)
          .join(', ') +
        '.'
      : 'A 10 by 10 grid of empty squares. No public original repositories with code yet.',
    body,
  });
  return { languages: svg };
}

module.exports = { render };
