import { Link } from './LocalizedLink.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { getPoemLanguageLabel } from '../i18n/poemLanguages.js';
import '../styles/poetry-paper.css';

const paperVariants = ['clip', 'plain', 'botanical', 'tape', 'fold', 'ruled', 'deckle'];
const rotations = [-1.1, 0.6, 1, -0.5, 0.9, -1, 0.5];

function getPaperIndex(poem) {
  const seed = String(poem.id ?? poem.slug ?? poem.title);
  return [...seed].reduce((hash, character) => (
    (hash * 31 + character.charCodeAt(0)) % paperVariants.length
  ), 0);
}

function BotanicalAccent() {
  return (
    <svg className="poetry-paper-botanical" aria-hidden="true" viewBox="0 0 60 120" fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M16 117Q37 71 42 15M30 82Q17 73 13 48M37 60Q53 48 54 34M22 97Q9 90 6 72" />
      <path d="M36 65Q20 66 20 49Q35 50 36 65M28 87Q13 87 10 73Q24 72 28 87M40 49Q42 35 55 29Q58 43 40 49M42 29Q29 18 33 9Q47 12 42 29M18 107Q30 90 39 96Q35 108 18 107" fill="currentColor" fillOpacity=".3" />
      <g fill="currentColor">
        <circle cx="42" cy="14" r="3" />
        <circle cx="45" cy="8" r="3" />
        <circle cx="39" cy="6" r="3" />
        <circle cx="35" cy="12" r="3" />
        <circle cx="13" cy="45" r="3" />
        <circle cx="9" cy="39" r="3" />
        <circle cx="17" cy="38" r="3" />
      </g>
    </svg>
  );
}

export default function PoemCard({ poem, onOpen }) {
  const { language, t } = useLanguage();
  const lines = (poem.body || poem.excerpt || '').trim().split(/\r?\n/);
  const isTruncated = lines.length > 6;
  const excerpt = lines.slice(0, isTruncated ? 5 : 6).join('\n').trimEnd();
  const paperIndex = getPaperIndex(poem);
  const variant = paperVariants[paperIndex];
  const readLabel = t('poetry.readPoem');

  return (
    <Link
      className="poetry-paper-card"
      data-paper={variant}
      to={`/poetry/${poem.slug}`}
      onClick={onOpen}
      aria-label={`${readLabel} ${poem.title}`}
      style={{ '--paper-rotation': `${rotations[paperIndex]}deg` }}
    >
      <p className="poetry-language">{getPoemLanguageLabel(poem.language, language)}</p>
      <h3>{poem.title}</h3>
      <p className="poetry-preview">{excerpt}{isTruncated && '\n…'}</p>
      <span className="poetry-read-link" aria-hidden="true">{readLabel} ↗</span>
      {variant === 'botanical' && <BotanicalAccent />}
    </Link>
  );
}
