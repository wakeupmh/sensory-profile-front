import React, { useEffect, useRef, useState } from 'react';
import {
  CheckIcon,
  ChatBubbleIcon,
  Cross2Icon,
  Pencil1Icon,
  QuestionMarkCircledIcon,
} from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../../context/AuthContext';
import { smartFormApi } from '../../../services/api/smartForms';
import { borders, colors, fonts, radii, shadows, spacing } from '../../../theme/tokens';
import type { SmartFormAnswerValue, SmartFormField, SmartFormSchema } from '../../../types/smartForms';
import DictateButton from '../../design-system/DictateButton';
import { choiceOptions, isAnswered, personalize } from '../simpleFlow';
import { GuideBubble, TypingDots } from './ChatBubbles';
import { chipStyle, disabledChipStyle } from './chipStyle';
import { DomainIcon, detectFieldDomain, detectOptionCue } from './domainCues';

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
  /** Current form answers, used to compute how many unanswered questions the batch will skip. */
  answers?: Record<string, SmartFormAnswerValue>;
  /** Applies a batch of confirmed extracted answers (fieldId -> value). */
  onApplyBatch: (answers: Record<string, SmartFormAnswerValue>) => void;
  /** Applies a single answer to the current field (e.g. from a tappable example). */
  onAnswerCurrent: (value: SmartFormAnswerValue) => void;
}

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.reducedMotion === 'true');

function findSchemaField(schema: SmartFormSchema, fieldId: string): SmartFormField | undefined {
  for (const section of schema.sections ?? []) {
    const found = (section.fields ?? []).find((f) => f.id === fieldId);
    if (found) return found;
  }
  return undefined;
}

/**
 * Organic, human-to-human generative layer inside ConversationFlow:
 * - First-class "Contar do meu jeito" companion bar: caregiver speaks or types
 *   naturally; Vela reflects empathically and renders an interactive, inline-
 *   editable visual confirmation card showing how many questions it skips.
 * - "Como assim?": Vela explains the current question in warm everyday language
 *   with tappable example chips.
 */
const FreeTalkPanel: React.FC<FreeTalkPanelProps> = ({
  submissionId,
  field,
  schema,
  childName,
  answers,
  onApplyBatch,
  onAnswerCurrent,
}) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const locale: 'pt-BR' | 'en-US' = i18n.language?.startsWith('en') ? 'en-US' : 'pt-BR';
  const fallbackName = t('smartForms.simple.theChild');
  const reduced = prefersReducedMotion();

  const [composerOpen, setComposerOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [empathyReply, setEmpathyReply] = useState<string | null>(null);
  const [clarification, setClarification] = useState<string | null>(null);
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>([]);
  const [extracted, setExtracted] = useState<ExtractedItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const composerRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!composerOpen) return;
    composerRef.current?.scrollIntoView?.({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [composerOpen]);

  useEffect(() => {
    if (extracted.length === 0 && !empathyReply) return;
    resultRef.current?.scrollIntoView?.({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [extracted.length, empathyReply]);

  const formatText = (text: string) => personalize(text, childName, fallbackName);

  const resetResult = () => {
    setError(null);
    setEmpathyReply(null);
    setClarification(null);
    setSuggestedReplies([]);
    setExtracted([]);
    setSelectedIds(new Set());
    setEditingFieldId(null);
    setEditDraft('');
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
      setEmpathyReply(res.empathyReply ? formatText(res.empathyReply) : null);
      setClarification(res.clarification ? formatText(res.clarification) : null);
      setSuggestedReplies((res.suggestedReplies ?? []).map((r) => formatText(r)));
      const nextExtracted = (res.extracted ?? []).map((item) => ({
        ...item,
        fieldLabel: formatText(item.fieldLabel),
        displayLabel: formatText(item.displayLabel),
      }));
      setExtracted(nextExtracted);
      setSelectedIds(new Set(nextExtracted.map((item) => item.fieldId)));
      if (mode === 'extract') {
        setMessage('');
        if (nextExtracted.length > 0) setComposerOpen(false);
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

  const startEdit = (item: ExtractedItem) => {
    setEditingFieldId(item.fieldId);
    const initial =
      typeof item.value === 'string' || typeof item.value === 'number'
        ? String(item.value)
        : item.displayLabel;
    setEditDraft(initial);
  };

  const cancelEdit = () => {
    setEditingFieldId(null);
    setEditDraft('');
  };

  const applyItemEdit = (fieldId: string, nextValue: SmartFormAnswerValue, nextDisplayLabel: string) => {
    setExtracted((prev) =>
      prev.map((item) =>
        item.fieldId === fieldId
          ? { ...item, value: nextValue, displayLabel: formatText(nextDisplayLabel) }
          : item,
      ),
    );
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.add(fieldId);
      return next;
    });
    setEditingFieldId(null);
    setEditDraft('');
  };

  const commitTextEdit = (item: ExtractedItem) => {
    const trimmed = editDraft.trim();
    if (!trimmed) {
      cancelEdit();
      return;
    }
    const targetField = findSchemaField(schema, item.fieldId);
    const shouldBeNumber =
      (typeof item.value === 'number' || targetField?.type === 'scale' || targetField?.widget === 'number') &&
      !Number.isNaN(Number(trimmed));
    const nextValue: SmartFormAnswerValue = shouldBeNumber ? Number(trimmed) : trimmed;
    applyItemEdit(item.fieldId, nextValue, trimmed);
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
  const skipCount = answers
    ? extracted.filter((item) => selectedIds.has(item.fieldId) && !isAnswered(answers[item.fieldId])).length
    : selectedCount;

  const renderInlineEditor = (item: ExtractedItem, label: string) => {
    const targetField = findSchemaField(schema, item.fieldId);

    if (targetField?.type === 'single_choice') {
      const opts = choiceOptions(targetField, schema);
      if (opts.length > 0) {
        return (
          <div
            data-testid={`inline-editor-${item.fieldId}`}
            style={{
              display: 'grid',
              gap: spacing.xs,
              width: '100%',
              padding: '10px 12px',
              borderRadius: radii.md,
              border: `1.5px solid ${colors.accent}`,
              backgroundColor: colors.canvas,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: colors.ink }}>{label}</span>
              <button
                type="button"
                aria-label={t('smartChat.freeTalk.cancelEdit')}
                onClick={cancelEdit}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '28px',
                  height: '28px',
                  borderRadius: radii.pill,
                  border: borders.hairline,
                  backgroundColor: colors.surface,
                  color: colors['ink-muted'],
                  cursor: 'pointer',
                }}
              >
                <Cross2Icon aria-hidden="true" />
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {opts.map((opt) => {
                const isCurrent = item.value === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isCurrent}
                    onClick={() => applyItemEdit(item.fieldId, opt.value, opt.label)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      minHeight: '36px',
                      padding: '6px 12px',
                      borderRadius: radii.pill,
                      border: isCurrent ? `2px solid ${colors.accent}` : borders.hairline,
                      backgroundColor: isCurrent ? colors['accent-soft'] : colors.surface,
                      color: colors.ink,
                      fontFamily: fonts.body,
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {isCurrent && <CheckIcon aria-hidden="true" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }
    }

    if (targetField?.type === 'boolean') {
      const boolOpts: Array<[SmartFormAnswerValue, string]> = [
        [true, t('smartForms.wizard.yes')],
        [false, t('smartForms.wizard.no')],
        ['na', t('smartForms.wizard.na')],
      ];
      return (
        <div
          data-testid={`inline-editor-${item.fieldId}`}
          style={{
            display: 'grid',
            gap: spacing.xs,
            width: '100%',
            padding: '10px 12px',
            borderRadius: radii.md,
            border: `1.5px solid ${colors.accent}`,
            backgroundColor: colors.canvas,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: colors.ink }}>{label}</span>
            <button
              type="button"
              aria-label={t('smartChat.freeTalk.cancelEdit')}
              onClick={cancelEdit}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: radii.pill,
                border: borders.hairline,
                backgroundColor: colors.surface,
                color: colors['ink-muted'],
                cursor: 'pointer',
              }}
            >
              <Cross2Icon aria-hidden="true" />
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {boolOpts.map(([val, optLabel]) => {
              const isCurrent = item.value === val;
              return (
                <button
                  key={String(val)}
                  type="button"
                  aria-pressed={isCurrent}
                  onClick={() => applyItemEdit(item.fieldId, val, optLabel)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    minHeight: '36px',
                    padding: '6px 12px',
                    borderRadius: radii.pill,
                    border: isCurrent ? `2px solid ${colors.accent}` : borders.hairline,
                    backgroundColor: isCurrent ? colors['accent-soft'] : colors.surface,
                    color: colors.ink,
                    fontFamily: fonts.body,
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isCurrent && <CheckIcon aria-hidden="true" />}
                  {optLabel}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <form
        data-testid={`inline-editor-${item.fieldId}`}
        onSubmit={(e) => {
          e.preventDefault();
          commitTextEdit(item);
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '6px',
          width: '100%',
          padding: '8px 10px',
          borderRadius: radii.md,
          border: `1.5px solid ${colors.accent}`,
          backgroundColor: colors.canvas,
        }}
      >
        <span style={{ fontSize: '13px', fontWeight: 700, color: colors.ink }}>{label}:</span>
        <input
          type="text"
          aria-label={label}
          value={editDraft}
          placeholder={t('smartChat.freeTalk.editHint')}
          autoFocus
          onChange={(e) => setEditDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') cancelEdit();
          }}
          style={{
            flex: '1 1 120px',
            minWidth: '100px',
            minHeight: '34px',
            padding: '4px 10px',
            borderRadius: radii.sm,
            border: borders.hairline,
            backgroundColor: colors.surface,
            color: colors.ink,
            fontFamily: fonts.body,
            fontSize: '14px',
          }}
        />
        <button
          type="submit"
          aria-label={t('smartChat.freeTalk.saveEdit')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: '34px',
            minHeight: '34px',
            borderRadius: radii.sm,
            border: 'none',
            backgroundColor: colors.accent,
            color: colors['ink-on-brand'],
            cursor: 'pointer',
          }}
        >
          <CheckIcon aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t('smartChat.freeTalk.cancelEdit')}
          onClick={cancelEdit}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: '34px',
            minHeight: '34px',
            borderRadius: radii.sm,
            border: borders.hairline,
            backgroundColor: colors.surface,
            color: colors['ink-muted'],
            cursor: 'pointer',
          }}
        >
          <Cross2Icon aria-hidden="true" />
        </button>
      </form>
    );
  };

  return (
    <div style={{ display: 'grid', gap: spacing.xs, marginTop: spacing.xs }}>
      {/* First-class natural companion bar ("Contar do meu jeito" + "Como assim?") */}
      <div
        data-testid="free-talk-companion-bar"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: spacing.xs,
          padding: '8px 10px',
          borderRadius: radii.lg,
          border: composerOpen ? `1.5px solid ${colors.accent}` : borders.hairline,
          backgroundColor: composerOpen ? colors['accent-soft'] : colors.surface,
          boxShadow: shadows['card-sm'],
        }}
      >
        <button
          type="button"
          disabled={busy}
          aria-expanded={composerOpen}
          onClick={() => {
            setComposerOpen((open) => !open);
            setError(null);
          }}
          style={{
            flex: '1 1 220px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            minHeight: '44px',
            padding: '4px 6px',
            borderRadius: radii.md,
            border: 'none',
            backgroundColor: 'transparent',
            color: colors.ink,
            fontFamily: fonts.body,
            textAlign: 'left',
            cursor: busy ? 'progress' : 'pointer',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '34px',
              height: '34px',
              borderRadius: radii.pill,
              flexShrink: 0,
              backgroundColor: composerOpen
                ? colors.accent
                : 'color-mix(in srgb, var(--color-accent) 16%, transparent)',
              color: composerOpen ? colors['ink-on-brand'] : colors.ink,
            }}
          >
            <ChatBubbleIcon width={16} height={16} />
          </span>
          <span style={{ display: 'grid', gap: '1px', minWidth: 0 }}>
            <span
              style={{
                fontFamily: fonts.display,
                fontSize: '14px',
                fontWeight: 700,
                color: colors.ink,
                lineHeight: 1.25,
              }}
            >
              {t('smartChat.freeTalk.trigger')}
            </span>
            <span
              style={{
                fontSize: '12.5px',
                color: colors['ink-muted'],
                lineHeight: 1.3,
              }}
            >
              {t('smartChat.freeTalk.companionHint')}
            </span>
          </span>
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
            backgroundColor: colors.canvas,
            color: colors.ink,
            fontFamily: fonts.body,
            fontSize: '13px',
            fontWeight: 600,
            cursor: busy ? 'progress' : 'pointer',
            flexShrink: 0,
          }}
        >
          <QuestionMarkCircledIcon aria-hidden="true" />
          {t('smartChat.freeTalk.explain')}
        </button>
      </div>

      {/* Free-talk composer (voice + natural text) */}
      {composerOpen && (
        <div
          ref={composerRef}
          className={reduced ? undefined : 'vg-msg-in'}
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
              boxSizing: 'border-box',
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
                className={reduced ? undefined : 'vg-chip'}
                style={chipStyle(false)}
                disabled={busy}
                onClick={() => setComposerOpen(false)}
              >
                {t('smartChat.freeTalk.cancel')}
              </button>
              <button
                type="button"
                className={reduced ? undefined : 'vg-chip'}
                style={busy || !message.trim() ? disabledChipStyle : chipStyle(true)}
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
          ref={resultRef}
          data-testid="generative-extract-card"
          className={reduced ? undefined : 'vg-msg-in'}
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
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: spacing.xs,
              flexWrap: 'wrap',
            }}
          >
            <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: colors['ink-muted'] }}>
              {t('smartChat.freeTalk.cardTitle')}
            </p>
            {skipCount > 0 && (
              <span
                data-testid="generative-skip-count"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '3px 10px',
                  borderRadius: radii.pill,
                  backgroundColor: colors['accent-soft'],
                  color: colors.ink,
                  fontFamily: fonts.display,
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              >
                {t('smartChat.freeTalk.skipCount', { count: skipCount })}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
            {extracted.map((item, idx) => {
              const personalizedLabel = formatText(item.fieldLabel);
              const personalizedDisplay = formatText(item.displayLabel);
              if (editingFieldId === item.fieldId) {
                return (
                  <React.Fragment key={item.fieldId}>
                    {renderInlineEditor(item, personalizedLabel)}
                  </React.Fragment>
                );
              }
              const on = selectedIds.has(item.fieldId);
              const targetField = findSchemaField(schema, item.fieldId);
              const cue =
                (targetField ? detectFieldDomain(targetField) : null) ??
                detectOptionCue(personalizedLabel, item.fieldId);
              return (
                <div
                  key={item.fieldId}
                  role="group"
                  aria-label={personalizedLabel}
                  className={reduced ? undefined : 'vg-chip'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'stretch',
                    borderRadius: radii.md,
                    border: on ? `2px solid ${colors.accent}` : borders.hairline,
                    backgroundColor: on ? colors['accent-soft'] : colors.canvas,
                    opacity: on ? 1 : 0.6,
                    overflow: 'hidden',
                    animationDelay: reduced ? undefined : `${idx * 45}ms`,
                  }}
                >
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleItem(item.fieldId)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 10px 8px 12px',
                      border: 'none',
                      backgroundColor: 'transparent',
                      color: colors.ink,
                      fontFamily: fonts.body,
                      fontSize: '13px',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {on && <CheckIcon aria-hidden="true" />}
                    {cue && !on && <DomainIcon kind={cue} size={14} />}
                    <span>
                      <strong style={{ fontWeight: 700 }}>{personalizedLabel}:</strong> {personalizedDisplay}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid={`edit-extracted-${item.fieldId}`}
                    aria-label={t('smartChat.freeTalk.editItem')}
                    onClick={() => startEdit(item)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 10px',
                      border: 'none',
                      borderLeft: borders.hairline,
                      backgroundColor: 'transparent',
                      color: colors['ink-muted'],
                      cursor: 'pointer',
                    }}
                  >
                    <Pencil1Icon width={13} height={13} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: spacing.xs, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={reduced ? undefined : 'vg-chip'}
              style={chipStyle(false)}
              onClick={resetResult}
            >
              {t('smartChat.freeTalk.cancel')}
            </button>
            <button
              type="button"
              className={reduced ? undefined : 'vg-chip'}
              style={selectedCount === 0 ? disabledChipStyle : chipStyle(true)}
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
        <div
          className={reduced ? undefined : 'vg-msg-in'}
          style={{ marginLeft: '48px', display: 'grid', gap: spacing.xs }}
        >
          <p style={{ margin: 0, fontSize: '12px', fontWeight: 600, color: colors['ink-muted'] }}>
            {t('smartChat.freeTalk.examplesLead')}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs }}>
            {suggestedReplies.map((example, idx) => (
              <button
                key={example}
                type="button"
                className={reduced ? undefined : 'vg-chip'}
                style={{ ...chipStyle(false), animationDelay: reduced ? undefined : `${idx * 40}ms` }}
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
