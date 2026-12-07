import { useEffect, useId, useRef } from 'react';
import '../styles/scroll-flourish.css';

const flourishPath = `M 120 0
  C 100 155 155 241 326 302
  S 804 381 866 537
  C 903 631 841 720 761 703
  C 694 689 684 615 734 583
  C 798 542 908 609 896 724
  C 880 891 606 933 371 1037
  S 78 1262 83 1370
  C 88 1485 175 1516 229 1462
  C 281 1410 222 1347 170 1374
  C 92 1414 135 1529 258 1590
  S 668 1698 803 1819
  C 923 1927 863 2045 729 2089
  S 387 2171 322 2400`;

const mobileFlourishPath = `M 154 0
  C 112 136 242 197 563 238
  S 911 352 851 418
  C 803 471 607 483 579 427
  C 552 375 721 355 817 410
  C 934 477 913 571 765 647
  S 160 815 105 982
  C 62 1114 154 1164 279 1170
  C 430 1177 473 1114 361 1091
  C 239 1066 88 1122 130 1228
  C 176 1344 639 1394 788 1513
  S 997 1730 827 1820
  C 668 1905 211 1957 129 2084
  S 306 2322 613 2400`;
export default function ScrollFlourish({ startAfter }) {
  const flourishRef = useRef(null);
  const flourishId = useId();

  useEffect(() => {
    const flourish = flourishRef.current;
    const home = flourish.parentElement;
    const hero = home.querySelector(startAfter);
    const path = flourish.querySelector('.scroll-flourish-ink');
    const revealPath = flourish.querySelector('.scroll-flourish-reveal');
    const mobile = window.matchMedia('(max-width: 600px)');
    const pathHeight = flourish.viewBox.baseVal.height;
    let pathLength = 0;
    let frame = 0;

    function updatePath() {
      const shape = mobile.matches ? mobileFlourishPath : flourishPath;
      path.setAttribute('d', shape);
      revealPath.setAttribute('d', shape);
      pathLength = path.getTotalLength();
    }

    function updateFlourish() {
      frame = 0;
      const { top, height } = home.getBoundingClientRect();
      const start = hero.getBoundingClientRect().bottom - top;
      flourish.style.setProperty('--flourish-start', `${start}px`);

      const revealStart = Math.max(1, start - window.innerHeight * 0.8);
      const scrollDistance = Math.max(1, height - window.innerHeight - revealStart);
      const scrollProgress = Math.max(0, Math.min(1, (-top - revealStart) / scrollDistance));
      const targetY = scrollProgress * pathHeight;

      // Follow the viewport vertically even where a flourish uses more ink.
      let lower = 0;
      let upper = pathLength;
      for (let step = 0; step < 14; step += 1) {
        const middle = (lower + upper) / 2;
        if (path.getPointAtLength(middle).y < targetY) lower = middle;
        else upper = middle;
      }
      const progress = scrollProgress === 0 || scrollProgress === 1 ? scrollProgress : upper / pathLength;
      flourish.style.setProperty('--flourish-progress', progress);
    }

    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(updateFlourish);
    }

    function updateViewportPath() {
      updatePath();
      scheduleUpdate();
    }

    updatePath();
    updateFlourish();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    mobile.addEventListener('change', updateViewportPath);
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(home);
    observer.observe(hero);

    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      mobile.removeEventListener('change', updateViewportPath);
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [startAfter]);

  return (
    <svg
      ref={flourishRef}
      className="scroll-flourish"
      viewBox="0 0 1000 2400"
      width="0"
      height="0"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <mask id={`${flourishId}-reveal`} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="2400">
          <path d={flourishPath} pathLength="1" className="scroll-flourish-reveal" />
        </mask>
      </defs>
      <path
        className="scroll-flourish-ink"
        mask={`url(#${flourishId}-reveal)`}
        fill="none"
        vectorEffect="non-scaling-stroke"
        d={flourishPath}
      />
    </svg>
  );
}
