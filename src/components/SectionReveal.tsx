import { useEffect, type RefObject } from 'react';

const marketEase: [number, number, number, number] = [.22, .61, .36, 1];

export function playMarketMotion(element: HTMLElement, transform: string, duration: number, canStart = () => true) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches || typeof element.animate !== 'function') return;

  let cancelled = false;
  let cancelMotion: (() => void) | undefined;

  function stop() {
    cancelled = true;
    cancelMotion?.();
    reducedMotion.removeEventListener('change', preferenceChanged);
  }

  function preferenceChanged() {
    if (reducedMotion.matches) stop();
  }

  reducedMotion.addEventListener('change', preferenceChanged);
  void import('motion/mini').then(({ animate }) => {
    if (cancelled || !element.isConnected || !canStart()) {
      stop();
      return;
    }

    const motion = animate(element, { transform: [transform, 'none'] }, {
      duration,
      ease: marketEase,
      onComplete: () => {
        element.style.removeProperty('transform');
        reducedMotion.removeEventListener('change', preferenceChanged);
      },
    });
    cancelMotion = () => motion.cancel();
  }).catch(stop);

  return stop;
}

export function useSectionReveal(home: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = home.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;

    const cleanup: (() => void)[] = [];
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting || !(target instanceof HTMLElement)) continue;
        observer.unobserve(target);
        const stop = playMarketMotion(target, 'translateY(8px)', .28, () => {
          const bounds = target.getBoundingClientRect();
          return !target.matches(':target, :focus-within') && bounds.bottom > 0 && bounds.top < window.innerHeight;
        });
        if (stop) cleanup.push(stop);
      }
    }, { rootMargin: '0px 0px -24px' });

    element.querySelectorAll(':scope > section[id]').forEach((section) => observer.observe(section));
    return () => {
      observer.disconnect();
      cleanup.forEach((stop) => stop());
    };
  }, [home]);
}
