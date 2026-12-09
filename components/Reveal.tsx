'use client';

import { useEffect } from 'react';

/**
 * The scroll.
 *
 * One observer for the whole page, not one per element. It adds `is-in` when a
 * marked element first comes into view, and it takes the marking off again on
 * the way back up if the element is configured to repeat.
 *
 * This exists because `animation-timeline: view()` — the CSS-only way — is
 * Chrome and Edge only. A student on Safari or Firefox was seeing a page with
 * no animation at all. IntersectionObserver is everywhere.
 *
 * The markup contract is one attribute:
 *
 *   data-reveal            the element rises and fades in
 *   data-reveal="stagger"  its direct children rise in sequence
 *   data-reveal-delay="80" an extra delay in milliseconds
 *
 * Everything hidden-at-the-start lives inside `.js` on the root element, which
 * this component adds on mount. So if JavaScript never runs, the page is fully
 * visible rather than fully invisible — the failure mode of every naive reveal.
 */
export function Reveal() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('js');

    // a student who has asked his machine to stop moving things gets a page
    // that does not move
    const quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (quiet.matches) {
      root.classList.add('no-motion');
      return;
    }

    /* the hairline at the top of the page that fills as the page is read */
    let frame = 0;
    const drawProgress = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      root.style.setProperty('--progress', ratio.toFixed(4));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(drawProgress);
    };
    drawProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (elements.length === 0) {
      return () => {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        root.style.removeProperty('--progress');
      };
    }

    const stagger = (host: HTMLElement) => {
      const delay = Number(host.dataset.revealDelay ?? 0);
      Array.from(host.children).forEach((child, index) => {
        if (!(child instanceof HTMLElement)) return;
        child.style.transitionDelay = `${delay + index * 90}ms`;
      });
    };

    for (const element of elements) {
      if (element.dataset.reveal === 'stagger') stagger(element);
    }

    // no IntersectionObserver at all: show everything, animate nothing
    if (typeof IntersectionObserver === 'undefined') {
      for (const element of elements) element.classList.add('is-in');
      return () => {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const element = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            const delay = Number(element.dataset.revealDelay ?? 0);
            if (delay) element.style.transitionDelay = `${delay}ms`;
            element.classList.add('is-in');
          } else if (element.dataset.revealRepeat === 'true') {
            element.classList.remove('is-in');
          }
        }
      },
      {
        // a little before the element's top edge reaches the bottom of the
        // window, so the movement finishes as it arrives rather than after
        rootMargin: '0px 0px -12% 0px',
        threshold: 0.08,
      },
    );

    for (const element of elements) observer.observe(element);

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      root.style.removeProperty('--progress');
    };
  }, []);

  return null;
}
