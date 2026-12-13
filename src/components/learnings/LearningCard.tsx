import React from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { ArchiveIcon, CheckCircledIcon, Pencil1Icon, TrashIcon, UpdateIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import QuietTag from '../domain/QuietTag';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { colors } from '../../theme/tokens';
import { formatShortDate } from '../../utils/date';
import {
  LEARNING_CATEGORY_COLORS,
  LEARNING_OUTCOME_COLORS,
  type Learning,
} from '../../types/learnings';

interface LearningCardProps {
  learning: Learning;
  childName?: string;
  applying?: boolean;
  archiving?: boolean;
  onApply: (learning: Learning) => void;
  onEdit: (learning: Learning) => void;
  onToggleArchive: (learning: Learning) => void;
  onDelete: (learning: Learning) => void;
}

const LearningCard: React.FC<LearningCardProps> = ({
  learning,
  childName,
  applying = false,
  archiving = false,
  onApply,
  onEdit,
  onToggleArchive,
  onDelete,
}) => {
  const { t, i18n } = useTranslation();
  const isArchived = learning.status === 'archived';

  return (
    <article className={`vela-paper vela-learning${isArchived ? ' is-archived' : ''}`}>
      <Flex direction="column" gap="3">
        <Flex justify="between" align="start" gap="2" wrap="wrap">
          <Flex gap="2" wrap="wrap" align="center">
            <QuietTag tone={LEARNING_CATEGORY_COLORS[learning.category]}>
              {t(`learnings.categories.${learning.category}`)}
            </QuietTag>
            <QuietTag tone={LEARNING_OUTCOME_COLORS[learning.outcome]}>
              {t(`learnings.outcomes.${learning.outcome}`)}
            </QuietTag>
            {isArchived && (
              <QuietTag tone="ink">
                {t('learnings.statuses.archived')}
              </QuietTag>
            )}
          </Flex>
          <GumroadText level="caption" as="span" style={{ color: colors['ink-muted'] }}>
            {childName ? `${childName} · ` : ''}
            {t('learnings.card.learnedOn', {
              date: formatShortDate(learning.learnedAt, i18n.language),
            })}
          </GumroadText>
        </Flex>

        <Box>
          <GumroadHeading level="title-sm" as="h3" style={{ wordBreak: 'break-word', marginBottom: '4px' }}>
            {learning.title}
          </GumroadHeading>
          <GumroadText level="body-md" as="p" style={{ whiteSpace: 'pre-wrap', color: colors['ink-muted'] }}>
            {learning.summary}
          </GumroadText>
        </Box>

        {(learning.context || learning.actionTaken) && (
          <Flex
            direction="column"
            gap="2"
            className="vela-learning__notes"
          >
            {learning.context && (
              <GumroadText level="body-sm" as="p">
                <strong>{t('learnings.card.context')}:</strong> {learning.context}
              </GumroadText>
            )}
            {learning.actionTaken && (
              <GumroadText level="body-sm" as="p">
                <strong>{t('learnings.card.actionTaken')}:</strong> {learning.actionTaken}
              </GumroadText>
            )}
          </Flex>
        )}

        {learning.tags && learning.tags.length > 0 && (
          <Flex gap="1" wrap="wrap">
            {learning.tags.map((tag) => (
              <span key={tag} className="vela-learning__tag">
                #{tag}
              </span>
            ))}
          </Flex>
        )}

        <Flex justify="between" align="center" gap="3" wrap="wrap">
          <Flex gap="3" wrap="wrap" align="center">
            <GumroadText level="caption" as="span" style={{ fontWeight: 600, color: colors['ink-muted'] }}>
              {learning.appliedCount > 0
                ? t('learnings.card.appliedCount', { count: learning.appliedCount })
                : t('learnings.card.appliedCountZero')}
            </GumroadText>
            {learning.confidence != null && (
              <GumroadText level="caption" as="span" style={{ color: colors['ink-muted'] }}>
                {t('learnings.card.confidence', { value: learning.confidence })}
              </GumroadText>
            )}
            {learning.lastAppliedAt && (
              <GumroadText level="caption" as="span" style={{ color: colors['ink-muted'] }}>
                {t('learnings.card.lastApplied', {
                  date: formatShortDate(learning.lastAppliedAt, i18n.language),
                })}
              </GumroadText>
            )}
          </Flex>

          <Flex gap="2" wrap="wrap">
            <GumroadButton
              variant="secondary"
              size="sm"
              loading={applying}
              onClick={() => onApply(learning)}
            >
              <CheckCircledIcon aria-hidden="true" />
              {applying ? t('learnings.card.applying') : t('learnings.card.applyPlusOne')}
            </GumroadButton>

            <GumroadButton
              variant="ghost"
              size="sm"
              onClick={() => onEdit(learning)}
            >
              <Pencil1Icon aria-hidden="true" />
              {t('learnings.card.edit')}
            </GumroadButton>

            <GumroadButton
              variant="ghost"
              size="sm"
              loading={archiving}
              onClick={() => onToggleArchive(learning)}
            >
              {isArchived ? (
                <UpdateIcon aria-hidden="true" />
              ) : (
                <ArchiveIcon aria-hidden="true" />
              )}
              {isArchived ? t('learnings.card.restore') : t('learnings.card.archive')}
            </GumroadButton>

            <GumroadButton
              variant="ghost" className="quiet-danger"
              size="sm"
              onClick={() => onDelete(learning)}
            >
              <TrashIcon aria-hidden="true" />
              {t('learnings.card.delete')}
            </GumroadButton>
          </Flex>
        </Flex>
      </Flex>
    </article>
  );
};

export default LearningCard;
