import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from '../components/LocalizedLink.jsx';
import { slugify } from '../utils/slugify.js';
import { cms, fallbackData, getYouTubeThumbnailUrl, resolveMediaUrl, useCmsData } from '../data/api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import poetryHouseSign from '../assets/poetry-house/poetry_house.jpg';
import '../styles/poetry-house.css';

const poetryHouseKeywords = [
  'teatri i poezise',
  'teatrit te poezise',
  'shtepia e poezise',
  'poetry theatre',
  'poetry theater',
  'poetry house',
];

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function articleMatchesPoetryHouse(article) {
  const searchableText = normalizeText([
    article.title,
    article.excerpt,
    Array.isArray(article.body) ? article.body.join(' ') : article.body,
  ].join(' '));

  return poetryHouseKeywords.some((keyword) => searchableText.includes(keyword));
}

function sectionByKey(sections, key) {
  return sections.find((section) => section.sectionKey === key);
}

function getSectionContent(sections, key) {
  const section = sectionByKey(sections, key);
  return {
    ...(section?.extra ?? {}),
    title: section?.title,
    subtitle: section?.subtitle,
    content: section?.content,
  };
}

function normalizeGalleryItems(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => item?.src)
    .map((item) => ({
      ...item,
      src: resolveMediaUrl(item.src),
    }));
}

function normalizeExternalNews(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => item?.url || item?.title)
    .map((item, index) => ({
      id: item.id || `poetry-house-external-${index}`,
      source: item.source || 'External',
      title: item.title || '',
      date: item.date,
      isExternal: true,
      url: item.url,
      image: resolveMediaUrl(item.image || ''),
      excerpt: item.excerpt,
    }));
}

const labelsByLanguage = {
  en: {
    location: 'Location', space: 'Space', founder: 'Founder',
    previousPhoto: 'Previous photo', nextPhoto: 'Next photo', close: 'Close viewer', allNews: 'All news',
    read: 'Read the article', play: 'Watch the opening video',
  },
  sq: {
    location: 'Vendndodhja', space: 'Hapësira', founder: 'Themeluesi',
    previousPhoto: 'Fotografia e mëparshme', nextPhoto: 'Fotografia tjetër', close: 'Mbyll pamjen', allNews: 'Të gjitha lajmet',
    read: 'Lexo artikullin', play: 'Shiko videon e inaugurimit',
  },
};

function formatReportDate(date, language) {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? ''
    : parsedDate.toLocaleDateString(language === 'sq' ? 'sq' : 'en', { day: 'numeric', month: 'long' });
}

function HouseReport({ report, language, label, lead = false }) {
  const { pathname, search } = useLocation();
  const image = resolveMediaUrl(report.thumbnail || report.image);
  const date = formatReportDate(report.date, language);
  const externalUrl = report.isExternal ? report.externalUrl || report.sourceUrl || report.url : '';
  const linkContent = <>{label} <span aria-hidden="true">{externalUrl ? '↗' : '→'}</span></>;

  return (
    <article className={lead ? 'house-report house-report-lead' : 'house-report'}>
      {image && <img className="house-report-image" src={image} alt="" loading="lazy" />}
      <div className="house-report-copy">
        <p className="house-label">
          {[report.source || report.category, date].filter(Boolean).join(' · ')}
        </p>
        <h3>{report.title}</h3>
        {lead && report.excerpt && <p className="house-summary">{report.excerpt}</p>}
        {externalUrl
          ? <a className="house-text-link" href={externalUrl} target="_blank" rel="noreferrer">{linkContent}</a>
          : !report.isExternal && report.slug && (
            <Link
              className="house-text-link"
              to={`/news/${language === 'sq' ? slugify(report.title) || report.slug : report.slug}`}
              state={{ from: `${pathname}${search}` }}
            >
              {linkContent}
            </Link>
          )}
      </div>
    </article>
  );
}

export default function PoetryHouse() {
  const { language } = useLanguage();
  const labels = labelsByLanguage[language] ?? labelsByLanguage.en;
  const [activeSlide, setActiveSlide] = useState(0);
  const [viewer, setViewer] = useState(null);
  const dialogRef = useRef(null);
  const { data: newsArticles } = useCmsData(() => cms.getNews(language), fallbackData.newsArticles, [language]);
  const { data: pageSections } = useCmsData(() => cms.getPageSections('poetry-house', language), [], [language]);
  const heroContent = getSectionContent(pageSections, 'hero');
  const heroButtonLabel = heroContent.buttonLabel;
  const location = heroContent.location;
  const space = heroContent.space ?? heroContent.subtitle;
  const founder = heroContent.founder;
  const videoContent = getSectionContent(pageSections, 'video');
  const galleryContent = getSectionContent(pageSections, 'gallery');
  const newsContent = getSectionContent(pageSections, 'news');
  const gallery = normalizeGalleryItems(galleryContent.images);
  const relatedNews = newsArticles
    .filter((item) => !item.hiddenFromList)
    .filter(articleMatchesPoetryHouse)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const [leadReport, ...moreReports] = [...relatedNews, ...normalizeExternalNews(newsContent.externalNews)];
  const galleryIndex = gallery.length ? activeSlide % gallery.length : 0;
  const visiblePhotos = Array.from({ length: Math.min(3, gallery.length) }, (_, offset) => gallery[(galleryIndex + offset) % gallery.length]);
  const heroImage = resolveMediaUrl(heroContent.image || heroContent.imagePath) || poetryHouseSign;
  const videoSource = resolveMediaUrl(videoContent.videoUrl);
  const isDirectVideo = /\.(?:mp4|webm|mov|ogv|m4v)(?:[?#]|$)/i.test(videoSource);
  const videoPoster = getYouTubeThumbnailUrl(videoSource)
    || resolveMediaUrl(videoContent.poster || videoContent.posterPath);

  useEffect(() => {
    if (viewer && !dialogRef.current.open) dialogRef.current.showModal();
  }, [viewer]);

  function moveSlide(direction) {
    if (gallery.length) setActiveSlide((current) => (current % gallery.length + direction + gallery.length) % gallery.length);
  }

  function renderGalleryPhoto(photo, index) {
    const title = photo.label || galleryContent.title;
    return (
      <button
        key={`${photo.src}-${index}`}
        className={index === 0 ? 'house-photo house-photo-main' : 'house-photo'}
        type="button"
        onClick={() => setViewer({ title, src: photo.src })}
      >
        <img src={photo.src} alt="" loading="lazy" />
        <span>{title}</span>
      </button>
    );
  }

  return (
    <main className="house-page">
      <section className="house-hero" aria-labelledby="house-title">
        <div className="house-hero-copy">
          <p className="house-label">{heroContent.eyebrow} · {location}</p>
          <h1 id="house-title">{heroContent.title}</h1>
          <p className="house-subtitle">{heroContent.subtitle}</p>
          <p className="house-summary">{heroContent.content}</p>
          {heroButtonLabel && <a className="house-cta" href="#poetry-house-opening">{heroButtonLabel} <span aria-hidden="true">↓</span></a>}
        </div>
        <figure className="house-hero-image">
          <img src={heroImage} alt={heroContent.title} />
          <figcaption>{heroContent.title} · {location}</figcaption>
        </figure>
      </section>

      <dl className="house-wrap house-facts">
        <div><dt>{labels.location}</dt><dd>{location}</dd></div>
        <div><dt>{labels.space}</dt><dd>{space}</dd></div>
        <div><dt>{labels.founder}</dt><dd>{founder}</dd></div>
      </dl>

      <section className="house-wrap house-section" id="poetry-house-opening" aria-labelledby="house-film-title">
        <p className="house-label house-section-label">{videoContent.eyebrow}</p>
        {videoSource ? (
          <button
            className="house-film"
            type="button"
            aria-label={labels.play}
            onClick={() => setViewer({ title: videoContent.title, src: videoSource, video: true, directVideo: isDirectVideo })}
          >
            {!videoPoster && isDirectVideo ? (
              <video src={`${videoSource.split('#')[0]}#t=1`} muted playsInline preload="metadata" aria-hidden="true" />
            ) : (
              <img
                src={videoPoster || poetryHouseOpening}
                alt=""
                loading="lazy"
                onError={(event) => {
                  const image = event.currentTarget;
                  if (image.getAttribute('src') !== poetryHouseOpening) image.src = poetryHouseOpening;
                }}
              />
            )}
            <span className="house-film-play" aria-hidden="true">▶</span>
            <span className="house-film-title" id="house-film-title">{videoContent.title}</span>
          </button>
        ) : <h2 id="house-film-title">{videoContent.title}</h2>}
        <div className="house-film-foot">
          <p className="house-summary">{videoContent.content}</p>
          {leadReport && heroContent.ctaLabel && (
            <a className="house-text-link" href="#poetry-house-reports">{heroContent.ctaLabel} <span aria-hidden="true">↗</span></a>
          )}
        </div>
      </section>

      {visiblePhotos.length > 0 && (
        <section className="house-gallery" aria-labelledby="house-gallery-title">
          <div className="house-wrap">
            <header className="house-section-heading">
              <p className="house-label">{galleryContent.eyebrow}</p>
              <h2 id="house-gallery-title">{galleryContent.title}</h2>
              <p className="house-summary">{galleryContent.content}</p>
            </header>
            <div className={visiblePhotos.length > 1 ? 'house-gallery-grid' : 'house-gallery-grid is-single'}>
              {renderGalleryPhoto(visiblePhotos[0], 0)}
              {visiblePhotos.length > 1 && <div className="house-gallery-side">{visiblePhotos.slice(1).map((photo, index) => renderGalleryPhoto(photo, index + 1))}</div>}
            </div>
            {gallery.length > 1 && (
              <div className="house-gallery-foot">
                <span className="house-label" aria-live="polite">{String(galleryIndex + 1).padStart(2, '0')} / {String(gallery.length).padStart(2, '0')}</span>
                <div className="house-gallery-track" aria-hidden="true"><span style={{ width: `${(galleryIndex + 1) / gallery.length * 100}%` }} /></div>
                <div className="house-gallery-buttons">
                  <button type="button" onClick={() => moveSlide(-1)} aria-label={labels.previousPhoto}>←</button>
                  <button type="button" onClick={() => moveSlide(1)} aria-label={labels.nextPhoto}>→</button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="house-wrap house-section" id="poetry-house-reports" aria-labelledby="house-reports-title">
        <header className="house-reports-header">
          <div className="house-section-heading">
            <p className="house-label">{newsContent.eyebrow}</p>
            <h2 id="house-reports-title">{newsContent.title}</h2>
            <p className="house-summary">{newsContent.content}</p>
          </div>
          <Link className="house-text-link" to="/news">{labels.allNews} <span aria-hidden="true">↗</span></Link>
        </header>
        {leadReport ? (
          <div className={moreReports.length ? 'house-reports' : 'house-reports is-single'}>
            <HouseReport report={leadReport} language={language} label={labels.read} lead />
            {moreReports.length > 0 && <div className="house-report-list">
              {moreReports.map((report) => <HouseReport key={report.id} report={report} language={language} label={labels.read} />)}
            </div>}
          </div>
        ) : <p className="house-summary">{newsContent.emptyText}</p>}
      </section>

      <dialog
        className="house-viewer"
        ref={dialogRef}
        aria-labelledby="house-viewer-title"
        onClose={() => setViewer(null)}
        onClick={(event) => { if (event.target === event.currentTarget) dialogRef.current.close(); }}
      >
        {viewer && (
          <div className="house-viewer-panel">
            <header>
              <p className="house-label" id="house-viewer-title">{viewer.title}</p>
              <button type="button" onClick={() => dialogRef.current.close()} aria-label={labels.close}>×</button>
            </header>
            {viewer.directVideo ? (
              <video src={viewer.src} controls autoPlay playsInline />
            ) : viewer.video ? (
              <iframe src={viewer.src} title={viewer.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
            ) : <img src={viewer.src} alt={viewer.title} />}
          </div>
        )}
      </dialog>
    </main>
  );
}
