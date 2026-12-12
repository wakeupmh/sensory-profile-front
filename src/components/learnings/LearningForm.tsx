import React, { useEffect, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii, shadows, typography, borders, spacing } from '../../theme/tokens';
import { todayLocal } from '../../utils/date';
import GumroadButton from '../design-system/GumroadButton';
import GumroadModal from '../design-system/GumroadModal';
import DictateButton from '../design-system/DictateButton';
import { GumroadText } from '../design-system/GumroadHeading';
import {
  LEARNING_CATEGORIES,
  LEARNING_OUTCOMES,
  LEARNING_STATUSES,
  type CreateLearningPayload,
  type Learning,
  type LearningCategory,
  type LearningOutcome,
  type LearningStatus,
  type UpdateLearningPayload,
} from '../../types/learnings';

const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 50;

interface LearningFormProps {
  isOpen: boolean;
  onClose: () => void;
  childId: string;
  childrenList?: Array<{ id: string; name: string }>;
  learning?: Learning | null;
  onSubmit: (payload: CreateLearningPayload | UpdateLearningPayload) => Promise<void>;
  loading?: boolean;
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '44px',
  padding: '0 12px',
  border: `2px solid ${colors.ink}`,
  borderRadius: radii.md,
  fontFamily: fonts.display,
  fontSize: '14px',
  color: colors.ink,
  backgroundColor: colors.canvas,
  boxSizing: 'border-box',
  boxShadow: shadows.input,
};

const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  height: 'auto',
  padding: '10px 12px',
  resize: 'vertical',
  minHeight: '72px',
};

const labelStyle: React.CSSProperties = {
  fontFamily: fonts.display,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.ink,
  marginBottom: '6px',
  display: 'block',
};

function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

const LearningForm: React.FC<LearningFormProps> = ({
  isOpen,
  onClose,
  childId,
  childrenList = [],
  learning = null,
  onSubmit,
  loading = false,
}) => {
  const { t } = useTranslation();

  const [selectedChildId, setSelectedChildId] = useState(childId);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LearningCategory>('sensory');
  const [outcome, setOutcome] = useState<LearningOutcome>('effective');
  const [status, setStatus] = useState<LearningStatus>('active');
  const [summary, setSummary] = useState('');
  const [context, setContext] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [confidence, setConfidence] = useState('');
  const [learnedAt, setLearnedAt] = useState(todayLocal());
  const [showOptional, setShowOptional] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
    setSelectedChildId(learning?.childId ?? childId);
    if (learning) {
      setTitle(learning.title ?? '');
      setCategory(learning.category ?? 'sensory');
      setOutcome(learning.outcome ?? 'effective');
      setStatus(learning.status ?? 'active');
      setSummary(learning.summary ?? '');
      setContext(learning.context ?? '');
      setActionTaken(learning.actionTaken ?? '');
      setTagsText((learning.tags ?? []).join(', '));
      setConfidence(learning.confidence != null ? String(learning.confidence) : '');
      setLearnedAt(learning.learnedAt ? learning.learnedAt.slice(0, 10) : todayLocal());
      setShowOptional(Boolean(learning.context || learning.actionTaken));
    } else {
      setTitle('');
      setCategory('sensory');
      setOutcome('effective');
      setStatus('active');
      setSummary('');
      setContext('');
      setActionTaken('');
      setTagsText('');
      setConfidence('');
      setLearnedAt(todayLocal());
      setShowOptional(false);
    }
  }, [isOpen, learning, childId]);

  const isDirty = learning
    ? title !== (learning.title ?? '') ||
      summary !== (learning.summary ?? '') ||
      context !== (learning.context ?? '') ||
      actionTaken !== (learning.actionTaken ?? '')
    : Boolean(title.trim() || summary.trim() || context.trim() || actionTaken.trim());

  const parsedTags = parseTags(tagsText);
  const tagError =
    parsedTags.length > MAX_TAGS
      ? t('learnings.form.tagsMaxCountError', { max: MAX_TAGS })
      : parsedTags.some((tag) => tag.length > MAX_TAG_LENGTH)
        ? t('learnings.form.tagsMaxLengthError', { max: MAX_TAG_LENGTH })
        : null;

  const isDisabled = submitting || loading || !title.trim() || !summary.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDisabled || tagError) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const parsedConfidence = confidence ? Number(confidence) : null;
      const isoLearnedAt = learnedAt ? new Date(`${learnedAt}T12:00:00`).toISOString() : undefined;

      if (learning) {
        const updatePayload: UpdateLearningPayload = {
          title: title.trim(),
          category,
          outcome,
          status,
          summary: summary.trim(),
          context: context.trim() || null,
          actionTaken: actionTaken.trim() || null,
          tags: parsedTags,
          confidence: parsedConfidence,
          learnedAt: isoLearnedAt,
        };
        await onSubmit(updatePayload);
      } else {
        const createPayload: CreateLearningPayload = {
          childId: selectedChildId || childId,
          title: title.trim(),
          category,
          outcome,
          summary: summary.trim(),
          context: context.trim() || undefined,
          actionTaken: actionTaken.trim() || undefined,
          tags: parsedTags,
          confidence: parsedConfidence ?? undefined,
          learnedAt: isoLearnedAt,
        };
        await onSubmit(createPayload);
      }
    } catch {
      setSubmitError(t('learnings.errors.save'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GumroadModal
      open={isOpen}
      onClose={onClose}
      title={learning ? t('learnings.form.editTitle') : t('learnings.form.createTitle')}
      variant="center"
      closeDisabled={submitting || loading}
      isDirty={isDirty}
    >
      <form onSubmit={handleSubmit}>
        <Flex direction="column" gap="3">
          {submitError && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: radii.md,
                border: `2px solid ${colors.ink}`,
                backgroundColor: colors['brand-salmon'],
              }}
            >
              <GumroadText level="body-sm" as="p">
                {submitError}
              </GumroadText>
            </div>
          )}

          {!learning && childrenList.length > 0 && (
            <div>
              <label style={labelStyle} htmlFor="learning-child">
                {t('learnings.form.childLabel')}{' '}
                <span style={{ color: colors.error }} aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="learning-child"
                value={selectedChildId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                style={inputStyle}
                required
              >
                {childrenList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label style={labelStyle} htmlFor="learning-title">
              {t('learnings.form.titleLabel')}{' '}
              <span style={{ color: colors.error }} aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="learning-title"
              type="text"
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('learnings.form.titlePlaceholder')}
              style={inputStyle}
              required
            />
          </div>

          <Flex gap="3" wrap="wrap">
            <div style={{ flex: 1, minWidth: '150px' }}>
              <label style={labelStyle} htmlFor="learning-category">
                {t('learnings.form.categoryLabel')}
              </label>
              <select
                id="learning-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as LearningCategory)}
                style={inputStyle}
              >
                {LEARNING_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {t(`learnings.categories.${value}`)}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ flex: 1, minWidth: '150px' }}>
              <label style={labelStyle} htmlFor="learning-outcome">
                {t('learnings.form.outcomeLabel')}
              </label>
              <select
                id="learning-outcome"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as LearningOutcome)}
                style={inputStyle}
              >
                {LEARNING_OUTCOMES.map((value) => (
                  <option key={value} value={value}>
                    {t(`learnings.outcomes.${value}`)}
                  </option>
                ))}
              </select>
            </div>

            {learning && (
              <div style={{ flex: 1, minWidth: '130px' }}>
                <label style={labelStyle} htmlFor="learning-status">
                  {t('learnings.form.statusLabel')}
                </label>
                <select
                  id="learning-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LearningStatus)}
                  style={inputStyle}
                >
                  {LEARNING_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {t(`learnings.statuses.${value}`)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </Flex>

          <div>
            <Flex align="center" justify="between" gap="2" mb="1" wrap="wrap">
              <label style={{ ...labelStyle, marginBottom: 0 }} htmlFor="learning-summary">
                {t('learnings.form.summaryLabel')}{' '}
                <span style={{ color: colors.error }} aria-hidden="true">
                  *
                </span>
              </label>
              <DictateButton
                onText={(text) => setSummary((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, 4000))}
                fieldLabel={t('learnings.form.summaryLabel')}
              />
            </Flex>
            <textarea
              id="learning-summary"
              maxLength={4000}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={t('learnings.form.summaryPlaceholder')}
              style={textareaStyle}
              required
            />
          </div>

          <details
            open={showOptional}
            onToggle={(e) => setShowOptional(e.currentTarget.open)}
            style={{
              border: borders.hairline,
              borderRadius: radii.md,
              padding: spacing.sm,
              backgroundColor: colors.surface,
            }}
          >
            <summary
              style={{
                cursor: 'pointer',
                fontFamily: fonts.display,
                fontSize: '13px',
                fontWeight: 600,
                color: colors.ink,
                minHeight: '32px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {t('formsUx.moreDetailsOptional', { defaultValue: 'Mais detalhes (opcional)' })}
            </summary>
            <Flex direction="column" gap="3" mt="3">
              <div>
                <Flex align="center" justify="between" gap="2" mb="1" wrap="wrap">
                  <label style={{ ...labelStyle, marginBottom: 0 }} htmlFor="learning-context">
                    {t('learnings.form.contextLabel')}
                  </label>
                  <DictateButton
                    onText={(text) => setContext((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, 2000))}
                    fieldLabel={t('learnings.form.contextLabel')}
                  />
                </Flex>
                <textarea
                  id="learning-context"
                  maxLength={2000}
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  placeholder={t('learnings.form.contextPlaceholder')}
                  style={textareaStyle}
                />
              </div>

              <div>
                <label style={labelStyle} htmlFor="learning-action-taken">
                  {t('learnings.form.actionTakenLabel')}
                </label>
                <textarea
                  id="learning-action-taken"
                  maxLength={2000}
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  placeholder={t('learnings.form.actionTakenPlaceholder')}
                  style={textareaStyle}
                />
              </div>

              <div>
                <label style={labelStyle} htmlFor="learning-learned-at">
                  {t('learnings.form.learnedAtLabel')}
                </label>
                <input
                  id="learning-learned-at"
                  type="date"
                  value={learnedAt}
                  onChange={(e) => setLearnedAt(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </Flex>
          </details>

          <div>
            <label style={labelStyle} htmlFor="learning-tags">
              {t('learnings.form.tagsLabel')}
            </label>
            <input
              id="learning-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder={t('learnings.form.tagsPlaceholder')}
              aria-invalid={tagError ? true : undefined}
              aria-describedby={tagError ? 'learning-tags-error' : undefined}
              style={{
                ...inputStyle,
                borderColor: tagError ? colors.error : colors.ink,
              }}
            />
            {tagError && (
              <p
                id="learning-tags-error"
                role="alert"
                style={{
                  color: colors.error,
                  fontFamily: typography.caption.font,
                  fontSize: typography.caption.size,
                  fontWeight: 600,
                  marginTop: '4px',
                  marginBottom: 0,
                }}
              >
                {tagError}
              </p>
            )}
          </div>

          <Flex gap="3" wrap="wrap">
            <div style={{ flex: 1, minWidth: '180px' }}>
              <label style={labelStyle} htmlFor="learning-confidence">
                {t('learnings.form.confidenceLabel')}
              </label>
              <select
                id="learning-confidence"
                value={confidence}
                onChange={(e) => setConfidence(e.target.value)}
                style={inputStyle}
              >
                <option value="">{t('learnings.form.confidenceNone')}</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </div>
          </Flex>

          <Flex gap="2" mt="2">
            <GumroadButton
              variant="primary"
              size="md"
              type="submit"
              disabled={isDisabled}
              loading={submitting || loading}
            >
              {submitting || loading ? t('learnings.form.saving') : t('learnings.form.save')}
            </GumroadButton>
            <GumroadButton
              variant="secondary"
              size="md"
              type="button"
              onClick={onClose}
              disabled={submitting || loading}
            >
              {t('learnings.form.cancel')}
            </GumroadButton>
          </Flex>
        </Flex>
      </form>
    </GumroadModal>
  );
};

export default LearningForm;
