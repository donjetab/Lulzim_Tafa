import '../styles/home-parallax.css';

export default function HomeQuote({ eyebrow, watermark, text, image, sectionRef, preview = false }) {
  const quote = text.trim().replace(/^(?:"(.*)"|“(.*)”)$/s, '$1$2');

  return (
    <section
      className={`bronze-parallax${preview ? ' is-editor-preview' : ''}`}
      ref={sectionRef}
      style={image ? { '--bronze-texture': `url(${JSON.stringify(image)})` } : undefined}
    >
      <div className="bronze-watermarks" aria-hidden="true">
        <span className="bronze-watermark-quote">“</span>
        <span className="bronze-watermark-literature">{watermark}</span>
      </div>
      <div className="bronze-quote-content">
        <p className="bronze-quote-eyebrow">{eyebrow}</p>
        <span className="bronze-quote-mark" aria-hidden="true">“</span>
        <blockquote>{quote}</blockquote>
        <div className="bronze-quote-ornament" aria-hidden="true"><span /></div>
      </div>
    </section>
  );
}
