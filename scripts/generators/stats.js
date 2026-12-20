'use strict';

const { gradient } = require('../lib/theme');
const { pixel, staticRect, text, wrap, compact } = require('../lib/svg');

const W = 960;
const H = 324;
const PAD = 32;
const GAP = 16;
const TILE_W = 288;
const TILE_H = 96;
const TOP = 84;

function show(value) {
  return value >= 10000 ? compact(value) : String(value);
}

// Ten small squares. How many are lit grows with the size of the number.
function meter(value, x, y, theme, t0) {
  const lit = value <= 0 ? 0 : Math.min(10, Math.max(1, Math.ceil(Math.log10(value + 1) * 3)));
  let out = '';
  for (let i = 0; i < 10; i++) {
    const px = x + i * 12;
    if (i < lit) {
      out += pixel(px, y, 8, gradient(theme, i / 9), t0 + i * 0.01, { rx: 1.5 });
    } else {
      out += staticRect(px, y, 8, 8, theme.empty, { rx: 1.5 });
    }
  }
  return out;
}

async function render(ctx, theme) {
  const { stats, profile } = ctx;
  const items = [
    ['COMMITS', stats.commits],
    ['PULL REQUESTS', stats.pullRequests],
    ['ISSUES', stats.issues],
    ['STARS EARNED', stats.stars],
    ['FOLLOWERS', stats.followers],
    ['REPOSITORIES', stats.repositories],
  ];

  let body = '';
  body += text(PAD, 44, 'GITHUB STATS', { size: 13, mono: true, fill: theme.emerald, spacing: 4, t: 0.02 });
  body += text(W - PAD, 44, `@${profile.login}`, {
    size: 13,
    mono: true,
    fill: theme.muted,
    anchor: 'end',
    t: 0.04,
  });

  items.forEach(([label, value], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = PAD + col * (TILE_W + GAP);
    const y = TOP + row * (TILE_H + GAP);
    const t = 0.1 + (i / items.length) * 0.5;

    body += staticRect(x, y, TILE_W, TILE_H, theme.panel, { rx: 12, stroke: theme.border });
    body += text(x + 18, y + 28, label, { size: 12, mono: true, fill: theme.muted, spacing: 2, t });
    body += text(x + 18, y + 72, show(value), { size: 38, weight: 800, fill: theme.lime, t: t + 0.05 });
    body += meter(value, x + TILE_W - 18 - 118, y + 18, theme, t);
  });

  body += text(
    PAD,
    H - 18,
    'Public data only. Commits are contributions GitHub counts for your account. Stars and repositories exclude forks.',
    { size: 11, mono: true, fill: theme.muted, t: 0.9 }
  );

  const svg = wrap({
    width: W,
    height: H,
    theme,
    title: `GitHub statistics for ${profile.login}`,
    desc:
      `Commits ${stats.commits}, pull requests ${stats.pullRequests}, issues ${stats.issues}, ` +
      `stars ${stats.stars}, followers ${stats.followers}, repositories ${stats.repositories}.`,
    body,
  });
  return { stats: svg };
}

module.exports = { render };
