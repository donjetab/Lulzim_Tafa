import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Link } from '../components/LocalizedLink.jsx';
import { cms, resolveMediaUrl, useCmsData } from '../data/api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { localizePublicPath } from '../i18n/localizedRoutes.js';
import { getNewsRouteSlug, slugify } from '../utils/slugify.js';

function getImage(path) {
  if (!path) return null;
  return resolveMediaUrl(path);
}

function getYoutubeEmbedUrl(url) {
  if (!url) return '';

  try {
    const parsedUrl = new URL(url);
    const host = parsedUrl.hostname.replace(/^www\./, '');
    let videoId = parsedUrl.searchParams.get('v');

    if (!videoId && host === 'youtu.be') {
      videoId = parsedUrl.pathname.split('/').filter(Boolean)[0];
    }

    if (!videoId && parsedUrl.pathname.includes('/embed/')) {
      videoId = parsedUrl.pathname.split('/embed/')[1]?.split('/')[0];
    }

    if (!videoId && parsedUrl.pathname.includes('/shorts/')) {
      videoId = parsedUrl.pathname.split('/shorts/')[1]?.split('/')[0];
    }

    if (!videoId) return url;

    const start = getYoutubeStartTime(parsedUrl.searchParams.get('start') || parsedUrl.searchParams.get('t'));
    const params = new URLSearchParams();
    params.set('feature', 'oembed');
    if (start) params.set('start', String(start));

    return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
  } catch {
    return url;
  }
}

function getYoutubeStartTime(value) {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i);
  if (!match) return 0;

  const [, hours = 0, minutes = 0, seconds = 0] = match;
  return (Number(hours) * 3600) + (Number(minutes) * 60) + Number(seconds);
}

function isHtml(value) {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function normalizeArticleHtml(value) {
  if (!value || typeof window === 'undefined') return value ?? '';

  const template = window.document.createElement('template');
  template.innerHTML = value;
  template.content.querySelectorAll('a[href]').forEach((link) => {
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
  });
  template.content.querySelectorAll('img[src], video[src], video[poster], source[src]').forEach((media) => {
    for (const attribute of ['src', 'poster']) {
      const path = media.getAttribute(attribute);
      if (path?.startsWith('/uploads/') || path?.startsWith('/assets/')) {
        media.setAttribute(attribute, resolveMediaUrl(path));
      }
    }
  });
  return template.innerHTML;
}

function BackToNewsLink({ to }) {
  return (
    <Link className="news-back-link" to={to} aria-label="Back to news">
      <span aria-hidden="true">&larr;</span>
      Back to news
    </Link>
  );
}

function NewsPhotoViewer({ photos, index, onSelect, onDismiss, language }) {
  const dialogRef = useRef(null);
  const touchStart = useRef(null);
  const hasMultiplePhotos = photos.length > 1;
  const labels = language === 'sq'
    ? { gallery: 'Pamja e fotografive', close: 'Mbyll', previous: 'Fotografia e m\u00ebparshme', next: 'Fotografia tjet\u00ebr', photo: 'Fotografia', of: 'nga' }
    : { gallery: 'Photo viewer', close: 'Close', previous: 'Previous photo', next: 'Next photo', photo: 'Photo', of: 'of' };
  const position = `${labels.photo} ${index + 1} ${labels.of} ${photos.length}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  function movePhoto(offset) {
    if (hasMultiplePhotos) onSelect(photos[(index + offset + photos.length) % photos.length]);
  }

  function handleKeyDown(event) {
    if (!hasMultiplePhotos || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
  }

  function handleTouchEnd(event) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || event.touches.length) return;
    const touch = event.changedTouches[0];
    const distance = touch.clientX - start.clientX;
    if (Math.abs(distance) > 50 && Math.abs(distance) > Math.abs(touch.clientY - start.clientY)) {
      movePhoto(distance < 0 ? 1 : -1);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="news-photo-preview"
      aria-label={labels.gallery}
      onKeyDown={handleKeyDown}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
    >
      <div className="news-photo-preview-toolbar">
        <button type="button" onClick={onDismiss} aria-label={labels.close}>&times;</button>
      </div>
      <div
        className="news-photo-preview-stage"
        onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
        onTouchStart={(event) => { touchStart.current = event.touches.length === 1 ? event.touches[0] : null; }}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => { touchStart.current = null; }}
      >
        <img src={photos[index]} alt={position} />
      </div>
      {hasMultiplePhotos && (
        <div className="news-photo-preview-controls">
          <button type="button" onClick={() => movePhoto(-1)} aria-label={labels.previous}>&larr;</button>
          <span aria-live="polite" aria-label={position}>{index + 1} / {photos.length}</span>
          <button type="button" onClick={() => movePhoto(1)} aria-label={labels.next}>&rarr;</button>
        </div>
      )}
    </dialog>
  );
}

export default function NewsDetails() {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const [previewImage, setPreviewImage] = useState(null);
  const { data: item, isLoading } = useCmsData(async () => {
    const matchesSlug = (article) => article.slug === slug || article.savedSlug === slug || slugify(article.title) === slug;
    const newsArticles = await cms.getNews(language);
    const article = newsArticles.find(matchesSlug);
    if (article) return article;

    const otherLanguage = language === 'sq' ? 'en' : 'sq';
    const translatedArticle = (await cms.getNews(otherLanguage)).find(matchesSlug);
    return newsArticles.find(({ id }) => id === translatedArticle?.id) ?? null;
  }, null, [language, slug]);

  useEffect(() => {
    if (!item) return;
    const canonicalSlug = getNewsRouteSlug(item, language);
    if (slug !== canonicalSlug) {
      const path = localizePublicPath('/news/' + canonicalSlug, language);
      navigate(path + location.search + location.hash, { replace: true, state: location.state });
    }
  }, [item, language, location.hash, location.search, location.state, navigate, slug]);

  useEffect(() => {
    if (item?.title) document.title = `${item.title} | Lulzim Tafa`;
  }, [item?.title]);

  if (isLoading) return <section className="section"><h1>Loading article...</h1></section>;
  if (!item) return <section className="section"><h1>Article not found</h1></section>;

  const image = getImage(item.image);
  const title = item.title || 'Video news';
  const videoType = String(item.videoType || '').toLowerCase();
  const videoUrl = item.videoUrl || (videoType ? item.sourceUrl : '') || '';
  const galleryImages = (item.galleryImages || []).map((path) => getImage(path)).filter((path) => path && path !== image);
  const photos = [...new Set([image, ...galleryImages].filter(Boolean))];
  const photoIndex = photos.indexOf(previewImage);
  const paragraphs = Array.isArray(item.body)
    ? item.body
    : String(item.body ?? '').split('\n').map((paragraph) => paragraph.trim()).filter(Boolean);
  const bodyHtml = typeof item.body === 'string' && isHtml(item.body) ? normalizeArticleHtml(item.body) : '';
  const backToNews = location.state?.from || '/news';

  if (videoUrl) {
    return (
      <article className="section news-detail news-detail-page video-detail-page">
        <BackToNewsLink to={backToNews} />
        <time dateTime={item.date}>{new Date(item.date).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}</time>
        <h1>{title}</h1>
        <div className="video-detail-player">
          {videoType === 'youtube' || /youtu\.?be|youtube/i.test(videoUrl) ? (
            <iframe
              src={getYoutubeEmbedUrl(videoUrl)}
              title={title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <video src={resolveMediaUrl(videoUrl)} controls preload="metadata" />
          )}
        </div>
        {(bodyHtml || paragraphs.length > 0) && (
          <div className="news-detail-body">
            {bodyHtml ? (
              <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />
            ) : (
              paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
            )}
          </div>
        )}
      </article>
    );
  }

  return (
    <>
      <article className="section news-detail news-detail-page">
        <BackToNewsLink to={backToNews} />
        <time dateTime={item.date}>{new Date(item.date).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}</time>
        <h1>{title}</h1>
        <div className="detail-image news-detail-image">
          {image ? (
            <button type="button" onClick={() => setPreviewImage(image)} aria-label="Preview main article photo">
              <img src={image} alt="" />
            </button>
          ) : (
            <span>{item.category}</span>
          )}
        </div>
        <div className="news-detail-body">
          {bodyHtml ? (
            <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />
          ) : (
            paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
          )}
          {item.sourceUrl && (
            <a className="news-source-link" href={item.sourceUrl} target="_blank" rel="noreferrer">
              {item.sourceUrl}
            </a>
          )}
        </div>
        {galleryImages.length > 0 && (
          <div className="news-gallery" aria-label="Photo album">
            {galleryImages.map((src, index) => (
              <button
                key={`${src}-${index}`}
                type="button"
                onClick={() => setPreviewImage(src)}
                aria-label={`Preview photo ${index + 1}`}
              >
                <img src={src} alt="" />
              </button>
            ))}
          </div>
        )}
        {item.relatedSources?.length > 0 && (
          <section className="news-sources" aria-labelledby="news-sources-title">
            <p className="eyebrow">{t('news.sourcesLabel')}</p>
            <h2 id="news-sources-title">{t('news.sourcesTitle')}</h2>
            <div className="news-source-grid">
              {item.relatedSources.map((source) => {
                const sourceDate = source.date
                  ? new Date(source.date).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })
                  : null;
                return (
                  <a
                    className="news-source-card"
                    href={source.url}
                    key={`${source.label}-${source.url}`}
                    target={source.isExternal || source.url.startsWith('http') ? '_blank' : undefined}
                    rel={source.isExternal || source.url.startsWith('http') ? 'noreferrer' : undefined}
                  >
                    <span>{source.label}</span>
                    <strong>{source.title}</strong>
                    <small>{[sourceDate, source.isExternal && t('news.externalSourceLabel')].filter(Boolean).join(' \u00b7 ')}</small>
                  </a>
                );
              })}
            </div>
          </section>
        )}
      </article>
      {photoIndex >= 0 && (
        <NewsPhotoViewer
          photos={photos}
          index={photoIndex}
          onSelect={setPreviewImage}
          onDismiss={() => setPreviewImage(null)}
          language={language}
        />
      )}
    </>
  );
}
