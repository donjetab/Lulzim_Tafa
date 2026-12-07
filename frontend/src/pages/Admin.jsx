import { API_BASE } from '../data/cmsTransport.js';
import { notifyBooksUpdated } from '../data/api.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { languageOptions, translationGroups } from '../i18n/LanguageContext.jsx';
import { localizePublicPath } from '../i18n/localizedRoutes.js';
import aboutPortraitImage from '../assets/gallery/about1.jpg';
import siteLogo from '../assets/logo/logo-landscape-white_gold.png';
import AdminSiteLinks from '../components/AdminSiteLinks.jsx';
import { AwardEmblem, awardEmblemOptions, getFeaturedAwards, getSelectedAwardEmblem } from '../components/AwardCard.jsx';
import HomeQuote from '../components/HomeQuote.jsx';
import { isExternalSiteLink, isInternalSiteLink, notifySiteChromeUpdated, readSiteChrome, siteChromeKeys } from '../data/siteChrome.js';
import { getBiographyChapters, getBiographyHeader, readBiographyDetails } from '../data/aboutBiography.js';
import '../styles/admin-workspace.css';

const APP_BASE = import.meta.env.BASE_URL || '/';

const homepageDefaults = {
  logo: '',
  subtitle: '',
  heroTitle: '',
  heroText: '',
  location: '',
  heroImagePath: '',
  heroBackgroundPath: '',
  quoteParallaxPath: '/assets/decorative/parallax.png',
  homeFeaturedBookMockupPath1: '/assets/mockups/hp-antologji-personale.png',
  homeFeaturedBookMockupPath2: '/assets/mockups/hp-ekspozite-me-enderra.png',
  homeFeaturedBookMockupPath3: '/assets/mockups/hp-rivali-adamit.png',
  homeFeaturedBookMockupPath4: '/assets/mockups/hp-flirt.png',
};

const homepageFields = [
  ['logo', 'Main name shown in hero'],
  ['subtitle', 'Short line under the name'],
  ['heroTitle', 'Homepage main headline', 'textarea'],
  ['heroText', 'Homepage intro paragraph', 'textarea'],
  ['location', 'Location text'],
  ['heroImagePath', 'Homepage portrait image'],
  ['heroBackgroundPath', 'Homepage background image'],
  ['quoteParallaxPath', 'Quote parallax image'],
  ['homeFeaturedBookMockupPath1', 'Homepage book mockup 1'],
  ['homeFeaturedBookMockupPath2', 'Homepage book mockup 2'],
  ['homeFeaturedBookMockupPath3', 'Homepage book mockup 3'],
  ['homeFeaturedBookMockupPath4', 'Homepage book mockup 4'],
];

const homepageFieldLabels = Object.fromEntries(homepageFields.map(([key, label]) => [key, label]));
const homepageFieldTypes = Object.fromEntries(homepageFields.map(([key, , type = 'text']) => [key, type]));

const localizedSiteSettingKeys = new Set([
  'logo',
  'subtitle',
  'heroTitle',
  'heroText',
  'location',
  'biography',
  'aboutIntroParagraphs',
  'quickFacts',
]);

const globalSiteSettingKeys = new Set([
  'heroImagePath',
  'heroBackgroundPath',
  'quoteParallaxPath',
  'homeFeaturedBookMockupPath1',
  'homeFeaturedBookMockupPath2',
  'homeFeaturedBookMockupPath3',
  'homeFeaturedBookMockupPath4',
  'aboutPortraitPath',
  'mediaSpotlightLinks',
]);

function languageSettingKey(key, language) {
  return localizedSiteSettingKeys.has(key) ? `${key}.${language}` : key;
}

function translationRecordKey(key, language) {
  return `translation.${language}.${key}`;
}

function getSettingRecord(records, key, language) {
  return records.get(languageSettingKey(key, language));
}

function getSettingValue(records, key, fallback, language) {
  return getSettingRecord(records, key, language)?.value ?? fallback;
}

function buildDraftFromSettings(records, defaults, keys, language) {
  return keys.reduce((draft, key) => ({
    ...draft,
    [key]: formatSiteSettingValue(key, getSettingValue(records, key, defaults[key], language)),
  }), { ...defaults });
}

function buildTranslationDraft(records, language) {
  return translationGroups.reduce((draft, group) => {
    group.keys.forEach((key) => {
      const setting = records.get(translationRecordKey(key, language));
      draft[key] = setting?.value ?? '';
    });
    return draft;
  }, {});
}

function addTranslationsToRecords(records, translations, options = {}) {
  (Array.isArray(translations) ? translations : []).forEach((translation) => {
    const language = translation.languageCode?.trim().toLowerCase();
    const existing = records.get(translation.key);
    if (language) {
      records.set(translationRecordKey(translation.key, language), translation);
      if (localizedSiteSettingKeys.has(translation.key)) {
        records.set(languageSettingKey(translation.key, language), translation);
      }
    }
    if (options.force || (translation.value ?? '') || !existing) records.set(translation.key, translation);
  });
}

function setSectionSettingRecord(records, key, language, value) {
  const record = { key, value };
  records.set(key, record);

  if (localizedSiteSettingKeys.has(key)) {
    records.set(languageSettingKey(key, language), {
      key: languageSettingKey(key, language),
      value,
    });
  }
}

const siteSettingDefaults = {
  ...homepageDefaults,
  aboutPortraitPath: '/assets/gallery/about1.jpg',
  biography: '',
  aboutIntroParagraphs: '',
  quickFacts: [],
  mediaSpotlightLinks: [],
};

const siteSettingParagraphKeys = new Set([
  'biography',
  'aboutIntroParagraphs',
]);

const siteSettingStructuredKeys = new Set([
  ...siteSettingParagraphKeys,
  'quickFacts',
  'mediaSpotlightLinks',
]);

const siteSettingGroups = [
  {
    title: 'Introduction',
    translationFields: [
      ['about.eyebrow', 'Introduction label'],
      ['about.title', 'Introduction heading'],
    ],
    fields: [
      ['aboutIntroParagraphs', 'Opening paragraphs', 'json'],
      ['aboutPortraitPath', 'Portrait image path'],
    ],
  },
  {
    title: 'Biography',
    fields: [
      ['biography', 'Biography chapters', 'textarea-large'],
    ],
  },
  {
    title: 'At a Glance',
    isAdvanced: true,
    translationFields: [
      ['about.glanceEyebrow', 'Label above the facts heading'],
      ['about.glanceTitle', 'Facts heading'],
    ],
    fields: [
      ['quickFacts', 'At a Glance facts', 'json'],
    ],
  },
];

const mediaSettingGroups = [
  {
    title: 'Media Spotlight links',
    fields: [
      ['mediaSpotlightLinks', 'News page Media Spotlight list', 'json-large'],
    ],
  },
];

const poetryHouseGroups = [
  {
    title: 'Introduction',
    description: 'Edit the opening text and the button that jumps to the video.',
    fields: [
      ['heroTitle', 'Title'],
      ['heroSubtitle', 'Subtitle'],
      ['heroContent', 'Intro paragraph', 'textarea'],
      ['heroEyebrow', 'Small label above the title'],
      ['heroButtonLabel', 'Hero button text'],
    ],
  },
  {
    title: 'Quick facts',
    description: 'Edit the three facts below the introduction. Location also appears above the title and in the photo caption.',
    fields: [
      ['locationFact', 'Location'],
      ['spaceFact', 'Space (defaults to the introduction subtitle)'],
      ['founderFact', 'Founder'],
    ],
  },
  {
    title: 'Video',
    description: 'Set the video link and edit the text shown with it.',
    fields: [
      ['videoTitle', 'Title'],
      ['videoEyebrow', 'Small label above the title'],
      ['videoContent', 'Description', 'textarea'],
      ['videoUrl', 'Embed video URL', 'text-wide'],
      ['videoReportLinkLabel', 'Link text below the video'],
    ],
  },
  {
    title: 'Gallery',
    description: 'Edit the carousel text, photos, and captions.',
    fields: [
      ['galleryTitle', 'Title'],
      ['galleryEyebrow', 'Small label above the title'],
      ['galleryContent', 'Description', 'textarea'],
      ['galleryImages', 'Gallery images', 'poetryHouseGallery'],
    ],
  },
  {
    title: 'Related news',
    description: 'Edit the news section and add links to coverage from other sites.',
    fields: [
      ['newsTitle', 'Title'],
      ['newsEyebrow', 'Small label above the title'],
      ['newsContent', 'Description', 'textarea'],
      ['newsEmptyText', 'Empty state text'],
      ['externalNews', 'External news cards', 'poetryHouseExternalNews'],
    ],
  },
];

const moduleConfigs = [
  {
    key: 'home',
    label: 'Home Page',
    icon: 'H',
  },
  {
    key: 'page-text',
    label: 'Page Labels',
    icon: 'L',
  },
  {
    key: 'news',
    label: 'News',
    icon: 'N',
    endpoint: '/api/news',
    uploadFolder: 'news',
    empty: {
      slug: '',
      title: '',
      category: 'News',
      date: new Date().toISOString().slice(0, 10),
      excerpt: '',
      body: '',
      imagePath: '',
      thumbnailImagePath: '',
      sourceUrl: '',
      externalUrl: '',
      galleryImagesJson: '[]',
      relatedSourcesJson: '[]',
      isExternal: false,
      isFeatured: false,
      hiddenFromList: false,
      videoType: '',
      videoUrl: '',
    },
    fields: [
      ['slug', 'Slug'],
      ['title', 'Title'],
      ['category', 'Category'],
      ['date', 'Date', 'date'],
      ['excerpt', 'Excerpt', 'textarea'],
      ['imagePath', 'Main image'],
      ['thumbnailImagePath', 'Thumbnail image'],
      ['sourceUrl', 'Source URL'],
      ['externalUrl', 'External URL'],
      ['videoType', 'Video type'],
      ['videoUrl', 'Video URL'],
      ['galleryImagesJson', 'Gallery image JSON', 'textarea'],
      ['relatedSourcesJson', 'Related source JSON', 'textarea'],
      ['body', 'Article body', 'richtext'],
      ['isExternal', 'External article', 'checkbox'],
      ['hiddenFromList', 'Hide duplicate', 'checkbox'],
    ],
  },
  {
    key: 'books',
    label: 'Books',
    icon: 'B',
    endpoint: '/api/books',
    uploadFolder: 'books',
    empty: {
      slug: '',
      title: '',
      category: 'Poetry book',
      year: '',
      location: '',
      summary: '',
      description: '',
      coverImagePath: '',
      mockupImagePath: '',
      isFeatured: false,
      displayOrder: 0,
      images: [],
    },
    fields: [
      ['title', 'Title'],
      ['category', 'Category'],
      ['year', 'Year', 'number'],
      ['location', 'Location'],
      ['summary', 'Summary', 'textarea'],
      ['description', 'Description', 'textarea'],
      ['coverImagePath', 'Cover image'],
      ['mockupImagePath', 'Mockup image'],
    ],
  },
  {
    key: 'poems',
    label: 'Poetry',
    icon: 'P',
    endpoint: '/api/poems',
    uploadFolder: 'poems',
    empty: {
      slug: '',
      title: '',
      excerpt: '',
      body: '',
      paperImagePath: '',
      poemLanguageId: '',
      isFeatured: false,
      displayOrder: 0,
    },
    fields: [
      ['title', 'Title'],
      ['poemLanguageId', 'Language', 'poemLanguage'],
      ['body', 'Poem body', 'textarea'],
    ],
  },
  {
    key: 'video-poetry',
    label: 'Video Poetry',
    icon: 'V',
    endpoint: '/api/video-poetry',
    uploadFolder: 'videos',
    empty: {
      slug: '',
      title: '',
      type: 'youtube',
      url: '',
      filename: '',
      thumbnailImagePath: '',
      previewFit: '',
      previewTime: '',
      isFeatured: false,
      displayOrder: 0,
    },
    fields: [
      ['title', 'Title'],
      ['type', 'Type', 'videoPoetryType'],
      ['url', 'YouTube link', 'videoPoetryUrl'],
      ['url', 'Local video', 'videoPoetryUpload'],
    ],
  },
  {
    key: 'awards',
    label: 'Awards',
    icon: 'A',
    endpoint: '/api/awards',
    uploadFolder: 'awards',
    empty: {
      slug: '',
      title: '',
      description: '',
      year: '',
      location: '',
      iconPath: '',
      certificateImagePath: '',
      isFeatured: false,
      displayOrder: 0,
    },
    fields: [
      ['title', 'Title'],
      ['description', 'Description', 'textarea'],
      ['year', 'Year', 'number'],
      ['location', 'Location'],
      ['iconPath', 'Icon', 'awardIcon'],
      ['certificateImagePath', 'Certificate image'],
      ['isFeatured', 'Featured (up to three awards)', 'checkbox'],
    ],
  },
  {
    key: 'gallery',
    label: 'Gallery',
    icon: 'G',
    endpoint: '/api/gallery',
    uploadFolder: 'gallery',
    empty: { imagePath: '', caption: '', isFeatured: false, displayOrder: 0 },
    fields: [
      ['imagePath', 'Image'],
      ['caption', 'Caption'],
    ],
  },
  {
    key: 'testimonials',
    label: 'Testimonials',
    icon: 'T',
    endpoint: '/api/testimonials',
    uploadFolder: 'testimonials',
    empty: { quote: '', authorName: '', authorTitle: '', isFeatured: false, displayOrder: 0 },
    fields: [
      ['quote', 'Quote', 'textarea'],
      ['authorName', 'Author'],
      ['authorTitle', 'Country'],
    ],
  },
  {
    key: 'settings',
    label: 'About & Site Info',
    icon: 'S',
    endpoint: '/api/site-settings',
    uploadFolder: 'settings',
    empty: { key: '', value: '' },
    fields: [
      ['key', 'Key'],
      ['value', 'Value', 'textarea'],
    ],
  },
  {
    key: 'media-links',
    label: 'Media Links',
    icon: 'M',
  },
  {
    key: 'poetry-house',
    label: 'Poetry House',
    icon: 'P',
  },
  {
    key: 'edit-user',
    label: 'Edit User',
    icon: 'U',
  },
  { key: 'navigation', label: 'Navigation', icon: '↗' },
  { key: 'footer', label: 'Footer', icon: '≡' },
];

const moduleIcons = {
  'home': 'M3 10 12 3l9 7v10H5V10',
  'settings': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-2a8 8 0 0 1 16 0v2',
  'poetry-house': 'M12 5v15M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3z',
  'navigation': 'M4 6h16M4 12h16M4 18h16',
  'footer': 'M3 4h18v16H3zM3 15h18',
  'page-text': 'M3 4h9l9 9-8 8-10-10zM7 8h.1',
  'books': 'M12 5v15M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3z',
  'poems': 'M5 3h10l4 4v14H5zM8 12h8M8 16h8',
  'video-poetry': 'M3 5h13v14H3zM16 9l5-3v12l-5-3',
  'news': 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
  'media-links': 'M10 7l3-3a5 5 0 0 1 7 7l-3 3M14 17l-3 3a5 5 0 0 1-7-7l3-3M8 16l8-8',
  'awards': 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12M8 14l-2 7 6-3 6 3-2-7',
  'gallery': 'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h.1',
  'testimonials': 'M4 7h6v7H4zM14 7h6v7h-6zM7 14l-3 5M17 14l-3 5',
};

const moduleNavGroups = [
  {
    title: 'Website',
    moduleKeys: ['home', 'settings', 'poetry-house', 'navigation', 'footer', 'page-text'],
  },
  {
    title: 'Collections',
    moduleKeys: ['books', 'poems', 'video-poetry', 'news', 'media-links', 'awards', 'gallery', 'testimonials'],
  },
];

const moduleDescriptions = {
  home: 'Edit the homepage name, subtitle, intro, and portrait.',
  'page-text': 'Edit section titles, buttons, search labels, and empty states.',
  navigation: 'Edit the header logo, main menu, and dropdown links in both languages.',
  footer: 'Edit the footer logo, link columns, social links, and text.',
  settings: 'Edit the biography, quick facts, and portrait.',
  'media-links': 'Edit the Media Spotlight links shown on the News page.',
  'poetry-house': 'Edit the Poetry House page hero, video, gallery, and related external reports.',
  news: 'Manage news and interview articles. Switch to ALB to translate existing article text.',
  books: 'Manage book records. Switch to ALB to translate book titles and descriptions.',
  poems: 'Manage written poems. Switch to ALB to translate poem title, excerpt, and body.',
  'video-poetry': 'Manage video poetry items. Switch to ALB to translate video titles.',
  awards: 'Manage awards. Switch to ALB to translate award title, description, and location.',
  gallery: 'Manage gallery images and captions. Switch to ALB to translate captions.',
  testimonials: 'Manage testimonials. Switch to ALB to translate quotes and author details.',
  'edit-user': 'Update the admin name, login username, and password requirements.',
};

const modulesWithoutAdminLanguageSwitch = new Set(['poems', 'edit-user', 'navigation']);

function getModuleConfig(key) {
  return moduleConfigs.find((config) => config.key === key);
}

function getSiteSettingGroupsForConfig(configKey) {
  return configKey === 'media-links' ? mediaSettingGroups : siteSettingGroups;
}

function getSiteSettingKeysForConfig(configKey) {
  return getSiteSettingGroupsForConfig(configKey)
    .flatMap((group) => group.fields.map(([key]) => key));
}

const translationFieldLabels = {
  'news.searchNewsPlaceholder': 'News & Media Spotlight search placeholder',
  'home.newsText': 'News section description',
  'home.quoteEyebrow': 'Heading above the quote',
  'home.quote': 'Quote text',
  'home.quoteWatermark': 'Background watermark text',
  'nav.home': 'Menu: Home',
  'nav.about': 'Menu: About',
  'nav.biography': 'Submenu: Biography',
  'nav.othersAbout': 'Submenu: Others About LT',
  'nav.books': 'Menu: Books',
  'nav.poetry': 'Menu: Poetry',
  'nav.writtenPoetry': 'Submenu: Written Poetry',
  'nav.videoPoetry': 'Submenu: Video Poetry',
  'nav.poetryHouse': 'Menu: Poetry House',
  'nav.newsInterviews': 'Menu: News & Interviews',
  'nav.interviews': 'Footer/Menu: Interviews',
  'nav.news': 'Footer/Menu: News',
  'nav.gallery': 'Menu: Gallery',
  'nav.awards': 'Menu: Awards',
  'gallery.eyebrow': 'Small heading above the gallery title',
  'gallery.title': 'Gallery page title',
  'gallery.text': 'Gallery page subtitle',
  'awards.eyebrow': 'Small heading above the awards title',
  'awards.title': 'Awards page title',
  'awards.intro': 'Description below the Awards page title',
  'awards.archiveLabel': 'Label above the archive heading',
  'awards.archiveTitle': 'Archive heading',
  'footer.description': 'Footer: short description',
  'footer.navigation': 'Footer heading: Navigation',
  'footer.work': 'Footer heading: Work',
  'footer.stayInTouch': 'Footer heading: Stay in Touch',
  'footer.credit': 'Footer copyright/credit line',
  'language.label': 'Language label',
  'language.switchTo': 'Language switch button label',
};

function getTranslationFieldLabel(key) {
  if (translationFieldLabels[key]) return translationFieldLabels[key];

  const [section, ...parts] = key.split('.');
  const label = parts
    .join(' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  const sectionLabels = {
    home: 'Homepage',
    about: 'About page',
    books: 'Books page',
    poetry: 'Poetry page',
    news: 'News page',
    gallery: 'Gallery page',
    awards: 'Awards page',
  };

  return `${sectionLabels[section] || section}: ${label}`;
}

const translationGroupDetails = {
  Navigation: {
    badge: 'NAV',
    description: 'Main menu, dropdown labels, and footer navigation text.',
  },
  Homepage: {
    badge: 'HOME',
    description: 'Homepage section titles, buttons, intro text, and quote.',
  },
  About: {
    badge: 'ABOUT',
    description: 'About page headings, testimonial intro text, and gallery labels.',
  },
  Books: {
    badge: 'BOOKS',
    description: 'Books page hero, library heading, and book preview labels.',
  },
  Poetry: {
    badge: 'POETRY',
    description: 'Poetry page hero, search controls, tabs, and empty states.',
  },
  News: {
    badge: 'NEWS',
    description: 'News page hero, search controls, filters, and media labels.',
  },
  Gallery: {
    badge: 'GALLERY',
    description: 'Gallery page header title, small heading, and descriptive subtitle.',
  },
  Awards: {
    badge: 'AWARDS',
    description: 'Awards page header title and small heading.',
  },
  Footer: {
    badge: 'FOOT',
    description: 'Footer headings, footer description, credit line, and language labels.',
  },
};

const homepageTranslationKeys = translationGroups.find((group) => group.title === 'Homepage')?.keys ?? [];
const aboutTranslationKeys = (translationGroups.find((group) => group.title === 'About')?.keys ?? [])
  .filter((key) => key !== 'about.lifeTitle');
const aboutSectionTranslationKeys = new Set(
  siteSettingGroups.flatMap((group) => (group.translationFields ?? []).map(([key]) => key)),
);
const editableTranslationGroups = translationGroups.filter((group) => !['About', 'Homepage', 'Navigation', 'Footer'].includes(group.title));
const footerTextKeys = translationGroups.find((group) => group.title === 'Footer').keys.filter((key) => key.startsWith('footer.'));
editableTranslationGroups.push({ title: 'Language switch', keys: ['language.label', 'language.switchTo'] });

const homepageContentSections = [
  {
    title: 'Hero',
    description: 'Edit the text and portrait at the top of the homepage.',
    fields: ['logo', 'subtitle', 'heroText', 'location', 'heroImagePath'],
    translationKeys: ['home.exploreBooks', 'home.readPoetry'],
  },
];

const homepageTextSections = [
  {
    title: 'Books section',
    description: 'Heading, short copy, the books button, and the four homepage mockups.',
    preview: 'books',
    keys: ['home.featuredBooks', 'home.latestBooks', 'home.booksText', 'home.viewAllBooks'],
    fields: [
      'homeFeaturedBookMockupPath1',
      'homeFeaturedBookMockupPath2',
      'homeFeaturedBookMockupPath3',
      'homeFeaturedBookMockupPath4',
    ],
  },
  {
    title: 'Poetry section',
    description: 'Edit the poetry introduction and its button.',
    preview: 'poetry',
    keys: ['home.poetryEyebrow', 'home.poetryTitle', 'home.poetryText', 'home.explorePoetry'],
  },
  {
    title: 'Parallax quote',
    description: 'Edit the quote, its heading, and the background.',
    preview: 'quote',
    keys: ['home.quoteEyebrow', 'home.quote', 'home.quoteWatermark'],
    fields: ['quoteParallaxPath'],
  },
  {
    title: 'News section',
    description: 'Edit the heading, description, and button above and below the news cards.',
    preview: 'news',
    keys: ['home.latestNews', 'home.newsTitle', 'home.newsText', 'home.viewAllNews'],
  },
];

const homepageSections = [...homepageContentSections, ...homepageTextSections];

const homeFeaturedBookSlugs = ['antologji-personale', 'ekspozite-me-enderra', 'rivali-i-adamit', 'flirt'];
const homeBookMockups = [
  '/assets/mockups/hp-antologji-personale.png',
  '/assets/mockups/hp-ekspozite-me-enderra.png',
  '/assets/mockups/hp-rivali-adamit.png',
  '/assets/mockups/hp-flirt.png',
];

const adminContentTranslationFields = {
  books: ['title', 'category', 'location', 'summary', 'description'],
  news: ['title', 'category', 'excerpt', 'body', 'galleryImagesJson', 'relatedSourcesJson'],
  awards: ['title', 'description', 'location'],
  gallery: ['caption'],
  testimonials: ['quote', 'authorName', 'authorTitle'],
  'video-poetry': ['title'],
};

function contentTranslationKey(collection, id, field, language) {
  return `content.${collection}.${id}.${field}.${language}`;
}

function applyAdminContentTranslations(collection, item, records, language) {
  if (language === 'en' || !item?.id) return item;

  const fields = adminContentTranslationFields[collection] ?? [];
  const translatedFields = fields.reduce((nextFields, field) => {
    const translatedRecord = records.get(contentTranslationKey(collection, item.id, field, language));
    return translatedRecord && translatedRecord.value ? { ...nextFields, [field]: translatedRecord.value } : nextFields;
  }, {});

  return Object.keys(translatedFields).length ? { ...item, ...translatedFields } : item;
}

function buildRecordDraft(config, item, translationRecords, language) {
  const draft = normalizeItem(config, item);
  if (config.key === 'books') {
    for (const field of adminContentTranslationFields.books) {
      const record = translationRecords.get(contentTranslationKey('books', item.id, field, language));
      draft[field] = record?.value ?? '';
    }
  }
  return draft;
}

function getPreviewTranslation(draft, key) {
  return draft[key] ?? '';
}

function TranslationGroupPreview({ group, draft, language }) {
  const text = (key) => getPreviewTranslation(draft, key);

  if (group.title === 'Navigation') {
    return (
      <div className="admin-label-preview is-navigation" aria-label="Navigation text preview">
        <strong>Lulzim Tafa</strong>
        <span>{text('nav.home')}</span>
        <span>{text('nav.about')}</span>
        <span>{text('nav.books')}</span>
        <span>{text('nav.poetry')}</span>
        <span>{text('nav.newsInterviews')}</span>
      </div>
    );
  }

  if (group.title === 'Homepage') {
    return (
      <div className="admin-label-preview is-homepage" aria-label="Homepage text preview">
        <p>{text('home.subtitle')}</p>
        <h3>{text('home.poetryTitle')}</h3>
        <div>
          <span>{text('home.exploreBooks')}</span>
          <span>{text('home.readPoetry')}</span>
        </div>
      </div>
    );
  }

  if (group.title === 'Books') {
    return (
      <div className="admin-label-preview is-page-title" aria-label="Books page text preview">
        <p>{text('books.eyebrow')}</p>
        <h3>{text('books.title')}</h3>
        <span>{text('books.libraryTitle')}</span>
      </div>
    );
  }

  if (group.title === 'Poetry') {
    return (
      <div className="admin-label-preview is-page-title" aria-label="Poetry page text preview">
        <p>{text('poetry.eyebrow')}</p>
        <h3>{text('poetry.title')}</h3>
        <span>{text('poetry.searchPlaceholder')}</span>
      </div>
    );
  }

  if (group.title === 'News') {
    return (
      <div className="admin-label-preview is-page-title" aria-label="News page text preview">
        <p>{text('news.eyebrow')}</p>
        <h3>{text('news.title')}</h3>
        <span>{text('news.searchNewsPlaceholder')}</span>
      </div>
    );
  }

  if (group.title === 'Footer') {
    return (
      <div className="admin-label-preview is-footer" aria-label="Footer text preview">
        <strong>{text('footer.navigation')}</strong>
        <span>{text('footer.work')}</span>
        <span>{text('footer.stayInTouch')}</span>
        <small>{text('footer.credit')}</small>
      </div>
    );
  }

  return null;
}

function HomepagePreview({ draft, translationDraft, language }) {
  const text = (key) => getPreviewTranslation(translationDraft, key);
  const backgroundImage = resolveAdminImagePath(draft.heroBackgroundPath);
  const portraitImage = resolveAdminImagePath(draft.heroImagePath);

  return (
    <section className="admin-home-full-preview" aria-label="Homepage preview">
      <div className="admin-home-full-preview-hero" style={backgroundImage ? { backgroundImage: `linear-gradient(90deg, rgba(248, 246, 242, 0.92), rgba(248, 246, 242, 0.58)), url(${backgroundImage})` } : undefined}>
        <div className="admin-home-preview-nav">
          <strong>{draft.logo}</strong>
          <span>{text('nav.home') || 'Home'}</span>
          <span>{text('nav.books') || 'Books'}</span>
          <span>{text('nav.poetry') || 'Poetry'}</span>
          <span>{text('nav.newsInterviews') || 'News'}</span>
        </div>
        <div className="admin-home-preview-hero-grid">
          <div>
            <p>{draft.subtitle}</p>
            <h2>{draft.logo || 'Lulzim Tafa'}</h2>
            <span>{draft.heroText}</span>
            <div className="admin-home-preview-actions">
              <em>{text('home.exploreBooks')}</em>
              <em>{text('home.readPoetry')}</em>
            </div>
          </div>
          {portraitImage ? <img src={portraitImage} alt="" /> : null}
        </div>
      </div>
    </section>
  );
}

function HomepageSectionPreview({ type, draft, translationDraft, language, previewBooks = [] }) {
  const text = (key) => getPreviewTranslation(translationDraft, key);
  const backgroundImage = resolveAdminImagePath(draft.heroBackgroundPath);
  const portraitImage = resolveAdminImagePath(draft.heroImagePath);

  if (type === 'hero') {
    return (
      <div className="admin-home-section-preview is-hero" style={backgroundImage ? { backgroundImage: `linear-gradient(90deg, rgba(248, 246, 242, 0.94), rgba(248, 246, 242, 0.66)), url(${backgroundImage})` } : undefined}>
        <div>
          <p>{draft.subtitle}</p>
          <h3>{draft.logo || 'Lulzim Tafa'}</h3>
          <span>{draft.heroText || text('home.intro')}</span>
          {draft.location ? <small>{draft.location}</small> : null}
        </div>
        {portraitImage ? <img src={portraitImage} alt="" /> : null}
      </div>
    );
  }

  if (type === 'hero-buttons') {
    return (
      <div className="admin-home-section-preview is-buttons">
        <div className="admin-home-preview-actions">
          <em>{text('home.exploreBooks')}</em>
          <em>{text('home.readPoetry')}</em>
        </div>
      </div>
    );
  }

  if (type === 'books') {
    return (
      <div className="admin-home-section-preview is-books-front">
        <article className="admin-home-books-heading">
          <p>{text('home.featuredBooks')}</p>
          <h3>{text('home.latestBooks')}</h3>
          <span>{text('home.booksText')}</span>
        </article>
        {previewBooks.length ? (
          <div className="admin-home-book-front-preview home-book-row" aria-label="Latest books preview">
            {previewBooks.map((book, index) => {
              const image = getHomepagePreviewBookImage(book, draft, index);

              return (
                <div
                  className={`home-book-mockup book-tone-${index + 1} admin-home-book-mockup`}
                  key={book.id || book.slug}
                  style={{ '--home-index': index }}
                >
                  {image ? (
                    <img className="home-book-image" src={image} alt={`${book.title} homepage mockup`} />
                  ) : (
                    <span>{book.title}</span>
                  )}
                </div>
              );
            })}
          </div>
        ) : null}
          <em>{text('home.viewAllBooks')}</em>

      </div>
    );
  }

  if (type === 'poetry') {
    return (
      <div className="admin-home-section-preview is-poetry">
        <article>
          <p>{text('home.poetryEyebrow')}</p>
          <h3>{text('home.poetryTitle')}</h3>
          <span>{text('home.poetryText')}</span>
          <em>{text('home.explorePoetry')}</em>
        </article>
      </div>
    );
  }

  if (type === 'quote') {
    return (
      <HomeQuote
        eyebrow={text('home.quoteEyebrow')}
        watermark={text('home.quoteWatermark')}
        text={text('home.quote')}
        image={draft.quoteParallaxPath !== homepageDefaults.quoteParallaxPath ? resolveAdminImagePath(draft.quoteParallaxPath) : undefined}
        preview
      />
    );
  }

  if (type === 'news') {
    return (
      <div className="admin-home-section-preview is-card-row">
        <article>
          <p>{text('home.latestNews')}</p>
          <h3>{text('home.newsTitle')}</h3>
          <span>{text('home.newsText')}</span>
          <em>{text('home.viewAllNews')}</em>
        </article>
      </div>
    );
  }

  return null;
}

function HomeDraftField({ fieldKey, draft, onChange, onUpload, uploading }) {
  const type = homepageFieldTypes[fieldKey] ?? 'text';
  const label = homepageFieldLabels[fieldKey] ?? fieldKey;
  const isImageField = fieldKey.toLowerCase().includes('image') || fieldKey.toLowerCase().includes('path');

  return (
    <label className={type === 'textarea' ? 'is-wide' : ''}>
      <span>{label}</span>
      {type === 'textarea' ? (
        <textarea value={draft[fieldKey] ?? ''} onChange={(event) => onChange(fieldKey, event.target.value)} rows={5} />
      ) : (
        <input value={draft[fieldKey] ?? ''} onChange={(event) => onChange(fieldKey, event.target.value)} />
      )}
      {isImageField ? (
        <input className="admin-file-input" type="file" accept="image/*" disabled={uploading} onChange={(event) => onUpload(event, fieldKey)} />
      ) : null}
    </label>
  );
}

function HomeTranslationField({ fieldKey, value, onChange }) {
  const isLong = value.length > 80 || fieldKey.includes('Text') || fieldKey.includes('intro') || fieldKey === 'home.quote';

  return (
    <label className={isLong ? 'is-wide' : ''}>
      <span>{getTranslationFieldLabel(fieldKey)}</span>
      {isLong ? (
        <textarea value={value} onChange={(event) => onChange(fieldKey, event.target.value)} rows={3} />
      ) : (
        <input value={value} onChange={(event) => onChange(fieldKey, event.target.value)} />
      )}
    </label>
  );
}

function QuickFactPreviewIcon({ index }) {
  const icons = [
    <path d="M7 3v3M17 3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v12H4V7a2 2 0 0 1 2-2Z" />,
    <path d="m3 9 9-5 9 5-9 5-9-5ZM7 12v4c3 2 7 2 10 0v-4" />,
    <path d="M12 21s7-4.4 7-11a7 7 0 0 0-14 0c0 6.6 7 11 7 11Z" />,
    <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.9 6.6 19.8l1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
  ];

  return (
    <span className="admin-bio-fact-icon">
      <svg aria-hidden="true" viewBox="0 0 24 24">
        {icons[index % icons.length]}
      </svg>
    </span>
  );
}

function BiographyPreview({ draft, translationDraft, language }) {
  const text = (key) => getPreviewTranslation(translationDraft, key);
  const introParagraphs = textToParagraphs(draft.aboutIntroParagraphs);
  const details = getEditedBiographyDetails(draft);
  const header = getBiographyHeader(language, details?.header, `${text('about.eyebrow')} / ${text('nav.biography')}`);
  const chapters = getBiographyChapters(
    textToParagraphs(draft.biography),
    details?.chapters,
    language,
    text('about.lifeTitle') || 'Biography',
  );
  const facts = Array.isArray(draft.quickFacts) ? draft.quickFacts : quickFactsToRows(draft.quickFacts);
  const portraitImage = resolveAdminImagePath(draft.aboutPortraitPath) || aboutPortraitImage;

  return (
    <section className="admin-biography-preview" aria-label="Biography page preview">
      <div className="admin-bio-hero-preview">
        <img src={portraitImage} alt="" />
        <div>
          <p>{text('about.eyebrow') || 'About the Author'}</p>
          <h3>{text('about.title') || 'Biography'}</h3>
          {introParagraphs.map((paragraph) => <span key={paragraph}>{paragraph}</span>)}
        </div>
      </div>
      <div className="admin-bio-main-preview">
        <article>
          {header.label && <p>{header.label}</p>}
          <h3>{header.title}</h3>
          {header.subtitle && <p>{header.subtitle}</p>}
          {chapters.map((chapter) => (
            <section key={chapter.id}>
              <h4>{chapter.title}</h4>
              {chapter.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </section>
          ))}
        </article>
        <aside>
          {text('about.glanceEyebrow') && <p>{text('about.glanceEyebrow')}</p>}
          <h3>{text('about.glanceTitle') || 'At a Glance'}</h3>
          <div className="admin-bio-fact-grid">
            {facts.map((fact, index) => (
              <div className="admin-bio-fact-preview" key={`${fact.label}-${index}`}>
                <QuickFactPreviewIcon index={index} />
                <div>
                  <strong>{fact.label}</strong>
                  <span>{fact.value}</span>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}

const galleryAssetModules = import.meta.glob('../assets/gallery/*', { eager: true, query: '?url', import: 'default' });
const newsAssetModules = import.meta.glob('../assets/news/*', { eager: true, query: '?url', import: 'default' });
const bookAssetModules = import.meta.glob('../assets/books/*', { eager: true, query: '?url', import: 'default' });
const mockupAssetModules = import.meta.glob('../assets/mockups/*', { eager: true, query: '?url', import: 'default' });
const backgroundAssetModules = import.meta.glob('../assets/backgrounds/*', { eager: true, query: '?url', import: 'default' });
const decorativeAssetModules = import.meta.glob('../assets/decorative/*', { eager: true, query: '?url', import: 'default' });
const poetryHouseAssetModules = import.meta.glob('../assets/poetry-house/*', { eager: true, query: '?url', import: 'default' });

const newsEditorTypes = [
  {
    key: 'article',
    label: 'Original article',
    description: 'Written here with its own photos.',
  },
  {
    key: 'article-sources',
    label: 'Article + sources',
    description: 'Written here, with outside coverage attached.',
  },
  {
    key: 'external',
    label: 'External only',
    description: 'Opens the original channel article.',
  },
  {
    key: 'video',
    label: 'Video story',
    description: 'Uses a YouTube or hosted video.',
  },
];

function normalizeItem(config, item) {
  return { ...config.empty, ...item };
}

function slugFromText(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatAdminDate(value) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function getRecordTitle(item) {
  return item.title || item.key || item.authorName || item.caption || `Item ${item.id}`;
}

function getRecordMeta(item) {
  if (item.languageName || item.language?.name) {
    return `Poem / ${item.languageName || item.language.name}`;
  }

  return item.slug || item.category || item.value || `ID ${item.id}`;
}

function getNewsImage(item) {
  const directImage = item.thumbnailImagePath || item.thumbnail || item.imagePath || item.image;
  if (directImage) return directImage;
  const [firstPhoto] = galleryImagesToRows(item.galleryImagesJson);
  if (firstPhoto) return firstPhoto;

  const videoType = String(item.videoType || '').toLowerCase();
  if (videoType === 'youtube') return getYouTubeThumbnailUrl(item.videoUrl);

  return '';
}

function getNewsVideoPreview(item) {
  const videoType = String(item.videoType || '').toLowerCase();
  if (!['hosted', 'local'].includes(videoType)) return '';

  return item.videoUrl || '';
}

function getBookImage(item) {
  return item.coverImagePath || item.mockupImagePath || item.coverImage || item.mockupImage;
}

function getGalleryImage(item) {
  return item.imagePath || item.src || item.image;
}

function getYouTubeVideoId(url = '') {
  if (!url) return '';

  try {
    const parsedUrl = new URL(url);
    const host = parsedUrl.hostname.replace(/^www\./, '');
    const searchVideoId = parsedUrl.searchParams.get('v');
    if (searchVideoId) return searchVideoId;

    if (host === 'youtu.be') {
      return parsedUrl.pathname.split('/').filter(Boolean)[0] || '';
    }

    if (parsedUrl.pathname.includes('/embed/')) {
      return parsedUrl.pathname.split('/embed/')[1]?.split('/')[0] || '';
    }

    if (parsedUrl.pathname.includes('/shorts/')) {
      return parsedUrl.pathname.split('/shorts/')[1]?.split('/')[0] || '';
    }
  } catch {
    return url.match(/[?&]v=([^&]+)/)?.[1] || url.match(/youtu\.be\/([^?&]+)/)?.[1] || '';
  }

  return '';
}

function getHomepagePreviewBooks(items) {
  const books = Array.isArray(items) ? items : [];

  return homeFeaturedBookSlugs
    .map((slug) => books.find((book) => book.slug === slug))
    .filter(Boolean)
    .slice(0, 4);
}

function getHomepagePreviewBookImage(book, draft, index) {
  return resolveAdminImagePath(
    draft?.[`homeFeaturedBookMockupPath${index + 1}`]
    || homeBookMockups[index]
    || ''
  );
}

function getYouTubeThumbnailUrl(url = '') {
  const videoId = getYouTubeVideoId(url);
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
}

function isYouTubeThumbnail(path = '') {
  return /https:\/\/i\.ytimg\.com\/vi\/[^/]+\/hqdefault\.jpg/i.test(path);
}

function getVideoImage(item) {
  const directImage = item.thumbnailImagePath || item.thumbnail;
  if (directImage) return directImage;

  const videoId = item.type === 'youtube' ? getYouTubeVideoId(item.url) : '';
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
}

function resolvePublicAssetPath(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  if (path.startsWith('/uploads/')) return `${API_BASE}${path}`;
  if (path.startsWith('/assets/')) return `${APP_BASE}${path.slice(1)}`;
  return path;
}

function getVideoUrl(item) {
  if (item.url) return resolvePublicAssetPath(item.url);
  if (item.filename) return `${APP_BASE}assets/video_poetry/${item.filename}`;
  return '';
}

function parseJsonArray(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function stringifyJsonArray(items) {
  const cleanItems = items.filter((item) => Object.values(item).some((value) => String(value ?? '').trim()));
  return JSON.stringify(cleanItems);
}

function galleryImagesToRows(value) {
  return parseJsonArray(value)
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') return String(item.path ?? item.src ?? item.image ?? item.url ?? '').trim();
      return '';
    })
    .filter(Boolean);
}

function galleryImagesToPayload(rows) {
  return JSON.stringify(
    rows
      .map((row) => String(row ?? '').trim())
      .filter(Boolean),
  );
}

function sortNewestAdminItems(configKey, list) {
  if (configKey === 'awards') {
    return [...list].sort((first, second) =>
      (second.year || -Infinity) - (first.year || -Infinity)
      || Number(second.id) - Number(first.id)
    );
  }

  if (configKey === 'gallery') {
    const numericOrders = list
      .map((item) => Number(item?.displayOrder))
      .filter(Number.isFinite);
    const hasManualOrder = numericOrders.length === list.length && new Set(numericOrders).size > 1;

    if (!hasManualOrder) {
      return [...list]
        .map((item, index) => ({ item, index }))
        .sort((first, second) => {
          const secondId = Number(second.item?.id);
          const firstId = Number(first.item?.id);
          const hasNumericIds = Number.isFinite(secondId) && Number.isFinite(firstId);

          if (hasNumericIds && secondId !== firstId) return secondId - firstId;
          return second.index - first.index;
        })
        .map(({ item }) => item);
    }

    return [...list]
      .map((item, index) => ({ item, index }))
      .sort((first, second) => {
        const firstOrder = Number(first.item?.displayOrder);
        const secondOrder = Number(second.item?.displayOrder);
        const hasOrders = Number.isFinite(firstOrder) && Number.isFinite(secondOrder);

        if (hasOrders && firstOrder !== secondOrder) return firstOrder - secondOrder;
        return second.index - first.index;
      })
      .map(({ item }) => item);
  }

  if (!['poems', 'testimonials', 'video-poetry'].includes(configKey)) return list;
  return [...list]
    .map((item, index) => ({ item, index }))
    .sort((first, second) => {
      const secondId = Number(second.item?.id);
      const firstId = Number(first.item?.id);
      const hasNumericIds = Number.isFinite(secondId) && Number.isFinite(firstId);

      if (hasNumericIds && secondId !== firstId) return secondId - firstId;
      return second.index - first.index;
    })
    .map(({ item }) => item);
}

function paragraphsToText(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join('\n\n');
  if (!value) return '';

  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter(Boolean).join('\n\n');
  } catch {
    return value;
  }

  return value;
}

function buildExcerptFromBody(value, maxLength = 180) {
  const clean = String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return '';
  if (clean.length <= maxLength) return clean;

  const shortened = clean.slice(0, maxLength).trim();
  return `${shortened.replace(/[.,;:!?-]+$/g, '')}...`;
}

function textToParagraphs(value) {
  return String(value ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function quickFactsToRows(value) {
  return parseJsonArray(value).map((fact) => {
    if (Array.isArray(fact)) {
      return { label: fact[0] ?? '', value: fact[1] ?? '' };
    }

    return { label: fact.label ?? fact.name ?? '', value: fact.value ?? fact.text ?? '' };
  });
}

function quickFactsToPayload(rows) {
  return rows
    .map((row) => [String(row.label ?? '').trim(), String(row.value ?? '').trim()])
    .filter(([label, value]) => label || value);
}

function mediaLinksToRows(value) {
  return parseJsonArray(value).map((link) => ({
    name: link.name ?? link.label ?? '',
    url: link.url ?? '',
  }));
}

function mediaLinksToPayload(rows) {
  return rows
    .map((row) => ({ name: String(row.name ?? '').trim(), url: String(row.url ?? '').trim() }))
    .filter((row) => row.name || row.url);
}

function poetryHouseGalleryToRows(value) {
  return parseJsonArray(value, []).map((item) => ({
    src: item.src ?? item.image ?? '',
    label: item.label ?? item.caption ?? '',
  }));
}

function poetryHouseGalleryToPayload(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((row) => ({ src: String(row.src ?? '').trim(), label: String(row.label ?? '').trim() }))
    .filter((row) => row.src || row.label);
}

function poetryHouseExternalNewsToRows(value) {
  return parseJsonArray(value, []).map((item, index) => ({
    id: item.id ?? `external-news-${index + 1}`,
    source: item.source ?? '',
    title: item.title ?? '',
    date: item.date ?? '',
    url: item.url ?? '',
    image: item.image ?? '',
    excerpt: item.excerpt ?? '',
  }));
}

function poetryHouseExternalNewsToPayload(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((row, index) => ({
      id: String(row.id || row.title || `external-news-${index + 1}`).trim(),
      source: String(row.source ?? '').trim(),
      title: String(row.title ?? '').trim(),
      date: String(row.date ?? '').trim(),
      url: String(row.url ?? '').trim(),
      image: String(row.image ?? '').trim(),
      excerpt: String(row.excerpt ?? '').trim(),
    }))
    .filter((row) => row.title || row.url);
}

function buildPoetryHouseDraft(sections) {
  const byKey = new Map((Array.isArray(sections) ? sections : []).map((section) => [section.sectionKey, section]));
  const getSection = (key) => {
    const section = byKey.get(key) ?? {};
    const extra = parseObject(section.extraJson);
    return { section, extra };
  };
  const hero = getSection('hero');
  const video = getSection('video');
  const gallery = getSection('gallery');
  const news = getSection('news');

  return {
    heroExtra: hero.extra,
    videoExtra: video.extra,
    galleryExtra: gallery.extra,
    newsExtra: news.extra,
    locationFact: hero.extra.location ?? '',
    spaceFact: hero.extra.space ?? '',
    founderFact: hero.extra.founder ?? '',
    heroEyebrow: hero.extra.eyebrow ?? '',
    heroTitle: hero.section.title ?? '',
    heroSubtitle: hero.section.subtitle ?? '',
    heroContent: hero.section.content ?? '',
    heroButtonLabel: hero.extra.buttonLabel ?? '',
    videoReportLinkLabel: hero.extra.ctaLabel ?? '',
    videoEyebrow: video.extra.eyebrow ?? '',
    videoTitle: video.section.title ?? '',
    videoContent: video.section.content ?? '',
    videoUrl: video.extra.videoUrl ?? '',
    galleryEyebrow: gallery.extra.eyebrow ?? '',
    galleryTitle: gallery.section.title ?? '',
    galleryContent: gallery.section.content ?? '',
    galleryImages: poetryHouseGalleryToRows(gallery.extra.images),
    newsEyebrow: news.extra.eyebrow ?? '',
    newsTitle: news.section.title ?? '',
    newsContent: news.section.content ?? '',
    newsEmptyText: news.extra.emptyText ?? '',
    externalNews: poetryHouseExternalNewsToRows(news.extra.externalNews),
  };
}

function parseObject(value) {
  if (!value) return {};
  if (typeof value === 'object' && !Array.isArray(value)) return value;

  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function formatSiteSettingValue(key, value) {
  if (!siteSettingStructuredKeys.has(key)) return value ?? '';

  if (siteSettingParagraphKeys.has(key)) return paragraphsToText(value);
  if (key === 'quickFacts') return quickFactsToRows(value);
  if (key === 'mediaSpotlightLinks') return mediaLinksToRows(value);

  return value ?? '';
}

function serializeSiteSettingValue(key, value) {
  if (siteSettingParagraphKeys.has(key)) return JSON.stringify(textToParagraphs(value));
  if (key === 'quickFacts') return JSON.stringify(quickFactsToPayload(value));
  if (key === 'mediaSpotlightLinks') return JSON.stringify(mediaLinksToPayload(value));

  return value ?? '';
}

function getNewsEditorType(item) {
  if (item._editorType) return item._editorType;
  if (item.videoType || item.videoUrl) return 'video';
  if (item.isExternal) return 'external';
  if (parseJsonArray(item.relatedSourcesJson).length > 0) return 'article-sources';
  return 'article';
}

function resolveAdminImagePath(path) {
  if (!path || path === '/assets/news/') return '';

  const normalizedPath = path.trim();
  if (/^(https?:|data:|blob:)/i.test(normalizedPath)) return normalizedPath;
  if (normalizedPath.startsWith('/uploads/')) return `${API_BASE}${normalizedPath}`;

  const assetFilename = normalizedPath.split('/').pop();
  if (assetFilename) {
    const resolvedNewsAsset = [
      galleryAssetModules,
      newsAssetModules,
      bookAssetModules,
      mockupAssetModules,
      backgroundAssetModules,
      decorativeAssetModules,
      poetryHouseAssetModules,
    ].flatMap((modules) => Object.entries(modules))
      .find(([assetPath]) => assetPath.endsWith(`/${assetFilename}`))?.[1];

    if (resolvedNewsAsset) return resolvedNewsAsset;
  }

  if (normalizedPath.startsWith('/assets/')) return `${APP_BASE}${normalizedPath.slice(1)}`;

  return normalizedPath;
}

function AdminNewsImage({ item }) {
  const [hasError, setHasError] = useState(false);
  const image = resolveAdminImagePath(getNewsImage(item));
  const videoPreview = resolvePublicAssetPath(getNewsVideoPreview(item));

  useEffect(() => {
    setHasError(false);
  }, [image, videoPreview]);

  if (image && !hasError) {
    return <img src={image} alt="" onError={() => setHasError(true)} />;
  }

  if (videoPreview && !hasError) {
    return <video src={encodeURI(videoPreview)} muted playsInline preload="metadata" onError={() => setHasError(true)} />;
  }

  return <span>No image</span>;
}

function AdminBookImage({ item }) {
  const [hasError, setHasError] = useState(false);
  const image = resolveAdminImagePath(getBookImage(item));

  useEffect(() => {
    setHasError(false);
  }, [image]);

  if (!image || hasError) {
    return <span>No cover</span>;
  }

  return <img src={image} alt="" onError={() => setHasError(true)} />;
}

function AdminGalleryImage({ item }) {
  const [hasError, setHasError] = useState(false);
  const image = resolveAdminImagePath(getGalleryImage(item));

  useEffect(() => {
    setHasError(false);
  }, [image]);

  if (!image || hasError) {
    return <span>No image</span>;
  }

  return <img src={image} alt={item.caption || ''} loading="lazy" onError={() => setHasError(true)} />;
}

function AdminVideoPreview({ item }) {
  const [hasError, setHasError] = useState(false);
  const image = resolveAdminImagePath(getVideoImage(item));
  const video = getVideoUrl(item);
  const isLocalVideo = item.type === 'local' && video;

  useEffect(() => {
    setHasError(false);
  }, [image, video]);

  if (isLocalVideo && !hasError) {
    return (
      <video
        src={encodeURI(video)}
        muted
        playsInline
        preload="metadata"
        onError={() => setHasError(true)}
      />
    );
  }

  if (!image || hasError) {
    return <span>No thumbnail</span>;
  }

  return <img src={image} alt="" onError={() => setHasError(true)} />;
}

function AdminField({ label, children, isWide = false }) {
  return (
    <label className={isWide ? 'is-wide' : ''}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function RelatedSourceEditor({ value, onChange }) {
  const sources = parseJsonArray(value);
  const rows = sources.length > 0 ? sources : [{ label: '', title: '', url: '', date: '' }];

  function updateSource(index, key, nextValue) {
    const nextSources = rows.map((source, sourceIndex) => (
      sourceIndex === index ? { ...source, [key]: nextValue, isExternal: true } : source
    ));
    onChange(stringifyJsonArray(nextSources));
  }

  function addSource() {
    onChange(stringifyJsonArray([...rows, { label: '', title: '', url: '', date: '', isExternal: true }]));
  }

  function removeSource(index) {
    onChange(stringifyJsonArray(rows.filter((_, sourceIndex) => sourceIndex !== index)));
  }

  return (
    <div className="admin-related-sources">
      {rows.map((source, index) => (
        <div className="admin-related-source-row" key={`source-${index}`}>
          <AdminField label="Source name">
            <input value={source.label ?? ''} onChange={(event) => updateSource(index, 'label', event.target.value)} placeholder="Klan Kosova" />
          </AdminField>
          <AdminField label="Source title">
            <input value={source.title ?? ''} onChange={(event) => updateSource(index, 'title', event.target.value)} />
          </AdminField>
          <AdminField label="Source URL" isWide>
            <input value={source.url ?? ''} onChange={(event) => updateSource(index, 'url', event.target.value)} />
          </AdminField>
          <AdminField label="Date">
            <input type="date" value={source.date ?? ''} onChange={(event) => updateSource(index, 'date', event.target.value)} />
          </AdminField>
          <button type="button" onClick={() => removeSource(index)}>Remove</button>
        </div>
      ))}
      <button type="button" onClick={addSource}>Add source</button>
    </div>
  );
}

function NewsGalleryImagesEditor({ draft, onChange, onUpload, busy }) {
  const [imageUrl, setImageUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const gallery = galleryImagesToRows(draft.galleryImagesJson);
  const main = draft.imagePath?.trim();
  const thumbnail = draft.thumbnailImagePath?.trim();
  const photos = [...new Set([main, ...gallery, thumbnail].filter(Boolean))];
  const selected = thumbnail || photos[0];

  function selectThumbnail(path) {
    if (thumbnail && thumbnail !== main && !gallery.includes(thumbnail)) {
      onChange('galleryImagesJson', galleryImagesToPayload([...gallery, thumbnail]));
    }
    onChange('thumbnailImagePath', path);
  }

  function removePhoto(path) {
    if (main === path) onChange('imagePath', '');
    if (thumbnail === path) onChange('thumbnailImagePath', '');
    if (gallery.includes(path)) {
      onChange('galleryImagesJson', galleryImagesToPayload(gallery.filter((image) => image !== path)));
    }
  }

  function addImageUrl() {
    const value = imageUrl.trim();
    try {
      const url = new URL(value);
      if (!['https:', 'http:'].includes(url.protocol)) throw new Error();
    } catch {
      setUrlError('Enter a valid image URL.');
      return;
    }
    if (!photos.includes(value)) onChange('galleryImagesJson', galleryImagesToPayload([...gallery, value]));
    setImageUrl('');
    setUrlError('');
  }

  async function uploadImages(event) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    if (!files.length) return;
    input.value = '';
    await onUpload(files);
  }

  return (
    <div className="admin-news-gallery-editor">
      <div className="admin-news-gallery-toolbar">
        <label className="admin-gallery-upload-control">
          <span>Upload photos</span>
          <input type="file" accept="image/*" multiple disabled={busy} onChange={uploadImages} />
        </label>
        <div className="admin-news-photo-url">
          <input
            aria-label="Image URL"
            inputMode="url"
            placeholder="Paste an image URL"
            value={imageUrl}
            onChange={(event) => { setImageUrl(event.target.value); setUrlError(''); }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              if (!busy && imageUrl.trim()) addImageUrl();
            }}
          />
          <button type="button" disabled={busy || !imageUrl.trim()} onClick={addImageUrl}>Add image</button>
        </div>
      </div>
      {urlError && <p className="admin-section-note" role="alert">{urlError}</p>}

      {photos.length > 0 ? (
        <div className="admin-news-gallery-grid">
          {photos.map((path) => {
            const isThumbnail = path === selected;
            return (
              <article className="admin-news-gallery-card" data-thumbnail={isThumbnail} key={path}>
                <div className="admin-news-gallery-card-image">
                  <img src={resolveAdminImagePath(path)} alt="" loading="lazy" />
                  {isThumbnail && <span className="admin-news-thumbnail-badge">Thumbnail</span>}
                </div>
                <div className="admin-news-gallery-card-body admin-news-photo-actions">
                  <button type="button" aria-pressed={isThumbnail} disabled={busy || isThumbnail} onClick={() => selectThumbnail(path)}>
                    {isThumbnail ? 'Selected thumbnail' : 'Use as thumbnail'}
                  </button>
                  <button type="button" disabled={busy} onClick={() => removePhoto(path)}>Remove</button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="admin-section-note">Add photos to choose a thumbnail for this story.</p>
      )}
    </div>
  );
}

function TextBlockSettingEditor({ value, onChange, rows = 10, label }) {
  return (
    <div className="admin-human-editor">
      <textarea
        aria-label={label}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        placeholder="Write normally. Leave one blank line between paragraphs."
      />
      <small>Blank lines become separate paragraphs on the website.</small>
    </div>
  );
}

function RepeatingRowsEditor({
  rows,
  emptyRow,
  onChange,
  children,
  addLabel,
  className = '',
}) {
  const visibleRows = rows.length > 0 ? rows : [emptyRow];

  function updateRow(index, key, value) {
    onChange(visibleRows.map((row, rowIndex) => (
      rowIndex === index ? { ...row, [key]: value } : row
    )));
  }

  function addRow() {
    onChange([...(rows.length > 0 ? rows : []), { ...emptyRow }]);
  }

  function removeRow(index) {
    onChange((rows.length > 0 ? rows : visibleRows).filter((_, rowIndex) => rowIndex !== index));
  }

  return (
    <div className={`admin-human-editor admin-repeating-editor${className ? ` ${className}` : ''}`}>
      {visibleRows.map((row, index) => children({
        row,
        index,
        updateRow,
        removeRow,
      }))}
      <button type="button" onClick={addRow}>{addLabel}</button>
    </div>
  );
}

function QuickFactsEditor({ value, onChange }) {
  return (
    <RepeatingRowsEditor
      rows={Array.isArray(value) ? value : quickFactsToRows(value)}
      emptyRow={{ label: '', value: '' }}
      onChange={onChange}
      addLabel="Add quick fact"
      className="is-quick-facts-editor"
    >
      {({ row, index, updateRow, removeRow }) => (
        <div className="admin-repeating-row" key={`quick-fact-${index}`}>
          <AdminField label="Label">
            <input value={row.label ?? ''} onChange={(event) => updateRow(index, 'label', event.target.value)} placeholder="Born" />
          </AdminField>
          <AdminField label="Text" isWide>
            <input value={row.value ?? ''} onChange={(event) => updateRow(index, 'value', event.target.value)} placeholder="1970, Lipjan" />
          </AdminField>
          <button type="button" onClick={() => removeRow(index)}>Remove</button>
        </div>
      )}
    </RepeatingRowsEditor>
  );
}

function MediaLinksEditor({ value, onChange }) {
  return (
    <RepeatingRowsEditor
      rows={Array.isArray(value) ? value : mediaLinksToRows(value)}
      emptyRow={{ name: '', url: '' }}
      onChange={onChange}
      addLabel="Add media link"
      className="is-media-links-editor"
    >
      {({ row, index, updateRow, removeRow }) => (
        <div className="admin-repeating-row" key={`media-link-${index}`}>
          <AdminField label="Name">
            <input value={row.name ?? ''} onChange={(event) => updateRow(index, 'name', event.target.value)} placeholder="KultPlus" />
          </AdminField>
          <AdminField label="URL" isWide>
            <input value={row.url ?? ''} onChange={(event) => updateRow(index, 'url', event.target.value)} placeholder="https://..." />
          </AdminField>
          <button type="button" onClick={() => removeRow(index)}>Remove</button>
        </div>
      )}
    </RepeatingRowsEditor>
  );
}

function PoetryHouseGalleryEditor({ value, onChange, onUpload }) {
  return (
    <RepeatingRowsEditor
      rows={Array.isArray(value) ? value : poetryHouseGalleryToRows(value)}
      emptyRow={{ src: '', label: '' }}
      onChange={onChange}
      addLabel="Add gallery image"
      className="admin-poetry-media-list"
    >
      {({ row, index, updateRow, removeRow }) => (
        <div className="admin-repeating-row admin-poetry-media-card" key={`poetry-house-gallery-${index}`}>
          <PoetryHouseImagePreview path={row.src} />
          <AdminField label="Caption">
            <input value={row.label ?? ''} onChange={(event) => updateRow(index, 'label', event.target.value)} placeholder="Poetry Theatre stage" />
          </AdminField>
          <AdminField label="Upload photo">
            <input className="admin-file-input" type="file" accept="image/*" onChange={(event) => onUpload(event, index, 'galleryImages')} />
          </AdminField>
          <details>
            <summary>Photo URL or path</summary>
            <input aria-label={`Photo ${index + 1} URL or path`} value={row.src ?? ''} onChange={(event) => updateRow(index, 'src', event.target.value)} />
          </details>
          <button type="button" aria-label={`Remove gallery photo ${index + 1}`} onClick={() => removeRow(index)}>Remove photo</button>
        </div>
      )}
    </RepeatingRowsEditor>
  );
}

function PoetryHouseImagePreview({ path }) {
  const image = resolveAdminImagePath(path);
  const [failedImage, setFailedImage] = useState(null);

  return (
    <div className="admin-poetry-image-preview">
      {image && image !== failedImage ? (
        <img src={image} alt="" loading="lazy" onError={() => setFailedImage(image)} />
      ) : (
        <span>{image ? 'Preview unavailable' : 'No photo selected'}</span>
      )}
    </div>
  );
}

function PoetryHouseExternalNewsEditor({ value, onChange, onUpload }) {
  return (
    <RepeatingRowsEditor
      rows={Array.isArray(value) ? value : poetryHouseExternalNewsToRows(value)}
      emptyRow={{ id: '', source: '', title: '', date: '', url: '', image: '', excerpt: '' }}
      onChange={onChange}
      addLabel="Add external report"
      className="admin-poetry-media-list"
    >
      {({ row, index, updateRow, removeRow }) => (
        <div className="admin-repeating-row admin-poetry-media-card" key={`poetry-house-news-${index}`}>
          <PoetryHouseImagePreview path={row.image} />
          <AdminField label="Report title">
            <input value={row.title ?? ''} onChange={(event) => updateRow(index, 'title', event.target.value)} />
          </AdminField>
          <AdminField label="Article URL">
            <input value={row.url ?? ''} onChange={(event) => updateRow(index, 'url', event.target.value)} placeholder="https://..." />
          </AdminField>
          <AdminField label="Source">
            <input value={row.source ?? ''} onChange={(event) => updateRow(index, 'source', event.target.value)} placeholder="ATV" />
          </AdminField>
          <AdminField label="Date">
            <input value={row.date ?? ''} onChange={(event) => updateRow(index, 'date', event.target.value)} placeholder="YYYY-MM-DD" />
          </AdminField>
          <AdminField label="Excerpt">
            <textarea value={row.excerpt ?? ''} onChange={(event) => updateRow(index, 'excerpt', event.target.value)} rows={2} />
          </AdminField>
          <AdminField label="Upload photo">
            <input className="admin-file-input" type="file" accept="image/*" onChange={(event) => onUpload(event, index, 'externalNews')} />
          </AdminField>
          <details>
            <summary>Photo URL or path</summary>
            <input aria-label={`Report ${index + 1} photo URL or path`} value={row.image ?? ''} onChange={(event) => updateRow(index, 'image', event.target.value)} />
          </details>
          <button type="button" aria-label={`Remove external report ${index + 1}`} onClick={() => removeRow(index)}>Remove report</button>
        </div>
      )}
    </RepeatingRowsEditor>
  );
}

function PoetryHouseFieldEditor({ fieldKey, type, value, onChange, onUpload }) {
  if (type === 'poetryHouseGallery') {
    return <PoetryHouseGalleryEditor value={value} onChange={(rows) => onChange(fieldKey, rows)} onUpload={onUpload} />;
  }

  if (type === 'poetryHouseExternalNews') {
    return <PoetryHouseExternalNewsEditor value={value} onChange={(rows) => onChange(fieldKey, rows)} onUpload={onUpload} />;
  }

  if (type === 'textarea') {
    return <textarea value={value ?? ''} onChange={(event) => onChange(fieldKey, event.target.value)} rows={5} />;
  }

  return <input value={value ?? ''} onChange={(event) => onChange(fieldKey, event.target.value)} />;
}

function PoetryHouseEditor({ draft, onChange, onUpload, onSave }) {
  const [sectionIndex, setSectionIndex] = useState(0);
  const section = poetryHouseGroups[sectionIndex];

  return (
    <form className="admin-settings-editor admin-poetry-workspace" onSubmit={onSave}>
      <nav className="admin-editor admin-home-section-list" aria-label="Poetry House sections">
        <h2>Page sections</h2>
        {poetryHouseGroups.map((group, index) => (
          <button
            key={group.title}
            type="button"
            aria-current={sectionIndex === index ? 'true' : undefined}
            aria-controls="admin-poetry-section"
            onClick={() => setSectionIndex(index)}
          >
            {group.title}
          </button>
        ))}
      </nav>
      <section className="admin-editor admin-home-content-panel" id="admin-poetry-section" aria-labelledby="admin-poetry-section-title">
        <div className="admin-home-editor-section">
          <div className="admin-home-editor-section-heading">
            <h3 id="admin-poetry-section-title">{section.title}</h3>
            <p>{section.description}</p>
          </div>
          <div className="admin-form-grid">
            {section.fields.map(([key, label, type = 'text']) => {
              const editor = <PoetryHouseFieldEditor fieldKey={key} type={type} value={draft[key]} onChange={onChange} onUpload={onUpload} />;

              return type.startsWith('poetryHouse') ? (
                <fieldset className="admin-poetry-media-fieldset" key={key}>
                  <legend>{label}</legend>
                  {editor}
                </fieldset>
              ) : (
                <AdminField key={key} label={label} isWide={type !== 'text'}>{editor}</AdminField>
              );
            })}
          </div>
        </div>
      </section>
      <div className="admin-settings-actions">
        <button className="admin-button is-save" type="submit">Save Poetry House</button>
      </div>
    </form>
  );
}

function getEditedBiographyDetails(draft) {
  if (!draft.biographyEditor) return draft.biographyDetails;

  const { header, chapters } = draft.biographyEditor;
  return {
    header: { label: header.label?.trim(), title: header.title.trim(), subtitle: header.subtitle.trim() },
    chapters: chapters
      .map(({ id, title, text }) => ({ id, title: title.trim(), paragraphs: textToParagraphs(text) }))
      .filter((chapter) => chapter.title || chapter.paragraphs.length),
  };
}

function BiographyChapterEditor({ draft, language, legacyTitle, defaultLabel, onChange }) {
  const { header, chapters } = draft.biographyEditor ?? {
    header: {
      ...getBiographyHeader(language, draft.biographyDetails?.header),
      label: draft.biographyDetails?.header?.label,
    },
    chapters: getBiographyChapters(
      textToParagraphs(draft.biography), draft.biographyDetails?.chapters, language, legacyTitle, true,
    ).map(({ id, title, paragraphs }) => ({ id, title, text: paragraphsToText(paragraphs) })),
  };

  function updateChapter(id, changes) {
    onChange({ header, chapters: chapters.map((chapter) => chapter.id === id ? { ...chapter, ...changes } : chapter) });
  }

  function addChapter() {
    const ids = new Set(chapters.map((chapter) => chapter.id));
    let number = chapters.length + 1;
    while (ids.has(`chapter-${number}`)) number += 1;
    const id = `chapter-${number}`;
    onChange({ header, chapters: [...chapters, { id, title: '', text: '' }] });
  }

  return (
    <div className="admin-biography-chapter-editor">
      <div className="admin-form-grid">
        <label className="is-wide">
          <span>Label above the biography title</span>
          <input value={header.label ?? defaultLabel} onChange={(event) => onChange({ header: { ...header, label: event.target.value }, chapters })} />
        </label>
        <label>
          <span>Biography title</span>
          <input value={header.title} onChange={(event) => onChange({ header: { ...header, title: event.target.value }, chapters })} />
        </label>
        <label>
          <span>Biography subtitle</span>
          <input value={header.subtitle} onChange={(event) => onChange({ header: { ...header, subtitle: event.target.value }, chapters })} />
        </label>
      </div>
      {chapters.map((chapter, index) => (
        <section className="admin-settings-section is-advanced" key={chapter.id} aria-label={`Biography section ${index + 1}`}>
          <div className="admin-form-grid">
            <label className="is-wide">
              <span>Section {index + 1} heading</span>
              <input value={chapter.title} required={Boolean(chapter.text.trim())} onChange={(event) => updateChapter(chapter.id, { title: event.target.value })} />
            </label>
            <div className="admin-setting-field is-wide">
              <TextBlockSettingEditor
                label={`Section ${index + 1} text`}
                value={chapter.text}
                rows={6}
                onChange={(text) => updateChapter(chapter.id, { text })}
              />
              <button
                className="admin-button is-danger"
                type="button"
                aria-label={`Remove section ${index + 1}`}
                onClick={() => onChange({ header, chapters: chapters.filter(({ id }) => id !== chapter.id) })}
              >
                Remove section
              </button>
            </div>
          </div>
        </section>
      ))}
      <button className="admin-button" type="button" onClick={addChapter}>Add biography section</button>
    </div>
  );
}

function SiteSettingEditor({ settingKey, type, value, onChange }) {
  if (siteSettingParagraphKeys.has(settingKey)) {
    return <TextBlockSettingEditor value={value} onChange={onChange} rows={type.includes('large') ? 14 : 8} />;
  }

  if (settingKey === 'quickFacts') {
    return <QuickFactsEditor value={value} onChange={onChange} />;
  }

  if (settingKey === 'mediaSpotlightLinks') {
    return <MediaLinksEditor value={value} onChange={onChange} />;
  }

  if (type.includes('textarea')) {
    return <textarea value={value ?? ''} onChange={(event) => onChange(event.target.value)} rows={type.includes('large') ? 12 : 6} />;
  }

  return <input value={value ?? ''} onChange={(event) => onChange(event.target.value)} />;
}

function NewsVideoPreview({ draft }) {
  const [hasError, setHasError] = useState(false);
  const videoType = String(draft.videoType || 'youtube').toLowerCase();
  const youtubeThumbnail = videoType === 'youtube' ? getYouTubeThumbnailUrl(draft.videoUrl) : '';
  const image = resolveAdminImagePath(draft.thumbnailImagePath || draft.imagePath || youtubeThumbnail);
  const hostedVideo = ['hosted', 'local'].includes(videoType) ? resolvePublicAssetPath(draft.videoUrl) : '';

  useEffect(() => {
    setHasError(false);
  }, [image, hostedVideo]);

  if (image && !hasError) {
    return (
      <figure className="admin-video-preview">
        <img src={image} alt="" onError={() => setHasError(true)} />
      </figure>
    );
  }

  if (hostedVideo && !hasError) {
    return (
      <figure className="admin-video-preview">
        <video src={encodeURI(hostedVideo)} controls preload="metadata" onError={() => setHasError(true)} />
      </figure>
    );
  }

  return (
    <div className="admin-video-preview is-empty">
      <span>Video preview</span>
    </div>
  );
}

function NewsEditor({
  draft,
  updateDraft,
  uploadFile,
  uploadNewsGalleryImages,
  photosBusy,
  saveDraft,
  onDelete,
  onCancel,
}) {
  const editorType = getNewsEditorType(draft);
  const isExternalOnly = editorType === 'external';
  const isVideoStory = editorType === 'video';
  const hasRelatedSources = editorType === 'article-sources';
  const selectedVideoType = String(draft.videoType || 'youtube').toLowerCase();

  function changeType(nextType) {
    updateDraft('_editorType', nextType);
    updateDraft('isExternal', nextType === 'external');

    if (nextType === 'video') {
      updateDraft('videoType', draft.videoType || 'youtube');
    } else {
      updateDraft('videoType', '');
      updateDraft('videoUrl', '');
    }

    if (nextType !== 'article-sources') {
      updateDraft('relatedSourcesJson', '[]');
    }
  }

  return (
    <form className="admin-news-editor-page" onSubmit={saveDraft}>
      <div className="admin-editor-header admin-news-editor-title">
        <div>
          <p className="admin-kicker">News editor</p>
          <h2>{draft.id ? 'Edit news' : 'Add news'}</h2>
        </div>
        <div className="admin-action-row">
          <button className="admin-button is-cancel" type="button" onClick={onCancel}><span aria-hidden="true">↩</span>Cancel</button>
          <button className="admin-button is-danger" type="button" onClick={onDelete} disabled={!draft.id}><span aria-hidden="true">🗑</span>Delete</button>
          <button className="admin-button is-save" type="submit"><span aria-hidden="true">✓</span>Save</button>
        </div>
      </div>

      <section className="admin-editor-section">
        <h3>Story type</h3>
        <div className="admin-news-type-grid">
          {newsEditorTypes.map((type) => (
            <button
              className={type.key === editorType ? 'is-selected' : ''}
              key={type.key}
              type="button"
              onClick={() => changeType(type.key)}
            >
              <strong>{type.label}</strong>
              <span>{type.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="admin-editor-section">
        <h3>Main details</h3>
        <div className="admin-form-grid">
          <AdminField label="Title" isWide>
            <input value={draft.title ?? ''} onChange={(event) => updateDraft('title', event.target.value)} />
          </AdminField>
          <AdminField label="Slug">
            <input value={draft.slug ?? ''} onChange={(event) => updateDraft('slug', event.target.value)} />
          </AdminField>
          <AdminField label="Category">
            <select value={draft.category ?? 'News'} onChange={(event) => updateDraft('category', event.target.value)}>
              <option value="News">News</option>
              <option value="Interview">Interview</option>
            </select>
          </AdminField>
          <AdminField label="Date">
            <input type="date" value={draft.date ?? ''} onChange={(event) => updateDraft('date', event.target.value)} />
          </AdminField>
          <AdminField label="Excerpt" isWide>
            <textarea value={draft.excerpt ?? ''} onChange={(event) => updateDraft('excerpt', event.target.value)} rows={4} />
          </AdminField>
        </div>
      </section>

      <section className="admin-editor-section">
        <h3>Photos</h3>
        <NewsGalleryImagesEditor
          draft={draft}
          onChange={updateDraft}
          onUpload={uploadNewsGalleryImages}
          busy={photosBusy}
        />
      </section>

      {isVideoStory ? (
        <section className="admin-editor-section">
          <h3>Video</h3>
          <div className="admin-form-grid">
            <AdminField label="Video type">
              <select value={draft.videoType ?? 'youtube'} onChange={(event) => updateDraft('videoType', event.target.value)}>
                <option value="youtube">YouTube</option>
                <option value="hosted">Hosted video</option>
              </select>
            </AdminField>
            <AdminField label="Video URL" isWide>
              <input value={draft.videoUrl ?? ''} onChange={(event) => updateDraft('videoUrl', event.target.value)} />
              {selectedVideoType === 'hosted' ? (
                <input className="admin-file-input" type="file" accept="video/*" onChange={(event) => uploadFile(event, 'videoUrl')} />
              ) : null}
            </AdminField>
          </div>
          <NewsVideoPreview draft={draft} />
        </section>
      ) : null}

      {isExternalOnly ? (
        <section className="admin-editor-section">
          <h3>External article</h3>
          <div className="admin-form-grid">
            <AdminField label="Article URL" isWide>
              <input value={draft.externalUrl ?? ''} onChange={(event) => updateDraft('externalUrl', event.target.value)} />
            </AdminField>
          </div>
        </section>
      ) : (
        <section className="admin-editor-section">
          <h3>Article body</h3>
          <RichTextEditor value={draft.body ?? ''} onChange={(value) => updateDraft('body', value)} />
          <div className="admin-form-grid admin-editor-section-fields">
            <AdminField label="Original source URL" isWide>
              <input value={draft.sourceUrl ?? ''} onChange={(event) => updateDraft('sourceUrl', event.target.value)} />
            </AdminField>
          </div>
        </section>
      )}

      {hasRelatedSources && (
        <section className="admin-editor-section">
          <h3>Outside coverage</h3>
          <RelatedSourceEditor value={draft.relatedSourcesJson} onChange={(value) => updateDraft('relatedSourcesJson', value)} />
        </section>
      )}

      <section className="admin-editor-section">
        <h3>Publishing</h3>
        <div className="admin-checkbox-row">
          <label>
            <input type="checkbox" checked={Boolean(draft.hiddenFromList)} onChange={(event) => updateDraft('hiddenFromList', event.target.checked)} />
            <span>Hide from public list</span>
          </label>
        </div>
      </section>
    </form>
  );
}

function toPayload(item) {
  const payload = { ...item };

  for (const [key, value] of Object.entries(payload)) {
    if (key.startsWith('_') || /^(title|category|location|summary|description)(En|Sq)$/.test(key)) {
      delete payload[key];
      continue;
    }

    if (key === 'language' || key === 'languageName') {
      delete payload[key];
      continue;
    }

    if (value === '') payload[key] = null;
    if (key === 'date' && value) payload[key] = value;
  }

  return payload;
}

function RichTextEditor({ value, onChange }) {
  const editorRef = useRef(null);
  const savedSelectionRef = useRef(null);
  const selectedLinkRef = useRef(null);
  const [urlPrompt, setUrlPrompt] = useState(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== (value || '')) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value]);

  function getSelectionLink() {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return null;

    let node = selection.anchorNode;
    while (node) {
      if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'A') {
        return node;
      }
      node = node.parentNode;
    }

    return null;
  }

  function applyLinkAttributes(link, url) {
    if (!link || !url) return;
    link.setAttribute('href', url);
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
    link.style.textDecoration = 'underline';
  }

  function rememberSelection() {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;
    savedSelectionRef.current = selection.getRangeAt(0);
  }

  function restoreSelection() {
    const selection = window.getSelection();
    const savedRange = savedSelectionRef.current;
    if (!selection || !savedRange) return;

    selection.removeAllRanges();
    selection.addRange(savedRange);
  }

  function run(command) {
    if (command === 'createLink' || command === 'insertImage') {
      rememberSelection();
      const selectedLink = command === 'createLink' ? getSelectionLink() : null;
      selectedLinkRef.current = selectedLink;
      setUrlPrompt({
        command,
        label: command === 'createLink' ? 'Link URL' : 'Image URL',
        title: command === 'createLink' ? 'Add link' : 'Add image',
        placeholder: command === 'createLink' ? 'https://example.com/article' : 'https://example.com/image.jpg',
        initialValue: selectedLink?.getAttribute('href') ?? '',
        submitLabel: command === 'createLink' ? 'Apply link' : 'Insert',
      });
      return;
    } else {
      document.execCommand(command, false, null);
    }

    onChange(editorRef.current.innerHTML);
  }

  function applyUrlPrompt(url) {
    const trimmedUrl = url.trim();
    if (!trimmedUrl || !urlPrompt) {
      selectedLinkRef.current = null;
      setUrlPrompt(null);
      return;
    }

    editorRef.current?.focus();
    restoreSelection();
    if (urlPrompt.command === 'createLink') {
      const existingLink = selectedLinkRef.current ?? getSelectionLink();
      if (existingLink) {
        applyLinkAttributes(existingLink, trimmedUrl);
      } else {
        document.execCommand('createLink', false, trimmedUrl);
        applyLinkAttributes(getSelectionLink(), trimmedUrl);
      }
    } else {
      document.execCommand(urlPrompt.command, false, trimmedUrl);
    }
    onChange(editorRef.current.innerHTML);
    selectedLinkRef.current = null;
    setUrlPrompt(null);
  }

  return (
    <div className="admin-richtext">
      <div className="admin-richtext-toolbar" aria-label="Rich text tools">
        <button type="button" onClick={() => run('bold')} title="Bold">B</button>
        <button type="button" onClick={() => run('italic')} title="Italic"><i>I</i></button>
        <button type="button" onClick={() => run('underline')} title="Underline"><u>U</u></button>
        <button type="button" onClick={() => run('createLink')} title="Add link">Link</button>
        <button type="button" onClick={() => run('insertImage')} title="Add image">Image</button>
        <button type="button" onClick={() => run('removeFormat')} title="Clear formatting">Clear</button>
      </div>
      <div
        ref={editorRef}
        className="admin-richtext-editor"
        contentEditable
        onInput={(event) => onChange(event.currentTarget.innerHTML)}
        onMouseUp={() => {
          selectedLinkRef.current = getSelectionLink();
        }}
        onKeyUp={() => {
          selectedLinkRef.current = getSelectionLink();
        }}
        role="textbox"
        aria-multiline="true"
        tabIndex={0}
      />
      {urlPrompt && (
        <UrlPromptModal
          prompt={urlPrompt}
          onCancel={() => setUrlPrompt(null)}
          onSubmit={applyUrlPrompt}
        />
      )}
    </div>
  );
}

function UrlPromptModal({ prompt, onCancel, onSubmit }) {
  const [url, setUrl] = useState(prompt.initialValue ?? '');
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setUrl(prompt.initialValue ?? '');
  }, [prompt.initialValue]);

  function submit() {
    onSubmit(url);
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div className="admin-modal admin-dialog-modal" role="dialog" aria-modal="true" aria-labelledby="admin-url-prompt-title">
      <button className="admin-modal-backdrop" type="button" onClick={onCancel} aria-label="Close dialog" />
      <div className="admin-dialog-panel">
        <div>
          <p className="admin-kicker">Text formatting</p>
          <h2 id="admin-url-prompt-title">{prompt.title}</h2>
        </div>
        <label>
          <span>{prompt.label}</span>
          <input
            ref={inputRef}
            type="text"
            inputMode="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={prompt.placeholder}
          />
        </label>
        <div className="admin-dialog-actions">
          <button className="admin-button is-cancel" type="button" onClick={onCancel}><span aria-hidden="true">↩</span>Cancel</button>
          <button className="admin-button is-save" type="button" onClick={submit}><span aria-hidden="true">✓</span>{prompt.submitLabel || 'Insert'}</button>
        </div>
      </div>
    </div>
  );
}

function ConfirmDialog({ dialog, onCancel, onConfirm }) {
  if (!dialog) return null;

  return (
    <div className="admin-modal admin-dialog-modal" role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title">
      <button className="admin-modal-backdrop" type="button" onClick={onCancel} aria-label="Close dialog" />
      <div className="admin-dialog-panel">
        <div>
          <p className="admin-kicker">{dialog.kicker || 'Please confirm'}</p>
          <h2 id="admin-confirm-title">{dialog.title}</h2>
        </div>
        {dialog.message && <p>{dialog.message}</p>}
        <div className="admin-dialog-actions">
          <button className="admin-button is-cancel" type="button" onClick={onCancel}><span aria-hidden="true">↩</span>Cancel</button>
          <button className={`admin-button ${dialog.destructive ? 'is-danger' : 'is-save'}`} type="button" onClick={onConfirm}>
            <span aria-hidden="true">{dialog.destructive ? '🗑' : '✓'}</span>
            {dialog.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const [activeKey, setActiveKey] = useState(moduleConfigs[0].key);
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState({});
  const [loadedHomepage, setLoadedHomepage] = useState({ shared: {}, en: {}, sq: {} });
  const [homeEdits, setHomeEdits] = useState({ shared: {}, en: {}, sq: {} });
  const [isSavingHomepage, setIsSavingHomepage] = useState(false);
  const [homeImageUploading, setHomeImageUploading] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState(siteSettingDefaults);
  const [poetryHouseDraft, setPoetryHouseDraft] = useState(() => buildPoetryHouseDraft([]));
  const [homeSectionIndex, setHomeSectionIndex] = useState(0);
  const [homePreviewDevice, setHomePreviewDevice] = useState('desktop');
  const homeSection = homepageSections[homeSectionIndex];
  const [translationDraft, setTranslationDraft] = useState({});
  const [siteChromeDraft, setSiteChromeDraft] = useState(null);
  const [siteChromeBusy, setSiteChromeBusy] = useState(false);
  const [editorUploads, setEditorUploads] = useState(0);
  const loadSequence = useRef(0);
  const pageEdits = useRef({});
  const loadedSettings = useRef({});
  const loadedPoetryHouse = useRef({});
  const recordBase = useRef({});
  const recordEdits = useRef({ shared: {}, en: {}, sq: {} });
  const galleryCaptionEdits = useRef({ en: {}, sq: {} });
  const savingEditor = useRef(false);
  const [isSavingEditor, setIsSavingEditor] = useState(false);
  const [homePreviewBooks, setHomePreviewBooks] = useState([]);
  const [adminLanguage, setAdminLanguage] = useState('en');
  const homeTranslationDraft = { ...loadedHomepage[adminLanguage], ...homeEdits[adminLanguage] };
  const homeDraft = { ...homepageDefaults, ...homeTranslationDraft, ...loadedHomepage.shared, ...homeEdits.shared };
  const [homeSettingRecords, setHomeSettingRecords] = useState(new Map());
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isTopbarCompact, setIsTopbarCompact] = useState(false);
  const topbarStartRef = useRef(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSlugEdited, setIsSlugEdited] = useState(false);
  const [poemLanguageOptions, setPoemLanguageOptions] = useState([]);
  const [poemLanguageFilter, setPoemLanguageFilter] = useState('all');
  const [previewItem, setPreviewItem] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [draggedGalleryId, setDraggedGalleryId] = useState(null);
  const [pendingGalleryOrder, setPendingGalleryOrder] = useState(null);
  const [adminUser, setAdminUser] = useState({ displayName: 'Admin', username: 'admin' });
  const [userDraft, setUserDraft] = useState({
    displayName: '',
    username: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [userStatus, setUserStatus] = useState('');
  const activeConfig = useMemo(() => getModuleConfig(activeKey), [activeKey]);
  const selectedId = draft?.id;
  const featuredAwards = activeConfig.key === 'awards' ? getFeaturedAwards(items) : [];
  const featuredAwardIds = new Set(featuredAwards.map((award) => award.id));
  const filteredItems = sortNewestAdminItems(activeConfig.key, items.filter((item) => {
    const matchesPoemLanguage = activeConfig.key !== 'poems'
      || poemLanguageFilter === 'all'
      || String(item.poemLanguageId) === poemLanguageFilter;
    const haystack = [
      item.title,
      item.slug,
      item.category,
      item.key,
      item.value,
      item.authorName,
      item.caption,
      item.languageName,
      item.language?.name,
    ].filter(Boolean).join(' ').toLowerCase();

    return matchesPoemLanguage && haystack.includes(searchTerm.toLowerCase());
  }));

  useEffect(() => {
    if (!status) return undefined;

    const lowered = status.toLowerCase();
    if (lowered.includes('saving') || lowered.includes('uploading') || lowered.includes('deleting')) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setStatus('');
    }, 4200);

    return () => window.clearTimeout(timeoutId);
  }, [status]);

  function getStatusTone(message) {
    const lowered = String(message || '').toLowerCase();
    if (lowered.includes('failed') || lowered.includes('error') || lowered.includes('could not')) return 'error';
    if (lowered.includes('saving') || lowered.includes('uploading') || lowered.includes('deleting')) return 'info';
    if (lowered.includes('saved') || lowered.includes('uploaded') || lowered.includes('deleted')) return 'success';
    return 'info';
  }

  function updateUserDraft(key, value) {
    setUserDraft((current) => ({ ...current, [key]: value }));
  }

  function getPasswordRequirementState(password) {
    return [
      ['At least 8 characters', password.length >= 8],
      ['One uppercase letter', /[A-Z]/.test(password)],
      ['One lowercase letter', /[a-z]/.test(password)],
      ['One number', /\d/.test(password)],
      ['One symbol', /[^A-Za-z0-9]/.test(password)],
    ];
  }

  function getPasswordValidationError(password) {
    if (!password) return null;
    const missingRequirement = getPasswordRequirementState(password).find(([, isMet]) => !isMet);
    return missingRequirement ? `Password requirement missing: ${missingRequirement[0].toLowerCase()}.` : null;
  }

  async function request(path, options = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
      cache: 'no-store',
      credentials: 'include',
      headers: options.body instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
      ...options,
    });

    const responseText = await response.text();
    let responseData = null;

    if (responseText) {
      try {
        responseData = JSON.parse(responseText);
      } catch {
        responseData = responseText;
      }
    }

    if (!response.ok) {
      const message = typeof responseData === 'string'
        ? responseData
        : responseData?.message || responseData?.error || `Request failed with status ${response.status}.`;
      const error = new Error(message);
      error.status = response.status;
      error.path = path;
      throw error;
    }

    return responseData;
  }

  function getRequestErrorMessage(error) {
    if (error?.status === 401) {
      return 'Your admin session expired. Please log in again.';
    }

    const detail = error?.path ? `${error.path}: ` : '';
    return `${detail}${error?.message || 'Request failed.'}`;
  }

  function handleRequestError(error) {
    if (error?.status === 401) {
      window.setTimeout(() => navigate('/admin-login', { replace: true }), 900);
    }

    return getRequestErrorMessage(error);
  }

  async function loadItems(config = activeConfig, options = {}) {
    const sequence = ++loadSequence.current;
    const { preserveStatus = false } = options;
    setIsLoading(true);
    if (!preserveStatus) {
      setStatus('');
    }
    try {
      if (config.key === 'edit-user') {
        const data = await request('/api/auth/me');
        const nextUser = {
          displayName: data.displayName || 'Admin',
          username: data.username || 'admin',
        };
        setAdminUser(nextUser);
        setUserDraft({
          displayName: nextUser.displayName,
          username: nextUser.username,
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        });
        setUserStatus('');
        setHomePreviewBooks([]);
        setItems([]);
        return;
      }

      if (config.key === 'home') {
        const otherLanguage = adminLanguage === 'sq' ? 'en' : 'sq';
        const [data, otherSiteTranslations, siteTranslations, homeSections, books] = await Promise.all([
          request('/api/site-settings'),
          request(`/api/site-translations?lang=${otherLanguage}`),
          request(`/api/site-translations?lang=${adminLanguage}`),
          request(`/api/page-sections/home?lang=${adminLanguage}&fallback=false`),
          request(`/api/books?lang=${adminLanguage}`),
        ]);
        if (sequence !== loadSequence.current) return;
        const records = new Map(data.map((setting) => [setting.key, setting]));
        addTranslationsToRecords(records, otherSiteTranslations);
        addTranslationsToRecords(records, siteTranslations, { force: true });
        const heroSection = homeSections.find((section) => section.sectionKey === 'hero');
        if (heroSection) {
          setSectionSettingRecord(records, 'heroTitle', adminLanguage, heroSection.title ?? '');
          setSectionSettingRecord(records, 'heroText', adminLanguage, heroSection.content ?? '');
        }
        setHomeSettingRecords(records);
        const draft = buildDraftFromSettings(records, homepageDefaults, homepageFields.map(([key]) => key), adminLanguage);
        const homepageText = buildTranslationDraft(records, adminLanguage);
        homepageText['home.newsText'] = records.get(translationRecordKey('home.newsText', adminLanguage))?.value
          ?? homepageText['home.booksText'];
        setLoadedHomepage((current) => ({
          ...current,
          shared: Object.fromEntries(Object.entries(draft).filter(([key]) => globalSiteSettingKeys.has(key))),
          [adminLanguage]: {
            ...homepageText,
            ...Object.fromEntries(Object.entries(draft).filter(([key]) => !globalSiteSettingKeys.has(key))),
          },
        }));
        setHomePreviewBooks(getHomepagePreviewBooks(books));
        setItems([]);
        return;
      }

      if (config.key === 'page-text' || siteChromeKeys[config.key]) {
        setSiteChromeDraft(null);
        const otherLanguage = adminLanguage === 'sq' ? 'en' : 'sq';
        const [data, otherSiteTranslations, siteTranslations, socialLinks] = await Promise.all([
          request('/api/site-settings'),
          request(`/api/site-translations?lang=${otherLanguage}`),
          request(`/api/site-translations?lang=${adminLanguage}`),
          config.key === 'footer' ? request('/api/site-settings/social-links') : [],
        ]);
        if (sequence !== loadSequence.current) return;
        const records = new Map(data.map((setting) => [setting.key, setting]));
        addTranslationsToRecords(records, otherSiteTranslations);
        addTranslationsToRecords(records, siteTranslations, { force: true });
        setHomeSettingRecords(records);
        setTranslationDraft({ ...buildTranslationDraft(records, adminLanguage), ...getPageEdits(config.key, 'text', adminLanguage) });
        if (siteChromeKeys[config.key]) {
          setSiteChromeDraft({
            ...readSiteChrome(records.get(siteChromeKeys[config.key])?.value, config.key, socialLinks),
            ...getPageEdits(config.key, 'chrome', 'shared'),
            section: config.key,
          });
        }
        setHomePreviewBooks([]);
        setItems([]);
        return;
      }

      if (config.key === 'settings' || config.key === 'media-links') {
        const otherLanguage = adminLanguage === 'sq' ? 'en' : 'sq';
        const [data, otherSiteTranslations, siteTranslations, sections] = await Promise.all([
          request('/api/site-settings'),
          request(`/api/site-translations?lang=${otherLanguage}`),
          request(`/api/site-translations?lang=${adminLanguage}`),
          request(`/api/page-sections/${config.key === 'media-links' ? 'media' : 'about'}?lang=${adminLanguage}&fallback=false`),
        ]);
        if (sequence !== loadSequence.current) return;
        const records = new Map(data.map((setting) => [setting.key, setting]));
        addTranslationsToRecords(records, otherSiteTranslations);
        addTranslationsToRecords(records, siteTranslations, { force: true });
        const sectionValues = {
          'aboutIntroParagraphs': sections.find((section) => section.sectionKey === 'intro')?.content,
          biography: sections.find((section) => section.sectionKey === 'biography')?.content,
          quickFacts: sections.find((section) => section.sectionKey === 'quick-facts')?.extraJson,
          mediaSpotlightLinks: sections.find((section) => section.sectionKey === 'spotlight-links')?.extraJson,
        };
        Object.entries(sectionValues).forEach(([key, value]) => {
          if (value !== undefined && value !== null) setSectionSettingRecord(records, key, adminLanguage, value);
          else records.delete(languageSettingKey(key, adminLanguage));
        });
        setHomeSettingRecords(records);
        const nextDraft = buildDraftFromSettings(records, siteSettingDefaults, getSiteSettingKeysForConfig(config.key), adminLanguage);
        if (config.key === 'settings') {
          nextDraft.biographyDetails = readBiographyDetails(
            sections.find((section) => section.sectionKey === 'biography')?.extraJson,
            textToParagraphs(nextDraft.biography),
          );
        }
        loadedSettings.current[config.key + ':' + adminLanguage] = nextDraft;
        setSettingsDraft({
          ...nextDraft,
          ...getPageEdits(config.key, 'settings', adminLanguage),
          ...getPageEdits(config.key, 'settings', 'shared'),
        });
        setTranslationDraft({ ...buildTranslationDraft(records, adminLanguage), ...getPageEdits(config.key, 'text', adminLanguage) });
        setHomePreviewBooks([]);
        setItems([]);
        return;
      }

      if (config.key === 'poetry-house') {
        const sections = await request(`/api/page-sections/poetry-house?lang=${adminLanguage}&fallback=false`);
        if (sequence !== loadSequence.current) return;
        const nextDraft = buildPoetryHouseDraft(sections);
        loadedPoetryHouse.current[adminLanguage] = nextDraft;
        setPoetryHouseDraft({ ...nextDraft, ...getPageEdits(config.key, 'poetry-house', adminLanguage) });
        setHomePreviewBooks([]);
        setItems([]);
        return;
      }

      const collectionEndpoint = adminContentTranslationFields[config.key]
        ? `${config.endpoint}${config.endpoint.includes('?') ? '&' : '?'}lang=${encodeURIComponent(adminLanguage)}`
        : config.endpoint;
      const translationLanguageCodes = config.key === 'books' ? ['en', 'sq'] : [adminLanguage];
      const [data, settings] = adminContentTranslationFields[config.key]
        ? await Promise.all([
            request(collectionEndpoint),
            Promise.all(translationLanguageCodes.map((languageCode) => (
              request(`/api/content-translations?collection=${config.key}&lang=${languageCode}`)
            ))).then((groups) => groups.flat()),
          ])
        : [await request(collectionEndpoint), []];
      if (sequence !== loadSequence.current) return;
      const records = new Map(settings.flatMap((translation) => Object.entries(translation.fields ?? {}).map(([field, value]) => [
        contentTranslationKey(config.key, translation.parentId, field, translation.languageCode ?? adminLanguage),
        { value },
      ])));
      if (adminContentTranslationFields[config.key]) {
        setHomeSettingRecords(records);
      }
      const nextItems = Array.isArray(data)
        ? data.map((item) => applyAdminContentTranslations(config.key, item, records, adminLanguage))
        : [];
      setHomePreviewBooks([]);
      setItems(config.key === 'gallery' ? nextItems.map((item) => ({
        ...item, caption: galleryCaptionEdits.current[adminLanguage][item.id] ?? item.caption,
      })) : nextItems);
      if (isModalOpen) {
        const translatedItem = nextItems.find((item) => item.id === draft.id);
        recordBase.current = translatedItem ? buildRecordDraft(config, translatedItem, records, adminLanguage) : config.empty;
        setDraft({ ...recordBase.current, ...recordEdits.current.shared, ...recordEdits.current[adminLanguage] });
      }

      if (config.key === 'poems') {
        const languages = await request('/api/poems/languages');
        setPoemLanguageOptions(Array.isArray(languages) ? languages : []);
      }
    } catch (error) {
      if (sequence === loadSequence.current) setStatus(`Could not load ${config.label}: ${error.message}`);
    } finally {
      if (sequence === loadSequence.current) setIsLoading(false);
    }
  }

  useEffect(() => {
    loadItems(activeConfig);
  }, [activeConfig, adminLanguage]);

  useEffect(() => {
    const start = topbarStartRef.current;
    if (!start) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      setIsTopbarCompact(entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(start);
    return () => observer.disconnect();
  }, []);

  function updateDraft(key, value) {
    setDraft((current) => {
      const nextDraft = { ...current, [key]: typeof value === 'function' ? value(current[key]) : value };

      if (['books', 'news'].includes(activeConfig.key) && key === 'title' && !current.id && !isSlugEdited) {
        nextDraft.slug = slugFromText(value);
      }

      if (activeConfig.key === 'poems' && key === 'title' && !current.id) {
        nextDraft.slug = slugFromText(value);
      }

      if (activeConfig.key === 'awards' && key === 'title' && !current.id) {
        nextDraft.slug = slugFromText(value);
      }

      if (activeConfig.key === 'news' && ['videoType', 'videoUrl'].includes(key)) {
        const nextVideoType = String(nextDraft.videoType || '').toLowerCase();
        const nextVideoUrl = nextDraft.videoUrl || '';
        const youtubeThumbnail = nextVideoType === 'youtube' ? getYouTubeThumbnailUrl(nextVideoUrl) : '';

        if (youtubeThumbnail) {
          if (!current.imagePath || isYouTubeThumbnail(current.imagePath)) {
            nextDraft.imagePath = youtubeThumbnail;
          }

          if (!current.thumbnailImagePath || isYouTubeThumbnail(current.thumbnailImagePath)) {
            nextDraft.thumbnailImagePath = youtubeThumbnail;
          }
        }
      }

      if (activeConfig.key === 'video-poetry') {
        const nextType = String(nextDraft.type || '').toLowerCase();

        if (key === 'type') {
          if (nextType === 'youtube') {
            nextDraft.filename = '';
            nextDraft.thumbnailImagePath = getYouTubeThumbnailUrl(nextDraft.url) || '';
          }

          if (nextType === 'local') {
            nextDraft.thumbnailImagePath = '';
            nextDraft.filename = '';
            nextDraft.previewTime = nextDraft.previewTime || '';
          }
        }

        if (nextType === 'youtube' && key === 'url') {
          nextDraft.thumbnailImagePath = getYouTubeThumbnailUrl(value) || '';
          nextDraft.filename = '';
        }
      }

      return nextDraft;
    });
  }

  function updateField(key, value) {
    if (['books', 'news'].includes(activeConfig.key) && key === 'slug') {
      setIsSlugEdited(Boolean(value));
    }

    updateDraft(key, value);
  }

  function switchModule(key) {
    if (savingEditor.current || isSavingHomepage || editorUploads || siteChromeBusy) return;
    if (modulesWithoutAdminLanguageSwitch.has(key)) {
      setAdminLanguage('en');
    }

    setActiveKey(key);
    setSearchTerm('');
    setPoemLanguageFilter('all');
    setPreviewItem(null);
    setIsModalOpen(false);
    setIsSlugEdited(false);
    setUserStatus('');
  }

  function updateHomeDraft(key, value) {
    const scope = globalSiteSettingKeys.has(key) ? 'shared' : adminLanguage;
    setHomeEdits((current) => ({ ...current, [scope]: { ...current[scope], [key]: value } }));
  }

  function updateSettingsDraft(key, value) {
    storePageEdit('settings', key, value, key === 'aboutPortraitPath' ? 'shared' : adminLanguage);
    setSettingsDraft((current) => ({ ...current, [key]: value }));
  }

  function updatePoetryHouseDraft(key, value) {
    storePageEdit('poetry-house', key, value);
    setPoetryHouseDraft((current) => ({ ...current, [key]: value }));
  }

  function updateTranslationDraft(key, value) {
    storePageEdit('text', key, value);
    setTranslationDraft((current) => ({ ...current, [key]: value }));
  }

  function getPageEdits(module, kind, language) {
    return pageEdits.current[`${module}:${kind}:${language}`] ?? {};
  }

  function storePageEdit(kind, key, value, language = adminLanguage) {
    const bucket = `${activeConfig.key}:${kind}:${language}`;
    pageEdits.current[bucket] = { ...pageEdits.current[bucket], [key]: value };
  }

  function rememberRecordEdits() {
    const translatedFields = adminContentTranslationFields[activeConfig.key];
    if (!isModalOpen || !translatedFields) return;

    for (const [key, value] of Object.entries(draft)) {
      const scope = translatedFields.includes(key) ? adminLanguage : 'shared';
      if (Object.is(value, recordBase.current[key])) delete recordEdits.current[scope][key];
      else recordEdits.current[scope][key] = value;
    }
  }

  function switchEditingLanguage(language) {
    if (language === adminLanguage || isLoading || savingEditor.current || isSavingHomepage || siteChromeBusy || homeImageUploading || editorUploads) return;
    rememberRecordEdits();
    setIsLoading(true);
    setAdminLanguage(language);
  }

  function startEditorSave() {
    if (savingEditor.current || isLoading || siteChromeBusy || editorUploads) return false;
    savingEditor.current = true;
    setIsSavingEditor(true);
    return true;
  }

  function finishEditorSave() {
    savingEditor.current = false;
    setIsSavingEditor(false);
  }

  async function savePageText(keys) {
    const results = await Promise.allSettled(['en', 'sq'].flatMap((language) => Object.entries(getPageEdits(activeConfig.key, 'text', language))
      .filter(([key]) => keys.includes(key))
      .map(([key, value]) => saveSiteTranslationRecord(key, language, value))));
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) throw failed.reason;
  }

  function clearPageEdits() {
    for (const key of Object.keys(pageEdits.current)) {
      if (key.startsWith(`${activeConfig.key}:`)) delete pageEdits.current[key];
    }
  }

  function openNewModal() {
    recordBase.current = activeConfig.empty;
    recordEdits.current = { shared: {}, en: {}, sq: {} };
    setDraft(activeConfig.empty);
    setIsSlugEdited(false);
    setIsModalOpen(true);
  }

  function openEditModal(item) {
    recordBase.current = buildRecordDraft(activeConfig, item, homeSettingRecords, adminLanguage);
    recordEdits.current = { shared: {}, en: {}, sq: {} };
    setDraft(recordBase.current);
    setIsSlugEdited(true);
    setIsModalOpen(true);
  }

  async function saveSettingRecord(key, value) {
    const existing = homeSettingRecords.get(key);

    if (existing) {
      await request(`/api/site-settings/${existing.id}`, {
        method: 'PUT',
        body: JSON.stringify({ id: existing.id, key, value: value ?? '' }),
      });
      return;
    }

    await request('/api/site-settings', {
      method: 'POST',
      body: JSON.stringify({ key, value: value ?? '' }),
    });
  }

  async function saveSiteTranslationRecord(key, language, value) {
    await request('/api/site-translations', {
      method: 'POST',
      body: JSON.stringify({
        key,
        languageCode: language,
        value: value ?? '',
      }),
    });
  }

  async function saveContentTranslationRecord(collection, parentId, language, fields) {
    await request('/api/content-translations', {
      method: 'POST',
      body: JSON.stringify({
        collection,
        parentId: String(parentId),
        languageCode: language,
        fields,
      }),
    });
  }

  async function savePageSectionTranslation(pageKey, sectionKey, language, fields) {
    await request(`/api/page-sections/${pageKey}/${sectionKey}/translations`, {
      method: 'POST',
      body: JSON.stringify({
        languageCode: language,
        title: fields.title ?? null,
        subtitle: fields.subtitle ?? null,
        content: fields.content ?? null,
        extraJson: fields.extraJson ?? null,
      }),
    });
  }

  async function refreshAfterMutation(successMessage, config = activeConfig) {
    setStatus(successMessage);
    try {
      await loadItems(config, { preserveStatus: true });
      setStatus(successMessage);
    } catch (error) {
      setStatus(`${successMessage} Refresh failed: ${error.message}`);
    }
  }

  async function saveHomepage(event) {
    event.preventDefault();
    if (homeImageUploading || isLoading || isSavingHomepage) return;
    setIsSavingHomepage(true);
    setStatus('Saving homepage changes...');

    try {
      const saveRequests = Object.entries(homeEdits.shared).map(([key, value]) => saveSettingRecord(key, value));
      const heroRequests = [];
      for (const language of ['en', 'sq']) {
        const { heroTitle, heroText, ...localizedEdits } = homeEdits[language];
        if (heroTitle !== undefined || heroText !== undefined) {
          heroRequests.push(() => savePageSectionTranslation('home', 'hero', language, {
            title: heroTitle,
            content: heroText,
          }));
        }
        for (const [key, value] of Object.entries(localizedEdits)) {
          saveRequests.push(saveSiteTranslationRecord(key, language, value));
        }
      }
      if (heroRequests.length) {
        saveRequests.push((async () => {
          for (const saveHero of heroRequests) await saveHero();
        })());
      }

      const results = await Promise.allSettled(saveRequests);
      const failed = results.find((result) => result.status === 'rejected');
      if (failed) throw failed.reason;

      setLoadedHomepage((current) => ({
        shared: { ...current.shared, ...homeEdits.shared },
        en: { ...current.en, ...homeEdits.en },
        sq: { ...current.sq, ...homeEdits.sq },
      }));
      setHomeEdits((current) => Object.fromEntries(
        Object.entries(current).map(([scope, edits]) => [
          scope,
          Object.fromEntries(Object.entries(edits).filter(([key, value]) => value !== homeEdits[scope][key])),
        ]),
      ));
      setStatus('Homepage changes saved.');
    } catch (error) {
      setStatus(`Homepage save failed: ${error.message}`);
    } finally {
      setIsSavingHomepage(false);
    }
  }

  async function saveSettings(event) {
    event.preventDefault();
    if (!startEditorSave()) return;
    setStatus('Saving site settings...');

    try {
      const module = activeConfig.key;
      const languageDrafts = ['en', 'sq'].map((language) => ({
        language,
        edits: getPageEdits(module, 'settings', language),
        base: loadedSettings.current[`${module}:${language}`],
      }));
      for (const { language, edits } of languageDrafts) {
        if (edits.biographyEditor?.chapters.some(({ title, text }) => text.trim() && !title.trim())) {
          throw new Error(`Add a heading to each biography section with text in ${language === 'sq' ? 'ALB' : 'EN'}.`);
        }
      }
      for (const [key, value] of Object.entries(getPageEdits(module, 'settings', 'shared'))) {
        await saveSettingRecord(key, value);
      }
      for (const { language, edits, base } of languageDrafts) {
        if ('aboutIntroParagraphs' in edits) {
          await savePageSectionTranslation('about', 'intro', language, { content: serializeSiteSettingValue('aboutIntroParagraphs', edits.aboutIntroParagraphs) });
        }
        if ('biographyEditor' in edits) {
          const details = getEditedBiographyDetails({ ...base, ...edits });
          await savePageSectionTranslation('about', 'biography', language, {
            content: JSON.stringify(details.chapters.flatMap((chapter) => chapter.paragraphs)),
            extraJson: JSON.stringify(details),
          });
        }
        if ('quickFacts' in edits) {
          await savePageSectionTranslation('about', 'quick-facts', language, { extraJson: serializeSiteSettingValue('quickFacts', edits.quickFacts) });
        }
        if ('mediaSpotlightLinks' in edits) {
          await savePageSectionTranslation('media', 'spotlight-links', language, { extraJson: serializeSiteSettingValue('mediaSpotlightLinks', edits.mediaSpotlightLinks) });
        }
      }
      if (module === 'settings') await savePageText(aboutTranslationKeys);
      clearPageEdits();
      await refreshAfterMutation(`${activeConfig.label} saved.`);
    } catch (error) {
      setStatus(`Site settings save failed: ${error.message}`);
    } finally {
      finishEditorSave();
    }
  }

  async function saveTranslations(event) {
    event.preventDefault();
    if (!startEditorSave()) return;
    setStatus('Saving page text...');

    try {
      await savePageText(editableTranslationGroups.flatMap((group) => group.keys));
      clearPageEdits();
      await refreshAfterMutation('Page text saved.');
    } catch (error) {
      setStatus(`Page text save failed: ${error.message}`);
    } finally {
      finishEditorSave();
    }
  }

  function updateSiteChrome(field, value) {
    storePageEdit('chrome', field, value, 'shared');
    setSiteChromeDraft((current) => ({ ...current, [field]: value }));
  }

  async function uploadSiteLogo(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const body = new FormData();
    body.append('file', file);
    setSiteChromeBusy(true);
    try {
      const uploaded = await request('/api/uploads/settings', { method: 'POST', body });
      updateSiteChrome('logoPath', uploaded.path);
      setStatus('Logo uploaded. Save changes to publish it.');
    } catch (error) {
      setStatus(`Logo upload failed: ${handleRequestError(error)}`);
    } finally {
      setSiteChromeBusy(false);
      input.value = '';
    }
  }

  async function saveSiteChrome(event) {
    event.preventDefault();
    const { section, ...draftToSave } = siteChromeDraft;
    const isNavigation = activeConfig.key === 'navigation';
    const linkRows = isNavigation
      ? siteChromeDraft.links.flatMap((link) => [link, ...(link.children ?? [])])
      : [...siteChromeDraft.navigation, ...siteChromeDraft.work];
    const validLinks = linkRows.every(({ to }) => isInternalSiteLink(to.trim()) || isExternalSiteLink(to.trim()));
    const validSocial = (siteChromeDraft.social ?? []).every(({ url }) => isExternalSiteLink(url.trim()));
    const logoPath = (siteChromeDraft.logoPath ?? '').trim();
    if (!validLinks || !validSocial || (logoPath && !isInternalSiteLink(logoPath) && !isExternalSiteLink(logoPath))) {
      setStatus('Use a site path starting with / or an http(s) URL. Social links need an http(s) URL.');
      return;
    }

    if (!startEditorSave()) return;
    try {
      await saveSettingRecord(siteChromeKeys[section], JSON.stringify({ ...draftToSave, logoPath }, (_key, value) =>
        typeof value === 'string' ? value.trim() : value
      ));
      notifySiteChromeUpdated();
      if (!isNavigation) {
        await savePageText(footerTextKeys);
      }
      clearPageEdits();
      await refreshAfterMutation(`${activeConfig.label} saved.`);
    } catch (error) {
      setStatus(`${activeConfig.label} save failed: ${handleRequestError(error)}`);
    } finally {
      finishEditorSave();
    }
  }

  async function saveDraft(event) {
    event.preventDefault();
    rememberRecordEdits();
    const edits = recordEdits.current;
    const isFeatured = edits.shared.isFeatured ?? draft.isFeatured;
    if (activeConfig.key === 'awards' && isFeatured
      && !items.some((item) => item.id === draft.id && item.isFeatured)
      && items.filter((item) => item.isFeatured).length >= 3) {
      setStatus('Uncheck Featured on another award before featuring this one.');
      return;
    }

    if (!startEditorSave()) return;
    setStatus(activeConfig.key === 'news' ? 'Saving news...' : 'Saving...');
    try {
      const translatedFields = adminContentTranslationFields[activeConfig.key] ?? [];
      const bilingual = translatedFields.length > 0;
      const primaryLanguage = draft.id || Object.keys(edits.en).length ? 'en'
        : Object.keys(edits.sq).length ? 'sq' : adminLanguage;
      const saveRecord = !bilingual || !draft.id || Object.keys(edits.en).length > 0 || Object.keys(edits.shared).length > 0;
      let primaryDraft = draft;

      if (bilingual && saveRecord) {
        let base = recordBase.current;
        if (draft.id && adminLanguage !== 'en') {
          const separator = activeConfig.endpoint.includes('?') ? '&' : '?';
          const records = await request(`${activeConfig.endpoint}${separator}lang=en`);
          const englishRecord = records.find((item) => item.id === draft.id);
          if (!englishRecord) throw new Error('Could not load the English record.');
          base = normalizeItem(activeConfig, englishRecord);
        }
        primaryDraft = { ...base, ...edits.shared, ...edits[primaryLanguage] };
      }

      const draftToSave = {
        ...primaryDraft,
        ...(activeConfig.key === 'books'
          ? {
              slug: primaryDraft.slug || slugFromText(primaryDraft.title || 'book'),
            }
          : {}),
        ...(activeConfig.key === 'news'
          ? {
              slug: slugFromText(primaryDraft.title || primaryDraft.slug || 'news'),
              ...(String(primaryDraft.videoType || '').toLowerCase() === 'youtube' && getYouTubeThumbnailUrl(primaryDraft.videoUrl)
                ? {
                    imagePath: primaryDraft.imagePath || getYouTubeThumbnailUrl(primaryDraft.videoUrl),
                    thumbnailImagePath: primaryDraft.thumbnailImagePath || getYouTubeThumbnailUrl(primaryDraft.videoUrl),
                  }
                : {}),
            }
          : {}),
        ...(activeConfig.key === 'poems'
          ? {
              slug: primaryDraft.slug || slugFromText(primaryDraft.title || 'poem'),
              excerpt: primaryDraft.excerpt || buildExcerptFromBody(primaryDraft.body),
              displayOrder: primaryDraft.displayOrder ?? items.length,
            }
          : {}),
        ...(activeConfig.key === 'video-poetry'
          ? {
              slug: primaryDraft.slug || slugFromText(primaryDraft.title || 'video'),
              type: String(primaryDraft.type || 'youtube').toLowerCase(),
              filename: String(primaryDraft.type || '').toLowerCase() === 'local' && !primaryDraft.url ? primaryDraft.filename : '',
              thumbnailImagePath: String(primaryDraft.type || '').toLowerCase() === 'youtube'
                ? getYouTubeThumbnailUrl(primaryDraft.url) || primaryDraft.thumbnailImagePath
                : '',
              displayOrder: primaryDraft.displayOrder ?? items.length,
            }
          : {}),
        ...(activeConfig.key === 'awards' ? { slug: primaryDraft.slug || slugFromText(primaryDraft.title || 'award') } : {}),
      };
      let savedId = draft.id;
      if (saveRecord && savedId) {
        await request(`${activeConfig.endpoint}/${savedId}`, { method: 'PUT', body: JSON.stringify(toPayload(draftToSave)) });
      } else if (saveRecord) {
        const savedItem = await request(activeConfig.endpoint, {
          method: 'POST',
          body: JSON.stringify(toPayload(draftToSave)),
        });
        savedId = savedItem.id;
        recordBase.current = { ...recordBase.current, id: savedId };
        setDraft((current) => ({ ...current, id: savedId }));
        if (bilingual) {
          edits[primaryLanguage] = Object.fromEntries(translatedFields.map((field) => [field, draftToSave[field] ?? '']));
        }
      }

      if (bilingual && savedId) {
        for (const language of ['en', 'sq']) {
          const fields = Object.fromEntries(Object.entries(edits[language]).map(([key, value]) => [key, value ?? '']));
          if (Object.keys(fields).length) await saveContentTranslationRecord(activeConfig.key, savedId, language, fields);
        }
      }

      if (activeConfig.key === 'books') notifyBooksUpdated();
      setIsModalOpen(false);
      recordEdits.current = { shared: {}, en: {}, sq: {} };
      await refreshAfterMutation(activeConfig.key === 'news' ? 'Your news was saved successfully.' : 'Saved.');
    } catch (error) {
      setStatus(`Save failed: ${error.message}`);
    } finally {
      finishEditorSave();
    }
  }

  function closeConfirmDialog() {
    setConfirmDialog(null);
  }

  function askDeleteDraft() {
    if (!draft.id) return;
    setConfirmDialog({
      type: 'delete-draft',
      kicker: activeConfig.label,
      title: 'Delete this item?',
      message: 'This will remove the item from the database.',
      confirmLabel: 'Delete',
      destructive: true,
    });
  }

  async function deleteDraft() {
    if (!draft.id) return;
    closeConfirmDialog();
    setStatus('Deleting...');
    try {
      await request(`${activeConfig.endpoint}/${draft.id}`, { method: 'DELETE' });
      setIsModalOpen(false);
      await refreshAfterMutation('Deleted.');
    } catch (error) {
      setStatus(`Delete failed: ${error.message}`);
    }
  }

  function askDeleteItem(item) {
    if (!item.id) return;
    setConfirmDialog({
      type: 'delete-item',
      item,
      kicker: activeConfig.label,
      title: 'Delete this item?',
      message: item.title || item.caption || item.authorName || 'This will remove the item from the database.',
      confirmLabel: 'Delete',
      destructive: true,
    });
  }

  async function deleteItem(item) {
    if (!item.id) return;
    closeConfirmDialog();
    setStatus('Deleting...');
    try {
      await request(`${activeConfig.endpoint}/${item.id}`, { method: 'DELETE' });
      if (activeConfig.key === 'gallery') {
        delete galleryCaptionEdits.current.en[item.id];
        delete galleryCaptionEdits.current.sq[item.id];
      }
      setPreviewItem(null);
      await refreshAfterMutation('Deleted.');
    } catch (error) {
      setStatus(`Delete failed: ${error.message}`);
    }
  }

  function updateGalleryCaption(itemId, caption) {
    galleryCaptionEdits.current[adminLanguage][itemId] = caption;
    setItems((currentItems) => currentItems.map((item) => (
      item.id === itemId ? { ...item, caption } : item
    )));
    setPreviewItem((currentItem) => (
      currentItem?.id === itemId ? { ...currentItem, caption } : currentItem
    ));
  }

  async function persistGalleryOrder(nextItems) {
    if (!startEditorSave()) return;
    try {
      const galleryItems = sortNewestAdminItems('gallery', nextItems)
        .map((item, index) => ({ ...item, displayOrder: index }));

      await saveGalleryPositions(galleryItems);
      setStatus('Gallery order saved.');
    } catch (error) {
      setStatus(`Gallery order save failed: ${error.message}`);
      await loadItems(activeConfig);
    } finally {
      finishEditorSave();
    }
  }

  async function saveGalleryPositions(itemsToMove) {
    const savedItems = await request('/api/gallery?lang=en');
    const positions = new Map(itemsToMove.map(({ id, displayOrder }) => [id, displayOrder]));
    const results = await Promise.allSettled(savedItems.filter(({ id }) => positions.has(id)).map((item) => (
      request(`/api/gallery/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify(toPayload({ ...item, displayOrder: positions.get(item.id) })),
      })
    )));
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) throw failed.reason;
  }

  function moveGalleryItem(targetId) {
    if (!draggedGalleryId || draggedGalleryId === targetId) return;

    setItems((currentItems) => {
      const orderedGallery = sortNewestAdminItems('gallery', currentItems);
      const fromIndex = orderedGallery.findIndex((item) => item.id === draggedGalleryId);
      const toIndex = orderedGallery.findIndex((item) => item.id === targetId);
      if (fromIndex < 0 || toIndex < 0) return currentItems;

      const nextOrderedGallery = [...orderedGallery];
      const [movedItem] = nextOrderedGallery.splice(fromIndex, 1);
      nextOrderedGallery.splice(toIndex, 0, movedItem);

      const nextItems = nextOrderedGallery.map((item, index) => ({ ...item, displayOrder: index }));
      setPendingGalleryOrder(nextItems);
      return nextItems;
    });
  }

  function finishGalleryDrag() {
    setDraggedGalleryId(null);
    if (!pendingGalleryOrder) return;

    void persistGalleryOrder(pendingGalleryOrder);
    setPendingGalleryOrder(null);
  }

  async function saveGalleryCaption(item) {
    if (!item.id || !startEditorSave()) return;

    setStatus('Saving captions...');
    try {
      for (const language of ['en', 'sq']) {
        const edits = galleryCaptionEdits.current[language];
        if (!(item.id in edits)) continue;
        await saveContentTranslationRecord('gallery', item.id, language, { caption: edits[item.id] });
        delete edits[item.id];
      }
      await refreshAfterMutation('Captions saved.');
    } catch (error) {
      setStatus(`Caption save failed: ${error.message}`);
    } finally {
      finishEditorSave();
    }
  }

  async function uploadFile(event, targetField) {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    setEditorUploads((count) => count + 1);
    setStatus('Uploading...');
    try {
      const data = await request(`/api/uploads/${activeConfig.uploadFolder}`, {
        method: 'POST',
        body: formData,
      });
      updateDraft(targetField, data.path);
      setStatus('Uploaded.');
    } catch (error) {
      setStatus(`Upload failed: ${error.message}`);
    } finally {
      setEditorUploads((count) => count - 1);
      event.target.value = '';
    }
  }

  async function uploadNewsGalleryImages(files) {
    setEditorUploads((count) => count + 1);
    setStatus(files.length > 1 ? 'Uploading gallery images...' : 'Uploading gallery image...');

    const uploadedPaths = [];
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);

        const data = await request(`/api/uploads/${activeConfig.uploadFolder}`, {
          method: 'POST',
          body: formData,
        });

        uploadedPaths.push(data.path);
      }

      setStatus(files.length > 1 ? 'Gallery images uploaded.' : 'Gallery image uploaded.');
    } catch (error) {
      setStatus(`Photo upload failed: ${error.message}`);
    } finally {
      if (uploadedPaths.length) {
        updateDraft('galleryImagesJson', (value) => galleryImagesToPayload([...galleryImagesToRows(value), ...uploadedPaths]));
      }
      setEditorUploads((count) => count - 1);
    }
  }

  async function uploadHomeFile(event, targetField) {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    setHomeImageUploading(true);
    setStatus('Uploading...');
    try {
      const data = await request('/api/uploads/homepage', {
        method: 'POST',
        body: formData,
      });
      updateHomeDraft(targetField, data.path);
      setStatus('Image uploaded. Save homepage to publish the change.');
    } catch (error) {
      setStatus(`Upload failed: ${error.message}`);
    } finally {
      setHomeImageUploading(false);
      event.target.value = '';
    }
  }

  async function uploadSettingFile(event, targetField, folder = 'settings') {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    setEditorUploads((count) => count + 1);
    setStatus('Uploading...');
    try {
      const data = await request(`/api/uploads/${folder}`, {
        method: 'POST',
        body: formData,
      });
      updateSettingsDraft(targetField, data.path);
      setStatus('Uploaded.');
    } catch (error) {
      setStatus(`Upload failed: ${error.message}`);
    } finally {
      setEditorUploads((count) => count - 1);
      event.target.value = '';
    }
  }

  async function uploadGalleryFiles(event) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0 || !startEditorSave()) return;

    setStatus('Uploading gallery images...');
    try {
      if (items.length) await saveGalleryPositions(items.map(({ id, displayOrder }) => ({
        id, displayOrder: Number(displayOrder || 0) + files.length,
      })));

      for (const [index, file] of files.entries()) {
        const formData = new FormData();
        formData.append('file', file);
        const data = await request('/api/uploads/gallery', {
          method: 'POST',
          body: formData,
        });

        const caption = file.name.replace(/\.[^.]+$/, '');
        const image = await request('/api/gallery', {
          method: 'POST',
          body: JSON.stringify({
            imagePath: data.path,
            caption,
            displayOrder: index,
            isFeatured: false,
          }),
        });
        if (image?.id) {
          await saveContentTranslationRecord('gallery', image.id, adminLanguage, { caption });
        }
      }

      setStatus('Gallery images uploaded.');
      await loadItems(activeConfig);
    } catch (error) {
      setStatus(`Gallery upload failed: ${error.message}`);
    } finally {
      finishEditorSave();
      event.target.value = '';
    }
  }

  function confirmCurrentDialog() {
    if (confirmDialog?.type === 'delete-draft') {
      deleteDraft();
      return;
    }

    if (confirmDialog?.type === 'delete-item') {
      deleteItem(confirmDialog.item);
      return;
    }

  }

  async function logoutAdmin() {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } catch {
      // The local session should still leave the admin area if logout cannot reach the server.
    }

    window.location.assign(APP_BASE);
  }

  async function saveUserProfile(event) {
    event.preventDefault();
    setUserStatus('');

    if (userDraft.displayName.trim().length < 2) {
      setUserStatus('Name must be at least 2 characters.');
      return;
    }

    if (userDraft.username.trim().length < 3) {
      setUserStatus('Username must be at least 3 characters.');
      return;
    }

    if (!userDraft.currentPassword) {
      setUserStatus('Current password is required to save changes.');
      return;
    }

    if (userDraft.newPassword || userDraft.confirmPassword) {
      if (userDraft.newPassword !== userDraft.confirmPassword) {
        setUserStatus('New passwords do not match.');
        return;
      }

      const passwordError = getPasswordValidationError(userDraft.newPassword);
      if (passwordError) {
        setUserStatus(passwordError);
        return;
      }
    }

    setUserStatus('Saving user...');

    try {
      const updatedUser = await request('/api/auth/me', {
        method: 'PUT',
        body: JSON.stringify({
          displayName: userDraft.displayName,
          username: userDraft.username,
          currentPassword: userDraft.currentPassword,
          newPassword: userDraft.newPassword || null,
        }),
      });
      const nextUser = {
        displayName: updatedUser.displayName || userDraft.displayName,
        username: updatedUser.username || userDraft.username,
      };
      setAdminUser(nextUser);
      setUserDraft({
        displayName: nextUser.displayName,
        username: nextUser.username,
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setUserStatus('User saved.');
    } catch (error) {
      setUserStatus(`User save failed: ${error.message}`);
    }
  }

  const adminInitials = adminUser.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'A';

  function selectModule(key) {
    switchModule(key);
    setIsMobileNavOpen(false);
  }

  async function uploadPoetryHouseFile(event, rowIndex, collectionKey) {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    setEditorUploads((count) => count + 1);
    setStatus('Uploading...');
    try {
      const data = await request('/api/uploads/poetryhouse', {
        method: 'POST',
        body: formData,
      });
      const rows = [...(getPageEdits(activeConfig.key, 'poetry-house', adminLanguage)[collectionKey]
        ?? loadedPoetryHouse.current[adminLanguage]?.[collectionKey] ?? [])];
      rows[rowIndex] = {
        ...(rows[rowIndex] ?? {}),
        [collectionKey === 'externalNews' ? 'image' : 'src']: data.path,
      };
      updatePoetryHouseDraft(collectionKey, rows);
      setStatus('Uploaded.');
    } catch (error) {
      setStatus(`Upload failed: ${error.message}`);
    } finally {
      setEditorUploads((count) => count - 1);
      event.target.value = '';
    }
  }

  async function savePoetryHouse(event) {
    event.preventDefault();
    if (!startEditorSave()) return;
    setStatus('Saving Poetry House...');

    try {
      for (const language of ['en', 'sq']) {
        const edits = getPageEdits('poetry-house', 'poetry-house', language);
        const keys = Object.keys(edits);
        if (!keys.length) continue;
        const content = { ...loadedPoetryHouse.current[language], ...edits };
        const sectionsToSave = [
          ['hero', {
            title: content.heroTitle,
            subtitle: content.heroSubtitle,
            content: content.heroContent,
            extraJson: JSON.stringify({
              ...content.heroExtra,
              eyebrow: content.heroEyebrow,
              buttonLabel: content.heroButtonLabel,
              ctaLabel: content.videoReportLinkLabel,
              location: content.locationFact.trim(),
              space: content.spaceFact.trim(),
              founder: content.founderFact.trim(),
            }),
          }],
          ['video', {
            title: content.videoTitle,
            content: content.videoContent,
            extraJson: JSON.stringify({
              ...content.videoExtra,
              eyebrow: content.videoEyebrow,
              videoUrl: content.videoUrl,
            }),
          }],
          ['gallery', {
            title: content.galleryTitle,
            content: content.galleryContent,
            extraJson: JSON.stringify({
              ...content.galleryExtra,
              eyebrow: content.galleryEyebrow,
              images: poetryHouseGalleryToPayload(content.galleryImages),
            }),
          }],
          ['news', {
            title: content.newsTitle,
            content: content.newsContent,
            extraJson: JSON.stringify({
              ...content.newsExtra,
              eyebrow: content.newsEyebrow,
              emptyText: content.newsEmptyText,
              externalNews: poetryHouseExternalNewsToPayload(content.externalNews),
            }),
          }],
        ];

        for (const [sectionKey, fields] of sectionsToSave) {
          const changed = keys.some((key) => (key !== 'videoReportLinkLabel' && key.startsWith(sectionKey))
            || (sectionKey === 'hero' && (key.endsWith('Fact') || key === 'videoReportLinkLabel'))
            || (sectionKey === 'news' && key === 'externalNews'));
          if (changed) await savePageSectionTranslation('poetry-house', sectionKey, language, fields);
        }
      }

      clearPageEdits();
      await refreshAfterMutation('Poetry House saved.');
    } catch (error) {
      setStatus(`Poetry House save failed: ${error.message}`);
    } finally {
      finishEditorSave();
    }
  }

  const editorBusy = isLoading || isSavingEditor || isSavingHomepage || editorUploads > 0 || siteChromeBusy || homeImageUploading;
  const editingLanguages = (
    <div className="admin-language-switch" aria-label="Editing language">
      {languageOptions.map((option) => (
        <button
          className={adminLanguage === option.code ? 'is-active' : ''}
          key={option.code}
          type="button"
          onClick={() => switchEditingLanguage(option.code)}
          disabled={editorBusy}
          aria-pressed={adminLanguage === option.code}
          title={`Edit ${option.label} content`}
        >
          {option.shortLabel}
        </button>
      ))}
    </div>
  );

  return (
    <main className={`admin-shell${adminLanguage === 'sq' ? ' is-albanian-language' : ''}`}>
      <aside className={`admin-sidebar${isMobileNavOpen ? ' is-open' : ''}`} aria-label="Admin navigation">
        <div className="admin-brand">
          <span className="admin-monogram" aria-hidden="true">LT</span>
          <div>
            <strong>Lulzim Tafa</strong>
            <small>Content Studio</small>
          </div>
          <button
            className="admin-nav-toggle"
            type="button"
            aria-expanded={isMobileNavOpen}
            aria-controls="admin-mobile-navigation"
            onClick={() => setIsMobileNavOpen((isOpen) => !isOpen)}
          >
            <span aria-hidden="true">{isMobileNavOpen ? '×' : '☰'}</span>
            Menu
          </button>
        </div>

        <nav className="admin-tabs" id="admin-mobile-navigation" aria-label="Admin modules">
          {moduleNavGroups.map((group) => (
            <div className="admin-nav-group" key={group.title}>
              <p className="admin-nav-group-heading">{group.title}</p>
              {group.moduleKeys.map((key) => {
                const config = getModuleConfig(key);
                if (!config) return null;

                return (
                  <button
                    key={config.key}
                    type="button"
                    className={config.key === activeKey ? 'is-active' : ''}
                    aria-current={config.key === activeKey ? 'page' : undefined}
                    onClick={() => selectModule(config.key)}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d={moduleIcons[config.key]} />
                    </svg>
                    {config.label}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <span>{adminInitials}</span>
          <div>
            <strong>{adminUser.displayName}</strong>
            <small>{adminUser.username}</small>
          </div>
          <button type="button" onClick={() => selectModule('edit-user')}>Edit User</button>
          <button type="button" onClick={logoutAdmin}>Log out</button>
        </div>
      </aside>

      <section className="admin-main">
        <div className="admin-topbar-start" ref={topbarStartRef} aria-hidden="true" />
        <header className={`admin-topbar${isTopbarCompact ? ' is-compact' : ''}`}>
          <div>
            <p className="admin-kicker">Website editor</p>
            <h1>{activeConfig.key === 'news' && isModalOpen ? (draft.id ? 'Edit News' : 'Add News') : activeConfig.label}</h1>
            <span>{moduleDescriptions[activeConfig.key] || 'Review current records, then edit or add content.'}</span>
          </div>
          {!['home', 'settings', 'page-text', 'media-links', 'poetry-house', 'edit-user', 'navigation', 'footer'].includes(activeConfig.key) && !(activeConfig.key === 'news' && isModalOpen) && (
            <div className="admin-topbar-actions">
            <label aria-label="Search admin records">
              <input type="search" placeholder="Search..." value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
            </label>
            </div>
          )}
          {activeConfig.key === 'home' && (
            <button className="admin-button is-save admin-workspace-save" type="submit" form="admin-homepage-form" disabled={homeImageUploading || isLoading || isSavingHomepage}>Save changes</button>
          )}
          <a className="admin-view-site" href={`${APP_BASE.replace(/\/$/, '')}${localizePublicPath(activeConfig.key === 'poetry-house' ? '/poetry-house' : '/', adminLanguage)}`} target="_blank" rel="noreferrer">
            {activeConfig.key === 'poetry-house' ? 'View Poetry House ↗' : 'View website ↗'}
          </a>
          {!modulesWithoutAdminLanguageSwitch.has(activeConfig.key) && editingLanguages}
        </header>

        {status ? (
          <div className={`admin-status is-${getStatusTone(status)}`} role="status" aria-live="polite">
            <p>{status}</p>
          </div>
        ) : null}

        <div style={{ display: 'contents' }} inert={editorBusy}>
        {activeConfig.key === 'edit-user' ? (
          <form className="admin-user-editor" onSubmit={saveUserProfile}>
            <section className="admin-settings-section">
              <h2>Admin account</h2>
              <p className="admin-section-help">Changes to username or password require the current password.</p>
              <div className="admin-form-grid">
                <label>
                  <span>Name</span>
                  <input
                    autoComplete="name"
                    value={userDraft.displayName}
                    onChange={(event) => updateUserDraft('displayName', event.target.value)}
                  />
                </label>
                <label>
                  <span>Login username</span>
                  <input
                    autoComplete="username"
                    value={userDraft.username}
                    onChange={(event) => updateUserDraft('username', event.target.value)}
                  />
                </label>
                <label className="is-wide">
                  <span>Current password</span>
                  <input
                    autoComplete="current-password"
                    type="password"
                    value={userDraft.currentPassword}
                    onChange={(event) => updateUserDraft('currentPassword', event.target.value)}
                  />
                </label>
              </div>
            </section>

            <section className="admin-settings-section">
              <h2>Password</h2>
              <p className="admin-section-help">Leave the new password fields empty if you only want to update the name or username.</p>
              <div className="admin-form-grid">
                <label>
                  <span>New password</span>
                  <input
                    autoComplete="new-password"
                    type="password"
                    value={userDraft.newPassword}
                    onChange={(event) => updateUserDraft('newPassword', event.target.value)}
                  />
                </label>
                <label>
                  <span>Confirm new password</span>
                  <input
                    autoComplete="new-password"
                    type="password"
                    value={userDraft.confirmPassword}
                    onChange={(event) => updateUserDraft('confirmPassword', event.target.value)}
                  />
                </label>
                <div className="admin-password-requirements is-wide">
                  {getPasswordRequirementState(userDraft.newPassword).map(([label, isMet]) => (
                    <span className={isMet ? 'is-met' : ''} key={label}>{label}</span>
                  ))}
                </div>
              </div>
            </section>

            {userStatus ? (
              <div className={`admin-status is-${getStatusTone(userStatus)}`} role="status" aria-live="polite">
                <p>{userStatus}</p>
              </div>
            ) : null}

            <div className="admin-settings-actions">
              <button className="admin-button is-save" type="submit">Save user</button>
            </div>
          </form>
        ) : activeConfig.key === 'home' ? (
          <form className="admin-homepage-editor admin-home-workspace" id="admin-homepage-form" onSubmit={saveHomepage}>
            <nav className="admin-editor admin-home-section-list" aria-label="Homepage sections">
              <h2>Page sections</h2>
              {homepageSections.map((section, index) => (
                <button
                  key={section.title}
                  type="button"
                  aria-current={index === homeSectionIndex ? 'true' : undefined}
                  onClick={() => setHomeSectionIndex(index)}
                >
                  {section.title}
                </button>
              ))}
            </nav>
            <section className="admin-editor admin-home-content-panel" aria-labelledby="admin-home-section-title">
              <div className="admin-editor-header"><h2>Content editor</h2></div>
              <div className="admin-home-editor-section">
                <div className="admin-home-editor-section-heading">
                  <h3 id="admin-home-section-title">{homeSection.title}</h3>
                  <p>{homeSection.description}</p>
                </div>
                <div className="admin-form-grid">
                  {(homeSection.translationKeys ?? homeSection.keys ?? [])
                    .filter((key) => homepageTranslationKeys.includes(key))
                    .map((key) => (
                      <HomeTranslationField fieldKey={key} key={key} onChange={updateHomeDraft} value={homeTranslationDraft[key] ?? ''} />
                    ))}
                  {(homeSection.fields ?? []).map((fieldKey) => (
                    <HomeDraftField
                      draft={homeDraft}
                      fieldKey={fieldKey}
                      key={fieldKey}
                      onChange={updateHomeDraft}
                      onUpload={uploadHomeFile}
                      uploading={homeImageUploading}
                    />
                  ))}
                </div>
              </div>
            </section>
            <section className="admin-editor admin-preview-panel" aria-label="Live homepage preview">
              <div className="admin-editor-header">
                <h2>Live preview</h2>
                <div className="admin-preview-devices" aria-label="Preview size">
                  {['desktop', 'mobile'].map((device) => (
                    <button key={device} type="button" aria-pressed={homePreviewDevice === device} onClick={() => setHomePreviewDevice(device)}>{device === 'desktop' ? 'Desktop' : 'Mobile'}</button>
                  ))}
                </div>
              </div>
              <div className="admin-preview-surface">
                <div className={`admin-preview-frame is-${homePreviewDevice}`}>
                  <div className="admin-preview-browser-bar">lulzimtafa / {adminLanguage}</div>
                  {!homeSection.preview ? (
                    <HomepagePreview draft={homeDraft} translationDraft={homeTranslationDraft} language={adminLanguage} />
                  ) : (
                    <HomepageSectionPreview type={homeSection.preview} draft={homeDraft} translationDraft={homeTranslationDraft}
                      language={adminLanguage} previewBooks={homePreviewBooks} />
                  )}
                </div>
              </div>
              <p className="admin-preview-note">Illustrative preview. Changes appear as you edit.</p>
            </section>
          </form>
        ) : siteChromeKeys[activeConfig.key] ? (
          siteChromeDraft?.section === activeConfig.key && !isLoading ? (
            <form className="admin-settings-editor" onSubmit={saveSiteChrome}>
              <AdminSiteLinks
                section={activeConfig.key}
                draft={siteChromeDraft}
                onChange={updateSiteChrome}
                onUpload={uploadSiteLogo}
                logoPreview={resolveAdminImagePath(siteChromeDraft.logoPath) || siteLogo}
                placeholder={(key, language) => key ? homeSettingRecords.get(translationRecordKey(key, language))?.value ?? '' : ''}
              />
              {activeConfig.key === 'footer' && (
                <section className="admin-settings-section">
                  <h2>Footer text</h2>
                  <div className="admin-form-grid">
                    {footerTextKeys.map((key) => (
                      <label key={key}>
                        <span>{getTranslationFieldLabel(key)}</span>
                        <input value={translationDraft[key] ?? ''} onChange={(event) => updateTranslationDraft(key, event.target.value)} />
                      </label>
                    ))}
                  </div>
                </section>
              )}
              <div className="admin-settings-actions">
                <button className="admin-button is-save" type="submit" disabled={siteChromeBusy}>Save {activeConfig.label.toLowerCase()}</button>
              </div>
            </form>
          ) : isLoading ? <p role="status">Loading {activeConfig.label.toLowerCase()}…</p> : null
        ) : activeConfig.key === 'page-text' ? (
          <form className="admin-settings-editor admin-page-labels-editor" onSubmit={saveTranslations}>
            {editableTranslationGroups.map((group) => (
              <details className="admin-settings-section admin-label-section" key={group.title} open>
                <summary className="admin-label-section-header">
                  <span aria-hidden="true">{translationGroupDetails[group.title]?.badge || group.title.slice(0, 3).toUpperCase()}</span>
                  <div>
                    <h2>{group.title}</h2>
                    <p className="admin-section-help">{translationGroupDetails[group.title]?.description || 'Text shown directly on the public website.'}</p>
                  </div>
                </summary>
                <TranslationGroupPreview group={group} draft={translationDraft} language={adminLanguage} />
                <div className="admin-form-grid">
                  {group.keys.map((key) => {
                    const value = translationDraft[key] ?? '';
                    const isLong = value.length > 80 || key.includes('Text') || key.includes('description') || key.includes('credit');

                    return (
                      <label className={isLong ? 'is-wide' : ''} key={key}>
                        <span>{getTranslationFieldLabel(key)}</span>
                        {isLong ? (
                          <textarea value={value} onChange={(event) => updateTranslationDraft(key, event.target.value)} rows={3} />
                        ) : (
                          <input value={value} onChange={(event) => updateTranslationDraft(key, event.target.value)} />
                        )}
                      </label>
                    );
                  })}
                </div>
              </details>
            ))}
            <div className="admin-settings-actions">
              <button className="admin-button is-save" type="submit"><span aria-hidden="true">✓</span>Save page text</button>
            </div>
          </form>
        ) : activeConfig.key === 'poetry-house' ? (
          <PoetryHouseEditor draft={poetryHouseDraft} onChange={updatePoetryHouseDraft} onUpload={uploadPoetryHouseFile} onSave={savePoetryHouse} />
        ) : activeConfig.key === 'settings' || activeConfig.key === 'media-links' ? (
          <form className="admin-settings-editor" onSubmit={saveSettings}>
            {getSiteSettingGroupsForConfig(activeConfig.key).map((group) => {
              const SectionTag = group.isAdvanced ? 'details' : 'section';

              return (
                <SectionTag className={`admin-settings-section${group.isAdvanced ? ' is-advanced' : ''}`} key={group.title}>
                  {group.isAdvanced ? <summary>{group.title}</summary> : <h2>{group.title}</h2>}
                  <div className="admin-form-grid">
                    {group.translationFields?.map(([key, label]) => (
                      <label key={key}>
                        <span>{label}</span>
                        <input value={translationDraft[key] ?? ''} onChange={(event) => updateTranslationDraft(key, event.target.value)} />
                      </label>
                    ))}
                    {group.fields.map(([key, label, type = 'text']) => key === 'biography' ? (
                      <BiographyChapterEditor
                        key={key}
                        draft={settingsDraft}
                        language={adminLanguage}
                        legacyTitle={getPreviewTranslation(translationDraft, 'about.lifeTitle') || 'Biography'}
                        defaultLabel={`${getPreviewTranslation(translationDraft, 'about.eyebrow')} / ${getPreviewTranslation(translationDraft, 'nav.biography')}`}
                        onChange={(value) => updateSettingsDraft('biographyEditor', value)}
                      />
                    ) : (
                      <div key={key} className={`admin-setting-field${type.includes('textarea') || type.includes('json') || siteSettingStructuredKeys.has(key) ? ' is-wide' : ''}`}>
                        <span>{label}</span>
                        <SiteSettingEditor
                          settingKey={key}
                          type={type}
                          value={settingsDraft[key]}
                          onChange={(value) => updateSettingsDraft(key, value)}
                        />
                        {key === 'aboutPortraitPath' ? (
                          <input className="admin-file-input" type="file" accept="image/*" onChange={(event) => uploadSettingFile(event, key, 'biography')} />
                        ) : null}
                      </div>
                    ))}
                  </div>
                </SectionTag>
              );
            })}
            {activeConfig.key === 'settings' && (
              <>
                <details className="admin-settings-section is-advanced">
                  <summary>Page headings and labels</summary>
                  <div className="admin-form-grid">
                    {aboutTranslationKeys.filter((key) => !aboutSectionTranslationKeys.has(key)).map((key) => {
                      const value = translationDraft[key] ?? '';
                      const isLong = value.length > 80 || key.includes('Text');

                      return (
                        <label className={isLong ? 'is-wide' : ''} key={key}>
                          <span>{getTranslationFieldLabel(key)}</span>
                          {isLong ? (
                            <textarea value={value} onChange={(event) => updateTranslationDraft(key, event.target.value)} rows={3} />
                          ) : (
                            <input value={value} onChange={(event) => updateTranslationDraft(key, event.target.value)} />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </details>
                <details className="admin-settings-section">
                  <summary>Preview About page</summary>
                  <BiographyPreview draft={settingsDraft} translationDraft={translationDraft} language={adminLanguage} />
                </details>
              </>
            )}
            <div className="admin-settings-actions">
              <button className="admin-button is-save" type="submit"><span aria-hidden="true">✓</span>Save {activeConfig.label}</button>
            </div>
          </form>
        ) : activeConfig.key === 'news' && isModalOpen ? (
            <NewsEditor
              draft={draft}
              updateDraft={updateDraft}
              uploadFile={uploadFile}
              uploadNewsGalleryImages={uploadNewsGalleryImages}
              photosBusy={editorBusy}
              saveDraft={saveDraft}
              onDelete={askDeleteDraft}
              onCancel={() => setIsModalOpen(false)}
            />
        ) : (
          <>
            {featuredAwards.length > 0 && (
              <section className="admin-awards-featured" aria-labelledby="admin-featured-awards">
                <header>
                  <div>
                    <h2 id="admin-featured-awards">Featured on the Awards page</h2>
                    <p>{featuredAwards.length} of 3 featured awards</p>
                  </div>
                  <a href={`${APP_BASE.replace(/\/$/, '')}${localizePublicPath('/awards', adminLanguage)}`} target="_blank" rel="noreferrer">View Awards page <span aria-hidden="true">&#8599;</span></a>
                </header>
                <div className="admin-awards-featured-grid">
                  {featuredAwards.map((award) => (
                    <article key={award.id} className="admin-award-feature">
                      <AwardEmblem slug={award.slug} icon={award.iconPath} />
                      <div>
                        <h3>{getRecordTitle(award)}</h3>
                        <p>{[award.year, award.location].filter(Boolean).join(' \u00b7 ')}</p>
                      </div>
                      <button type="button" onClick={() => openEditModal(award)} aria-label={`Edit ${getRecordTitle(award)}`}>Edit</button>
                    </article>
                  ))}
                </div>
              </section>
            )}
            <section className="admin-records-panel">
              <div className="admin-list-header">
                <div>
                  <h2>Current {activeConfig.label}</h2>
                  <p>{filteredItems.length} records shown</p>
                </div>
                <div className="admin-list-controls">
                  {activeConfig.key === 'poems' && (
                    <label>
                      <span>Language</span>
                      <select value={poemLanguageFilter} onChange={(event) => setPoemLanguageFilter(event.target.value)}>
                        <option value="all">All languages</option>
                        {poemLanguageOptions.map((language) => (
                          <option key={language.id} value={String(language.id)}>{language.name}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {activeConfig.key === 'gallery' ? (
                    <label className="admin-gallery-upload-control">
                      <span>Upload images</span>
                      <input type="file" accept="image/*" multiple onChange={uploadGalleryFiles} />
                    </label>
                  ) : (
                    <button type="button" onClick={openNewModal}>Add new</button>
                  )}
                </div>
              </div>

              {isLoading ? <p className="admin-empty-state">Loading...</p> : null}
              {!isLoading && filteredItems.length === 0 ? <p className="admin-empty-state">No records found.</p> : null}

              <div className={`admin-record-list${activeConfig.key === 'news' ? ' is-card-grid' : ''}${activeConfig.key === 'books' ? ' is-card-grid is-book-grid' : ''}${activeConfig.key === 'poems' ? ' is-poem-grid' : ''}${activeConfig.key === 'video-poetry' ? ' is-card-grid is-video-grid' : ''}${activeConfig.key === 'gallery' ? ' is-gallery-grid' : ''}${activeConfig.key === 'testimonials' ? ' is-testimonial-grid' : ''}`}>
                {filteredItems.map((item) => (
                  activeConfig.key === 'news' ? (
                    <article key={item.id} className="admin-record-card admin-news-record-card">
                      <div className="admin-news-record-image">
                        <AdminNewsImage item={item} />
                      </div>
                      <div className="admin-news-record-content">
                        <div>
                          <p>{item.category || 'News'}{item.date ? ` / ${formatAdminDate(item.date)}` : ''}</p>
                          <strong>{getRecordTitle(item)}</strong>
                          <span>{item.excerpt || getRecordMeta(item)}</span>
                        </div>
                        <button type="button" onClick={() => openEditModal(item)}>Edit</button>
                      </div>
                    </article>
                  ) : activeConfig.key === 'books' ? (
                    <article key={item.id} className="admin-record-card admin-book-record-card">
                      <div className="admin-book-record-image">
                        <AdminBookImage item={item} />
                      </div>
                      <div className="admin-news-record-content">
                        <div>
                          <p>{item.category || 'Book'}{item.year ? ` / ${item.year}` : ''}</p>
                          <strong>{getRecordTitle(item)}</strong>
                          <span>{item.summary || item.location || getRecordMeta(item)}</span>
                        </div>
                        <button type="button" onClick={() => openEditModal(item)}>Edit</button>
                      </div>
                    </article>
                  ) : activeConfig.key === 'video-poetry' ? (
                    <article key={item.id} className="admin-record-card admin-video-record-card">
                      <div className="admin-video-record-image">
                        <AdminVideoPreview item={item} />
                        <span className="admin-video-record-play" aria-hidden="true" />
                      </div>
                      <div className="admin-news-record-content">
                        <div>
                          <p>{item.type || 'Video'}{item.previewTime ? ` / ${item.previewTime}s` : ''}</p>
                          <strong>{getRecordTitle(item)}</strong>
                          <span>{item.url || item.filename || getRecordMeta(item)}</span>
                        </div>
                        <button type="button" onClick={() => openEditModal(item)}>Edit</button>
                      </div>
                    </article>
                  ) : activeConfig.key === 'gallery' ? (
                    <article
                      key={item.id}
                      className={`admin-gallery-record-card${draggedGalleryId === item.id ? ' is-dragging' : ''}`}
                      draggable
                      onDragStart={(event) => {
                        setDraggedGalleryId(item.id);
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', String(item.id));
                      }}
                      onDragOver={(event) => {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = 'move';
                        moveGalleryItem(item.id);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        finishGalleryDrag();
                      }}
                      onDragEnd={finishGalleryDrag}
                    >
                      <div className="admin-gallery-record-image">
                        <AdminGalleryImage item={item} />
                      </div>
                      <label className="admin-gallery-caption-field">
                        <span>Caption</span>
                        <input value={item.caption ?? ''} onChange={(event) => updateGalleryCaption(item.id, event.target.value)} />
                      </label>
                      <div className="admin-gallery-record-actions">
                        <button className="admin-gallery-action-button is-save" type="button" onClick={() => saveGalleryCaption(item)} aria-label="Save caption" title="Save caption">
                          <svg aria-hidden="true" viewBox="0 0 24 24">
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        </button>
                        <button className="admin-gallery-action-button is-preview" type="button" onClick={() => setPreviewItem(item)} aria-label="Preview image" title="Preview image">
                          <svg aria-hidden="true" viewBox="0 0 24 24">
                            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </button>
                        <button className="admin-gallery-action-button is-trash" type="button" onClick={() => askDeleteItem(item)} aria-label="Delete image" title="Delete image">
                          <svg aria-hidden="true" viewBox="0 0 24 24">
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="M6 6l1 15h10l1-15" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      </div>
                    </article>
                  ) : activeConfig.key === 'awards' ? (
                    <article key={item.id} className="admin-record-card admin-award-record">
                      <AwardEmblem slug={item.slug} icon={item.iconPath} />
                      <div className="admin-award-record-copy">
                        <strong>{getRecordTitle(item)}</strong>
                        <span>{[item.year, item.location].filter(Boolean).join(' \u00b7 ')}</span>
                      </div>
                      {featuredAwardIds.has(item.id) && <span className="admin-award-featured-label">Featured</span>}
                      <button type="button" onClick={() => openEditModal(item)} aria-label={`Edit ${getRecordTitle(item)}`}>Edit</button>
                    </article>
                  ) : (
                    <article key={item.id} className="admin-record-card">
                      <div>
                        <strong>{getRecordTitle(item)}</strong>
                        <span>{activeConfig.key === 'testimonials' ? item.authorTitle?.trim() || 'Country not set' : getRecordMeta(item)}</span>
                      </div>
                      <button type="button" onClick={() => openEditModal(item)}>Edit</button>
                    </article>
                  )
                ))}
              </div>
            </section>

            {previewItem && (
              <div className="admin-gallery-preview" role="dialog" aria-modal="true" aria-label={previewItem.caption || 'Gallery preview'}>
                <button className="admin-gallery-preview-backdrop" type="button" onClick={() => setPreviewItem(null)} aria-label="Close preview" />
                <div className="admin-gallery-preview-panel">
                  <button type="button" onClick={() => setPreviewItem(null)} aria-label="Close preview">x</button>
                  <AdminGalleryImage item={previewItem} />
                  {previewItem.caption ? <p>{previewItem.caption}</p> : null}
                </div>
              </div>
            )}

            {isModalOpen && activeConfig.key !== 'news' && activeConfig.key !== 'gallery' && (
              <div className="admin-modal" role="dialog" aria-modal="true" aria-label={`${draft.id ? 'Edit' : 'Add'} ${activeConfig.label}`}>
                <button className="admin-modal-backdrop" type="button" onClick={() => setIsModalOpen(false)} aria-label="Close editor" />
                <form className="admin-modal-panel" onSubmit={saveDraft}>
                  <div className="admin-editor-header">
                    <h2>{draft.id ? `Edit ${activeConfig.label}` : `Add ${activeConfig.label}`}</h2>
                    <div className="admin-action-row">
                      {adminContentTranslationFields[activeConfig.key] && editingLanguages}
                      <button className="admin-button is-cancel" type="button" onClick={() => setIsModalOpen(false)}><span aria-hidden="true">↩</span>Cancel</button>
                      <button className="admin-button is-danger" type="button" onClick={askDeleteDraft} disabled={!draft.id}><span aria-hidden="true">🗑</span>Delete</button>
                      <button className="admin-button is-save" type="submit"><span aria-hidden="true">✓</span>Save</button>
                    </div>
                  </div>

                  <div className="admin-form-grid">
                    {activeConfig.fields.map(([key, label, type = 'text']) => {
                      if (activeConfig.key === 'awards' && key === 'isFeatured' && adminLanguage !== 'en') return null;
                      if (type === 'awardIcon' && draft.id && adminLanguage !== 'en') return null;
                      const videoPoetryType = String(draft.type || 'youtube').toLowerCase();
                      if (type === 'videoPoetryUrl' && videoPoetryType !== 'youtube') return null;
                      if (type === 'videoPoetryUpload' && videoPoetryType !== 'local') return null;

                      return (
                        <label key={`${key}-${type}`} className={type === 'textarea' || type === 'richtext' || type === 'videoPoetryUpload' ? 'is-wide' : ''}>
                          <span>{label}</span>
                          {type === 'checkbox' ? (
                            <input
                              type="checkbox"
                              checked={Boolean(draft[key])}
                              onChange={(event) => updateField(key, event.target.checked)}
                            />
                          ) : type === 'textarea' ? (
                            <textarea value={draft[key] ?? ''} onChange={(event) => updateField(key, event.target.value)} rows={5} />
                          ) : type === 'richtext' ? (
                            <RichTextEditor value={draft[key] ?? ''} onChange={(value) => updateField(key, value)} />
                          ) : type === 'poemLanguage' ? (
                            <select
                              value={draft[key] ?? ''}
                              onChange={(event) => updateField(key, Number(event.target.value) || '')}
                            >
                              <option value="">Choose language</option>
                              {poemLanguageOptions.map((language) => (
                                <option key={language.id} value={language.id}>{language.name}</option>
                              ))}
                            </select>
                          ) : type === 'videoPoetryType' ? (
                            <select
                              value={draft[key] || 'youtube'}
                              onChange={(event) => updateField(key, event.target.value)}
                            >
                              <option value="youtube">YouTube</option>
                              <option value="local">Local</option>
                            </select>
                          ) : type === 'videoPoetryUrl' ? (
                            <input
                              type="url"
                              placeholder="https://www.youtube.com/watch?v=..."
                              value={draft[key] ?? ''}
                              onChange={(event) => updateField(key, event.target.value)}
                            />
                          ) : type === 'videoPoetryUpload' ? (
                            <>
                              <input
                                value={draft[key] ?? ''}
                                onChange={(event) => updateField(key, event.target.value)}
                                placeholder="Uploaded video path"
                              />
                              <input className="admin-file-input" type="file" accept="video/*" onChange={(event) => uploadFile(event, key)} />
                            </>
                          ) : type === 'awardIcon' ? (
                            <div className="admin-award-icon-field">
                              <button
                                className={!getSelectedAwardEmblem(draft[key]) ? 'is-selected' : ''}
                                aria-pressed={!getSelectedAwardEmblem(draft[key])}
                                type="button"
                                onClick={() => updateField(key, '')}
                              >
                                <AwardEmblem slug={draft.slug} />
                                <span>Automatic</span>
                              </button>
                              {awardEmblemOptions.map(([motif, label]) => (
                                <button
                                  className={getSelectedAwardEmblem(draft[key]) === motif ? 'is-selected' : ''}
                                  aria-pressed={getSelectedAwardEmblem(draft[key]) === motif}
                                  key={motif}
                                  type="button"
                                  onClick={() => updateField(key, `emblem:${motif}`)}
                                >
                                  <AwardEmblem icon={`emblem:${motif}`} />
                                  <span>{label}</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <input
                              type={type}
                              value={draft[key] ?? ''}
                              onChange={(event) => updateField(key, type === 'number' ? Number(event.target.value) || '' : event.target.value)}
                            />
                          )}
                          {type !== 'videoPoetryUpload' && type !== 'awardIcon' && (key.toLowerCase().includes('image') || key.toLowerCase().includes('path')) ? (
                            <input className="admin-file-input" type="file" accept="image/*,video/*" onChange={(event) => uploadFile(event, key)} />
                          ) : null}
                        </label>
                      );
                    })}
                  </div>
                </form>
              </div>
            )}
          </>
        )}
        </div>
        <ConfirmDialog
          dialog={confirmDialog}
          onCancel={closeConfirmDialog}
          onConfirm={confirmCurrentDialog}
        />
      </section>
    </main>
  );
}
