import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HOME_TOUR, TOUR_VERSION, resolveStops } from './tourStops';
import { SAIL_MAIN, SAIL_JIB, HULL, WAVE } from '../brand/VelaMark';

const SAIL_SVG = `<svg class="vela-tour__mark" viewBox="0 0 64 64" width="22" height="22" aria-hidden="true"><path d="${SAIL_MAIN}" fill="currentColor"/><path d="${SAIL_JIB}" fill="var(--color-accent)"/><path d="${HULL}" fill="currentColor"/><path d="${WAVE}" fill="none" stroke="var(--color-accent)" stroke-width="1.6" stroke-linecap="round"/></svg>`;

const reducedMotion = () =>
  document.documentElement.dataset.reducedMotion === 'true' ||
  (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

const seen = () => {
  try {
    return localStorage.getItem(TOUR_VERSION) === 'done';
  } catch {
    return true;
  }
};

/**
 * The first walk around Vela: a few calm stops on the home, once. It can be
 * replayed from the menu ("Rever o tour"), which opens /dashboard?tour=1.
 */
const VelaTour = () => {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const replay = new URLSearchParams(search).has('tour');

  useEffect(() => {
    if (pathname !== '/dashboard' || (!replay && seen())) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;

    // Wait until the home has drawn its sky; without it there is nothing to show.
    const started = Date.now();
    const wait = window.setInterval(async () => {
      const ready = document.querySelector('section[aria-labelledby="today-sky-ask"]');
      if (!ready && Date.now() - started < 6000) return;
      window.clearInterval(wait);
      if (!ready || cancelled) return;

      const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css')]);
      if (cancelled) return;
      const stops = resolveStops(HOME_TOUR);
      const tour = driver({
        animate: !reducedMotion(),
        smoothScroll: !reducedMotion(),
        showProgress: true,
        progressText: t('velaTour.progress'),
        nextBtnText: t('velaTour.next'),
        prevBtnText: t('velaTour.prev'),
        doneBtnText: t('velaTour.done'),
        overlayColor: 'rgba(10, 10, 26, 0.55)',
        stagePadding: 6,
        stageRadius: 16,
        popoverClass: 'vela-tour',
        onPopoverRender: (popover) => {
          popover.title.insertAdjacentHTML('afterbegin', SAIL_SVG);
          popover.closeButton.setAttribute('aria-label', t('velaTour.close'));
          // "Pular" em toda parada: encerra o tour e marca como visto, como o X.
          if (!popover.footerButtons.querySelector('.vela-tour__skip')) {
            const skip = document.createElement('button');
            skip.type = 'button';
            skip.className = 'driver-popover-footer-btn vela-tour__skip';
            skip.textContent = t('simplifyNav.tour.skip');
            skip.addEventListener('click', () => tour.destroy());
            popover.footerButtons.prepend(skip);
          }
        },
        onDestroyed: () => {
          try {
            localStorage.setItem(TOUR_VERSION, 'done');
          } catch {
            /* private mode: the tour may show again, which is harmless */
          }
          if (replay) navigate('/dashboard', { replace: true });
        },
        steps: stops.map(({ stop, element }) => ({
          element,
          popover: {
            title: t(`velaTour.steps.${stop.key}.title`),
            description: t(`velaTour.steps.${stop.key}.body`),
            side: stop.side,
            align: 'center',
          },
        })),
      });
      destroy = () => tour.destroy();
      tour.drive();
    }, 150);

    return () => {
      cancelled = true;
      window.clearInterval(wait);
      destroy?.();
    };
  }, [pathname, replay, t, navigate]);

  return null;
};

export default VelaTour;
