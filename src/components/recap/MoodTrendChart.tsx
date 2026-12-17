import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii, borders } from '../../theme/tokens';

export interface DayMood {
  day: number;
  average: number;
}

interface MoodTrendChartProps {
  data: DayMood[];
  daysInMonth: number;
  average?: number | null;
}

const WIDTH = 600;
const HEIGHT = 176;
const PAD_LEFT = 32;
const PAD_RIGHT = 18;
const PAD_TOP = 18;
const PAD_BOTTOM = 26;
const MAX_LEVEL = 5;

function getMoodBarColor(avg: number): string {
  if (avg >= 4) return colors['brand-mint'];
  if (avg >= 3) return colors['brand-cyan'];
  if (avg >= 2) return colors['brand-yellow'];
  return colors['brand-salmon'];
}

const MoodTrendChart: React.FC<MoodTrendChartProps> = ({ data, daysInMonth, average }) => {
  const { t } = useTranslation();
  const [activeDay, setActiveDay] = useState<number | null>(null);

  const computedAverage = useMemo(() => {
    if (average != null) return average;
    if (data.length === 0) return null;
    return data.reduce((sum, d) => sum + d.average, 0) / data.length;
  }, [average, data]);

  if (data.length === 0) {
    return (
      <p style={{ fontFamily: fonts.body, fontSize: '13px', color: colors['ink-muted'], fontStyle: 'italic' }}>
        {t('p2Recap.noMood')}
      </p>
    );
  }

  const usableWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const usableHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const barWidth = Math.max(usableWidth / daysInMonth - 3, 4);

  const toY = (val: number) => HEIGHT - PAD_BOTTOM - (val / MAX_LEVEL) * usableHeight;
  const dayTicks = Array.from(
    new Set([1, 5, 10, 15, 20, 25, daysInMonth].filter((d) => d <= daysInMonth)),
  );
  const activePoint = data.find((d) => d.day === activeDay) ?? null;

  return (
    <div>
      {activePoint && (
        <div
          role="status"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '4px 10px',
            marginBottom: '8px',
            borderRadius: radii.pill,
            border: borders.hairline,
            backgroundColor: colors['surface-cream'],
            fontFamily: fonts.display,
            fontSize: '12px',
            fontWeight: 600,
            color: colors.ink,
          }}
        >
          <span>{t('p2Recap.barTitle', { day: activePoint.day, avg: activePoint.average.toFixed(1) })}</span>
        </div>
      )}
      <svg
        width="100%"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        style={{ display: 'block', height: 'auto', maxHeight: `${HEIGHT}px`, overflow: 'visible' }}
        role="img"
        aria-label={t('p2Recap.chartLabel')}
      >
        {/* Y-axis scale lines (1, 3, 5) */}
        {[1, 3, 5].map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={PAD_LEFT}
                y1={y}
                x2={WIDTH - PAD_RIGHT}
                y2={y}
                stroke={colors.ink}
                strokeOpacity={0.12}
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <text
                x={PAD_LEFT - 6}
                y={y + 4}
                textAnchor="end"
                fontFamily={fonts.body}
                fontSize="11"
                fill={colors['ink-muted']}
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Baseline */}
        <line
          x1={PAD_LEFT}
          y1={HEIGHT - PAD_BOTTOM}
          x2={WIDTH - PAD_RIGHT}
          y2={HEIGHT - PAD_BOTTOM}
          stroke={colors.ink}
          strokeOpacity={0.35}
          strokeWidth={1.5}
        />

        {/* Bars */}
        {data.map(({ day, average: dayAvg }) => {
          const x = PAD_LEFT + ((day - 1) / Math.max(1, daysInMonth)) * usableWidth;
          const barHeight = Math.max(4, (dayAvg / MAX_LEVEL) * usableHeight);
          const y = HEIGHT - PAD_BOTTOM - barHeight;
          const isSelected = activeDay === day;
          return (
            <rect
              key={day}
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              fill={getMoodBarColor(dayAvg)}
              stroke={colors.ink}
              strokeWidth={isSelected ? 2.5 : 1.2}
              rx={2}
              tabIndex={0}
              role="button"
              aria-label={t('p2Recap.barTitle', { day, avg: dayAvg.toFixed(1) })}
              style={{ cursor: 'pointer' }}
              onClick={() => setActiveDay((prev) => (prev === day ? null : day))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveDay((prev) => (prev === day ? null : day));
                }
              }}
              onMouseEnter={() => setActiveDay(day)}
              onMouseLeave={() => setActiveDay(null)}
              onFocus={() => setActiveDay(day)}
            >
              <title>{t('p2Recap.barTitle', { day, avg: dayAvg.toFixed(1) })}</title>
            </rect>
          );
        })}

        {/* Monthly average dashed line */}
        {computedAverage != null && (
          <g>
            <line
              x1={PAD_LEFT}
              y1={toY(computedAverage)}
              x2={WIDTH - PAD_RIGHT}
              y2={toY(computedAverage)}
              stroke={colors.ink}
              strokeOpacity={0.75}
              strokeDasharray="5 4"
              strokeWidth={1.5}
            />
            <text
              x={WIDTH - PAD_RIGHT}
              y={toY(computedAverage) - 5}
              textAnchor="end"
              fontFamily={fonts.display}
              fontSize="11"
              fontWeight={700}
              fill={colors.ink}
            >
              Ø {computedAverage.toFixed(1)}
            </text>
          </g>
        )}

        {/* X-axis day ticks */}
        {dayTicks.map((day) => {
          const x = PAD_LEFT + ((day - 1) / Math.max(1, daysInMonth)) * usableWidth + barWidth / 2;
          return (
            <text
              key={day}
              x={x}
              y={HEIGHT - 6}
              textAnchor="middle"
              fontFamily={fonts.body}
              fontSize="11"
              fill={colors['ink-muted']}
            >
              {day}
            </text>
          );
        })}
      </svg>
    </div>
  );
};

export default MoodTrendChart;
