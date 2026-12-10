import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The small spaced capitals above a section heading. */
export function Eyebrow({
  children,
  tone = 'light',
}: {
  children: ReactNode;
  tone?: 'light' | 'dark';
}) {
  return (
    <p className={cn('eyebrow', tone === 'light' ? 'text-oxide' : 'text-patina-on-dark')}>
      {children}
    </p>
  );
}

/** A section heading in the display serif. */
export function DisplayHeading({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={cn(
        'mt-5 font-display text-display-sm tracking-[-0.01em] text-balance md:text-display',
        className,
      )}
    >
      {children}
    </h2>
  );
}
