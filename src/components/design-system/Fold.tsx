import React from 'react';

interface FoldProps {
  /** The row's title; it stays visible when folded. */
  title: React.ReactNode;
  /** One short line beside the title: a count, the current choice. */
  meta?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  /** Heading level of the title, so the page outline stays intact. */
  as?: 'h2' | 'h3';
  tone?: 'danger';
  /** id for the title, for a surrounding region's aria-labelledby. */
  titleId?: string;
  className?: string;
  'data-testid'?: string;
}

/**
 * A section that waits folded: one row (title, a short line, a chevron) until
 * it is opened. Keeps each screen to one thing at a time without hiding
 * anything. A native <details>, so keyboard and screen readers work as is.
 */
export default function Fold({ title, meta, icon, children, defaultOpen, as: Heading = 'h2', tone, titleId, className, 'data-testid': testId }: FoldProps) {
  return (
    <details
      className={['vela-fold', tone ? `vela-fold--${tone}` : '', className].filter(Boolean).join(' ')}
      open={defaultOpen}
      data-testid={testId}
    >
      <summary className="vela-fold__summary">
        {icon && <span className="vela-fold__icon" aria-hidden="true">{icon}</span>}
        <span className="vela-fold__text">
          <Heading className="vela-fold__title" id={titleId}>{title}</Heading>
          {meta && <span className="vela-fold__meta">{meta}</span>}
        </span>
        <span className="vela-fold__chev" aria-hidden="true" />
      </summary>
      <div className="vela-fold__body">{children}</div>
    </details>
  );
}
