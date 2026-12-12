import React from 'react';
import { useTranslation } from 'react-i18next';
import { COMMUNICATION_ENTRY_TYPE_LABELS } from '../../types/development';
import type { CommunicationEntryType } from '../../types/development';
import type { ConsolidatedDevelopment } from '../../types/consolidatedReport';
import { borders, colors, itemCardStyle, radii } from '../../theme/tokens';

interface Props {
  data: ConsolidatedDevelopment;
}

const MILESTONE_PILLS = [
  { key: 'achieved' as const, label: 'achieved', bg: colors['brand-mint'], border: '#22c55e' },
  { key: 'inProgress' as const, label: 'inProgress', bg: colors['brand-yellow'], border: '#d97706' },
  { key: 'notYet' as const, label: 'notYet', bg: colors['surface-cream'], border: '#6b7280' },
  { key: 'regressed' as const, label: 'regressed', bg: colors['brand-salmon'], border: '#dc2626' },
];

const DevelopmentSection: React.FC<Props> = ({ data }) => {
  const { t, i18n } = useTranslation();
  const totalMilestones = Object.values(data.milestoneStats).reduce((s, v) => s + v, 0);
  const nonZeroPills = MILESTONE_PILLS.filter(({ key }) => data.milestoneStats[key] > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Milestone stats */}
      {totalMilestones > 0 && (
        <div>
          <p style={{ fontWeight: 700, fontSize: '0.85rem', margin: '0 0 8px', color: colors['ink-muted'] }}>
            {t('cConsolidated.milestones')} · {t('cConsolidated.milestonesTotal', { count: totalMilestones })}
          </p>

          {/* Proportional stacked bar */}
          <div
            role="img"
            aria-label={nonZeroPills
              .map(({ key, label }) => `${t(`cConsolidated.milestoneStats.${label}`)}: ${data.milestoneStats[key]}`)
              .join(', ')}
            style={{
              display: 'flex',
              width: '100%',
              height: '12px',
              borderRadius: radii.pill,
              border: borders.default,
              overflow: 'hidden',
              marginBottom: '10px',
              backgroundColor: colors['surface-cream'],
            }}
          >
            {nonZeroPills.map(({ key, label, bg }) => (
              <div
                key={key}
                title={`${t(`cConsolidated.milestoneStats.${label}`)}: ${data.milestoneStats[key]}`}
                style={{
                  width: `${(data.milestoneStats[key] / totalMilestones) * 100}%`,
                  height: '100%',
                  backgroundColor: bg,
                  borderRight: `1px solid ${colors.ink}`,
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {MILESTONE_PILLS.map(({ key, label, bg, border }) => {
              const count = data.milestoneStats[key];
              if (count === 0 && totalMilestones > 0) return null;
              return (
                <div
                  key={key}
                  style={{
                    background: bg,
                    color: colors['ink-on-brand'],
                    border: `2px solid ${border}`,
                    borderRadius: radii.pill,
                    padding: '4px 14px',
                    fontWeight: 700,
                    fontSize: '0.83rem',
                    display: 'flex',
                    gap: '4px',
                    alignItems: 'center',
                  }}
                >
                  <span>{t(`cConsolidated.milestoneStats.${label}`)}</span>
                  <span style={{ opacity: 0.85 }}>· {count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent communication logs */}
      {data.recentCommunicationLogs.length > 0 && (
        <div>
          <p style={{ fontWeight: 700, fontSize: '0.85rem', margin: '0 0 6px', color: colors['ink-muted'] }}>
            {t('cConsolidated.recentCommLogs')}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.recentCommunicationLogs.map((log) => (
              <div
                key={log.id}
                style={{
                  ...itemCardStyle,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{t(`cDevelopment.entryType.${log.entryType}`, { defaultValue: COMMUNICATION_ENTRY_TYPE_LABELS[log.entryType as CommunicationEntryType] ?? log.entryType })}</span>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    {log.wordsCount !== null && (
                      <span style={{ fontSize: '0.8rem', color: colors['ink-muted'] }}>{t('cConsolidated.wordsCount', { count: log.wordsCount })}</span>
                    )}
                    <span style={{ fontSize: '0.78rem', color: colors['ink-muted'] }}>
                      {new Date(log.occurredAt).toLocaleDateString(i18n.language)}
                    </span>
                  </div>
                </div>
                {log.description && (
                  <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: colors['ink-muted'], lineHeight: 1.4 }}>
                    {log.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {totalMilestones === 0 && data.recentCommunicationLogs.length === 0 && (
        <p style={{ fontSize: '0.9rem', color: colors['ink-muted'], margin: 0 }}>
          {t('cConsolidated.developmentEmpty')}
        </p>
      )}
    </div>
  );
};

export default DevelopmentSection;
