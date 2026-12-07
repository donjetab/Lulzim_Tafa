import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cms, fallbackData, resolveMediaUrl, useCmsData } from '../data/api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import '../styles/editorial-gallery.css';

const galleryAssetModules = import.meta.glob('../assets/gallery/*', { eager: true, query: '?url', import: 'default' });
const GALLERY_BATCH_SIZE = 12;

const galleryLabels = {
  en: {
    collection: 'Photo collection', photograph: 'Photograph', photographs: 'photographs',
    more: 'Show more', close: 'Close photo viewer', previous: 'Previous photo', next: 'Next photo',
  },
  sq: {
    collection: 'Koleksioni fotografik', photograph: 'Fotografia', photographs: 'fotografi',
    more: 'Shfaq më shumë', close: 'Mbyll pamjen', previous: 'Fotografia e mëparshme', next: 'Fotografia e radhës',
  },
};

function resolveGalleryImage(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path) || path.startsWith('/uploads/')) return resolveMediaUrl(path);
  const filename = path.split('/').pop();
  return Object.entries(galleryAssetModules).find(([assetPath]) => assetPath.endsWith(`/${filename}`))?.[1] ?? resolveMediaUrl(path);
}

export default function Gallery() {
  const { language, t } = useLanguage();
  const labels = galleryLabels[language] ?? galleryLabels.en;
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(null);
  const [visibleCount, setVisibleCount] = useState(GALLERY_BATCH_SIZE);
  const gridRef = useRef(null);
  const viewerRef = useRef(null);
  const closeRef = useRef(null);
  const touchStart = useRef(null);
  const localGalleryImages = useMemo(
    () => Object.entries(galleryAssetModules)
      .sort(([firstPath], [secondPath]) => firstPath.localeCompare(secondPath))
      .map(([id, src]) => ({ id, src })),
    [],
  );
  const { data: cmsGalleryImages } = useCmsData(() => cms.getGallery(language), fallbackData.galleryImages, [language]);
  const galleryImages = useMemo(
    () => (cmsGalleryImages.length ? cmsGalleryImages : localGalleryImages)
      .map((image, index) => ({
        ...image,
        src: resolveGalleryImage(image.src || image.image) || localGalleryImages[index]?.src || '',
        thumbnail: resolveGalleryImage(image.thumbnailImagePath || image.thumbnail),
      }))
      .filter((image) => image.src),
    [cmsGalleryImages, localGalleryImages],
  );
  const visibleImages = galleryImages.slice(0, visibleCount);
  const activeImage = activeGalleryIndex === null ? null : galleryImages[activeGalleryIndex];
  const hasActiveImage = Boolean(activeImage);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;
    const cards = Array.from(grid.children);

    function layoutCards(cardsToMeasure) {
      const styles = window.getComputedStyle(grid);
      const rowHeight = parseFloat(styles.gridAutoRows);
      const gap = parseFloat(styles.columnGap);
      if (!rowHeight) return;

      for (const card of cardsToMeasure) {
        const span = Math.ceil((card.offsetHeight + gap) / rowHeight);
        card.style.gridRowEnd = `span ${span}`;
      }
    }

    layoutCards(cards);
    const observer = new ResizeObserver((entries) => layoutCards(entries.map(({ target }) => target)));
    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [galleryImages, visibleCount]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (hasActiveImage && !viewer.open) {
      viewer.showModal();
      closeRef.current.focus();
    } else if (!hasActiveImage && viewer.open) {
      viewer.close();
    }
  }, [hasActiveImage]);

  function moveGalleryPreview(direction) {
    setActiveGalleryIndex((index) => {
      if (index === null || !galleryImages.length) return index;
      return (index + direction + galleryImages.length) % galleryImages.length;
    });
  }

  function handleTouchStart(event) {
    const touch = event.changedTouches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event) {
    if (!touchStart.current) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - touchStart.current.x;
    const deltaY = touch.clientY - touchStart.current.y;
    touchStart.current = null;

    if (Math.abs(deltaX) >= 48 && Math.abs(deltaX) >= Math.abs(deltaY) * 1.25) {
      moveGalleryPreview(deltaX > 0 ? -1 : 1);
    }
  }

  return (
    <main className="editorial-gallery">
      <header className="editorial-gallery-header">
        <p className="editorial-gallery-label">{t('gallery.eyebrow')}</p>
        <h1>{t('gallery.title')}</h1>
        <span className="editorial-gallery-rule" aria-hidden="true" />
        <p className="editorial-gallery-intro">{t('gallery.text')}</p>
      </header>

      <section aria-label={labels.collection}>
        <div className="editorial-gallery-toolbar">
          <span className="editorial-gallery-label">{labels.collection}</span>
          <span aria-hidden="true">▦</span>
        </div>
        <div className="editorial-gallery-grid" ref={gridRef}>
          {visibleImages.map((image, index) => {
            const caption = image.caption || `${labels.photograph} ${index + 1}`;
            return (
              <button
                className="editorial-gallery-photo"
                type="button"
                onClick={() => setActiveGalleryIndex(index)}
                key={image.id ?? image.src}
                aria-label={caption}
                aria-haspopup="dialog"
              >
                <img
                  src={image.thumbnail || image.src}
                  alt=""
                  loading={index < 3 ? 'eager' : 'lazy'}
                  decoding="async"
                />
                {image.caption && <span className="editorial-gallery-caption" aria-hidden="true">{image.caption} ↗</span>}
              </button>
            );
          })}
        </div>

        {galleryImages.length > 0 && (
          <div className="editorial-gallery-foot">
            <p aria-live="polite">{visibleImages.length} / {galleryImages.length} {labels.photographs}</p>
            {visibleImages.length < galleryImages.length && (
              <button type="button" onClick={() => setVisibleCount((count) => count + GALLERY_BATCH_SIZE)}>
                {labels.more} <span aria-hidden="true">↓</span>
              </button>
            )}
          </div>
        )}
      </section>

      <dialog
        className="editorial-gallery-viewer"
        ref={viewerRef}
        aria-label={labels.photograph}
        onClose={() => setActiveGalleryIndex(null)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          moveGalleryPreview(event.key === 'ArrowLeft' ? -1 : 1);
        }}
      >
        {activeImage && (
          <>
            <header className="editorial-viewer-top">
              <span className="editorial-gallery-label">{labels.collection}</span>
              <button type="button" ref={closeRef} onClick={() => viewerRef.current.close()} aria-label={labels.close}>×</button>
            </header>
            <div className="editorial-viewer-media" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
              <button type="button" onClick={() => moveGalleryPreview(-1)} disabled={galleryImages.length < 2} aria-label={labels.previous}>‹</button>
              <img src={activeImage.src} alt={activeImage.caption || `${labels.photograph} ${activeGalleryIndex + 1}`} />
              <button type="button" onClick={() => moveGalleryPreview(1)} disabled={galleryImages.length < 2} aria-label={labels.next}>›</button>
            </div>
            <footer className="editorial-viewer-footer">
              {activeImage.caption && <p>{activeImage.caption}</p>}
              <span aria-live="polite">{activeGalleryIndex + 1} / {galleryImages.length}</span>
            </footer>
          </>
        )}
      </dialog>
    </main>
  );
}
