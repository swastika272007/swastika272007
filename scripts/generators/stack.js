'use strict';

const { pixel, staticRect, text, wrap } = require('../lib/svg');

const W = 960;
const PAD = 32;
const CHIP_H = 32;
const ROW_GAP = 10;
const CHIP_GAP = 10;
const TOP = 88;
const MAX_CHIPS = 24;

const NPM_MAP = {
  react: 'React',
  'react-native': 'React Native',
  next: 'Next.js',
  vue: 'Vue.js',
  nuxt: 'Nuxt',
  svelte: 'Svelte',
  '@angular/core': 'Angular',
  express: 'Express',
  tailwindcss: 'Tailwind CSS',
  vite: 'Vite',
  typescript: 'TypeScript',
  webpack: 'Webpack',
  jquery: 'jQuery',
  bootstrap: 'Bootstrap',
  mongoose: 'MongoDB',
  mongodb: 'MongoDB',
  sass: 'Sass',
  jest: 'Jest',
  three: 'Three.js',
  electron: 'Electron',
  firebase: 'Firebase',
};

const PIP_MAP = {
  flask: 'Flask',
  django: 'Django',
  fastapi: 'FastAPI',
  numpy: 'NumPy',
  pandas: 'pandas',
  tensorflow: 'TensorFlow',
  torch: 'PyTorch',
  'scikit-learn': 'scikit-learn',
  'opencv-python': 'OpenCV',
  streamlit: 'Streamlit',
  matplotlib: 'Matplotlib',
  selenium: 'Selenium',
};

const FILE_MAP = {
  packageJson: 'Node.js',
  pomXml: 'Maven',
  buildGradle: 'Gradle',
  cargo: 'Cargo',
  goMod: 'Go Modules',
  composer: 'Composer',
  dockerfile: 'Docker',
  tsconfig: 'TypeScript',
  pubspec: 'Flutter',
};

function parsePackageJson(textValue) {
  try {
    const pkg = JSON.parse(textValue);
    return Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) });
  } catch {
    return [];
  }
}

function parseRequirements(textValue) {
  return String(textValue || '')
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('-'))
    .map((line) => line.split(/[=<>~!\s\[;#]/)[0]);
}

// Only technologies that are really present in your public repositories.
function detect(repos) {
  const map = new Map();
  const add = (label, kind, repo) => {
    if (!map.has(label)) map.set(label, { label, kind, repos: new Set() });
    map.get(label).repos.add(repo.name);
  };

  for (const repo of repos) {
    for (const l of repo.languages) {
      if (l.size > 0 && l.name !== 'Dockerfile') add(l.name, 'language', repo);
    }
    for (const [key, label] of Object.entries(FILE_MAP)) {
      if (repo.files[key]) add(label, 'tool', repo);
    }
    for (const dep of parsePackageJson(repo.packageJsonText)) {
      if (NPM_MAP[dep]) add(NPM_MAP[dep], 'tool', repo);
    }
    for (const dep of parseRequirements(repo.requirementsText)) {
      if (PIP_MAP[dep]) add(PIP_MAP[dep], 'tool', repo);
    }
  }

  return [...map.values()]
    .sort((a, b) => b.repos.size - a.repos.size || a.label.localeCompare(b.label))
    .slice(0, MAX_CHIPS);
}

async function render(ctx, theme) {
  const { repos, profile } = ctx;
  const found = detect(repos);
  let body = '';

  body += text(PAD, 44, 'TECH STACK', { size: 13, mono: true, fill: theme.emerald, spacing: 4, t: 0.02 });
  body += text(
    W - PAD,
    44,
    repos.length ? `detected from ${repos.length} public repositories` : 'no public repositories yet',
    { size: 12, mono: true, fill: theme.muted, anchor: 'end', t: 0.04 }
  );

  let height;
  if (!found.length) {
    body += text(PAD, 108, 'Nothing detected yet.', { size: 20, weight: 700, fill: theme.text, t: 0.2 });
    body += text(
      PAD,
      138,
      'Publish an original repository (not a fork) and the languages and tools in it will appear here.',
      { size: 14, fill: theme.muted, t: 0.3 }
    );
    height = 188;
  } else {
    let x = PAD;
    let y = TOP;
    found.forEach((chip, i) => {
      const w = Math.ceil(chip.label.length * 8.2 + 46);
      if (x + w > W - PAD) {
        x = PAD;
        y += CHIP_H + ROW_GAP;
      }
      const t = 0.1 + (i / found.length) * 0.6;
      const dot = chip.kind === 'language' ? theme.lime : theme.emerald;
      body += staticRect(x, y, w, CHIP_H, theme.panelAlt, { rx: 8, stroke: theme.border });
      body += pixel(x + 12, y + 12, 8, dot, t, { rx: 1.5 });
      body += text(x + 28, y + 21, chip.label, { size: 13, mono: true, fill: theme.text, t });
      x += w + CHIP_GAP;
    });
    height = y + CHIP_H + 52;
    body += text(PAD, height - 18, 'Languages come from your code. Tools come from package.json, requirements.txt and project files.', {
      size: 11,
      mono: true,
      fill: theme.muted,
      t: 0.9,
    });
  }

  const svg = wrap({
    width: W,
    height,
    theme,
    title: `Technology stack of ${profile.login}`,
    desc: found.length
      ? `Technologies detected in public repositories: ${found.map((c) => c.label).join(', ')}.`
      : 'No technologies detected yet because there are no public original repositories.',
    body,
  });
  return { stack: svg };
}

module.exports = { render };
