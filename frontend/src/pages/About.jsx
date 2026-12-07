import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '../components/LocalizedLink.jsx';
import { cms, fallbackData, resolveMediaUrl, useCmsData } from '../data/api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import AboutBiography from '../components/AboutBiography.jsx';
import ScrollFlourish from '../components/ScrollFlourish.jsx';
import portraitImage from '../assets/gallery/about1.jpg';
import galleryOne from '../assets/gallery/2-2.jpg';
import galleryTwo from '../assets/gallery/5G7A8472-scaled.jpg';
import galleryThree from '../assets/gallery/Lulzim-Tafa-Skender-Gjinushi-1068x638-2.webp';
import galleryFour from '../assets/gallery/LTAFA-PIC1.jpg';
import galleryFive from '../assets/gallery/IMG-fea5c2c9cdfcbed796d45fb25e628de1-V.jpg';

const galleryAssets = [galleryOne, galleryTwo, galleryThree, galleryFour, galleryFive];

export default function About() {
  const { language, t } = useLanguage();
  const [testimonialPage, setTestimonialPage] = useState(0);
  const [testimonialTurn, setTestimonialTurn] = useState(null);
  const [isCompactTestimonials, setIsCompactTestimonials] = useState(false);
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(null);
  const { data: siteSettings } = useCmsData(() => cms.getSiteSettings(language), fallbackData.siteSettings, [language]);
  const { data: galleryImages } = useCmsData(() => cms.getGallery(language), fallbackData.galleryImages, [language]);
  const { data: testimonials } = useCmsData(() => cms.getTestimonials(language), fallbackData.testimonials, [language]);
  const biography = siteSettings.biography ?? fallbackData.biography;
  const aboutIntroParagraphs = siteSettings.aboutIntroParagraphs ?? fallbackData.aboutIntroParagraphs;
  const quickFacts = siteSettings.quickFacts ?? fallbackData.quickFacts;
  const aboutPortrait = resolveMediaUrl(siteSettings.aboutPortraitPath) || portraitImage;
  const previewGalleryImages = galleryImages.slice(0, galleryAssets.length);
  const testimonialsPerPage = isCompactTestimonials ? 1 : 2;
  const testimonialPages = [];

  for (let index = 0; index < testimonials.length; index += testimonialsPerPage) {
    testimonialPages.push(testimonials.slice(index, index + testimonialsPerPage));
  }

  const activePair = testimonialPages[testimonialPage] ?? testimonialPages[0] ?? [];
  const canTurnBack = testimonialPage > 0;
  const canTurnForward = testimonialPage + 1 < testimonialPages.length;
  const firstFolio = testimonialPage * testimonialsPerPage + 1;
  const lastFolio = firstFolio + activePair.length - 1;
  const visibleTestimonialDots = testimonialPages
    .map((_, index) => index)
    .filter((index) => (
      !isCompactTestimonials
      || index === 0
      || index === testimonialPages.length - 1
      || Math.abs(index - testimonialPage) <= 2
    ));
  const activeGalleryImage = activeGalleryIndex === null
    ? null
    : {
      ...previewGalleryImages[activeGalleryIndex],
      src: resolveMediaUrl(previewGalleryImages[activeGalleryIndex]?.src) || galleryAssets[activeGalleryIndex],
    };

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 700px)');
    const syncCompactMode = ({ matches }) => {
      setTestimonialPage((page) => matches ? page * 2 : Math.floor(page / 2));
      setIsCompactTestimonials(matches);
    };

    setIsCompactTestimonials(mediaQuery.matches);
    mediaQuery.addEventListener('change', syncCompactMode);

    return () => mediaQuery.removeEventListener('change', syncCompactMode);
  }, []);

  useEffect(() => {
    setTestimonialPage((currentPage) => Math.min(currentPage, Math.max(testimonialPages.length - 1, 0)));
    setTestimonialTurn(null);
  }, [testimonialPages.length, testimonialsPerPage, language]);

  function goToTestimonialPage(target) {
    if (testimonialTurn || target === testimonialPage || !testimonialPages[target]) return;
    const backwards = target < testimonialPage;
    const frontIndex = backwards ? 0 : testimonialsPerPage - 1;
    const backIndex = backwards ? testimonialsPerPage - 1 : 0;

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTestimonialTurn({
        backwards,
        front: activePair[frontIndex],
        back: testimonialPages[target][backIndex],
        frontFolio: firstFolio + frontIndex,
        backFolio: target * testimonialsPerPage + backIndex + 1,
        stationary: activePair[backIndex],
        stationaryFolio: firstFolio + backIndex,
      });
    }
    setTestimonialPage(target);
  }

  function turnPage(direction) {
    goToTestimonialPage(testimonialPage + direction);
  }

  function renderTestimonialLeaf(item, folio, isRight, isTurnFace = false) {
    return (
      <article className={isRight ? 'book-page book-page-right' : 'book-page'} key={folio}>
        {item && <>
          <span className="quote-mark" aria-hidden="true">“</span>
          <blockquote>{item.quote}</blockquote>
          <div className="book-attribution">
            <strong>{item.authorName}</strong>
            <small>{item.authorTitle}</small>
          </div>
          {isTurnFace
            ? <span className="testimonial-inline-read">Read all</span>
            : <Link className="testimonial-inline-read" to={`/testimonials#testimonial-${item.id}`}>Read all</Link>}
          <span className="book-folio" aria-hidden="true">{String(folio).padStart(2, '0')}</span>
        </>}
      </article>
    );
  }

  function moveGalleryPreview(direction) {
    setActiveGalleryIndex((currentIndex) => {
      if (currentIndex === null) {
        return 0;
      }

      const nextIndex = currentIndex + direction;

      if (nextIndex < 0) {
        return previewGalleryImages.length - 1;
      }

      if (nextIndex >= previewGalleryImages.length) {
        return 0;
      }

      return nextIndex;
    });
  }

  const galleryLightbox = activeGalleryImage ? createPortal(
    <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label={activeGalleryImage.caption}>
      <button className="gallery-lightbox-backdrop" type="button" onClick={() => setActiveGalleryIndex(null)} aria-label="Close gallery preview" />
      <div className="gallery-lightbox-panel">
        <button className="gallery-lightbox-close" type="button" onClick={() => setActiveGalleryIndex(null)} aria-label="Close gallery preview">x</button>
        <button className="gallery-lightbox-nav gallery-lightbox-prev" type="button" onClick={() => moveGalleryPreview(-1)} aria-label="Previous image">
          <span aria-hidden="true" />
        </button>
        <img src={activeGalleryImage.src} alt={activeGalleryImage.caption} />
        <p>{activeGalleryImage.caption}</p>
        <button className="gallery-lightbox-nav gallery-lightbox-next" type="button" onClick={() => moveGalleryPreview(1)} aria-label="Next image">
          <span aria-hidden="true" />
        </button>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <>
    <main className="about-page scroll-flourish-page">
      <ScrollFlourish startAfter=".about-hero" />
      <section className="about-hero">
        <img className="about-portrait" src={aboutPortrait} alt="Lulzim Tafa speaking at an academic event" />
        <div className="about-hero-copy">
          <p className="eyebrow">{t('about.eyebrow')}</p>
          <h1>{t('about.title')}</h1>
          {aboutIntroParagraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </section>

      <AboutBiography paragraphs={biography} details={siteSettings.biographyDetails} facts={quickFacts} language={language} />

      <section className="testimonial-section" id="testimonials">
        <div className="testimonial-heading">
          <p className="eyebrow">{t('about.testimonialsEyebrow')}</p>
          <h2>{t('about.testimonialsTitle')}</h2>
          <p>{t('about.testimonialsText')}</p>
        </div>

        <div className="testimonial-reader" onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          turnPage(event.key === 'ArrowLeft' ? -1 : 1);
        }}>
          <button className="book-arrow book-arrow-left" type="button" onClick={() => turnPage(-1)} aria-label="Previous testimonials" disabled={!canTurnBack}>
            <span aria-hidden="true" />
          </button>
          <div className="testimonial-book-viewport">
          <div className="testimonial-book">
            <div className="testimonial-spread">
              {Array.from({ length: 2 }, (_, index) => {
                if (isCompactTestimonials && index === 0) return renderTestimonialLeaf(null, 0, false);

                const stationary = testimonialTurn && index === Number(testimonialTurn.backwards);
                const folioIndex = isCompactTestimonials ? 0 : index;
                return stationary
                  ? renderTestimonialLeaf(testimonialTurn.stationary, testimonialTurn.stationaryFolio, index === 1)
                  : renderTestimonialLeaf(activePair[folioIndex], firstFolio + folioIndex, index === 1);
              })}
              {testimonialTurn && (
                <div className={testimonialTurn.backwards ? 'book-turn is-backwards' : 'book-turn'} aria-hidden="true" onAnimationEnd={() => setTestimonialTurn(null)}>
                  <div className="book-turn-face">
                    {isCompactTestimonials && testimonialTurn.backwards
                      ? renderTestimonialLeaf(testimonialTurn.back, testimonialTurn.backFolio, true, true)
                      : renderTestimonialLeaf(testimonialTurn.front, testimonialTurn.frontFolio, !testimonialTurn.backwards, true)}
                  </div>
                  <div className="book-turn-face book-turn-back">
                    {renderTestimonialLeaf(isCompactTestimonials ? null : testimonialTurn.back, testimonialTurn.backFolio, testimonialTurn.backwards, true)}
                  </div>
                </div>
              )}
              {!isCompactTestimonials && canTurnBack && <button className="book-corner book-corner-back" type="button" onClick={() => turnPage(-1)} aria-label="Previous testimonials" />}
              {canTurnForward && <button className="book-corner book-corner-next" type="button" onClick={() => turnPage(1)} aria-label="Next testimonials" />}
            </div>
          </div>
          </div>
          <button className="book-arrow book-arrow-right" type="button" onClick={() => turnPage(1)} aria-label="Next testimonials" disabled={!canTurnForward}>
            <span aria-hidden="true" />
          </button>
        </div>

        <div className="testimonial-book-dots" aria-label="Testimonial pages">
          {visibleTestimonialDots.map((index) => (
            <button
              className={index === testimonialPage ? 'testimonial-book-dot is-active' : 'testimonial-book-dot'}
              type="button"
              onClick={() => goToTestimonialPage(index)}
              aria-label={`Go to testimonial page ${index + 1}`}
              aria-current={index === testimonialPage ? 'page' : undefined}
              key={`testimonial-page-${index}`}
            />
          ))}
          {activePair.length > 0 && (
            <span className="testimonial-page-count" aria-live="polite">
              {firstFolio}{lastFolio > firstFolio && `–${lastFolio}`} / {testimonials.length}
            </span>
          )}
        </div>

        <Link className="button-secondary testimonial-read-all" to="/testimonials">
          {t('about.readAllTestimonials')}
        </Link>
      </section>

      <section className="about-gallery-section">
        <div className="about-section-title">
          <div>
            <p className="eyebrow">{t('about.galleryEyebrow')}</p>
            <h2>{t('about.galleryTitle')}</h2>
          </div>
          <Link className="button-secondary" to="/gallery">{t('about.seeAllGallery')}</Link>
        </div>
        <div className="about-gallery-grid" id="gallery">
          {previewGalleryImages.map((image, index) => (
            <button className="about-gallery-card" type="button" onClick={() => setActiveGalleryIndex(index)} key={image.id} aria-label={`Preview ${image.caption}`}>
              <img src={resolveMediaUrl(image.src) || galleryAssets[index]} alt={image.caption} />
              <span>{image.caption}</span>
            </button>
          ))}
        </div>
      </section>

    </main>
    {galleryLightbox}
    </>
  );
}
