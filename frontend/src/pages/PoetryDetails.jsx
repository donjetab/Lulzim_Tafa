import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from '../components/LocalizedLink.jsx';
import { cms, fallbackData, useCmsData } from '../data/api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { getPoemLanguageLabel } from '../i18n/poemLanguages.js';
import '../styles/poetry-reader.css';

const readerLabels = {
  en: {
    back: 'Back to poetry',
    archive: 'The Literary Archive',
    selected: 'Selected Poetry',
    collection: 'The Poetry Collection',
    loading: 'Loading poem…',
    missing: 'Poem not found',
  },
  sq: {
    back: 'Kthehu te poezia',
    archive: 'Arkivi letrar',
    selected: 'Poezi të përzgjedhura',
    collection: 'Përmbledhja poetike',
    loading: 'Poezia po ngarkohet…',
    missing: 'Poezia nuk u gjet',
  },
};

export default function PoetryDetails() {
  const { slug } = useParams();
  const { language } = useLanguage();
  const labels = readerLabels[language] ?? readerLabels.en;
  const { data: poems, isLoading } = useCmsData(() => cms.getPoems(undefined, language), fallbackData.poems, [language]);
  const index = poems.findIndex((item) => item.slug === slug);
  const poem = poems[index];

  useEffect(() => {
    if (poem?.title) document.title = `${poem.title} | Lulzim Tafa`;
  }, [poem?.title]);

  return (
    <main className="manuscript-reader">
      <nav className="manuscript-reader-nav" aria-label={labels.archive}>
        <Link className="manuscript-reader-link" to="/poetry">← {labels.back}</Link>
        <span className="manuscript-reader-label">{labels.archive}</span>
      </nav>

      {isLoading || !poem ? (
        <p className="manuscript-reader-status" role="status">{isLoading ? labels.loading : labels.missing}</p>
      ) : (
        <article className="manuscript-sheet" key={poem.slug} aria-labelledby="manuscript-title">
          <p className="manuscript-reader-label">
            {labels.selected}{poem.language && ` · ${getPoemLanguageLabel(poem.language, language)}`}
          </p>
          <span className="manuscript-ornament" aria-hidden="true">❦</span>
          <h1 id="manuscript-title">{poem.title}</h1>
          <div className="manuscript-rule" aria-hidden="true"><span /></div>
          <div className="manuscript-verses" lang={poem.language === 'Albanian' ? 'sq' : undefined}>{poem.body}</div>
          <p className="manuscript-reader-label manuscript-author">Lulzim Tafa</p>
          <footer className="manuscript-folio">
            <span>{labels.collection}</span>
            <span>{String(index + 1).padStart(2, '0')}</span>
          </footer>
        </article>
      )}
    </main>
  );
}
