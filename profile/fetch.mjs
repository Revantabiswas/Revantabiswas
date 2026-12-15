// Reads public profile data from the GitHub GraphQL API -> profile/data/github.json
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set: skipping fetch. Cards will use sample data.');
  process.exit(0);
}
const cfg = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));

const QUERY = `
query($login: String!, $after: String) {
  user(login: $login) {
    login
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
  }
}`;

async function gql(variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query: QUERY, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json.message ?? res.status));
  return json.data.user;
}

try {
  let after = null, user, stars = 0, repoCount = 0;
  const langs = new Map();
  do {
    user = await gql({ login: cfg.username, after });
    const repos = user.repositories;
    repoCount = repos.totalCount;
    for (const r of repos.nodes) {
      stars += r.stargazerCount;
      for (const e of r.languages.edges) langs.set(e.node.name, (langs.get(e.node.name) ?? 0) + e.size);
    }
    after = repos.pageInfo.hasNextPage ? repos.pageInfo.endCursor : null;
  } while (after);

  const cc = user.contributionsCollection;
  const days = cc.contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));
  const out = {
    login: user.login,
    fetchedAt: new Date().toISOString(),
    sample: false,
    calendar: { total: cc.contributionCalendar.totalContributions, days },
    commits: cc.totalCommitContributions,
    prs: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions,
    totalPullRequests: user.pullRequests.totalCount,
    totalIssues: user.issues.totalCount,
    stars,
    repos: repoCount,
    followers: user.followers.totalCount,
    languages: [...langs].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size),
  };
  await mkdir(join(here, 'data'), { recursive: true });
  await writeFile(join(here, 'data', 'github.json'), JSON.stringify(out, null, 2));
  console.log(`Saved profile/data/github.json (${days.length} days, ${out.repos} repos, ${out.stars} stars).`);
} catch (err) {
  console.error('Fetch failed:', err.message);
  process.exit(1);
}
