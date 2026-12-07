import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export default function ScrollToTop() {
  const { pathname, search, hash, key } = useLocation();
  const previousPath = useRef(null);

  useLayoutEffect(() => {
    const samePage = previousPath.current === pathname;
    previousPath.current = pathname;

    if (hash) {
      let id = hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        // An invalid escape can still be part of a literal ID.
      }
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({
          block: hash.startsWith('#testimonial-') ? 'center' : 'start',
          behavior: samePage ? 'auto' : 'instant',
        });
        return;
      }
      if (samePage) return;
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search, hash, key]);

  return null;
}
