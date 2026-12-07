import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { AwardEmblem } from '../components/AwardCard.jsx';
import { Link } from '../components/LocalizedLink.jsx';
import { cms, fallbackData, resolveMediaUrl, useCmsData } from '../data/api.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import '../styles/award-exhibit.css';

const awardImages = import.meta.glob('../assets/awards/*', { eager: true, query: '?url', import: 'default' });

const labelsByLanguage = {
  en: {
    all: 'All awards', hall: 'Hall of Honours', year: 'Year', location: 'Location',
    loading: 'Loading award…', missing: 'Award not found',
  },
  sq: {
    all: 'Të gjitha çmimet', hall: 'Salla e nderimeve', year: 'Viti', location: 'Vendndodhja',
    loading: 'Çmimi po ngarkohet…', missing: 'Çmimi nuk u gjet',
  },
};

function getAwardImage(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path) || path.startsWith('/uploads/')) return resolveMediaUrl(path);
  const filename = path.split('/').pop();
  return Object.entries(awardImages).find(([assetPath]) => assetPath.endsWith(`/${filename}`))?.[1] ?? resolveMediaUrl(path);
}

function ExhibitTitle({ title }) {
  const splitTitle = title.match(/^(.*?)\s+(["“][^"”]+["”])$/u);
  return <h1>{splitTitle ? <>{splitTitle[1]} <em>{splitTitle[2]}</em></> : title}</h1>;
}

export default function AwardDetails() {
  const { slug } = useParams();
  const { language } = useLanguage();
  const labels = labelsByLanguage[language] ?? labelsByLanguage.en;
  const { data: awards, isLoading } = useCmsData(() => cms.getAwards(language), fallbackData.awards, [language]);
  const award = awards.find((item) => item.slug === slug);

  useEffect(() => {
    if (award?.title) document.title = `${award.title} | Lulzim Tafa`;
  }, [award?.title]);

  const awardImage = getAwardImage(award?.image);

  return (
    <main className="award-exhibit-page">
      <section className="award-exhibit">
        <div className="award-exhibit-inner">
          <div className="award-exhibit-top">
            <Link className="award-exhibit-label" to="/awards">← {labels.all}</Link>
            <span className="award-exhibit-label">{labels.hall}</span>
          </div>
          {isLoading || !award ? (
            <p className="award-exhibit-status" role="status">{isLoading ? labels.loading : labels.missing}</p>
          ) : (
            <>
              <div className="award-exhibit-grid">
                <div className="award-exhibit-copy">
                  <ExhibitTitle title={award.title} />
                  <div className="award-exhibit-rule" aria-hidden="true" />
                  {award.description && <p>{award.description}</p>}
                </div>
                <figure className="award-exhibit-photo">
                  {awardImage
                    ? <img src={awardImage} alt={award.title} decoding="async" />
                    : <AwardEmblem slug={award.slug} icon={award.icon} />}
                </figure>
              </div>
              {(award.year || award.location) && (
                <dl className="award-exhibit-facts">
                  {award.year && <div><dt className="award-exhibit-label">{labels.year}</dt><dd>{award.year}</dd></div>}
                  {award.location && <div><dt className="award-exhibit-label">{labels.location}</dt><dd>{award.location}</dd></div>}
                </dl>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
