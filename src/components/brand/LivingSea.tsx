import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { SKIES, STARS, cloudStyle } from '../smart-forms/conversation/SkyVoyage';
import Swell from './Swell';
import type { SeaState } from '../dashboard/seaState';
import { dayPart } from '../smart-forms/conversation/companion';
import type { DayPart } from '../smart-forms/conversation/companion';

/**
 * The sea every screen floats on. The sky follows the caregiver's own clock
 * (dawn, day, dusk, night), the waves follow the child's recent days (Home
 * sets html[data-sea]), and the pages are frosted sheets laid on top.
 * Purely decorative: hidden from assistive tech, still for reduced motion.
 */
const clock = () => new Date();
const SEA_STATES: readonly SeaState[] = ['calm', 'steady', 'choppy', 'rough'];
const readSea = (): SeaState => {
  const v = document.documentElement.dataset.sea as SeaState | undefined;
  return v && SEA_STATES.includes(v) ? v : 'steady';
};

export default function LivingSea({ now = clock }: { now?: () => Date }) {
  const [part, setPart] = useState<DayPart>(() => dayPart(now()));

  useEffect(() => {
    const id = window.setInterval(() => setPart(dayPart(now())), 5 * 60_000);
    return () => window.clearInterval(id);
  }, [now]);

  useEffect(() => {
    document.documentElement.dataset.daypart = part;
  }, [part]);

  // Home reads the child's week and sets html[data-sea]; the swell follows it.
  const [sea, setSea] = useState<SeaState>(() => readSea());
  useEffect(() => {
    const root = document.documentElement;
    const obs = new MutationObserver(() => setSea(readSea()));
    obs.observe(root, { attributes: true, attributeFilter: ['data-sea'] });
    return () => obs.disconnect();
  }, []);

  const c = SKIES[part];
  const vars = { '--sky': c.sky, '--sea': c.sea, '--wave': c.wave, '--sun': c.sun, '--glow': c.glow } as CSSProperties;

  return (
    <div className="living-sea" aria-hidden="true" data-part={part} style={vars}>
      <div className="living-sea__sky" />
      {part === 'night'
        ? STARS.map(([x, y], i) => (
            <span key={i} className="living-sea__star vs-star" style={{ left: `${x}%`, top: `calc(env(safe-area-inset-top, 0px) + ${y * 0.6}px)`, animationDelay: `${i * 0.37}s` }} />
          ))
        : (
          <>
            <span className="vs-cloud living-sea__cloud" style={cloudStyle(18, 22, 0.9)} />
            <span className="vs-cloud vs-cloud--slow living-sea__cloud" style={cloudStyle(62, 34, 0.7)} />
          </>
        )}
      <div className="living-sea__sun" />
      <Swell className="living-sea__swell" sea="var(--sea)" wave="var(--wave)" state={sea} height={44} />
      <div className="living-sea__deep" />
    </div>
  );
}
