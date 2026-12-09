import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Reveals its content once, as it scrolls into view (see .flame-reveal in index.css).
 * Content is never hidden from assistive technology, and where IntersectionObserver is
 * unavailable, or motion is reduced, it is simply shown.
 *
 * It starts visible, so the pre-rendered homepage (src/entry-server.tsx) shows everything
 * without JavaScript and hydrates without a mismatch. Before the first paint, content
 * below the fold is hidden and then revealed as it scrolls in; content already on screen
 * is never hidden.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'li' | 'section';
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(true);
  const [watching, setWatching] = useState(false);

  // Before paint: hide only what is below the fold, then watch it.
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const box = node.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;
    setVisible(false);
    setWatching(true);
  }, []);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!watching || visible || !node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      // As soon as any part enters the viewport: a negative margin could strand content
      // near the end of the page, which can never scroll far enough up.
      { threshold: 0 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, [watching, visible]);

  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        ref.current = node;
      }}
      data-visible={visible}
      className={cn('flame-reveal', className)}
      style={{ transitionDelay: `${String(delay)}ms` }}
    >
      {children}
    </Tag>
  );
}
