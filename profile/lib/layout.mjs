import * as cards from './cards.mjs';

/**
 * README layout. Each row is a list of cards drawn side by side.
 * `width` is the README image width, `link` picks a URL from config.
 */
export function layout(cfg) {
  const rows = [
    [{ id: 'header', build: cards.header, width: '100%', alt: `${cfg.shortName}: ${cfg.role}, ${cfg.location}` }],
    [{ id: 'about', build: cards.about, width: '100%', alt: 'About me as a git log graph' }],
    [{ id: 'stack', build: cards.stack, width: '100%', alt: 'Tech stack tiles' }],
    [
      { id: 'stats', build: cards.stats, width: '49%', alt: 'GitHub activity towers: commits, pull requests, issues, stars and repositories' },
      { id: 'languages', build: cards.languages, width: '49%', alt: 'Top languages as a 10 by 10 grid' },
    ],
    [{ id: 'streak', build: cards.streak, width: '100%', alt: 'Contribution graph with total contributions, current streak and longest streak' }],
    [{ id: 'projects', build: cards.projectsHeading, width: '100%', alt: 'Projects' }],
  ];
  for (let i = 0; i < cfg.projects.length; i += 2) {
    rows.push([i, i + 1].filter((k) => cfg.projects[k]).map((k) => ({
      id: `project-${k + 1}`, build: (ctx) => cards.project({ ...ctx, index: k }), width: '49%',
      alt: `${cfg.projects[k].name}: ${cfg.projects[k].description}`, href: cfg.projects[k].url,
    })));
  }
  rows.push(cfg.links.map((l, k) => ({
    id: `link-${k + 1}`, build: (ctx) => cards.link({ ...ctx, index: k }), width: '23%', alt: `${l.label}`, href: l.url,
  })));
  rows.push([{ id: 'footer', build: cards.footer, width: '100%', alt: 'git push origin main: Everything up-to-date' }]);
  return rows;
}
