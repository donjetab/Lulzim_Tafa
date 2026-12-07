const navItems = [
  ['nav.home', '/'],
  ['nav.about', '/about', [
    ['nav.biography', '/about#biography'],
    ['nav.othersAbout', '/about#testimonials'],
    ['nav.gallery', '/gallery'],
  ]],
  ['nav.books', '/books'],
  ['nav.poetry', '/poetry', [
    ['nav.writtenPoetry', '/poetry'],
    ['nav.videoPoetry', '/poetry/video'],
  ]],
  ['nav.poetryHouse', '/poetry-house'],
  ['nav.newsInterviews', '/news'],
  ['nav.gallery', '/gallery'],
  ['nav.awards', '/awards'],
];

const interviewsDestination = '/news?filter=Interview';

const footerNavigation = [
  ['nav.home', '/'],
  ['nav.about', '/about'],
  ['nav.interviews', interviewsDestination],
  ['nav.news', '/news'],
  ['nav.gallery', '/gallery'],
];

const footerWork = [
  ['nav.books', '/books'],
  ['nav.poetry', '/poetry'],
  ['nav.poetryHouse', '/poetry-house'],
  ['nav.awards', '/awards'],
];

export const siteLinkDestinations = [
  ...navItems.flatMap(([labelKey, to, children = []]) => [[labelKey, to], ...children])
    .filter(([, to], index, items) => items.findIndex(([, path]) => path === to) === index),
  ['about.testimonialsTitle', '/testimonials'],
  ['nav.interviews', interviewsDestination],
];

function defaultLinks(items) {
  return items.map(([labelKey, to, children]) => ({
    labelKey,
    to,
    ...(children ? { children: defaultLinks(children) } : {}),
  }));
}

export const siteChromeKeys = { navigation: 'siteNavigation', footer: 'siteFooter' };
export const siteChromeUpdateKey = 'site-chrome-updated';

export function notifySiteChromeUpdated() {
  try {
    window.localStorage.setItem(siteChromeUpdateKey, String(Date.now()));
  } catch {
    // Public tabs can still load the saved settings on their next visit.
  }
}

export function readSiteChrome(value, section, socialLinks = []) {
  const defaults = section === 'navigation'
    ? { logoPath: '', links: defaultLinks(navItems) }
    : { logoPath: '', navigation: defaultLinks(footerNavigation), work: defaultLinks(footerWork), social: socialLinks };

  if (!value) return defaults;
  try {
    const saved = JSON.parse(value);
    if (!saved || typeof saved !== 'object') return defaults;
    const chrome = Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [
      key,
      Array.isArray(fallback)
        ? (Array.isArray(saved[key]) ? saved[key].filter((row) => row && typeof row === 'object') : fallback)
        : (typeof saved[key] === 'string' ? saved[key] : fallback),
    ]));
    return chrome;
  } catch {
    return defaults;
  }
}

export function isInternalSiteLink(to) {
  return typeof to === 'string' && /^\/(?![\/\\])/.test(to);
}

export function isExternalSiteLink(to) {
  if (typeof to !== 'string' || !/^https?:\/\//i.test(to)) return false;
  try {
    return ['http:', 'https:'].includes(new URL(to).protocol);
  } catch {
    return false;
  }
}

export function getSiteLinkLabel(link, language, translate) {
  return link[language === 'sq' ? 'labelSq' : 'labelEn']
    || (link.labelKey ? translate(link.labelKey) : '')
    || link.labelEn || link.labelSq || link.to;
}
