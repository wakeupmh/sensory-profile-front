import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Instrument, Quadrant } from '../../instruments/types';
import type { SensorySection } from './types';
import { borders, colors, fonts, radii } from '../../theme/tokens';
import { getContrastInk } from './contrast';

export interface ScoreSummaryRow {
  sectionKey: string;
  section: string;
  score: number;
  maxScore: number;
  classification: string;
  color: string;
}

interface AssessmentVisualSummaryProps {
  instrument: Instrument;
  scoreRows: ScoreSummaryRow[];
  sections: Record<string, SensorySection>;
  responseValueMap: Record<string, number>;
}

const QUADRANT_META: Array<{
  code: Quadrant;
  i18nKey: 'seeking' | 'avoiding' | 'sensitivity' | 'registration';
  fallbackTitle: string;
  color: string;
}> = [
  { code: 'EX', i18nKey: 'seeking', fallbackTitle: 'Sensory Seeking', color: '#f4a261' },
  { code: 'EV', i18nKey: 'avoiding', fallbackTitle: 'Sensory Avoiding', color: '#4361ee' },
  { code: 'SN', i18nKey: 'sensitivity', fallbackTitle: 'Sensory Sensitivity', color: '#6a994e' },
  { code: 'OB', i18nKey: 'registration', fallbackTitle: 'Sensory Registration', color: '#d62828' },
];

const AssessmentVisualSummary: React.FC<AssessmentVisualSummaryProps> = ({
  instrument,
  scoreRows,
  sections,
  responseValueMap,
}) => {
  const { t } = useTranslation();

  const quadrantStats = useMemo(() => {
    if (!instrument.hasQuadrants) return [];
    const maxPerItem = instrument.scale
      ? Math.max(...instrument.scale.options.map((o) => o.numeric))
      : 5;

    const totals: Record<Quadrant, { score: number; maxScore: number; answered: number; total: number }> = {
      EX: { score: 0, maxScore: 0, answered: 0, total: 0 },
      EV: { score: 0, maxScore: 0, answered: 0, total: 0 },
      SN: { score: 0, maxScore: 0, answered: 0, total: 0 },
      OB: { score: 0, maxScore: 0, answered: 0, total: 0 },
    };

    for (const sec of Object.values(sections)) {
      for (const item of sec.items ?? []) {
        const q = item.quadrant as Quadrant | undefined;
        if (!q || !totals[q]) continue;
        totals[q].total += 1;
        totals[q].maxScore += maxPerItem;
        if (item.response) {
          totals[q].answered += 1;
          totals[q].score += responseValueMap[item.response] ?? 0;
        }
      }
    }

    return QUADRANT_META.map((meta) => {
      const stat = totals[meta.code];
      const pct = stat.maxScore > 0 ? Math.min(100, Math.round((stat.score / stat.maxScore) * 100)) : 0;
      return { ...meta, ...stat, pct };
    });
  }, [instrument, sections, responseValueMap]);

  const hasQuadrantData = quadrantStats.some((q) => q.total > 0);

  // 4-axis diamond coordinates (top=EX, right=SN, bottom=OB, left=EV)
  const cx = 130;
  const cy = 120;
  const radius = 82;
  const axisVectors: Record<Quadrant, [number, number]> = {
    EX: [0, -1],
    SN: [1, 0],
    OB: [0, 1],
    EV: [-1, 0],
  };

  const polygonPoints = quadrantStats
    .map((q) => {
      const [dx, dy] = axisVectors[q.code];
      const r = Math.max(8, (q.pct / 100) * radius);
      return `${(cx + dx * r).toFixed(1)},${(cy + dy * r).toFixed(1)}`;
    })
    .join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginBottom: '20px' }}>
      {/* Universal Section Score Bars */}
      {scoreRows.length > 0 && (
        <div
          className="avoid-break"
          style={{
            padding: '16px 20px',
            border: borders.default,
            borderRadius: radii.md,
            backgroundColor: colors.surface,
            pageBreakInside: 'avoid',
          }}
        >
          <h3
            style={{
              fontFamily: fonts.display,
              fontSize: '18px',
              fontWeight: 700,
              margin: '0 0 6px 0',
              color: colors.ink,
            }}
          >
            {t('assessmentReport.visualProfile.title', { defaultValue: 'Visual Score Profile' })}
          </h3>
          <p style={{ fontSize: '13px', color: colors['ink-muted'], margin: '0 0 16px 0' }}>
            {t('assessmentReport.visualProfile.subtitle', {
              defaultValue: 'Proportion of points per area compared to the maximum possible score for each section.',
            })}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {scoreRows.map((row) => {
              const pct = row.maxScore > 0 ? Math.min(100, Math.round((row.score / row.maxScore) * 100)) : 0;
              const badgeText = getContrastInk(row.color);
              return (
                <div key={row.sectionKey} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontFamily: fonts.display, fontSize: '14px', fontWeight: 700, color: colors.ink }}>
                      {row.section}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontFamily: fonts.body, fontSize: '13px', fontWeight: 600, color: colors['ink-muted'] }}>
                        {row.maxScore > 0 ? `${row.score} / ${row.maxScore} (${pct}%)` : row.score}
                      </span>
                      <span
                        style={{
                          backgroundColor: row.color,
                          color: badgeText,
                          border: `1.5px solid ${colors.ink}`,
                          borderRadius: radii.pill,
                          padding: '2px 10px',
                          fontFamily: fonts.display,
                          fontSize: '11px',
                          fontWeight: 700,
                          WebkitPrintColorAdjust: 'exact',
                          printColorAdjust: 'exact',
                        }}
                      >
                        {row.classification}
                      </span>
                    </div>
                  </div>

                  {/* Bar */}
                  <div
                    role="progressbar"
                    aria-label={`${row.section}: ${row.classification}`}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    style={{
                      width: '100%',
                      height: '12px',
                      borderRadius: radii.pill,
                      border: `1.5px solid ${colors.ink}`,
                      backgroundColor: colors['surface-cream'],
                      overflow: 'hidden',
                      WebkitPrintColorAdjust: 'exact',
                      printColorAdjust: 'exact',
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        backgroundColor: row.color,
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Computed Dunn 4-Quadrant Chart */}
      {hasQuadrantData && (
        <div
          className="avoid-break"
          style={{
            padding: '16px 20px',
            border: borders.default,
            borderRadius: radii.md,
            backgroundColor: colors.surface,
            pageBreakInside: 'avoid',
          }}
        >
          <h3
            style={{
              fontFamily: fonts.display,
              fontSize: '18px',
              fontWeight: 700,
              margin: '0 0 6px 0',
              color: colors.ink,
            }}
          >
            {t('assessmentReport.quadrants.chartTitle', { defaultValue: 'Sensory Quadrant Profile' })}
          </h3>
          <p style={{ fontSize: '13px', color: colors['ink-muted'], margin: '0 0 16px 0' }}>
            {t('assessmentReport.quadrants.chartSubtitle', {
              defaultValue: 'Calculated from the child’s responses across the four sensory processing quadrants.',
            })}
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '20px',
            }}
          >
            {/* 4-axis Diamond SVG */}
            <div style={{ flex: '0 0 260px', maxWidth: '100%', margin: '0 auto' }}>
              <svg
                width="260"
                height="240"
                viewBox="0 0 260 240"
                role="img"
                aria-label={t('assessmentReport.quadrants.chartTitle', { defaultValue: 'Sensory Quadrant Profile' })}
                style={{ display: 'block', width: '100%', height: 'auto' }}
              >
                {/* Reference diamonds (33%, 66%, 100%) */}
                {[0.33, 0.66, 1].map((scale) => {
                  const r = radius * scale;
                  const pts = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
                  return (
                    <polygon
                      key={scale}
                      points={pts}
                      fill="none"
                      stroke="#0A0A1A"
                      strokeOpacity={scale === 1 ? 0.35 : 0.15}
                      strokeDasharray={scale === 1 ? undefined : '3 3'}
                      strokeWidth={1.2}
                    />
                  );
                })}

                {/* Axis lines */}
                <line x1={cx} y1={cy - radius} x2={cx} y2={cy + radius} stroke="#0A0A1A" strokeOpacity={0.25} strokeWidth={1} />
                <line x1={cx - radius} y1={cy} x2={cx + radius} y2={cy} stroke="#0A0A1A" strokeOpacity={0.25} strokeWidth={1} />

                {/* Child's quadrant polygon */}
                <polygon
                  points={polygonPoints}
                  fill="#4ECDC4"
                  fillOpacity={0.38}
                  stroke="#0A0A1A"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                />

                {/* Vertex dots */}
                {quadrantStats.map((q) => {
                  const [dx, dy] = axisVectors[q.code];
                  const r = Math.max(8, (q.pct / 100) * radius);
                  return (
                    <circle
                      key={q.code}
                      cx={cx + dx * r}
                      cy={cy + dy * r}
                      r={5}
                      fill={q.color}
                      stroke="#0A0A1A"
                      strokeWidth={2}
                      style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                    >
                      <title>{`${q.code}: ${q.score}/${q.maxScore} (${q.pct}%)`}</title>
                    </circle>
                  );
                })}

                {/* Axis labels */}
                {quadrantStats.map((q) => {
                  const pos =
                    q.code === 'EX'
                      ? { x: cx, y: 18, anchor: 'middle' as const }
                      : q.code === 'OB'
                        ? { x: cx, y: 228, anchor: 'middle' as const }
                        : q.code === 'SN'
                          ? { x: cx + radius + 10, y: cy + 4, anchor: 'start' as const }
                          : { x: cx - radius - 10, y: cy + 4, anchor: 'end' as const };
                  return (
                    <text
                      key={q.code}
                      x={pos.x}
                      y={pos.y}
                      textAnchor={pos.anchor}
                      fontFamily={fonts.display}
                      fontSize="12"
                      fontWeight={700}
                      fill="#0A0A1A"
                    >
                      {q.code} ({q.pct}%)
                    </text>
                  );
                })}
              </svg>
            </div>

            {/* 2x2 Quadrant Intensity Cards */}
            <div
              style={{
                flex: '1 1 280px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '10px',
              }}
            >
              {quadrantStats.map((q) => (
                <div
                  key={q.code}
                  style={{
                    borderLeft: `4px solid ${q.color}`,
                    border: borders.hairline,
                    borderLeftWidth: '4px',
                    borderLeftColor: q.color,
                    borderRadius: radii.sm,
                    padding: '10px 12px',
                    backgroundColor: colors['surface-cream'],
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '6px' }}>
                    <span style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: '13px', color: colors.ink }}>
                      {t(`assessmentReport.quadrants.${q.i18nKey}.title`, { defaultValue: q.fallbackTitle })} ({q.code})
                    </span>
                    <span style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: '13px', color: colors.ink }}>
                      {q.pct}%
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: colors['ink-muted'], margin: '2px 0 6px' }}>
                    {q.score} / {q.maxScore}
                  </div>
                  <div style={{ fontSize: '12px', color: colors.ink, lineHeight: 1.4 }}>
                    {t(`assessmentReport.quadrants.${q.i18nKey}.description`)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssessmentVisualSummary;
