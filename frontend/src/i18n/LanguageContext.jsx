import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getLanguageFromPath, localizePublicPath } from './localizedRoutes.js';
import { trackOpeningTask } from '../utils/openingReadiness.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL
  || (['5173', '5174'].includes(window.location.port) ? `${window.location.protocol}//${window.location.hostname}:5000` : '');

export const languageOptions = [
  { code: 'sq', label: 'Albanian', shortLabel: 'ALB' },
  { code: 'en', label: 'English', shortLabel: 'EN' },
];

export const translationGroups = [
  {
    title: 'Navigation',
    keys: [
      'nav.home',
      'nav.about',
      'nav.biography',
      'nav.othersAbout',
      'nav.books',
      'nav.poetry',
      'nav.writtenPoetry',
      'nav.videoPoetry',
      'nav.poetryHouse',
      'nav.newsInterviews',
      'nav.interviews',
      'nav.news',
      'nav.gallery',
      'nav.awards',
    ],
  },
  {
    title: 'Homepage',
    keys: [
      'home.subtitle',
      'home.intro',
      'home.exploreBooks',
      'home.readPoetry',
      'home.featuredBooks',
      'home.latestBooks',
      'home.booksText',
      'home.viewAllBooks',
      'home.poetryEyebrow',
      'home.poetryTitle',
      'home.poetryText',
      'home.explorePoetry',
      'home.poemFromCollection',
      'home.quoteEyebrow',
      'home.quoteWatermark',
      'home.quote',
      'home.latestNews',
      'home.newsTitle',
      'home.newsText',
      'home.viewAllNews',
    ],
  },
  {
    title: 'About',
    keys: [
      'about.eyebrow',
      'about.title',
      'about.lifeTitle',
      'about.glanceTitle',
      'about.glanceEyebrow',
      'about.testimonialsEyebrow',
      'about.testimonialsTitle',
      'about.testimonialsText',
      'about.readAllTestimonials',
      'about.galleryEyebrow',
      'about.galleryTitle',
      'about.seeAllGallery',
    ],
  },
  {
    title: 'Books',
    keys: [
      'books.eyebrow',
      'books.title',
      'books.text',
      'books.libraryEyebrow',
      'books.libraryTitle',
      'books.libraryText',
      'books.closeBook',
    ],
  },
  {
    title: 'Poetry',
    keys: [
      'poetry.eyebrow',
      'poetry.title',
      'poetry.text',
      'poetry.searchLabel',
      'poetry.searchPlaceholder',
      'poetry.clearSearch',
      'poetry.all',
      'poetry.empty',
      'poetry.seeMore',
      'poetry.readPoem',
      'poetry.videoTitle',
      'poetry.videoText',
      'poetry.videoEmpty',
    ],
  },
  {
    title: 'News',
    keys: [
      'news.eyebrow',
      'news.title',
      'news.text',
      'news.searchNews',
      'news.searchMedia',
      'news.searchNewsPlaceholder',
      'news.clear',
      'news.openMediaPage',
      'news.empty',
      'news.emptyMedia',
      'news.sourcesLabel',
      'news.sourcesTitle',
      'news.externalSourceLabel',
    ],
  },
  {
    title: 'Gallery',
    keys: [
      'gallery.eyebrow',
      'gallery.title',
      'gallery.text',
    ],
  },
  {
    title: 'Awards',
    keys: [
      'awards.eyebrow',
      'awards.title',
      'awards.intro',
      'awards.archiveLabel',
      'awards.archiveTitle',
    ],
  },
  {
    title: 'Footer',
    keys: [
      'footer.description',
      'footer.navigation',
      'footer.work',
      'footer.stayInTouch',
      'footer.credit',
      'language.label',
      'language.switchTo',
    ],
  },
];

function normalizeTranslationSettings(settings) {
  const nextTranslations = { en: Object.create(null), sq: Object.create(null) };

  (Array.isArray(settings) ? settings : []).forEach((setting) => {
    const language = setting.languageCode ?? setting.LanguageCode;
    const key = setting.key ?? setting.Key;
    const value = setting.value ?? setting.Value ?? '';

    if ((language === 'en' || language === 'sq') && key) nextTranslations[language][key] = value;

  });

  return nextTranslations;
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const language = getLanguageFromPath(location.pathname) ?? 'sq';
  const [cmsTranslations, setCmsTranslations] = useState({ en: {}, sq: {} });

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    let isMounted = true;

    const translations = fetch(`${API_BASE}/api/site-translations`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('Could not load translations'))))
      .then((settings) => {
        if (isMounted) setCmsTranslations(normalizeTranslationSettings(settings));
      })
      .catch((error) => console.warn('Could not load CMS translations:', error));
    trackOpeningTask(translations);

    return () => {
      isMounted = false;
    };
  }, []);

  const value = useMemo(() => ({
    language,
    toggleLanguage: () => {
      const nextLanguage = language === 'en' ? 'sq' : 'en';
      const nextPath = localizePublicPath(location.pathname, nextLanguage);
      navigate(`${nextPath}${location.search}${location.hash}`);
    },
    t: (key, fallback) => {
      const otherLanguage = language === 'en' ? 'sq' : 'en';
      return cmsTranslations[language]?.[key] ?? cmsTranslations[otherLanguage]?.[key] ?? fallback ?? '';
    },
  }), [cmsTranslations, language, location.hash, location.pathname, location.search, navigate]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return context;
}
