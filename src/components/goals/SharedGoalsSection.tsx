import React, { useMemo, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { ChatBubbleIcon } from '@radix-ui/react-icons';
import { sharedChildrenApi } from '../../services/api';
import type { SharedGoal } from '../../types/goalComments';
import { colors, fonts, spacing } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { formatShortDate } from '../../utils/date';
import GoalNotesThread from './GoalNotesThread';

/** One goal in the professional's read-only view, with its notes thread on demand. */
function SharedGoalRow({ childId, goal }: { childId: string; goal: SharedGoal }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const client = useMemo(() => sharedChildrenApi.goalComments(childId, goal.id), [childId, goal.id]);
  const last = goal.progress[0];
  const panelId = `goal-notes-${goal.id}`;

  return (
    <GumroadCard color="white" shadow="sm" padding="md">
      <p style={{ margin: 0, fontFamily: fonts.display, fontSize: '12px', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: colors['ink-muted'] }}>
        {t(`p1Common.goalDomain.${goal.domain}`, { defaultValue: goal.domain })}
        {goal.status !== 'active' && ` · ${t(`p1Common.goalStatus.${goal.status}`, { defaultValue: goal.status })}`}
      </p>
      <GumroadHeading level="title-md" as="h3" style={{ margin: `${spacing.xxs} 0`, wordBreak: 'break-word' }}>{goal.title}</GumroadHeading>
      <Flex justify="between" align="center" gap="2" wrap="wrap">
        <GumroadText level="caption" as="span" style={{ opacity: 0.7 }}>
          {last ? t('goalNotes.lastEntry', { date: formatShortDate(last.recordedAt, i18n.language) }) : t('goalNotes.noEntries')}
        </GumroadText>
        <GumroadButton variant="secondary" size="sm" style={{ minHeight: '44px' }} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
          <ChatBubbleIcon aria-hidden="true" /> {open ? t('goalNotes.closeThread') : t('goalNotes.openThread')}
        </GumroadButton>
      </Flex>
      {open && (
        <div id={panelId} style={{ marginTop: spacing.md }}>
          <GoalNotesThread client={client} entries={goal.progress} />
        </div>
      )}
    </GumroadCard>
  );
}

const SharedGoalsSection: React.FC<{ childId: string; goals: SharedGoal[] }> = ({ childId, goals }) => {
  const { t } = useTranslation();
  if (goals.length === 0) {
    return (
      <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, fontStyle: 'italic' }}>
        {t('goalNotes.sharedGoalsEmpty')}
      </GumroadText>
    );
  }
  return (
    <Flex direction="column" gap="3">
      {goals.map((g) => (
        <SharedGoalRow key={g.id} childId={childId} goal={g} />
      ))}
    </Flex>
  );
};

export default SharedGoalsSection;
