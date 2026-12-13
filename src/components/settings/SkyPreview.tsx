import React from 'react';
import { SKIES, waveSvg } from '../smart-forms/conversation/SkyVoyage';
import { dayPart } from '../smart-forms/conversation/companion';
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
  const c = SKIES[dark ? 'night' : dayPart(new Date())];
  const style = {
    width,
    height,
    background: c.sky,
    '--color-accent': accent,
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
