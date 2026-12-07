import { useEffect, useMemo, useRef } from 'react';
import { Link } from '../components/LocalizedLink.jsx';
import NewsCard from '../components/NewsCard.jsx';
import HomeQuote from '../components/HomeQuote.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import ScrollFlourish from '../components/ScrollFlourish.jsx';
import { cms, fallbackData, resolveMediaUrl, useCmsData } from '../data/api.js';
import { getBookMockupImage } from '../data/bookImages.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { trackOpeningTask } from '../utils/openingReadiness.js';
import '../styles/home-poetry.css';

const homeFeaturedBookSlugs = ['antologji-personale', 'ekspozite-me-enderra', 'rivali-i-adamit', 'flirt'];

function getRandomPoem(poems, language) {
  const poemLanguage = language === 'en' ? 'English' : 'Albanian';
  const poemPool = poems.filter((poem) => poem.language === poemLanguage);
  if (!poemPool.length) return null;
  return poemPool[Math.floor(Math.random() * poemPool.length)];
}

export default function Home() {
  const { language, t } = useLanguage();
  const quoteRef = useRef(null);
  const { data: siteSettings, isLoading: isLoadingSettings } = useCmsData(() => cms.getSiteSettings(language), fallbackData.siteSettings, [language]);
  const { data: books } = useCmsData(() => cms.getBooks(language), fallbackData.books, [language]);
  const { data: poems } = useCmsData(() => cms.getPoems(undefined, language), fallbackData.poems, [language]);
  const { data: newsArticles } = useCmsData(() => cms.getNews(language), fallbackData.newsArticles, [language]);
  const featuredBooks = homeFeaturedBookSlugs
    .map((slug, index) => ({ book: books.find((item) => item.slug === slug), index }))
    .filter(({ book }) => book);
  const featuredPoem = useMemo(() => getRandomPoem(poems, language), [poems, language]);
  const featuredNews = [...newsArticles]
    .filter((item) => !item.hiddenFromList)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 3);
  const featuredNewsKey = featuredNews.map((item) => item.id).join('|');
  const heroImage = resolveMediaUrl(siteSettings.heroImagePath);
  const heroBackground = resolveMediaUrl(siteSettings.heroBackgroundPath);
  const quoteParallaxImage = siteSettings.quoteParallaxPath !== fallbackData.siteSettings.quoteParallaxPath
    ? resolveMediaUrl(siteSettings.quoteParallaxPath)
    : '';

  useEffect(() => {
    if (isLoadingSettings || !heroImage || !document.querySelector('#opening-loader:not(.is-leaving)')) return;
    const image = new Image();
    image.src = heroImage;
    trackOpeningTask(image.decode());
  }, [heroImage, isLoadingSettings]);

  useEffect(() => {
    const animatedElements = [...document.querySelectorAll('[data-home-animate]')];

    if (!animatedElements.length) return undefined;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, {
      rootMargin: '0px 0px -12% 0px',
      threshold: 0.14,
    });

    animatedElements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, [featuredNewsKey, featuredBooks.length]);

  useEffect(() => {
    const section = quoteRef.current;
    if (!section) return undefined;

    let frame = 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const updateParallax = () => {
      frame = 0;
      if (reducedMotion.matches) return;
      const rect = section.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      if (rect.bottom < 0 || rect.top > viewportHeight) return;
      const distance = viewportHeight / 2 - (rect.top + rect.height / 2);
      section.style.setProperty('--quote-parallax', `${Math.max(-100, Math.min(100, distance * 0.22))}px`);
      section.style.setProperty('--literature-parallax', `${Math.max(-75, Math.min(75, distance * -0.15))}px`);
    };

    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    reducedMotion.addEventListener('change', requestUpdate);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
      reducedMotion.removeEventListener('change', requestUpdate);
    };
  }, []);

  return (
    <div className="scroll-flourish-page">
      <ScrollFlourish startAfter=".home-hero" />
      <section
        className="hero home-hero"
        style={{
          '--home-hero-image': heroImage ? `url(${JSON.stringify(heroImage)})` : undefined,
          '--home-hero-background': heroBackground ? `url(${JSON.stringify(heroBackground)})` : undefined,
        }}
      >
        {heroBackground && <div className="home-hero-background" aria-hidden="true" />}
        <div className="hero-copy" data-home-animate="hero">
          <span className="gold-rule" aria-hidden="true" />
          <h1>{siteSettings.logo}</h1>
          <p className="hero-subtitle">{siteSettings.subtitle}</p>
          <span className="gold-rule short" aria-hidden="true" />
          <p>{siteSettings.heroText ?? t('home.intro')}</p>
          <div className="button-row">
            <Link className="button-primary" to="/books">{t('home.exploreBooks')}</Link>
            <Link className="button-secondary" to="/poetry">{t('home.readPoetry')}</Link>
          </div>
        </div>
      </section>

      <div className="home-page-background">
        <section className="section home-books" data-home-animate="section">
          <div data-home-animate="fade-up">
            <SectionHeading
              eyebrow={t('home.featuredBooks')}
              title={t('home.latestBooks')}
              text={t('home.booksText')}
            />
          </div>
          <div className="home-book-row">
            {featuredBooks.map(({ book, index }) => {
              const image = getBookMockupImage(book, { preferHomeMockup: true, siteSettings, index });

              return (
                <div className={`home-book-mockup book-tone-${index + 1}`} data-home-animate="book" style={{ '--home-index': index }} key={book.id}>
                  {image ? (
                    <img className="home-book-image" src={image} alt={`${book.title} book mockup`} />
                  ) : (
                    <span>{book.title}</span>
                  )}
                </div>
              );
            })}
          </div>
          <Link className="button-secondary centered-button" to="/books" data-home-animate="fade-up">{t('home.viewAllBooks')}</Link>
        </section>

        <section className="midnight-poetry" aria-labelledby="home-poetry-title">
          <div className="midnight-poetry-layout">
            <div className="midnight-poetry-intro">
              <p className="midnight-poetry-eyebrow">{t('home.poetryEyebrow')}</p>
              <h2 id="home-poetry-title">{t('home.poetryTitle')}</h2>
              <p className="midnight-poetry-summary">{t('home.poetryText')}</p>
              <Link className="midnight-poetry-button" to="/poetry">
                {t('home.explorePoetry')} <span aria-hidden="true">↗</span>
              </Link>
            </div>
            {featuredPoem && (
              <Link className="midnight-poem-card" to={`/poetry/${featuredPoem.slug}`}>
                {['tl', 'tr', 'bl', 'br'].map((corner) => (
                  <span key={corner} className={`midnight-poem-corner corner-${corner}`} aria-hidden="true" />
                ))}
                <div className="midnight-poem-content" lang={language}>
                  <p className="midnight-poem-label" lang={language}>{t('home.poemFromCollection')}</p>
                  <span className="midnight-poem-ornament" aria-hidden="true">❦</span>
                  <h3>{featuredPoem.title}</h3>
                  <p className="midnight-poem-verses">{featuredPoem.body.split('\n').slice(0, 8).join('\n')}</p>
                  <p className="midnight-poem-label midnight-poem-author">Lulzim Tafa</p>
                </div>
              </Link>
            )}
          </div>
        </section>

        <HomeQuote
          eyebrow={t('home.quoteEyebrow')}
          watermark={t('home.quoteWatermark')}
          text={t('home.quote')}
          image={quoteParallaxImage}
          sectionRef={quoteRef}
        />

        <section className="section home-news" data-home-animate="section">
          <div data-home-animate="fade-up">
            <SectionHeading
              eyebrow={t('home.latestNews')}
              title={t('home.newsTitle')}
              text={t('home.newsText', t('home.booksText'))}
            />
          </div>
          <div className="news-grid">
            {featuredNews.map((item, index) => (
              <div className="home-news-reveal" data-home-animate="news-card" style={{ '--home-index': index }} key={item.id}>
                <NewsCard item={item} />
              </div>
            ))}
          </div>
          <Link className="button-secondary centered-button" to="/news" data-home-animate="fade-up">{t('home.viewAllNews')}</Link>
        </section>
      </div>
    </div>
  );
}
