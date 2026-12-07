export function slugify(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getNewsRouteSlug(article, language = 'en') {
  const savedSlug = article.savedSlug ?? article.slug ?? '';
  const titleSlug = slugify(article.title);
  return language === 'sq' || savedSlug.startsWith('video-')
    ? titleSlug || savedSlug
    : savedSlug || titleSlug;
}
