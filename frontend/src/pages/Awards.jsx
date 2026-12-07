import { useState } from 'react';
import AwardCard, { AwardEmblem, getFeaturedAwards, Laurel } from '../components/AwardCard.jsx';
import { Link } from '../components/LocalizedLink.jsx';
import { cms, fallbackData, useCmsData } from '../data/api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import '../styles/hall-of-honours.css';

const plaqueThemes = ['navy', 'paper', 'bronze'];

const labelsByLanguage = {
  en: {
    featured: 'Selected honours',
    sort: 'Sort awards', newest: 'Newest first', oldest: 'Oldest first',
    open: 'View recognition',
    loading: 'Loading awards…', empty: 'No awards are available.', undated: 'Undated',
  },
  sq: {
    featured: 'Çmime të përzgjedhura',
    sort: 'Rendit çmimet', newest: 'Më të rejat së pari', oldest: 'Më të vjetrat së pari',
    open: 'Shiko mirënjohjen',
    loading: 'Çmimet po ngarkohen…', empty: 'Nuk ka çmime për t’u shfaqur.', undated: 'Pa datë',
  },
};

export default function Awards() {
  const { language, t } = useLanguage();
  const labels = labelsByLanguage[language] ?? labelsByLanguage.en;
  const { data: awards, isLoading } = useCmsData(() => cms.getAwards(language), fallbackData.awards, [language]);
  const [sortOrder, setSortOrder] = useState('new');
  const featured = getFeaturedAwards(awards);
  const selectedIds = new Set(featured.map((award) => award.id));
  const archive = awards.filter((award) => !selectedIds.has(award.id)).sort((first, second) => {
    if (first.year == null) return second.year == null ? 0 : 1;
    if (second.year == null) return -1;
    return sortOrder === 'old' ? first.year - second.year : second.year - first.year;
  });

  return (
    <main className="honours-page">
      <header className="honours-header">
        <Laurel side="left" />
        <Laurel side="right" />
        <p className="honour-meta">{t('awards.eyebrow')}</p>
        <h1>{t('awards.title')}</h1>
        <span className="honours-rule" aria-hidden="true" />
        <p className="honours-intro">{t('awards.intro')}</p>
      </header>

      {featured.length > 0 && (
        <section className="honours-shell honours-featured" aria-labelledby="honours-featured-title">
          <h2 className="honour-meta honours-section-label" id="honours-featured-title">{labels.featured}</h2>
          <div className="honours-featured-grid" data-count={featured.length}>
            {featured.map((award, index) => (
              <AwardCard key={award.id} award={award} theme={plaqueThemes[index % plaqueThemes.length]} label={labels.open} />
            ))}
          </div>
        </section>
      )}

      {archive.length > 0 && (
        <section className="honours-shell honours-archive" aria-labelledby="honours-archive-title">
          <header className="honours-archive-header">
            <div>
              <p className="honour-meta">{t('awards.archiveLabel')}</p>
              <h2 id="honours-archive-title">{t('awards.archiveTitle')}</h2>
            </div>
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} aria-label={labels.sort}>
              <option value="new">{labels.newest}</option>
              <option value="old">{labels.oldest}</option>
            </select>
          </header>
          <ul>
            {archive.map((award) => (
              <li key={award.id}>
                <Link className="honour-row" to={`/awards/${award.slug}`}>
                  <span className="honour-row-year">{award.year ?? labels.undated}</span>
                  <AwardEmblem slug={award.slug} icon={award.icon} />
                  <span className="honour-row-copy">
                    <span className="honour-row-title">{award.title}</span>
                    {award.description && <span className="honour-row-description">{award.description}</span>}
                    {award.location && <span className="honour-meta">{award.location}</span>}
                  </span>
                  <span className="honour-row-arrow" aria-hidden="true">↗</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {awards.length === 0 && <p className="honours-shell honours-status" role="status">{isLoading ? labels.loading : labels.empty}</p>}

    </main>
  );
}
