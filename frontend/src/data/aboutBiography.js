export const biographyChapterIds = ['education', 'beginnings', 'poetry', 'recognition'];
const legacyChapterStarts = [0, 1, 3, 5];

export const biographyCopy = {
  en: {
    title: 'The Life & Work',
    subtitle: 'Literature, scholarship and a lifelong commitment to the written word.',
    index: 'In this biography',
    chapters: ['Education & Public Life', 'Literary Beginnings', 'Poetry Beyond Borders', 'International Recognition'],
  },
  sq: {
    title: 'Jeta dhe vepra',
    subtitle: 'Letërsia, puna akademike dhe përkushtimi i përjetshëm ndaj fjalës së shkruar.',
    index: 'Në këtë biografi',
    chapters: ['Arsimi dhe jeta publike', 'Fillimet letrare', 'Poezia përtej kufijve', 'Vlerësime ndërkombëtare'],
  },
};

export function splitLegacyBiography(paragraphs) {
  if (paragraphs.length <= legacyChapterStarts.at(-1)) return [paragraphs, [], [], []];

  return legacyChapterStarts.map((start, index) => paragraphs.slice(start, legacyChapterStarts[index + 1]));
}

export function readBiographyDetails(extraJson, paragraphs) {
  try {
    const { chapters, header } = JSON.parse(extraJson ?? '{}') ?? {};
    if (!Array.isArray(chapters)) return null;
    const legacy = chapters.length === biographyChapterIds.length && chapters.every(Array.isArray);
    const ids = new Set(chapters.map((chapter) => chapter?.id));
    if (!legacy && (ids.size !== chapters.length || !chapters.every((chapter) =>
      typeof chapter?.id === 'string' && /^[a-z0-9-]+$/.test(chapter.id) && typeof chapter.title === 'string'
    ))) return null;

    const groups = legacy ? chapters : chapters.map((chapter) => chapter.paragraphs);
    if (!groups.every((group) => Array.isArray(group) && group.every((paragraph) => typeof paragraph === 'string'))) return null;

    // The API can fall back to another language independently for each field.
    const chapterParagraphs = groups.flat();
    if (chapterParagraphs.length === paragraphs.length
      && chapterParagraphs.every((paragraph, index) => paragraph === paragraphs[index])) {
      return { chapters, header };
    }
  } catch {
    return null;
  }
  return null;
}

export function getBiographyHeader(language, header, defaultLabel = '') {
  const copy = biographyCopy[language] ?? biographyCopy.en;
  return {
    label: typeof header?.label === 'string' ? header.label : defaultLabel,
    title: typeof header?.title === 'string' && header.title.trim() ? header.title : copy.title,
    subtitle: typeof header?.subtitle === 'string' ? header.subtitle : copy.subtitle,
  };
}

export function getBiographyChapters(paragraphs, savedChapters, language, legacyTitle, includeEmpty = false) {
  let chapters;
  if (savedChapters && !savedChapters.some(Array.isArray)) {
    chapters = savedChapters;
  } else {
    const content = savedChapters ?? splitLegacyBiography(paragraphs);
    const titles = (biographyCopy[language] ?? biographyCopy.en).chapters;
    chapters = biographyChapterIds.map((id, index) => ({ id, title: titles[index], paragraphs: content[index] }));
    if (!savedChapters && paragraphs.length && paragraphs.length <= legacyChapterStarts.at(-1)) {
      chapters[0] = { id: 'life-and-work', title: legacyTitle, paragraphs };
    }
  }

  return includeEmpty ? chapters : chapters.filter((chapter) => chapter.paragraphs.length);
}
