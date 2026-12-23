import Swell from '../brand/Swell';
import { SKIES, STARS } from '../smart-forms/conversation/SkyVoyage';
import { dayPart } from '../smart-forms/conversation/companion';
import BottleGlyph from './BottleGlyph';
import './bottles.css';

/**
 * O mar das garrafas, na hora de quem olha. `rest`: só o mar. `leaving`: a
 * garrafa vai embora e some no horizonte. `ashore`: ela balança perto da praia.
 * `boat`: o barco da Vela atravessa.
 */
export default function BottleSea({ mode, height = 132 }: { mode: 'rest' | 'leaving' | 'ashore' | 'boat'; height?: number }) {
  const part = dayPart(new Date());
  const c = SKIES[part];
  return (
    <div className="bottle-sea" data-mode={mode} aria-hidden="true" style={{ height, background: c.sky }}>
      {part === 'night' && STARS.map(([x, y], i) => <span key={i} className="bottle-sea__star" style={{ left: `${x}%`, top: `${y}%` }} />)}
      <span className="bottle-sea__sun" style={{ background: c.sun, boxShadow: `0 0 0 8px ${c.glow}` }} />
      {mode === 'boat' && (
        <span className="bottle-sea__boat">
          <svg width="54" height="58" viewBox="0 0 32 34">
            <path d="M17 2 L17 24 L29 24 Z" fill="#FFFFFF" />
            <path d="M15 7 L15 24 L5 24 Z" fill="#FFFFFF" opacity="0.8" />
            <path d="M16 1 V26" stroke="#0A0A1A" strokeWidth="1.5" />
            <path d="M3 26 H30 L26 32 H7 Z" fill="#0A0A1A" />
          </svg>
        </span>
      )}
      {(mode === 'leaving' || mode === 'ashore') && (
        <span className="bottle-sea__bottle">
          <BottleGlyph size={46} />
        </span>
      )}
      <Swell sea={c.sea} wave={c.wave} state="calm" height={46} className="bottle-sea__swell" />
    </div>
  );
}
