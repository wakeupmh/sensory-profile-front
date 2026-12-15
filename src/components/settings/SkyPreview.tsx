import React from 'react';
import { SKIES, waveSvg } from '../smart-forms/conversation/SkyVoyage';
import { VelaMark } from '../brand/VelaMark';

interface SkyPreviewProps {
  /** Dark theme shows the night sky. */
  dark: boolean;
  /** Sail tint; defaults to the live accent. */
  accent?: string;
  /** Bold style: crisp outline + offset shadow on the mini card. */
  bold?: boolean;
  width?: number;
  height?: number;
}

/** A tiny sky card with Vela's sail: a tangible preview of a theme choice. Decorative. */
const SkyPreview: React.FC<SkyPreviewProps> = ({ dark, accent, bold = false, width = 56, height = 36 }) => {
  // Light preview must always show a bright daytime sky (never dark night sky at night),
  // and pin ink/surface locally so the boat never renders black-on-navy or white-on-sky.
  const c = SKIES[dark ? 'night' : 'day'];
  const style = {
    width,
    height,
    background: c.sky,
    '--color-ink': dark ? '#EAECEF' : '#0A0A1A',
    '--color-card-surface': dark ? '#171A21' : '#FFFFFF',
    ...(accent ? { '--color-accent': accent } : {}),
  } as React.CSSProperties;
  return (
    <span
      aria-hidden="true"
      data-testid="sky-preview"
      data-sky={dark ? 'night' : 'day'}
      className={`vs-sky-preview${bold ? ' vs-sky-preview--bold' : ''}`}
      style={style}
    >
      <span className="vs-sky-preview__sea" style={{ background: c.sea }}>
        <span className="vs-sky-preview__wave" style={{ backgroundImage: waveSvg(c.sea) }} />
      </span>
      <span className="vs-sky-preview__sail">
        <VelaMark size={Math.round(height * 0.6)} />
      </span>
    </span>
  );
};

export default SkyPreview;
