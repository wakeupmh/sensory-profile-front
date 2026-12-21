import Swell from '../brand/Swell';
import { SKIES, STARS } from '../smart-forms/conversation/SkyVoyage';
import { dayPart } from '../smart-forms/conversation/companion';
import BottleGlyph from './BottleGlyph';
import './bottles.css';

/**
 * O mar das garrafas, na hora de quem olha. `rest`: só o mar. `leaving`: a
 * garrafa vai embora e some no horizonte. `ashore`: ela balança perto da praia.
 */
export default function BottleSea({ mode, height = 132 }: { mode: 'rest' | 'leaving' | 'ashore'; height?: number }) {
  const part = dayPart(new Date());
  const c = SKIES[part];
  return (
    <div className="bottle-sea" data-mode={mode} aria-hidden="true" style={{ height, background: c.sky }}>
      {part === 'night' && STARS.map(([x, y], i) => <span key={i} className="bottle-sea__star" style={{ left: `${x}%`, top: `${y}%` }} />)}
      <span className="bottle-sea__sun" style={{ background: c.sun, boxShadow: `0 0 0 8px ${c.glow}` }} />
      {mode !== 'rest' && (
        <span className="bottle-sea__bottle">
          <BottleGlyph size={46} />
        </span>
      )}
      <Swell sea={c.sea} wave={c.wave} state="calm" height={46} className="bottle-sea__swell" />
    </div>
  );
}
