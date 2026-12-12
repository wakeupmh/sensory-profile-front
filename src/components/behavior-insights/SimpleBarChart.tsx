import React, { useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { colors, radii, fonts, borders } from '../../theme/tokens';

export interface BarDatum {
  key?: string;
  label: string;
  value: number;
  tooltip?: string;
}

interface SimpleBarChartProps {
  data: BarDatum[];
  accentColor: string;
  barHeight?: number;
  /** Título acessível: o gráfico é lido como imagem com os valores listados */
  label?: string;
  /** Se fornecido, clicar/tocar em uma barra filtra ou seleciona a chave correspondente */
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
}

const SimpleBarChart: React.FC<SimpleBarChartProps> = ({
  data,
  accentColor,
  barHeight = 132,
  label,
  selectedKey,
  onSelect,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const chartAria = `${label ? `${label}: ` : ''}${data.map((d) => `${d.label} ${d.value}`).join(', ')}`;
  const activeDatum = data.find((d, idx) => (d.key ?? String(idx)) === (hoveredKey ?? selectedKey));

  return (
    <div>
      {activeDatum && activeDatum.tooltip && (
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: '12px',
            color: colors['ink-muted'],
            marginBottom: '6px',
            minHeight: '18px',
          }}
        >
          {activeDatum.tooltip}
        </div>
      )}
      <Flex
        align="end"
        gap="2"
        role={onSelect ? 'group' : 'img'}
        aria-label={chartAria}
        style={{ height: barHeight, width: '100%' }}
      >
        {data.map((d, idx) => {
          const itemKey = d.key ?? String(idx);
          const isSelected = selectedKey != null && selectedKey === itemKey;
          const hasSelection = selectedKey != null;
          const h = d.value === 0 ? 4 : Math.max(8, Math.round((d.value / max) * (barHeight - 28)));
          const barBg =
            d.value === 0
              ? 'var(--color-border-subtle)'
              : isSelected
                ? colors.accent
                : accentColor;

          const barContent = (
            <>
              <span
                style={{
                  fontFamily: fonts.display,
                  fontSize: '11px',
                  fontWeight: 700,
                  color: d.value > 0 ? colors.ink : colors['ink-muted'],
                  opacity: d.value > 0 ? 1 : 0,
                  lineHeight: 1.1,
                }}
                aria-hidden={d.value === 0}
              >
                {d.value}
              </span>
              <div
                style={{
                  width: '100%',
                  maxWidth: '34px',
                  height: `${h}px`,
                  backgroundColor: barBg,
                  border: d.value === 0 ? '1px solid var(--color-border-subtle)' : borders.default,
                  borderRadius: `${radii.xs} ${radii.xs} 0 0`,
                  opacity: hasSelection && !isSelected ? 0.45 : 1,
                  boxShadow: isSelected ? `0 0 0 2px ${colors.ink}` : 'none',
                  transition: 'opacity 0.15s ease, background-color 0.15s ease, transform 0.12s ease',
                }}
              />
              <span
                style={{
                  fontFamily: fonts.body,
                  fontSize: '11px',
                  fontWeight: isSelected ? 700 : 500,
                  color: isSelected ? colors.ink : colors['ink-muted'],
                  whiteSpace: 'nowrap',
                }}
              >
                {d.label}
              </span>
            </>
          );

          if (onSelect) {
            return (
              <button
                key={itemKey}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${d.label}: ${d.value}`}
                title={d.tooltip ?? `${d.label}: ${d.value}`}
                onClick={() => onSelect(itemKey)}
                onMouseEnter={() => setHoveredKey(itemKey)}
                onMouseLeave={() => setHoveredKey(null)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '4px',
                  background: 'none',
                  border: 'none',
                  padding: '0 1px',
                  cursor: 'pointer',
                }}
              >
                {barContent}
              </button>
            );
          }

          return (
            <Flex
              key={itemKey}
              direction="column"
              align="center"
              justify="end"
              style={{ flex: 1, minWidth: 0, height: '100%' }}
              gap="1"
            >
              {barContent}
            </Flex>
          );
        })}
      </Flex>
    </div>
  );
};

export default SimpleBarChart;
