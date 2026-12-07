import { Link } from './LocalizedLink.jsx';

const awardMotifs = {
  'officer-french-order-arts-letters': 'ribbon',
  'alexander-the-great-award': 'quill',
  'neruda-awards': 'lyre',
  'naji-naaman-award': 'book',
  'kosovo-presidential-medal-merit': 'star',
  'mihai-eminescu-award': 'quill',
  'radovan-zogovic-award': 'book',
  'ramadan-sinani-award': 'scroll',
  'order-saint-yuri-victorious': 'order',
};

const starPoints = Array.from({ length: 32 }, (_, index) => {
  const angle = index * Math.PI / 16 - Math.PI / 2;
  const radius = index % 2 ? 24 : 43;
  return `${(60 + Math.cos(angle) * radius).toFixed(2)},${(64 + Math.sin(angle) * radius).toFixed(2)}`;
}).join(' ');

const motifs = {
  book: <>
    <path d="M60 42Q43 30 31 36V75Q47 70 60 80Q73 70 89 75V36Q77 30 60 42Z" fill="currentColor" fillOpacity=".12" strokeWidth="2" />
    <path d="M60 42V80M36 43Q47 40 55 46M36 50Q47 47 55 53M36 57Q47 54 55 60M36 64Q47 61 55 67M65 46Q76 40 84 43M65 53Q76 47 84 50M65 60Q76 54 84 57M65 67Q76 61 84 64M28 40V80Q45 76 60 85Q75 76 92 80V40" />
  </>,
  scroll: <>
    <path d="M40 37Q29 37 29 45Q29 53 40 53H78V78Q78 89 89 89Q99 89 99 79H57Q48 79 48 70V40Q48 29 38 29Q29 29 29 37Z" fill="currentColor" fillOpacity=".12" strokeWidth="1.8" />
    <path d="M48 39H83M55 48H78M55 56H78M55 64H72" />
    <path d="M56 91L85 23Q87 16 94 14Q96 29 88 39L63 65Z" fill="currentColor" fillOpacity=".6" />
    <path d="M54 94L92 19" strokeWidth="1.8" />
  </>,
  order: <>
    <path d="M60 21L69 42L91 33L82 55L102 64L82 73L91 95L69 86L60 107L51 86L29 95L38 73L18 64L38 55L29 33L51 42Z" fill="currentColor" fillOpacity=".13" strokeWidth="1.8" />
    <path d="M60 27L64 48L85 39L76 60L96 64L76 68L85 89L64 80L60 101L56 80L35 89L44 68L24 64L44 60L35 39L56 48Z" fill="currentColor" fillOpacity=".22" />
    <circle cx="60" cy="64" r="17" fill="currentColor" fillOpacity=".18" strokeWidth="2" />
    <circle cx="60" cy="64" r="12" />
    <path d="M60 54V74M50 64H70" strokeWidth="2.5" />
  </>,
  ribbon: <>
    <path d="M43 18H77L69 47H51Z" fill="currentColor" fillOpacity=".18" strokeWidth="1.8" />
    <path d="M50 18L56 45M70 18L64 45M60 18V44" />
    <path d="M60 44L68 51L78 49L81 59L90 64L85 74L89 84L78 89L74 99L63 95L53 100L47 90L36 87L39 76L31 68L40 60L41 50L52 52Z" fill="currentColor" fillOpacity=".24" />
    <circle cx="60" cy="73" r="17" strokeWidth="2" />
    <circle cx="60" cy="73" r="12" />
    <path d="M60 61L63 69L72 70L65 76L67 85L60 80L53 85L55 76L48 70L57 69Z" fill="currentColor" />
  </>,
  quill: <>
    <path d="M39 91Q42 50 82 23Q92 20 94 14Q99 40 79 61L68 64L71 69L55 79Z" fill="currentColor" fillOpacity=".22" strokeWidth="1.8" />
    <path d="M32 103L88 25M50 75L46 58M61 61L57 45M73 48L70 34M58 64L79 57M47 80L65 74" strokeWidth="1.6" />
    <path d="M30 105H82" />
  </>,
  lyre: <>
    <path d="M45 31Q22 25 29 47Q35 62 40 75Q46 90 60 92Q74 90 80 75Q85 62 91 47Q98 25 75 31" strokeWidth="3.5" />
    <path d="M41 38H79M44 78H76M49 39V78M56 39V80M64 39V80M71 39V78M48 94H72" strokeWidth="1.5" />
    <circle cx="42" cy="30" r="5" />
    <circle cx="78" cy="30" r="5" />
  </>,
  star: <>
    <polygon points={starPoints} fill="currentColor" fillOpacity=".2" strokeWidth="1.5" />
    <circle cx="60" cy="64" r="23" strokeWidth="2" />
    <circle cx="60" cy="64" r="18" />
    <path d="M60 49L64 59L75 60L67 67L69 78L60 72L51 78L53 67L45 60L56 59Z" fill="currentColor" />
  </>,
};

function LaurelBranch() {
  return (
    <>
      <path d="M45 105C17 95 9 65 20 29" fill="none" stroke="currentColor" strokeWidth="1.7" />
      {Array.from({ length: 7 }, (_, index) => {
        const y = 34 + index * 10;
        const x = 18 + Math.max(0, index - 2) ** 2 * 0.95;
        return (
          <g key={index} fill="currentColor" stroke="none">
            <path d={`M${x} ${y + 7} Q${x - 16} ${y + 3} ${x - 12} ${y - 11} Q${x + 2} ${y - 7} ${x} ${y + 7}Z`} opacity=".8" />
            <path d={`M${x} ${y + 7} Q${x + 16} ${y + 2} ${x + 12} ${y - 10} Q${x} ${y - 5} ${x} ${y + 7}Z`} opacity=".55" />
          </g>
        );
      })}
    </>
  );
}

export function Laurel({ side }) {
  return (
    <svg className={`honours-laurel is-${side}`} viewBox="0 0 65 120" aria-hidden="true">
      <LaurelBranch />
    </svg>
  );
}

export const awardEmblemOptions = [
  ['ribbon', 'Ribbon medal'],
  ['order', 'Order cross'],
  ['quill', 'Quill'],
  ['lyre', 'Lyre'],
  ['book', 'Open book'],
  ['star', 'Star medal'],
  ['scroll', 'Scroll'],
];

export function getSelectedAwardEmblem(icon) {
  return awardEmblemOptions.find(([motif]) => icon === `emblem:${motif}`)?.[0] ?? '';
}

export function AwardEmblem({ slug, icon }) {
  const motif = getSelectedAwardEmblem(icon) || awardMotifs[slug];
  return (
    <span className="honour-emblem" aria-hidden="true">
      <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.15">
        <g transform="translate(-1 0) scale(.82 1)"><LaurelBranch /></g>
        <g transform="translate(121 0) scale(-.82 1)"><LaurelBranch /></g>
        <g transform="translate(12 8) scale(.8)">{motifs[motif] ?? motifs.star}</g>
        <path d="M42 108Q60 117 78 108M54 113L60 118L66 113" strokeWidth="1.4" />
      </svg>
    </span>
  );
}

export function getFeaturedAwards(awards) {
  const featured = awards.filter((award) => award.isFeatured);
  return (featured.length ? featured : awards.filter((award) => award.layout === 'portrait')).slice(0, 3);
}

export default function AwardCard({ award, theme, label }) {
  return (
    <Link className="honour-plaque" data-theme={theme} to={`/awards/${award.slug}`}>
      {['tl', 'tr', 'bl', 'br'].map((corner) => (
        <span className={`honour-corner corner-${corner}`} key={corner} aria-hidden="true" />
      ))}
      <AwardEmblem slug={award.slug} icon={award.icon} />
      <span className="honour-plaque-rule" aria-hidden="true" />
      <span className="honour-plaque-title">{award.title}</span>
      {award.description && <span className="honour-plaque-description">{award.description}</span>}
      <span className="honour-meta">{[award.year, award.location].filter(Boolean).join(' · ')}</span>
      <span className="honour-plaque-action" aria-hidden="true">{label} ↗</span>
    </Link>
  );
}

