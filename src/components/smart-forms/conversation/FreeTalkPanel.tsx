import React, { useState } from 'react';
import { CheckIcon, ChatBubbleIcon, QuestionMarkCircledIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../../context/AuthContext';
import { smartFormApi } from '../../../services/api/smartForms';
import { borders, colors, fonts, radii, shadows, spacing } from '../../../theme/tokens';
import type { SmartFormAnswerValue, SmartFormField, SmartFormSchema } from '../../../types/smartForms';
import DictateButton from '../../design-system/DictateButton';
import { GuideBubble, TypingDots } from './ChatBubbles';
import { chipStyle } from './chipStyle';
import { personalize } from '../simpleFlow';

export interface ExtractedItem {
  fieldId: string;
  fieldLabel: string;
  value: SmartFormAnswerValue;
  displayLabel: string;
}

interface FreeTalkPanelProps {
  submissionId: string;
  field: SmartFormField;
  schema: SmartFormSchema;
  childName: string;
  /** Applies a batch of confirmed extracted answers (fieldId -> value). */
  onApplyBatch: (answers: Record<string, SmartFormAnswerValue>) => void;
  /** Applies a single answer to the current field (e.g. from a tappable example). */
  onAnswerCurrent: (value: SmartFormAnswerValue) => void;
}

/**
 * Organic, human-to-human generative layer inside ConversationFlow:
 * - "Contar do meu jeito": caregiver speaks or types naturally; Vela reflects
 *   empathically and renders an editable visual confirmation card for all
 *   extracted fields at once.
 * - "Como assim?": Vela explains the current question in warm everyday language
 *   with tappable example chips.
 */
const FreeTalkPanel: React.FC<FreeTalkPanelProps> = ({
  submissionId,
  field,
  schema,
  childName,
  onApplyBatch,
  onAnswerCurrent,
}) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const locale: 'pt-BR' | 'en-US' = i18n.language?.startsWith('en') ? 'en-US' : 'pt-BR';

  const [composerOpen, setComposerOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [empathyReply, setEmpathyReply] = useState<string | null>(null);
  const [clarification, setClarification] = useState<string | null>(null);
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>([]);
  const [extracted, setExtracted] = useState<ExtractedItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const resetResult = () => {
    setError(null);
    setEmpathyReply(null);
    setClarification(null);
    setSuggestedReplies([]);
    setExtracted([]);
    setSelectedIds(new Set());
  };

  const runConverse = async (mode: 'extract' | 'explain', text?: string) => {
    setBusy(true);
    resetResult();
    try {
      const token = await getToken();
      const res = await smartFormApi.converse(token, submissionId, {
        mode,
        ...(text ? { message: text } : {}),
        currentFieldId: field.id,
        childName,
        locale,
      });
      setEmpathyReply(res.empathyReply);
      setClarification(res.clarification);
      setSuggestedReplies(res.suggestedReplies ?? []);
      setExtracted(res.extracted ?? []);
      setSelectedIds(new Set((res.extracted ?? []).map((item) => item.fieldId)));
      if (mode === 'extract') {
        setMessage('');
        if ((res.extracted ?? []).length > 0) setComposerOpen(false);
      }
    } catch {
      setError(t('smartChat.freeTalk.error'));
    } finally {
      setBusy(false);
    }
  };

  const toggleItem = (fieldId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(fieldId)) next.delete(fieldId);
      else next.add(fieldId);
      return next;
    });
  };

  const handleConfirmBatch = () => {
    const patch: Record<string, SmartFormAnswerValue> = {};
    for (const item of extracted) {
      if (selectedIds.has(item.fieldId)) patch[item.fieldId] = item.value;
    }
    if (Object.keys(patch).length === 0) return;
    resetResult();
    onApplyBatch(patch);
  };

  const handlePickExample = (example: string) => {
    const group = field.scaleGroupId ? schema.scaleGroups?.find((g) => g.id === field.scaleGroupId) : undefined;
    const opts = group?.options.map((o) => ({ value: o.value, label: o.plainLabel })) ?? field.options ?? [];
    if (field.type === 'single_choice' && opts.length > 0) {
      const matched = opts.find(
        (o) =>
          o.value.toLowerCase() === example.toLowerCase() ||
          o.label.toLowerCase() === example.toLowerCase(),
      );
      if (matched) {
        resetResult();
        onAnswerCurrent(matched.value);
        return;
      }
    }
    if (field.type === 'boolean') {
      const lower = example.toLowerCase();
      if (lower.startsWith('sim') || lower.startsWith('yes')) {
        resetResult();
        onAnswerCurrent(true);
        return;
      }
      if (lower.startsWith('não') || lower.startsWith('nao') || lower.startsWith('no')) {
        resetResult();
        onAnswerCurrent(false);
        return;
      }
    }
    resetResult();
    onAnswerCurrent(example);
  };

  const selectedCount = selectedIds.size;

  return (
    <div style={{ display: 'grid', gap: spacing.xs, marginTop: spacing.xs }}>
      {/* Organic helper triggers */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'flex-end' }}>
        <button
          type="button"
          disabled={busy}
          aria-expanded={composerOpen}
          onClick={() => {
            setComposerOpen((open) => !open);
            setError(null);
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            minHeight: '44px',
            padding: '6px 14px',
            borderRadius: radii.pill,
            border: composerOpen ? `2px solid ${colors.accent}` : borders.hairline,
            backgroundColor: composerOpen ? colors['accent-soft'] : colors.surface,
            color: colors.ink,
            fontFamily: fonts.body,
            fontSize: '13px',
            fontWeight: 600,
            cursor: busy ? 'progress' : 'pointer',
          }}
        >
          <ChatBubbleIcon aria-hidden="true" />
          {t('smartChat.freeTalk.trigger')}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void runConverse('explain')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            minHeight: '44px',
            padding: '6px 14px',
            borderRadius: radii.pill,
            border: borders.hairline,
            backgroundColor: 'transparent',
            color: colors['ink-muted'],
            fontFamily: fonts.body,
            fontSize: '13px',
            fontWeight: 600,
            cursor: busy ? 'progress' : 'pointer',
          }}
        >
          <QuestionMarkCircledIcon aria-hidden="true" />
          {t('smartChat.freeTalk.explain')}
        </button>
      </div>

      {/* Free-talk composer (voice + natural text) */}
      {composerOpen && (
        <div
          style={{
            backgroundColor: colors.surface,
            border: `1.5px solid ${colors.accent}`,
            borderRadius: radii.lg,
            padding: spacing.md,
            boxShadow: shadows['card-sm'],
            display: 'grid',
            gap: spacing.xs,
          }}
        >
          <textarea
            rows={3}
            value={message}
            disabled={busy}
            onChange={(e) => setMessage(e.target.value)}
            aria-label={t('smartChat.freeTalk.placeholder')}
            placeholder={t('smartChat.freeTalk.placeholder')}
            style={{
              width: '100%',
              resize: 'vertical',
              borderRadius: radii.md,
              border: borders.hairline,
              backgroundColor: colors.canvas,
              color: colors.ink,
              fontFamily: fonts.body,
              fontSize: '16px',
              lineHeight: 1.5,
              padding: spacing.sm,
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
            <DictateButton
              onText={(text: string) => setMessage((prev) => (prev ? `${prev} ${text}` : text))}
              fieldLabel={t('smartChat.freeTalk.trigger')}
            />
            <div style={{ display: 'flex', gap: spacing.xs }}>
              <button
                type="button"
                className="vg-chip"
                style={chipStyle(false)}
                disabled={busy}
                onClick={() => setComposerOpen(false)}
              >
                {t('smartChat.freeTalk.cancel')}
              </button>
              <button
                type="button"
                className="vg-chip"
                style={chipStyle(true)}
                disabled={busy || !message.trim()}
                onClick={() => void runConverse('extract', message.trim())}
              >
                {t('smartChat.freeTalk.send')}
              </button>
            </div>
          </div>
        </div>
      )}

      {busy && (
        <div aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: spacing.xs }}>
          <TypingDots label={t('smartChat.freeTalk.thinking')} />
          <span style={{ fontSize: '13px', color: colors['ink-muted'] }}>{t('smartChat.freeTalk.thinking')}</span>
        </div>
      )}

      {error && (
        <p role="alert" style={{ margin: 0, fontSize: '13px', color: colors.error, textAlign: 'right' }}>
          {error}
        </p>
      )}

      {/* Warm human reflection + clarification */}
      {empathyReply && (
        <GuideBubble mood="happy">
          <span>{empathyReply}</span>
          {clarification && (
            <span style={{ display: 'block', marginTop: spacing.xs, fontSize: '15px', opacity: 0.9 }}>
              {clarification}
            </span>
          )}
        </GuideBubble>
      )}

      {/* Generative multi-field confirmation card */}
      {extracted.length > 0 && (
        <div
          data-testid="generative-extract-card"
          style={{
            marginLeft: '48px',
            backgroundColor: colors.surface,
            border: `1.5px solid ${colors.accent}`,
            borderRadius: radii.lg,
            padding: spacing.md,
            boxShadow: shadows['card-sm'],
            display: 'grid',
            gap: spacing.sm,
          }}
        >
          <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: colors['ink-muted'] }}>
            {t('smartChat.freeTalk.cardTitle')}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
            {extracted.map((item) => {
              const on = selectedIds.has(item.fieldId);
              return (
                <button
                  key={item.fieldId}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleItem(item.fieldId)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: radii.md,
                    border: on ? `2px solid ${colors.accent}` : borders.hairline,
                    backgroundColor: on ? colors['accent-soft'] : colors.canvas,
                    color: colors.ink,
                    opacity: on ? 1 : 0.55,
                    fontFamily: fonts.body,
                    fontSize: '13px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {on && <CheckIcon aria-hidden="true" />}
                  <span>
                    <strong style={{ fontWeight: 700 }}>{personalize(item.fieldLabel, childName, t('smartForms.simple.theChild'))}:</strong> {item.displayLabel}
                  </span>
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: spacing.xs, flexWrap: 'wrap' }}>
            <button type="button" className="vg-chip" style={chipStyle(false)} onClick={resetResult}>
              {t('smartChat.freeTalk.cancel')}
            </button>
            <button
              type="button"
              className="vg-chip"
              style={chipStyle(true)}
              disabled={selectedCount === 0}
              onClick={handleConfirmBatch}
            >
              {t('smartChat.freeTalk.confirm', { count: selectedCount })}
            </button>
          </div>
        </div>
      )}

      {/* Tappable example chips from "Como assim?" */}
      {suggestedReplies.length > 0 && extracted.length === 0 && (
        <div style={{ marginLeft: '48px', display: 'grid', gap: spacing.xs }}>
          <p style={{ margin: 0, fontSize: '12px', fontWeight: 600, color: colors['ink-muted'] }}>
            {t('smartChat.freeTalk.examplesLead')}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
            {suggestedReplies.map((example) => (
              <button
                key={example}
                type="button"
                className="vg-chip"
                style={chipStyle(false)}
                onClick={() => handlePickExample(example)}
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default FreeTalkPanel;
