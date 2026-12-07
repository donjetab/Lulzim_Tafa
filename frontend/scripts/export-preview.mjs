import { access, cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contentLanguages, localizedCollections, previewFile, sharedCollections } from '../src/data/previewCollections.js';

const origin = new URL(process.argv[2] || 'http://localhost:5000');
if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password
  || origin.pathname !== '/' || origin.search || origin.hash) {
  throw new Error('Supply an API origin, such as http://localhost:5000.');
}

const frontend = fileURLToPath(new URL('../', import.meta.url));
const destination = join(frontend, 'preview-data');
const temporary = await mkdtemp(join(frontend, '.preview-export-'));
const snapshot = join(temporary, 'content');
const previous = join(temporary, 'previous');

const settingKeys = new Set([
  'aboutPortraitPath', 'heroBackgroundPath', 'heroImagePath', 'quoteParallaxPath',
  'homeFeaturedBookMockupPath1', 'homeFeaturedBookMockupPath2', 'homeFeaturedBookMockupPath3',
  'homeFeaturedBookMockupPath4', 'siteNavigation', 'siteFooter',
]);
const publicTranslationKey = /^(?:logo|subtitle|location|(?:nav|footer|home|about|books|poetry|news|gallery|awards|language)\.[a-z][a-z0-9.]*)$/i;
const sectionKeys = {
  home: ['hero'],
  about: ['intro', 'biography', 'quick-facts'],
  media: ['spotlight-links'],
  poetryHouse: ['hero', 'video', 'gallery', 'news'],
};
const fields = {
  settings: 'key value',
  socialLinks: 'id label url iconPath displayOrder',
  translations: 'key languageCode value',
  books: 'id title slug category year location summary description coverImagePath mockupImagePath isFeatured displayOrder images',
  poems: 'id title slug excerpt body paperImagePath isFeatured displayOrder poemLanguageId languageName',
  poemLanguages: 'id name displayOrder',
  news: 'id slug title category date excerpt body imagePath thumbnailImagePath isExternal externalUrl sourceUrl isFeatured hiddenFromList videoType videoUrl galleryImagesJson relatedSourcesJson',
  awards: 'id slug title description year iconPath certificateImagePath layout isFeatured displayOrder location',
  gallery: 'id imagePath caption isFeatured displayOrder',
  testimonials: 'id quote authorName authorTitle isFeatured displayOrder',
  videoPoetry: 'id slug title type url filename thumbnailImagePath previewFit previewTime isFeatured displayOrder',
};
const sectionFields = 'id pageKey sectionKey displayOrder isActive title subtitle content extraJson';
const uploadPattern = /\/uploads\/[a-z0-9_-]+\/[a-z0-9_.-]+\.(?:avif|gif|heic|jpeg|jpg|m4v|mov|mp4|ogg|ogv|pdf|png|webm|webp)(?![a-z0-9_.-])/gi;
const uploads = new Set();
const counts = [];

function pick(record, keys) {
  return Object.fromEntries(keys.split(' ').filter((key) => Object.hasOwn(record, key)).map((key) => [key, record[key]]));
}

function project(collection, records) {
  return records
    .filter((record) => {
      if (collection === 'settings') return settingKeys.has(record.key);
      if (collection === 'translations') return publicTranslationKey.test(record.key);
      if (collection === 'news') return !record.hiddenFromList;
      if (sectionKeys[collection]) return record.isActive && sectionKeys[collection].includes(record.sectionKey);
      return true;
    })
    .map((record) => {
      const value = pick(record, fields[collection] || sectionFields);
      if (Array.isArray(value.images)) {
        value.images = value.images.map((image) => pick(image, 'id bookId imagePath caption displayOrder isPrimary'));
      }
      return value;
    });
}

async function exportCollection(collection, endpoint, language) {
  const url = new URL('/api/' + endpoint, origin);
  if (language) url.searchParams.set('lang', language);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Could not export ${endpoint} (${response.status}).`);
  const records = await response.json();
  if (!Array.isArray(records)) throw new Error(`Expected an array from ${endpoint}.`);
  const projected = project(collection, records);
  const json = JSON.stringify(projected, null, 2) + '\n';
  for (const path of json.matchAll(uploadPattern)) uploads.add(path[0]);
  const path = join(snapshot, previewFile(collection, language));
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, json);
  counts.push(projected.length);
}

async function copyUpload(path) {
  const http = await fetch(new URL(path, origin), { redirect: 'error', signal: AbortSignal.timeout(60000) });
  if (http.status === 404) return false;
  const type = http.headers.get('content-type') || '';
  if (!http.ok || !/^(image\/|video\/|application\/(?:pdf|octet-stream))/i.test(type)) {
    throw new Error(`Could not export public media ${path} (${http.status}, ${type}).`);
  }
  const file = join(snapshot, ...path.slice(1).split('/'));
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(await http.arrayBuffer()));
  return true;
}

try {
  await Promise.all([
    ...Object.entries(sharedCollections).map(([key, endpoint]) => exportCollection(key, endpoint)),
    ...contentLanguages.flatMap((language) => Object.entries(localizedCollections)
      .map(([key, endpoint]) => exportCollection(key, endpoint, language))),
  ]);
  const paths = [...uploads].sort();
  const missing = [];
  for (let index = 0; index < paths.length; index += 6) {
    await Promise.all(paths.slice(index, index + 6).map(async (path) => {
      if (!await copyUpload(path)) missing.push(path);
    }));
  }

  let hadPrevious = false;
  try {
    await access(destination);
    await cp(destination, previous, { recursive: true });
    hadPrevious = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await rm(destination, { recursive: true, force: true });
    await cp(snapshot, destination, { recursive: true });
  } catch (error) {
    await rm(destination, { recursive: true, force: true });
    if (hadPrevious) await cp(previous, destination, { recursive: true });
    throw error;
  }
  console.log(`Exported ${counts.length} JSON files, ${counts.reduce((total, count) => total + count, 0)} public rows and ${paths.length - missing.length} media files.`);
  if (missing.length) console.warn(`${missing.length} media paths were already missing from the API:\n${missing.join('\n')}`);
} finally {
  await rm(temporary, { recursive: true, force: true });
}
