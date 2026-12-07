export const sharedCollections = {
  settings: 'site-settings',
  socialLinks: 'site-settings/social-links',
  poems: 'poems',
  poemLanguages: 'poems/languages',
};

export const localizedCollections = {
  translations: 'site-translations',
  home: 'page-sections/home',
  about: 'page-sections/about',
  media: 'page-sections/media',
  poetryHouse: 'page-sections/poetry-house',
  books: 'books',
  news: 'news',
  awards: 'awards',
  gallery: 'gallery',
  testimonials: 'testimonials',
  videoPoetry: 'video-poetry',
};

export const contentLanguages = ['en', 'sq'];

export function previewFile(collection, language = 'shared') {
  return `${language}/${collection}.json`;
}
