import { contentLanguages, localizedCollections, previewFile, sharedCollections } from './previewCollections.js';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL
  || (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:5000` : '')).replace(/\/+$/, '');

export const isPreview = import.meta.env.VITE_CONTENT_MODE === 'preview';
const previewBase = `${import.meta.env.BASE_URL}preview-data/`;
const pendingRequests = new Map();
const previewFiles = new Map();

async function readJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Content request failed (${response.status}): ${url}`);
  return response.json();
}

function readPreviewCollection(collection, language) {
  const file = previewFile(collection, language);
  if (!previewFiles.has(file)) {
    previewFiles.set(file, readJson(previewBase + file).catch((error) => {
      previewFiles.delete(file);
      throw error;
    }));
  }
  return previewFiles.get(file);
}

async function readPreviewRequest(path) {
  const { pathname, searchParams } = new URL(path, window.location.origin);
  const endpoint = pathname.replace(/^\/api\//, '');
  const language = searchParams.get('lang');

  const shared = Object.keys(sharedCollections).find((key) => sharedCollections[key] === endpoint);
  if (shared) {
    const records = await readPreviewCollection(shared);
    const poemLanguage = searchParams.get('language');
    return shared === 'poems' && poemLanguage ? records.filter(({ languageName }) => languageName === poemLanguage) : records;
  }

  const localized = Object.keys(localizedCollections).find((key) => localizedCollections[key] === endpoint);
  if (localized === 'translations' && !language) {
    return (await Promise.all(contentLanguages.map((code) => readPreviewCollection(localized, code)))).flat();
  }
  const code = contentLanguages.includes(language) ? language : 'en';
  if (localized) return readPreviewCollection(localized, code);

  const [collection, identifier, extraSegment] = endpoint.split('/');
  if (identifier && !extraSegment && ['books', 'poems', 'news', 'awards', 'video-poetry'].includes(collection)) {
    const key = collection === 'video-poetry' ? 'videoPoetry' : collection;
    const records = await readPreviewCollection(key, key === 'poems' ? 'shared' : code);
    const idOrSlug = decodeURIComponent(identifier);
    const record = records.find(({ id, slug }) => slug === idOrSlug || String(id) === idOrSlug);
    if (record) return record;
  }

  throw new Error(`Public preview content is unavailable for ${pathname}`);
}

export function requestContent(path) {
  if (pendingRequests.has(path)) return pendingRequests.get(path);
  const request = (isPreview
    ? readPreviewRequest(path)
    : readJson(`${API_BASE}${path}`, { cache: 'no-store' }))
    .finally(() => pendingRequests.delete(path));
  pendingRequests.set(path, request);
  return request;
}

export function resolveUploadUrl(path) {
  return isPreview ? previewBase + path.slice(1) : API_BASE + path;
}
