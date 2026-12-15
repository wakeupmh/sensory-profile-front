import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { ConsolidatedAssessments } from '../../types/consolidatedReport';
import { INSTRUMENT_LABELS } from '../../types/consolidatedReport';
import { getInstrument, isInstrumentSupported } from '../../instruments';
import { borders, colors, fonts, radii } from '../../theme/tokens';

interface Props {
  data: ConsolidatedAssessments;
  isPublicView?: boolean;
}

interface MiniScore {
  key: string;
  label: string;
  score: number;
  maxScore: number;
}

function extractMiniScores(instrumentId: string, scoresJson: Record<string, unknown> | null): MiniScore[] {
  if (!scoresJson || typeof scoresJson !== 'object') return [];

  const instrument = getInstrument(instrumentId);
  const maxPerItem = Math.max(0, ...(instrument.scale?.options ?? []).map((o) => o.numeric));

  const rawMap: Record<string, unknown> =
    scoresJson.sections && typeof scoresJson.sections === 'object' && !Array.isArray(scoresJson.sections)
      ? (scoresJson.sections as Record<string, unknown>)
      : scoresJson;

  const bars: MiniScore[] = [];
  for (const [rawKey, rawVal] of Object.entries(rawMap)) {
    if (typeof rawVal !== 'number' || Number.isNaN(rawVal)) continue;
    const sec = instrument.sections.find((s) => s.key === rawKey);
    const maxScore = sec ? sec.items.length * maxPerItem : 0;
    bars.push({
      key: rawKey,
      label: sec?.title ?? rawKey,
      score: rawVal,
      maxScore,
    });
  }

  return bars.slice(0, 6);
}

const AssessmentsSection: React.FC<Props> = ({ data, isPublicView = false }) => {
  const { t, i18n } = useTranslation();
  // Avaliações de questionários removidos ficam ocultas (os dados continuam no servidor).
  const recent = data.recent.filter((a) => isInstrumentSupported(a.instrumentId));
  const count = data.count - (data.recent.length - recent.length);
  if (count <= 0 || recent.length === 0) {
    return (
      <p style={{ color: colors['ink-muted'], fontSize: '0.9rem', margin: 0 }}>
        {t('cConsolidated.assessmentsEmpty')}
      </p>
    );
  }

  return (
    <div>
      <div
        style={{
          display: 'inline-block',
          background: colors['brand-lavender'],
          color: colors['ink-on-brand'],
          border: borders.default,
          borderRadius: radii.pill,
          padding: '3px 14px',
          fontWeight: 700,
          fontSize: '0.85rem',
          fontFamily: fonts.display,
          marginBottom: '14px',
        }}
      >
        {count} {t('cConsolidated.assessmentsDone', { count })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {recent.map((a) => {
          const bars = extractMiniScores(a.instrumentId, a.scoresJson);

          return (
            <div
              key={a.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                padding: '10px 12px',
                background: colors.canvas,
                border: borders.default,
                borderRadius: '10px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.9rem', fontFamily: fonts.display, color: colors.ink }}>
                  {t(`cConsolidated.instrument.${a.instrumentId}`, { defaultValue: INSTRUMENT_LABELS[a.instrumentId] ?? a.instrumentId })}
                </span>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {a.completedAt && (
                    <span style={{ fontSize: '0.8rem', color: colors['ink-muted'] }}>
                      {new Date(a.completedAt).toLocaleDateString(i18n.language)}
                    </span>
                  )}
                  {!isPublicView && (
                    <Link
                      to={`/assessment/${a.id}/report`}
                      className="screen-only"
                      style={{
                        fontFamily: fonts.display,
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        padding: '2px 10px',
                        borderRadius: radii.pill,
                        border: borders.hairline,
                        backgroundColor: colors['accent-soft'],
                        color: colors.ink,
                        textDecoration: 'none',
                      }}
                    >
                      {t('cConsolidated.viewReport', { defaultValue: 'View report' })}
                    </Link>
                  )}
                </div>
              </div>

              {bars.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
                    gap: '6px 12px',
                  }}
                >
                  {bars.map((b) => {
                    const pct = b.maxScore > 0 ? Math.min(100, Math.round((b.score / b.maxScore) * 100)) : 0;
                    return (
                      <div key={b.key} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', gap: '6px' }}>
                          <span style={{ color: colors.ink, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {b.label}
                          </span>
                          <span style={{ color: colors['ink-muted'], flexShrink: 0 }}>
                            {b.maxScore > 0 ? `${b.score}/${b.maxScore}` : b.score}
                          </span>
                        </div>
                        {b.maxScore > 0 && (
                          <div
                            style={{
                              width: '100%',
                              height: '6px',
                              borderRadius: radii.pill,
                              backgroundColor: colors['surface-cream'],
                              border: `1px solid ${colors.ink}`,
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: '100%',
                                backgroundColor: pct >= 70 ? colors['brand-salmon'] : pct >= 40 ? colors['brand-yellow'] : colors['brand-mint'],
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AssessmentsSection;
