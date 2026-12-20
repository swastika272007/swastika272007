
'use strict';

const { gradient } = require('../lib/theme');
const { pixel, staticRect, text, wrap, valueNoise, wrapText } = require('../lib/svg');

const W = 640;
const H = 300;
const PAD = 32;

function chip(x, y, label, theme, t) {
  const w = Math.ceil(label.length * 7.6 + 26);
  const svg =
    staticRect(x, y, w, 30, theme.panelAlt, { rx: 8, stroke: theme.border }) +
    text(x + 13, y + 20, label, { size: 13, mono: true, fill: theme.text, t });
  return { w, svg };
}

async function render(ctx, theme) {
  const { cfg, profile, stats } = ctx;
  let body = '';

  body += text(PAD, 44, 'ABOUT', { size: 13, mono: true, fill: theme.emerald, spacing: 4, t: 0.02 });

  // Decorative squares, top right.
  for (let i = 0; i < 12; i++) {
    const x = W - PAD - 12 * 12 + i * 12;
    if (valueNoise(i * 0.5, 1.7, 9) > 0.3) {
      body += pixel(x, 34, 8, gradient(theme, i / 11), 0.05 + (i / 11) * 0.2, { rx: 1.5 });
    } else {
      body += staticRect(x, 34, 8, 8, theme.empty, { rx: 1.5 });
    }
  }

  body += text(PAD, 90, cfg.name, { size: 30, weight: 800, fill: theme.text, t: 0.1 });
  body += text(PAD, 118, cfg.role, { size: 16, weight: 600, fill: theme.lime, t: 0.2 });

  // Bio comes from your GitHub profile. Nothing is made up.
  const hasBio = Boolean(profile.bio && profile.bio.trim());
  const bioText = hasBio
    ? profile.bio
    : 'No bio on GitHub yet. Add one under Settings, Public profile, and it will appear here after the next update.';
  const lines = wrapText(bioText, 72, 3);
  lines.forEach((line, i) => {
    body += text(PAD, 156 + i * 22, line, {
      size: 14,
      fill: hasBio ? theme.text : theme.muted,
      opacity: hasBio ? 0.88 : 1,
      t: 0.3 + i * 0.05,
    });
  });

  // Facts that really come from the API.
  const year = new Date(profile.createdAt).getUTCFullYear();
  const facts = [`@${profile.login}`, `Joined GitHub ${year}`, `${stats.repositories} original public repos`];
  if (profile.location) facts.push(profile.location);

  let x = PAD;
  let y = 224;
  facts.forEach((label, i) => {
    const probe = chip(0, 0, label, theme, 0.5);
    if (x + probe.w > W - PAD) {
      x = PAD;
      y += 38;
    }
    body += chip(x, y, label, theme, 0.5 + i * 0.07).svg;
    x += probe.w + 10;
  });

  const svg = wrap({
    width: W,
    height: H,
    theme,
    title: `About ${cfg.name}`,
    desc: `${cfg.name}, ${cfg.role}. GitHub username ${profile.login}.`,
    body,
  });
  return { about: svg };
}

module.exports = { render };
