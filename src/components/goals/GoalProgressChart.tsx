import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii, borders } from '../../theme/tokens';
import type { GoalProgressEntry } from '../../types/goals';

interface GoalProgressChartProps {
  entries: GoalProgressEntry[];
  baseline: number;
  /** Meta sem alvo numérico: o gráfico mostra só os pontos e a linha de base. */
  target: number | null;
  unit?: string | null;
}

const WIDTH = 600;
const HEIGHT = 236;
const PAD_LEFT = 46;
const PAD_RIGHT = 24;
const PAD_TOP = 24;
const PAD_BOTTOM = 34;

const GoalProgressChart: React.FC<GoalProgressChartProps> = ({ entries, baseline, target, unit }) => {
  const { t, i18n } = useTranslation();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const sorted = useMemo(
    () =>
      entries
        .filter((e): e is GoalProgressEntry & { value: number } => e.value != null)
        .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()),
    [entries],
  );

  const { points, minVal, maxVal, baselineY, targetY, yTicks, xTicks } = useMemo(() => {
    const values = sorted.map((e) => e.value).concat(target == null ? [baseline] : [baseline, target]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const paddedMin = min - range * 0.12;
    const paddedMax = max + range * 0.12;
    const paddedRange = paddedMax - paddedMin || 1;

    const toY = (v: number) => HEIGHT - PAD_BOTTOM - ((v - paddedMin) / paddedRange) * (HEIGHT - PAD_TOP - PAD_BOTTOM);
    const usableWidth = WIDTH - PAD_LEFT - PAD_RIGHT;

    const times = sorted.map((e) => new Date(e.recordedAt).getTime());
    const minT = times.length > 0 ? Math.min(...times) : 0;
    const maxT = times.length > 0 ? Math.max(...times) : 0;
    const spanT = maxT - minT;

    const pts = sorted.map((e, idx) => {
      const ts = new Date(e.recordedAt).getTime();
      const x =
        sorted.length === 1
          ? PAD_LEFT + usableWidth / 2
          : spanT > 0
            ? PAD_LEFT + ((ts - minT) / spanT) * usableWidth
            : PAD_LEFT + (idx / (sorted.length - 1)) * usableWidth;
      return {
        id: e.id,
        x,
        y: toY(e.value),
        value: e.value,
        date: e.recordedAt,
        notes: e.notes,
      };
    });

    const yTickValues = [paddedMin, (paddedMin + paddedMax) / 2, paddedMax].map((v) => ({
      value: v,
      y: toY(v),
    }));

    const xTickItems: Array<{ x: number; label: string }> = [];
    if (pts.length > 0) {
      const fmt = (iso: string) =>
        new Date(iso).toLocaleDateString(i18n.language, { day: '2-digit', month: '2-digit' });
      xTickItems.push({ x: pts[0].x, label: fmt(pts[0].date) });
      if (pts.length > 2) {
        const mid = pts[Math.floor(pts.length / 2)];
        if (Math.abs(mid.x - pts[0].x) > 65 && Math.abs(pts[pts.length - 1].x - mid.x) > 65) {
          xTickItems.push({ x: mid.x, label: fmt(mid.date) });
        }
      }
      if (pts.length > 1 && Math.abs(pts[pts.length - 1].x - pts[0].x) > 50) {
        xTickItems.push({ x: pts[pts.length - 1].x, label: fmt(pts[pts.length - 1].date) });
      }
    }

    return {
      points: pts,
      minVal: paddedMin,
      maxVal: paddedMax,
      baselineY: toY(baseline),
      targetY: target == null ? null : toY(target),
      yTicks: yTickValues,
      xTicks: xTickItems,
    };
  }, [sorted, baseline, target, i18n.language]);

  if (sorted.length === 0) {
    return (
      <p style={{ fontFamily: fonts.body, fontSize: '13px', color: colors['ink-muted'], fontStyle: 'italic' }}>
        {t('cGoals.noProgress')}
      </p>
    );
  }

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaD =
    points.length > 1
      ? `${pathD} L ${points[points.length - 1].x} ${HEIGHT - PAD_BOTTOM} L ${points[0].x} ${HEIGHT - PAD_BOTTOM} Z`
      : '';
  const activePoint = selectedIdx != null ? points[selectedIdx] ?? null : null;
  const unitSuffix = unit ? ` ${unit}` : '';

  return (
    <div>
      {activePoint && (
        <div
          role="status"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 12px',
            marginBottom: '8px',
            borderRadius: radii.md,
            border: borders.hairline,
            backgroundColor: colors.surface,
            fontFamily: fonts.body,
            fontSize: '12px',
            color: colors.ink,
          }}
        >
          <strong>{new Date(activePoint.date).toLocaleDateString(i18n.language)}:</strong>
          <span>{`${activePoint.value}${unitSuffix}`}</span>
          {activePoint.notes && (
            <span style={{ color: colors['ink-muted'] }}>— {activePoint.notes}</span>
          )}
        </div>
      )}
      <svg
        role="img"
        aria-label={t('cGoals.chartAria', { count: points.length, baseline, target: target ?? '—' })}
        width="100%"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        style={{ display: 'block', height: 'auto', maxHeight: `${HEIGHT}px`, overflow: 'visible' }}
      >
        {/* Horizontal Y gridlines & labels */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={PAD_LEFT}
              y1={tick.y}
              x2={WIDTH - PAD_RIGHT}
              y2={tick.y}
              stroke={colors.ink}
              strokeOpacity={0.1}
              strokeWidth={1}
            />
            <text
              x={PAD_LEFT - 6}
              y={tick.y + 4}
              textAnchor="end"
              fontFamily={fonts.body}
              fontSize="11"
              fill={colors['ink-muted']}
            >
              {Number.isInteger(tick.value) ? tick.value : tick.value.toFixed(1)}
            </text>
          </g>
        ))}

        {/* X axis line */}
        <line
          x1={PAD_LEFT}
          y1={HEIGHT - PAD_BOTTOM}
          x2={WIDTH - PAD_RIGHT}
          y2={HEIGHT - PAD_BOTTOM}
          stroke={colors.ink}
          strokeOpacity={0.25}
          strokeWidth={1.5}
        />

        {/* Baseline reference */}
        <line
          x1={PAD_LEFT}
          y1={baselineY}
          x2={WIDTH - PAD_RIGHT}
          y2={baselineY}
          stroke={colors.ink}
          strokeOpacity={0.35}
          strokeDasharray="4 4"
          strokeWidth={1.5}
        />
        <text
          x={WIDTH - PAD_RIGHT}
          y={baselineY - 5}
          textAnchor="end"
          fontFamily={fonts.display}
          fontSize="11"
          fill={colors['ink-muted']}
        >
          {t('cGoals.chartBaseline')} ({baseline}{unitSuffix})
        </text>

        {/* Target reference */}
        {targetY != null && (
          <>
            <line
              x1={PAD_LEFT}
              y1={targetY}
              x2={WIDTH - PAD_RIGHT}
              y2={targetY}
              stroke={colors.success}
              strokeOpacity={0.6}
              strokeDasharray="4 4"
              strokeWidth={1.5}
            />
            <text
              x={WIDTH - PAD_RIGHT}
              y={targetY - 5}
              textAnchor="end"
              fontFamily={fonts.display}
              fontSize="11"
              fontWeight={600}
              fill={colors.success}
            >
              {t('cGoals.chartTarget')} ({target}{unitSuffix})
            </text>
          </>
        )}

        {/* Area fill */}
        {areaD && (
          <path d={areaD} fill={colors['brand-cyan']} fillOpacity={0.16} />
        )}

        {/* Progress line */}
        {points.length > 1 && (
          <path d={pathD} fill="none" stroke={colors['brand-cyan']} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        )}

        {/* Points */}
        {points.map((p, idx) => {
          const isSelected = selectedIdx === idx;
          return (
            <g key={p.id || idx}>
              <circle
                cx={p.x}
                cy={p.y}
                r={isSelected ? 9 : 7}
                fill={isSelected ? colors.accent : colors['brand-cyan']}
                stroke={colors.ink}
                strokeWidth={2}
                tabIndex={0}
                role="button"
                aria-label={`${new Date(p.date).toLocaleDateString(i18n.language)}: ${p.value}${unitSuffix}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedIdx((prev) => (prev === idx ? null : idx));
                }
              }}
                onMouseEnter={() => setSelectedIdx(idx)}
                onMouseLeave={() => setSelectedIdx(null)}
                onFocus={() => setSelectedIdx(idx)}
              >
                <title>{`${new Date(p.date).toLocaleDateString(i18n.language)}: ${p.value}${unitSuffix}`}</title>
              </circle>
            </g>
          );
        })}

        {/* X-axis date ticks */}
        {xTicks.map((tick, idx) => (
          <text
            key={idx}
            x={tick.x}
            y={HEIGHT - 8}
            textAnchor="middle"
            fontFamily={fonts.body}
            fontSize="11"
            fill={colors['ink-muted']}
          >
            {tick.label}
          </text>
        ))}

        <title>{t('cGoals.chartRange', { min: minVal.toFixed(1), max: maxVal.toFixed(1) })}</title>
      </svg>
    </div>
  );
};

export default GoalProgressChart;
