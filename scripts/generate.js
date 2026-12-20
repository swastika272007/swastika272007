
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { THEMES } = require('./lib/theme');
const { fetchAll } = require('./lib/github');
const { computeStreaks } = require('./lib/streaks');

const ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT, 'assets');
const README_PATH = path.join(ROOT, 'README.md');
const GENERATORS_DIR = path.join(__dirname, 'generators');

// Each of these lives in scripts/generators/<name>.js and is added in later stages.
const GENERATORS = [
  'header',
  'avatar',
  'about',
  'stack',
  'stats',
  'languages',
  'streak',
  'repos',
  'contact',
];

function readConfig() {
  const e = process.env;
  return {
    user: e.PROFILE_USER || 'swastika272007',
    name: e.PROFILE_NAME || 'Swastika Das',
    role: e.PROFILE_ROLE || 'Student / Aspiring Web Developer',
    instagramUrl: e.INSTAGRAM_URL || 'https://www.instagram.com/__my_self_swastik____/',
    instagramHandle: e.INSTAGRAM_HANDLE || '__my_self_swastik____',
    email: e.CONTACT_EMAIL || 'dswastika073@gmail.com',
  };
}

function writeIfChanged(file, content) {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return true;
}

function loadGenerator(name) {
  const file = path.join(GENERATORS_DIR, `${name}.js`);
  if (!fs.existsSync(file)) return null;
  return require(file);
}

// A readable copy of the real numbers, so you can check them in assets/data.json.
function publicSnapshot(ctx) {
  return {
    user: ctx.cfg.user,
    profile: {
      login: ctx.profile.login,
      name: ctx.profile.name,
      bio: ctx.profile.bio,
      location: ctx.profile.location,
      createdAt: ctx.profile.createdAt,
    },
    stats: ctx.stats,
    streaks: ctx.streaks,
    languages: ctx.languages.slice(0, 15).map((l) => ({
      name: l.name,
      bytes: l.size,
      percent: Number(l.percent.toFixed(2)),
    })),
    repositories: ctx.repos.map((r) => ({
      name: r.name,
      stars: r.stars,
      updatedAt: r.updatedAt,
      primaryLanguage: r.primaryLanguage ? r.primaryLanguage.name : null,
    })),
    notes: {
      privateContributionsNotShown: ctx.privateHidden,
      scope: 'Public data, forks and the profile README repository excluded.',
    },
  };
}

async function main() {
  const cfg = readConfig();
  console.log(`Fetching GitHub data for ${cfg.user} ...`);
  const data = await fetchAll(cfg.user);
  const streaks = computeStreaks(data.days);
  const ctx = { cfg, ...data, streaks };

  console.log(
    `Found ${ctx.repos.length} eligible repositories, ${ctx.stats.commits} commits, ` +
      `longest streak ${streaks.longest.length} days.`
  );

  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  writeIfChanged(
    path.join(ASSETS_DIR, 'data.json'),
    JSON.stringify(publicSnapshot(ctx), null, 2) + '\n'
  );

  let readme = fs.existsSync(README_PATH) ? fs.readFileSync(README_PATH, 'utf8') : '';
  const failures = [];

  for (const name of GENERATORS) {
    const generator = loadGenerator(name);
    if (!generator) {
      console.log(`Skipping ${name}: scripts/generators/${name}.js has not been created yet.`);
      continue;
    }
    try {
      for (const theme of Object.values(THEMES)) {
        const files = await generator.render(ctx, theme);
        for (const [base, svg] of Object.entries(files)) {
          writeIfChanged(path.join(ASSETS_DIR, `${base}-${theme.name}.svg`), svg);
        }
      }
      if (typeof generator.updateReadme === 'function') {
        readme = generator.updateReadme(ctx, readme);
      }
      console.log(`Generated ${name}.`);
    } catch (err) {
      failures.push(name);
      console.error(`Failed to generate ${name}:`, err);
    }
  }

  if (readme) writeIfChanged(README_PATH, readme);

  if (failures.length) {
    throw new Error(`These generators failed: ${failures.join(', ')}`);
  }
  console.log('Done.');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
