import React from 'react';
import { useTranslation } from 'react-i18next';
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
  scoreRows: ScoreSummaryRow[];
}

const AssessmentVisualSummary: React.FC<AssessmentVisualSummaryProps> = ({ scoreRows }) => {
  const { t } = useTranslation();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginBottom: '20px' }}>
      {/* Barras de pontuação por seção */}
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
    </div>
  );
};

export default AssessmentVisualSummary;
