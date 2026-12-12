import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ConsolidatedLogs } from '../../types/consolidatedReport';
import { LOG_TYPE_LABELS } from '../../types/consolidatedReport';
import { borders, colors, fonts, radii } from '../../theme/tokens';
import type { LogType } from '../../types/logs';

interface Props {
  data: ConsolidatedLogs;
}

const LOG_COLORS: Record<string, string> = {
  abc: colors['brand-salmon'],
  mood: colors['brand-yellow'],
  sleep: colors['brand-lavender'],
  food: colors['brand-mint'],
  toileting: colors['brand-peach'],
};

const LogsSummary: React.FC<Props> = ({ data }) => {
  const { t } = useTranslation();
  const entries = Object.entries(data.byType).filter(([, count]) => count > 0);
  const total = Math.max(
    1,
    entries.reduce((sum, [, count]) => sum + count, 0),
  );

  return (
    <div>
      <div
        style={{
          fontFamily: fonts.display,
          fontWeight: 700,
          fontSize: '1.4rem',
          marginBottom: '12px',
          color: colors.ink,
        }}
      >
        {data.totalCount}{' '}
        <span style={{ fontSize: '0.95rem', fontWeight: 600, color: colors['ink-muted'] }}>
          {t('cConsolidated.logsTotal', { count: data.totalCount })}
        </span>
      </div>

      {entries.length === 0 ? (
        <p style={{ fontSize: '0.9rem', color: colors['ink-muted'], margin: 0 }}>
          {t('cConsolidated.logsEmpty')}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Proportional stacked bar */}
          <div
            role="img"
            aria-label={entries
              .map(([type, count]) => `${t(`cConsolidated.logType.${type}`, { defaultValue: LOG_TYPE_LABELS[type as LogType] ?? type })}: ${count}`)
              .join(', ')}
            style={{
              display: 'flex',
              width: '100%',
              height: '14px',
              borderRadius: radii.pill,
              border: borders.default,
              overflow: 'hidden',
              backgroundColor: colors['surface-cream'],
            }}
          >
            {entries.map(([type, count]) => (
              <div
                key={type}
                title={`${t(`cConsolidated.logType.${type}`, { defaultValue: LOG_TYPE_LABELS[type as LogType] ?? type })}: ${count}`}
                style={{
                  width: `${(count / total) * 100}%`,
                  height: '100%',
                  backgroundColor: LOG_COLORS[type] ?? colors['surface-cream'],
                  borderRight: `1px solid ${colors.ink}`,
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {entries.map(([type, count]) => {
              const pct = Math.round((count / total) * 100);
              return (
                <div
                  key={type}
                  style={{
                    background: LOG_COLORS[type] ?? colors['surface-cream'],
                    color: colors['ink-on-brand'],
                    border: borders.default,
                    borderRadius: radii.pill,
                    padding: '4px 14px',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span>{t(`cConsolidated.logType.${type}`, { defaultValue: LOG_TYPE_LABELS[type as LogType] ?? type })}</span>
                  <span style={{ opacity: 0.8 }}>· {t('cConsolidated.times', { count })} ({pct}%)</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default LogsSummary;
