import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import BookCard from '../components/BookCard.jsx';
import PageHero from '../components/PageHero.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import ScrollFlourish from '../components/ScrollFlourish.jsx';
import { useBooks } from '../data/api.js';
import { getBookCoverImage } from '../data/bookImages.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import '../styles/bookshelf.css';

const spineColors = ['#d9cfb7', '#e2dacd', '#243c40', '#565c60', '#b48b48', '#657888', '#424c40', '#73594c', '#a2a5a1', '#405a6a'];
const spineHeights = [300, 320, 290, 315, 335, 298, 310, 325, 293, 337];
const easing = 'cubic-bezier(.22,.7,.22,1)';
const openedCover = { transform: 'rotateY(var(--cover-open-angle))' };

function sortBooksByYear(bookList) {
  return [...bookList].sort((a, b) => {
    const yearA = a.year ?? -Infinity;
    const yearB = b.year ?? -Infinity;
    return yearB - yearA || a.id - b.id;
  });
}

function animate(element, frames, duration) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return element.animate(frames, { duration: reducedMotion ? 0 : duration, easing, fill: 'both' });
}

function flightFrame(source, destination, lift = 0) {
  return {
    transform: `translate(${source.left - destination.left}px, ${source.top - destination.top - lift}px)`,
    height: `${source.height}px`,
  };
}

export default function Books() {
  const { language, t } = useLanguage();
  const { data: books } = useBooks(language);
  const listedBooks = useMemo(() => sortBooksByYear(books), [books]);
  const [selection, setSelection] = useState(null);
  const selectedBook = books.find(({ id }) => id === selection?.book.id) ?? selection?.book;
  const [coverOpen, setCoverOpen] = useState(false);
  const [readerReady, setReaderReady] = useState(false);
  const dialogRef = useRef(null);
  const flightRef = useRef(null);
  const volumeRef = useRef(null);
  const flightCoverRef = useRef(null);
  const coverRef = useRef(null);
  const closeRef = useRef(null);
  const busy = useRef(false);
  const animations = useRef([]);
  const collectionLabel = t('books.eyebrow');

  useEffect(() => () => {
    animations.current.forEach((animation) => animation.cancel());
  }, []);

  function startAnimation(element, frames, duration) {
    const animation = animate(element, frames, duration);
    animations.current.push(animation);
    return animation.finished;
  }

  function clearAnimations() {
    animations.current.forEach((animation) => animation.cancel());
    animations.current = [];
  }

  useLayoutEffect(() => {
    if (!selection) return;
    const dialog = dialogRef.current;
    dialog.showModal();

    async function enter() {
      const flight = flightRef.current;
      const destination = flight.getBoundingClientRect();
      const start = flightFrame(selection.origin, destination);
      const lifted = flightFrame(selection.origin, destination, 38);
      try {
        await startAnimation(flight, [start, lifted], 160);
        dialog.dataset.dimmed = 'true';
        await Promise.all([
          startAnimation(flight, [lifted, flightFrame(destination, destination)], 650),
          startAnimation(volumeRef.current, [{ transform: 'rotateY(-90deg)' }, { transform: 'none' }], 300),
        ]);
        setReaderReady(true);
        setCoverOpen(true);
        await startAnimation(coverRef.current, [{ transform: 'none' }, openedCover], 1000);
        clearAnimations();
        busy.current = false;
        closeRef.current.focus({ preventScroll: true });
      } catch (error) {
        if (error.name !== 'AbortError') throw error;
      }
    }

    void enter();
  }, [selection]);

  function openBook(book, index, event) {
    if (busy.current || selection) return;
    const source = event.currentTarget;
    busy.current = true;
    setSelection({ book, index, source, cover: getBookCoverImage(book), origin: source.getBoundingClientRect() });
  }

  async function closeBook() {
    if (!selection || busy.current) return;
    busy.current = true;
    const dialog = dialogRef.current;
    try {
      if (coverOpen) {
        setCoverOpen(false);
        await startAnimation(coverRef.current, [openedCover, { transform: 'none' }], 700);
        clearAnimations();
      }

      const flight = flightRef.current;
      const destination = flight.getBoundingClientRect();
      const origin = selection.source.getBoundingClientRect();
      setReaderReady(false);
      dialog.dataset.dimmed = 'false';

      if (origin.width) {
        const lifted = flightFrame(origin, destination, 38);
        await Promise.all([
          startAnimation(flight, [flightFrame(destination, destination), lifted], 650),
          startAnimation(volumeRef.current, [
            { transform: 'none' },
            { transform: 'rotateY(-90deg)', offset: 0.65 },
            { transform: 'rotateY(-90deg)' },
          ], 650),
          startAnimation(flightCoverRef.current, [{ opacity: 1 }, { opacity: 0 }], 260),
        ]);
        await startAnimation(flight, [lifted, flightFrame(origin, destination)], 160);
      }

      dialog.close();
      clearAnimations();
      setSelection(null);
      busy.current = false;
      requestAnimationFrame(() => {
        const focusTarget = origin.width ? selection.source : document.querySelector('.literary-spine');
        focusTarget?.focus({ preventScroll: true });
      });
    } catch (error) {
      if (error.name !== 'AbortError') throw error;
    }
  }

  function spineStyle(index) {
    return {
      '--volume-color': spineColors[index],
      '--volume-ink': index < 2 || index === 4 || index === 8 ? '#302b23' : '#fff0ca',
      '--volume-height': `${spineHeights[index]}px`,
    };
  }

  function renderCover(book) {
    return <>
      <small>Lulzim Tafa</small>
      <strong>{book.title}</strong>
      <em>{book.category || collectionLabel}</em>
      {selection.cover && renderCoverImage(selection.cover)}
    </>;
  }

  function renderCoverImage(source) {
    return <img className="literary-cover-art" src={source} alt="" onError={(event) => { event.currentTarget.hidden = true; }} />;
  }

  return (
    <div className="books-page scroll-flourish-page">
      <ScrollFlourish startAfter=".page-hero-books" />
      <PageHero eyebrow={collectionLabel} title={t('books.title')} text={t('books.text')} variant="books" />
      {listedBooks.length > 0 && (
        <section className="bookshelf literary-shelf" aria-label={t('books.title')}>
          <div className="literary-spines">
            {listedBooks.slice(0, 10).map((book, index) => (
              <button
                key={book.id}
                className={selection?.book.id === book.id ? 'literary-spine is-selected' : 'literary-spine'}
                type="button"
                style={spineStyle(index)}
                onClick={(event) => openBook(book, index, event)}
                aria-label={book.title}
                aria-haspopup="dialog"
              >
                <span>{book.title}</span>
              </button>
            ))}
          </div>
          <div className="literary-wood" aria-hidden="true" />
        </section>
      )}
      <dialog
        className="literary-dialog"
        ref={dialogRef}
        aria-labelledby="literary-book-title"
        onCancel={(event) => {
          event.preventDefault();
          void closeBook();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) void closeBook();
        }}
      >
        {selection && (
          <div className="literary-preview" style={{ ...spineStyle(selection.index), '--spine-depth': `${selection.origin.width}px` }}>
            <button className="literary-close" type="button" ref={closeRef} onClick={closeBook} aria-label={t('books.closeBook')}>×</button>
            <div className="literary-reader" data-ready={readerReady} data-open={coverOpen}>
              <article className="literary-inside" inert={!readerReady || !coverOpen}>
                {selectedBook.year && <p className="eyebrow">{selectedBook.year}</p>}
                <h2 id="literary-book-title">{selectedBook.title}</h2>
                <p className="literary-publication">{selectedBook.location || selectedBook.category}</p>
                {selectedBook.summary && <p>{selectedBook.summary}</p>}
                {selectedBook.description && selectedBook.description.trim() !== selectedBook.summary?.trim() && (
                  <p>{selectedBook.description}</p>
                )}
              </article>
              <div className="literary-cover" ref={coverRef} aria-hidden="true">
                <div className="literary-cover-front">{renderCover(selectedBook)}</div>
                <div className="literary-cover-back">LT</div>
              </div>
              <div className="literary-flight" ref={flightRef} aria-hidden="true">
                <div className="literary-volume" ref={volumeRef}>
                  <div className="literary-cover-front" ref={flightCoverRef}>{renderCover(selectedBook)}</div>
                  <div className="literary-volume-spine"><span>{selectedBook.title}</span></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </dialog>
      <section className="section books-list-section">
        <SectionHeading eyebrow={t('books.libraryEyebrow')} title={t('books.libraryTitle')} text={t('books.libraryText')} />
        <div className="book-grid book-list-grid">
          {listedBooks.map((book) => <BookCard key={book.id} book={book} />)}
        </div>
      </section>
    </div>
  );
}
