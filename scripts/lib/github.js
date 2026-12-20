'use strict';

const API_URL = 'https://api.github.com/graphql';

// Files used to detect real technologies in your repositories.
const MANIFESTS = {
  packageJson: 'package.json',
  requirements: 'requirements.txt',
  pomXml: 'pom.xml',
  buildGradle: 'build.gradle',
  cargo: 'Cargo.toml',
  goMod: 'go.mod',
  composer: 'composer.json',
  dockerfile: 'Dockerfile',
  tsconfig: 'tsconfig.json',
  indexHtml: 'index.html',
  pubspec: 'pubspec.yaml',
};
const TEXT_MANIFESTS = new Set(['packageJson', 'requirements']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getToken() {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error('No GitHub token found. Set GH_TOKEN (the workflow does this automatically).');
  }
  return token;
}

async function graphql(query, variables = {}, attempt = 1) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${getToken()}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-readme-generator',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    if (attempt < 4 && res.status >= 500) {
      await sleep(1500 * attempt);
      return graphql(query, variables, attempt + 1);
    }
    const body = (await res.text()).slice(0, 300);
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${body}`);
  }

  const json = await res.json();
  if (json.errors && json.errors.length) {
    if (json.errors.some((e) => e.type === 'NOT_FOUND')) {
      throw new Error(`GitHub user "${variables.login}" was not found.`);
    }
    throw new Error('GitHub GraphQL error: ' + json.errors.map((e) => e.message).join('; '));
  }
  return json.data;
}

async function fetchProfile(login) {
  const data = await graphql(
    `query($login: String!) {
      user(login: $login) {
        login name bio avatarUrl(size: 460) url location company websiteUrl createdAt
        followers { totalCount }
        following { totalCount }
        pullRequests { totalCount }
        issues { totalCount }
      }
    }`,
    { login }
  );
  const u = data.user;
  if (!u) throw new Error(`GitHub user "${login}" was not found.`);
  return {
    login: u.login,
    name: u.name || '',
    bio: u.bio || '',
    avatarUrl: u.avatarUrl,
    url: u.url,
    location: u.location || '',
    company: u.company || '',
    website: u.websiteUrl || '',
    createdAt: u.createdAt,
    followers: u.followers.totalCount,
    following: u.following.totalCount,
    pullRequests: u.pullRequests.totalCount,
    issues: u.issues.totalCount,
  };
}

function manifestFragment() {
  return Object.entries(MANIFESTS)
    .map(([key, file]) => {
      const fields = TEXT_MANIFESTS.has(key) ? 'text byteSize' : 'byteSize';
      return `${key}: object(expression: "HEAD:${file}") { ... on Blob { ${fields} } }`;
    })
    .join('\n');
}

function normalizeRepo(n) {
  const files = {};
  for (const key of Object.keys(MANIFESTS)) files[key] = Boolean(n[key]);
  return {
    name: n.name,
    description: n.description || '',
    url: n.url,
    homepage: n.homepageUrl || '',
    stars: n.stargazerCount,
    forks: n.forkCount,
    archived: n.isArchived,
    isFork: n.isFork,
    isPrivate: n.isPrivate,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
    pushedAt: n.pushedAt,
    primaryLanguage: n.primaryLanguage
      ? { name: n.primaryLanguage.name, color: n.primaryLanguage.color }
      : null,
    languages: ((n.languages && n.languages.edges) || []).map((e) => ({
      name: e.node.name,
      color: e.node.color,
      size: e.size,
    })),
    topics: ((n.repositoryTopics && n.repositoryTopics.nodes) || []).map((t) => t.topic.name),
    files,
    packageJsonText: (n.packageJson && n.packageJson.text) || '',
    requirementsText: (n.requirements && n.requirements.text) || '',
  };
}

// All public repositories you own, newest update first. Forks are excluded by the query.
async function fetchRepos(login) {
  const query = `query($login: String!, $cursor: String) {
    user(login: $login) {
      repositories(first: 50, after: $cursor, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, orderBy: {field: UPDATED_AT, direction: DESC}) {
        pageInfo { hasNextPage endCursor }
        nodes {
          name description url homepageUrl stargazerCount forkCount
          isArchived isFork isPrivate createdAt updatedAt pushedAt
          primaryLanguage { name color }
          languages(first: 15, orderBy: {field: SIZE, direction: DESC}) {
            edges { size node { name color } }
          }
          repositoryTopics(first: 10) { nodes { topic { name } } }
          ${manifestFragment()}
        }
      }
    }
  }`;

  const repos = [];
  let cursor = null;
  for (let page = 0; page < 20; page++) {
    const data = await graphql(query, { login, cursor });
    const conn = data.user.repositories;
    for (const n of conn.nodes) repos.push(normalizeRepo(n));
    if (!conn.pageInfo.hasNextPage) break;
    cursor = conn.pageInfo.endCursor;
  }
  return repos;
}

// Contribution data, one request per calendar year since the account was created.
async function fetchContributions(login, createdAt) {
  const created = new Date(createdAt);
  const now = new Date();
  const days = [];
  const totals = { commits: 0, pullRequests: 0, issues: 0, reviews: 0, restricted: 0 };

  const query = `query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        restrictedContributionsCount
        contributionCalendar {
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }`;

  for (let year = created.getUTCFullYear(); year <= now.getUTCFullYear(); year++) {
    const from =
      year === created.getUTCFullYear() ? created.toISOString() : `${year}-01-01T00:00:00.000Z`;
    const to = year === now.getUTCFullYear() ? now.toISOString() : `${year}-12-31T23:59:59.000Z`;
    const data = await graphql(query, { login, from, to });
    const c = data.user.contributionsCollection;
    totals.commits += c.totalCommitContributions;
    totals.pullRequests += c.totalPullRequestContributions;
    totals.issues += c.totalIssueContributions;
    totals.reviews += c.totalPullRequestReviewContributions;
    totals.restricted += c.restrictedContributionsCount;
    for (const week of c.contributionCalendar.weeks) {
      for (const d of week.contributionDays) {
        days.push({ date: d.date, count: d.contributionCount });
      }
    }
  }
  return { days, totals };
}

// Adds up language bytes over the given repositories.
function aggregateLanguages(repos) {
  const map = new Map();
  for (const repo of repos) {
    for (const l of repo.languages) {
      const entry = map.get(l.name) || { name: l.name, color: l.color, size: 0 };
      entry.size += l.size;
      if (!entry.color && l.color) entry.color = l.color;
      map.set(l.name, entry);
    }
  }
  const list = [...map.values()].sort((a, b) => b.size - a.size);
  const total = list.reduce((sum, l) => sum + l.size, 0);
  return {
    languages: list.map((l) => ({ ...l, percent: total ? (l.size / total) * 100 : 0 })),
    languageTotal: total,
  };
}

// Collects everything the SVG generators need.
async function fetchAll(login) {
  const profile = await fetchProfile(login);
  const allRepos = await fetchRepos(login);
  const { days, totals } = await fetchContributions(login, profile.createdAt);

  // Used by every card: public, not a fork, and not the profile README repository.
  const repos = allRepos.filter(
    (r) => !r.isFork && !r.isPrivate && r.name.toLowerCase() !== login.toLowerCase()
  );

  const { languages, languageTotal } = aggregateLanguages(repos);

  const stats = {
    commits: totals.commits,
    pullRequests: profile.pullRequests,
    issues: profile.issues,
    reviews: totals.reviews,
    stars: repos.reduce((sum, r) => sum + r.stars, 0),
    followers: profile.followers,
    following: profile.following,
    repositories: repos.length,
  };

  return {
    profile,
    repos,
    languages,
    languageTotal,
    stats,
    days,
    privateHidden: totals.restricted,
  };
}

module.exports = { graphql, fetchAll, MANIFESTS };
