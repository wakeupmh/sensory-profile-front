import React from 'react';

type Tone = 'cyan' | 'lavender' | 'peach' | 'yellow' | 'mint' | 'salmon' | 'cream' | 'ink';

/**
 * Vela's quiet tag: a small colored dot plus a muted label, in place of a
 * loud filled badge. The dot carries the hue; the words stay calm.
 */
const QuietTag: React.FC<{ tone?: Tone; children: React.ReactNode }> = ({ tone = 'cream', children }) => (
  <span className="vela-quiet-tag">
    <span
      aria-hidden="true"
      className="vela-quiet-tag__dot"
      style={{ background: tone === 'cream' || tone === 'ink' ? 'var(--color-ink-muted)' : `var(--color-brand-${tone})` }}
    />
    {children}
  </span>
);

export default QuietTag;
