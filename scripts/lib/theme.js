'use strict';

// Colour palettes. Dark = obsidian black with emerald and neon lime.
const THEMES = {
  dark: {
    name: 'dark',
    bg: '#050706',
    panel: '#0a100d',
    panelAlt: '#0e1713',
    border: '#16312a',
    text: '#eafff4',
    muted: '#86a595',
    emerald: '#10b981',
    emeraldDeep: '#047857',
    lime: '#a3ff12',
    empty: '#0f1a15',
    scale: ['#0f1a15', '#064e3b', '#059669', '#10b981', '#a3ff12'],
  },
  light: {
    name: 'light',
    bg: '#f3fbf6',
    panel: '#ffffff',
    panelAlt: '#e9f6ef',
    border: '#bfe3d0',
    text: '#052e1f',
    muted: '#477061',
    emerald: '#059669',
    emeraldDeep: '#047857',
    lime: '#65a30d',
    empty: '#dcefe5',
    scale: ['#dcefe5', '#a7f3d0', '#34d399', '#10b981', '#4d7c0f'],
  },
};

const FONT_SANS = "'Segoe UI', 'Helvetica Neue', Arial, system-ui, sans-serif";
const FONT_MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function rgbToHex(rgb) {
  return (
    '#' +
    rgb
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

// Blend colour a into colour b. t = 0 gives a, t = 1 gives b.
function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A.map((v, i) => v + (B[i] - v) * t));
}

// Emerald to lime gradient, t from 0 to 1.
function gradient(theme, t) {
  return mix(theme.emerald, theme.lime, Math.max(0, Math.min(1, t)));
}

// Contribution-style level colour, level 0 to 4.
function levelColor(theme, level) {
  return theme.scale[Math.max(0, Math.min(theme.scale.length - 1, level))];
}

module.exports = {
  THEMES,
  FONT_SANS,
  FONT_MONO,
  hexToRgb,
  rgbToHex,
  mix,
  gradient,
  levelColor,
};
