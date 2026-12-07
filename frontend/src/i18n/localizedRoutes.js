const albanianRoutes = [
  ['/poetry/video', '/poezi/video'],
  ['/poetry-house', '/shtepia-e-poezise'],
  ['/testimonials', '/vleresime'],
  ['/gallery', '/galeria'],
  ['/awards', '/cmimet'],
  ['/poetry', '/poezi'],
  ['/books', '/librat'],
  ['/about', '/rreth'],
  ['/news', '/lajme'],
];

export const publicPagePaths = ['/', ...albanianRoutes.map(([english]) => english)];

function replaceRoutePrefix(pathname, routes, targetIndex) {
  const match = routes.find(([english, albanian]) => {
    const source = targetIndex === 1 ? english : albanian;
    return pathname === source || pathname.startsWith(`${source}/`);
  });
  if (!match) return pathname;
  const source = targetIndex === 1 ? match[0] : match[1];
  return `${match[targetIndex]}${pathname.slice(source.length)}`;
}

export function getLanguageFromPath(pathname) {
  return pathname.match(/^\/(en|sq)(?:\/|$)/)?.[1] ?? null;
}

export function stripLanguagePrefix(pathname) {
  return pathname.replace(/^\/(en|sq)(?=\/|$)/, '').replace(/^\/{2,}/, '/') || '/';
}

export function normalizePublicPath(pathname) {
  return replaceRoutePrefix(stripLanguagePrefix(pathname), albanianRoutes, 0);
}

export function localizePublicPath(destination, language) {
  const suffixStart = destination.search(/[?#]/);
  const pathname = suffixStart === -1 ? destination : destination.slice(0, suffixStart);
  const suffix = suffixStart === -1 ? '' : destination.slice(suffixStart);
  const normalized = normalizePublicPath(pathname);
  const translated = language === 'sq' ? replaceRoutePrefix(normalized, albanianRoutes, 1) : normalized;
  return language === 'en' ? `/en${translated === '/' ? '' : translated}${suffix}` : `${translated}${suffix}`;
}
