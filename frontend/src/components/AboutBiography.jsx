import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { biographyCopy, getBiographyChapters, getBiographyHeader } from '../data/aboutBiography.js';
import '../styles/about-biography.css';

export default function AboutBiography({ paragraphs, details, facts, language }) {
  const { t } = useLanguage();
  const labels = biographyCopy[language] ?? biographyCopy.en;
  const factsLabel = t('about.glanceEyebrow');
  const chapterRefs = useRef([]);
  const [activeChapter, setActiveChapter] = useState(0);
  const chapters = getBiographyChapters(paragraphs, details?.chapters, language, t('about.lifeTitle'));
  const header = getBiographyHeader(language, details?.header, `${t('about.eyebrow')} / ${t('nav.biography')}`);

  useEffect(() => {
    let frame;
    function update() {
      const threshold = Math.min(200, window.innerHeight * 0.3);
      let current = 0;
      chapterRefs.current.forEach((chapter, index) => {
        if (chapter?.getBoundingClientRect().top <= threshold) current = index;
      });
      setActiveChapter(current);
      frame = undefined;
    }

    function schedule() {
      if (frame === undefined) frame = window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [paragraphs, details, language]);

  return (
    <section className="about-biography" id="biography" aria-labelledby="biography-title">
      <header className="biography-header">
        <span className="biography-monogram" aria-hidden="true">LT</span>
        {header.label && <p className="biography-label">{header.label}</p>}
        <h2 id="biography-title">{header.title}</h2>
        {header.subtitle && <p className="biography-subtitle">{header.subtitle}</p>}
      </header>

      <div className="biography-layout">
        <article className="biography-content">
          {chapters.map((chapter, index) => (
            <section className="biography-chapter" id={chapter.id} key={chapter.id} ref={(element) => { chapterRefs.current[index] = element; }}>
              <h3><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{chapter.title}</h3>
              {chapter.paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
            </section>
          ))}
        </article>

        <aside className="biography-sidebar" aria-label={factsLabel || t('about.glanceTitle')}>
          {facts.length > 0 && (
            <div className="biography-glance">
              <header>
                {factsLabel && <p className="biography-label">{factsLabel}</p>}
                <h3>{t('about.glanceTitle')}</h3>
              </header>
              <dl>
                {facts.map(([label, value], index) => (
                  <div className="biography-fact" key={label}>
                    <dt>
                      <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                      {label}
                    </dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {chapters.length > 1 && (
            <nav className="biography-index" aria-label={labels.index}>
              <p className="biography-label">{labels.index}</p>
              <ol>
                {chapters.map((chapter, index) => (
                  <li key={chapter.id}>
                    <Link to={`#${chapter.id}`} aria-current={index === activeChapter ? 'location' : undefined}>
                      <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                      {chapter.title}
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </aside>
      </div>
      <div className="biography-divider" aria-hidden="true"><span /></div>
    </section>
  );
}
