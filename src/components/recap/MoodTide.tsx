import React from 'react';
import { useTranslation } from 'react-i18next';
import type { DayMood } from './MoodTrendChart';
import { MOOD_EMOJI } from '../../utils/logSummary';

interface MoodTideProps {
  data: DayMood[];
  daysInMonth: number;
  average: number | null;
}

const W = 320;
const H = 96;
const PAD = 10;

/**
 * The month's mood as a tide: each noted day is a point on a soft line,
 * calmer days ride higher. Screen readers get a sentence and a plain list.
 */
const MoodTide: React.FC<MoodTideProps> = ({ data, daysInMonth, average }) => {
  const { t } = useTranslation();
  const x = (day: number) => PAD + ((day - 1) / Math.max(1, daysInMonth - 1)) * (W - PAD * 2);
  const y = (level: number) => PAD + ((5 - level) / 4) * (H - PAD * 2);
  const pts = data.map((d) => [x(d.day), y(d.average)] as const);
  let line = '';
  pts.forEach(([px, py], i) => {
    if (i === 0) line = `M${px.toFixed(1)} ${py.toFixed(1)}`;
    else {
      const [qx, qy] = pts[i - 1];
      const mx = ((qx + px) / 2).toFixed(1);
      line += ` C${mx} ${qy.toFixed(1)} ${mx} ${py.toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`;
    }
  });
  const sea = pts.length > 1 ? `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z` : '';
  const summary = t('velaRecap.tideSummary', {
    count: data.length,
    average: average !== null ? average.toFixed(1) : '–',
  });

  return (
    <figure className="vela-tide">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={summary} preserveAspectRatio="none">
        <line x1={PAD} x2={W - PAD} y1={y(3)} y2={y(3)} className="vela-tide__mid" />
        {sea && <path d={sea} className="vela-tide__sea" />}
        {pts.length > 1 && <path d={line} className="vela-tide__line" />}
        {pts.map(([px, py], i) => (
          <circle key={data[i].day} cx={px} cy={py} r={3} className="vela-tide__buoy" />
        ))}
      </svg>
      <ul className="sr-only">
        {data.map((d) => {
          const lvl = Math.round(d.average) as 1 | 2 | 3 | 4 | 5;
          return (
            <li key={d.day}>
              {t('velaRecap.tideDay', { day: d.day, mood: `${MOOD_EMOJI[lvl]} ${t(`p2Logs.mood.l${lvl}`)}` })}
            </li>
          );
        })}
      </ul>
    </figure>
  );
};

export default MoodTide;
