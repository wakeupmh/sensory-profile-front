import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import GumroadCard from '../design-system/GumroadCard';
import GoalVoyage from './GoalVoyage';
import type { Goal, GoalProgressSummary } from '../../types/goals';
import { GOAL_DOMAIN_LABELS } from '../../types/goals';
import { colors, fonts, radii, spacing } from '../../theme/tokens';
import { goalPercent, measureOf } from './goalProgress';
import { formatShortDate } from '../../utils/date';

interface GoalCardProps {
  goal: Goal;
  summary?: GoalProgressSummary;
  /** Log today's step without leaving the list. */
  onCheckIn?: (goal: Goal) => void;
}

/** One goal as a crossing: what it is, where the boat is, and one tap to log today. */
const GoalCard: React.FC<GoalCardProps> = ({ goal, summary, onCheckIn }) => {
  const { t, i18n } = useTranslation();
  const achieved = goal.status === 'achieved';
  const percent = goalPercent(goal, summary);
  const latest = summary?.latestValue;
  const lastLabel =
    latest == null
      ? null
      : measureOf(goal) === 'support'
        ? t(`goalVoyage.support.${Math.round(latest)}`, { defaultValue: String(latest) })
        : `${latest}${goal.unit ? ` ${goal.unit}` : ''}`;
  const state =
    goal.status === 'paused' ? t('goalVoyage.card.paused') : goal.status === 'discontinued' ? t('goalVoyage.card.stopped') : null;

  return (
    <GumroadCard color={achieved ? 'mint' : 'white'} shadow="md" padding="md" style={{ height: '100%', position: 'relative' }}>
      <div style={{ display: 'grid', gap: spacing.sm, height: '100%' }}>
        <div>
          <p style={{ margin: 0, fontFamily: fonts.display, fontSize: '12px', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: colors['ink-muted'] }}>
            {t(`cGoals.domain.${goal.domain}`, { defaultValue: GOAL_DOMAIN_LABELS[goal.domain] })}
            {state && ` · ${state}`}
          </p>
          <h3 style={{ margin: '4px 0 0', fontFamily: fonts.display, fontSize: '18px', lineHeight: 1.25, fontWeight: 700, wordBreak: 'break-word' }}>
            {/* The title is the card's link; the stretched hit area covers the card, the log button sits above it. */}
            <Link to={`/goals/${goal.id}`} className="stretched-link" aria-label={t('goalVoyage.card.open', { title: goal.title })} style={{ color: colors.ink, textDecoration: 'none' }}>
              {goal.title}
            </Link>
          </h3>
        </div>

        <GoalVoyage percent={percent} arrived={achieved} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: 'auto' }}>
          <p style={{ margin: 0, fontSize: '14px', color: colors['ink-muted'] }}>
            {achieved
              ? `🏁 ${t('goalVoyage.card.arrived')}`
              : lastLabel && summary?.latestRecordedAt
                ? t('goalVoyage.card.last', { value: lastLabel, when: formatShortDate(summary.latestRecordedAt, i18n.language) })
                : t('goalVoyage.card.noEntries')}
          </p>
          {onCheckIn && goal.status === 'active' && (
            <button
              type="button"
              onClick={() => onCheckIn(goal)}
              className="press-in"
              style={{
                position: 'relative',
                zIndex: 1,
                minHeight: '40px',
                padding: '6px 16px',
                borderRadius: radii.pill,
                border: `2px solid ${colors.ink}`,
                background: colors.accent,
                color: colors['accent-ink'],
                fontFamily: fonts.display,
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {t('goalVoyage.card.log')}
            </button>
          )}
        </div>
      </div>
    </GumroadCard>
  );
};

export default GoalCard;
