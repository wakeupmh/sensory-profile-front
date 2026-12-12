import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { ArrowLeftIcon, CheckIcon, EyeOpenIcon, QuestionMarkCircledIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii, spacing, typography } from '../../theme/tokens';
import type {
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormPrefillEntry,
  SmartFormSchema,
} from '../../types/smartForms';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import GumroadModal from '../design-system/GumroadModal';
import DictateButton from '../design-system/DictateButton';
import OriginalPagePreview from './OriginalPagePreview';
import SignaturePadInput from './SignaturePadInput';
import {
  buildSimpleFlow,
  choiceOptions,
  firstPendingStepIndex,
  hasStarted,
  isAnswered,
  personalize,
  questionText,
} from './simpleFlow';

interface SimpleFillFlowProps {
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  prefillMeta: Record<string, SmartFormPrefillEntry>;
  childName: string;
  pageUrls: string[];
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  completing?: boolean;
  onChangeAnswers: (
    nextAnswers: Record<string, SmartFormAnswerValue>,
    nextPrefillMeta?: Record<string, SmartFormPrefillEntry>,
  ) => void;
  onComplete: () => void;
  onSwitchToClassic: () => void;
}

const AUTO_ADVANCE_MS = 260;

const bigOptionStyle = (selected: boolean): React.CSSProperties => ({
  width: '100%',
  minHeight: '60px',
  padding: '12px 18px',
  borderRadius: radii.lg,
  border: selected ? `3px solid ${colors.accent}` : borders.default,
  backgroundColor: selected ? colors['accent-soft'] : colors.surface,
  color: colors.ink,
  fontFamily: fonts.display,
  fontSize: '18px',
  fontWeight: 700,
  textAlign: 'left',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: spacing.sm,
});

const inputBaseStyle: React.CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: radii.md,
  border: borders.default,
  backgroundColor: colors.canvas,
  color: colors.ink,
  fontFamily: typography['body-md'].font,
  fontSize: '18px',
  lineHeight: 1.5,
  boxSizing: 'border-box',
};

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const SimpleFillFlow: React.FC<SimpleFillFlowProps> = ({
  schema,
  answers,
  prefillMeta,
  childName,
  pageUrls,
  saveStatus,
  completing,
  onChangeAnswers,
  onComplete,
  onSwitchToClassic,
}) => {
  const { t } = useTranslation();
  const fallbackName = t('smartForms.simple.theChild');
  // The flow's step list is fixed for the session; answers only change stats.
  const flow = useMemo(() => buildSimpleFlow(schema, answers, prefillMeta), [schema, answers, prefillMeta]);
  const [index, setIndex] = useState(() => firstPendingStepIndex(buildSimpleFlow(schema, answers, prefillMeta), answers, prefillMeta));
  const [helpOpen, setHelpOpen] = useState(false);
  const [paperOpen, setPaperOpen] = useState(false);
  const [previewPage, setPreviewPage] = useState(1);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const step = flow.steps[Math.min(index, flow.steps.length - 1)];
  const questionSteps = flow.stats.questionCount;

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);

  useEffect(() => {
    setHelpOpen(false);
    headingRef.current?.focus({ preventScroll: true });
    if (step?.kind === 'question' && step.field.target?.page) setPreviewPage(step.field.target.page);
  }, [index, step]);

  const goTo = useCallback(
    (next: number) => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      setIndex(Math.max(0, Math.min(flow.steps.length - 1, next)));
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    },
    [flow.steps.length],
  );
  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const back = useCallback(() => goTo(index - 1), [goTo, index]);

  const setAnswer = (field: SmartFormField, value: SmartFormAnswerValue, autoAdvance = false) => {
    const meta = prefillMeta[field.id];
    const nextMeta = meta && !meta.verified ? { ...prefillMeta, [field.id]: { ...meta, verified: true } } : undefined;
    onChangeAnswers({ ...answers, [field.id]: value }, nextMeta);
    if (autoAdvance) {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate?.(8);
        } catch {
          /* haptics are optional */
        }
      }
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => goTo(index + 1), reducedMotion() ? 0 : AUTO_ADVANCE_MS);
    }
  };

  const confirmPrefill = (field: SmartFormField) => {
    const meta = prefillMeta[field.id];
    if (meta && !meta.verified) onChangeAnswers(answers, { ...prefillMeta, [field.id]: { ...meta, verified: true } });
    next();
  };

  // Keyboard: digits pick an option, ← goes back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault();
        back();
        return;
      }
      if (step?.kind !== 'question') return;
      const { field } = step;
      const n = Number.parseInt(e.key, 10);
      if (!Number.isInteger(n) || n < 1) return;
      if (field.type === 'single_choice') {
        const opt = choiceOptions(field, schema)[n - 1];
        if (opt) setAnswer(field, opt.value, true);
      } else if (field.type === 'boolean') {
        const vals: SmartFormAnswerValue[] = [true, false, 'na'];
        if (vals[n - 1] !== undefined) setAnswer(field, vals[n - 1], true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, index, answers, prefillMeta]);

  const answeredQuestions = flow.stats.questionCount - flow.stats.remainingCount;
  const progressPct = questionSteps > 0 ? Math.round((answeredQuestions / questionSteps) * 100) : 0;

  const saveLabel =
    saveStatus === 'saving'
      ? t('smartForms.wizard.saving')
      : saveStatus === 'saved'
        ? t('smartForms.wizard.saved')
        : saveStatus === 'error'
          ? t('smartForms.wizard.saveError')
          : '';

  const header = (
    <Box mb="4">
      <Flex justify="between" align="center" gap="2" wrap="wrap" mb="2">
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
          {t('smartForms.simple.progress', { answered: answeredQuestions, total: questionSteps })}
          {flow.stats.remainingCount > 0 &&
            ` · ${t('smartForms.simple.minutesLeft', { count: flow.stats.estimatedMinutes })}`}
        </GumroadText>
        <Flex align="center" gap="3">
          {saveLabel && (
            <GumroadText level="caption" as="span" color={colors['ink-muted']} aria-live="polite">
              {saveLabel}
            </GumroadText>
          )}
          <button type="button" onClick={onSwitchToClassic} style={linkButtonStyle}>
            {t('smartForms.simple.switchToClassic')}
          </button>
        </Flex>
      </Flex>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPct}
        aria-label={t('smartForms.simple.progressAria')}
        style={{ height: '8px', borderRadius: radii.pill, backgroundColor: colors['surface-cream'], border: borders.hairline, overflow: 'hidden' }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            backgroundColor: colors.accent,
            transition: reducedMotion() ? undefined : 'width 0.3s ease',
          }}
        />
      </div>
    </Box>
  );

  if (!step) return null;

  // ── Intro ────────────────────────────────────────────────────────────────
  if (step.kind === 'intro') {
    const s = flow.stats;
    const bullets = [
      t('smartForms.simple.introOnPaper', { count: s.totalOnPaper }),
      s.prefilledCount > 0 ? t('smartForms.simple.introPrefilled', { count: s.prefilledCount }) : null,
      s.professionalCount > 0 ? t('smartForms.simple.introProfessional', { count: s.professionalCount }) : null,
      t('smartForms.simple.introRemaining', {
        count: s.remainingCount,
        time: t('smartForms.simple.minutesLeft', { count: s.estimatedMinutes }),
      }),
    ].filter(Boolean) as string[];
    return (
      <Box style={{ maxWidth: '640px', margin: '0 auto' }}>
        {header}
        <GumroadCard color="cream" shadow="md" padding="lg">
          <FocusTitle ref={headingRef} size="24px">{t('smartForms.simple.introTitle')}</FocusTitle>
          {schema.knownInstrument && (
            <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.xs, fontWeight: 700 }}>
              {t('smartForms.simple.recognized', {
                name: schema.knownInstrument === 'mchat-r' ? 'M-CHAT-R' : 'ATEC',
              })}
            </GumroadText>
          )}
          <ul style={{ margin: `${spacing.md} 0`, paddingLeft: '20px', display: 'grid', gap: spacing.xs }}>
            {bullets.map((b) => (
              <li key={b}>
                <GumroadText level="body-md" as="span">{b}</GumroadText>
              </li>
            ))}
          </ul>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.md }}>
            {t('smartForms.simple.introReassure')}
          </GumroadText>
          <GumroadButton variant="primary" onClick={next} style={{ width: '100%', minHeight: '52px' }}>
            {hasStarted(flow, answers, prefillMeta) ? t('smartForms.simple.continue') : t('smartForms.simple.start')}
          </GumroadButton>
        </GumroadCard>
      </Box>
    );
  }

  // ── Scale explainer ──────────────────────────────────────────────────────
  if (step.kind === 'scaleIntro') {
    return (
      <Box style={{ maxWidth: '640px', margin: '0 auto' }}>
        {header}
        <GumroadCard color="white" shadow="md" padding="lg">
          <GumroadText level="caption" as="p" color={colors['ink-muted']}>
            {t('smartForms.simple.scaleIntroKicker')}
          </GumroadText>
          <FocusTitle ref={headingRef} size="20px">
            {step.group.intro ? personalize(step.group.intro, childName, fallbackName) : t('smartForms.simple.scaleIntroFallback')}
          </FocusTitle>
          <Flex direction="column" gap="2" mt="4">
            {step.group.options.map((o) => (
              <Box
                key={o.value}
                style={{ padding: '10px 14px', borderRadius: radii.md, border: borders.hairline, backgroundColor: colors['surface-cream'] }}
              >
                <GumroadText level="body-md" as="p" style={{ fontWeight: 700 }}>{o.plainLabel}</GumroadText>
                {o.hint && <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>{o.hint}</GumroadText>}
              </Box>
            ))}
          </Flex>
          <Flex direction="column" gap="2" mt="5">
            <GumroadButton variant="primary" onClick={next} style={{ width: '100%', minHeight: '52px' }}>
              {t('smartForms.simple.gotIt')}
            </GumroadButton>
            <button type="button" onClick={back} style={{ ...linkButtonStyle, alignSelf: 'flex-start' }}>
              <ArrowLeftIcon aria-hidden="true" /> {t('smartForms.simple.back')}
            </button>
          </Flex>
        </GumroadCard>
      </Box>
    );
  }

  // ── Review ───────────────────────────────────────────────────────────────
  if (step.kind === 'review') {
    const skipped = flow.steps.filter(
      (s): s is Extract<typeof s, { kind: 'question' }> => s.kind === 'question' && !isAnswered(answers[s.field.id]),
    );
    const requiredMissing = skipped.filter((s) => s.field.required);
    return (
      <Box style={{ maxWidth: '640px', margin: '0 auto' }}>
        {header}
        <GumroadCard color="cream" shadow="md" padding="lg">
          <FocusTitle ref={headingRef} size="24px">
            {skipped.length === 0 ? t('smartForms.simple.reviewAllDone') : t('smartForms.simple.reviewAlmost')}
          </FocusTitle>
          <GumroadText level="body-md" as="p" style={{ marginTop: spacing.xs }}>
            {t('smartForms.simple.reviewSummary', { answered: answeredQuestions, total: questionSteps })}
          </GumroadText>

          {skipped.length > 0 && (
            <Box mt="4">
              <GumroadHeading level="title-sm" as="h3">{t('smartForms.simple.reviewSkipped', { count: skipped.length })}</GumroadHeading>
              <Flex direction="column" gap="2" mt="2">
                {skipped.slice(0, 12).map((s) => (
                  <button
                    key={s.field.id}
                    type="button"
                    onClick={() => goTo(flow.steps.indexOf(s))}
                    style={{ ...linkRowStyle, borderColor: s.field.required ? colors.error : undefined }}
                  >
                    {questionText(s.field, childName, fallbackName)}
                    {s.field.required ? ` · ${t('smartForms.simple.required')}` : ''}
                  </button>
                ))}
              </Flex>
            </Box>
          )}

          {flow.professionalFields.length > 0 && (
            <Box mt="4">
              <GumroadHeading level="title-sm" as="h3">{t('smartForms.simple.reviewProfessional')}</GumroadHeading>
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                {flow.professionalFields
                  .slice(0, 8)
                  .map((f) => f.label)
                  .join(' · ')}
                {flow.professionalFields.length > 8 ? ' …' : ''}
              </GumroadText>
            </Box>
          )}

          {requiredMissing.length > 0 && (
            <GumroadText level="body-sm" as="p" role="alert" style={{ marginTop: spacing.md, fontWeight: 700, color: colors.error }}>
              {t('smartForms.simple.requiredLeft', { count: requiredMissing.length })}
            </GumroadText>
          )}

          <Flex direction="column" gap="2" mt="5">
            <GumroadButton
              variant="primary"
              loading={completing}
              disabled={requiredMissing.length > 0}
              onClick={onComplete}
              style={{ width: '100%', minHeight: '52px' }}
            >
              {t('smartForms.simple.finish')}
            </GumroadButton>
            <button type="button" onClick={back} style={{ ...linkButtonStyle, alignSelf: 'flex-start' }}>
              <ArrowLeftIcon aria-hidden="true" /> {t('smartForms.simple.back')}
            </button>
          </Flex>
        </GumroadCard>
      </Box>
    );
  }

  // ── One question ─────────────────────────────────────────────────────────
  const { field, sectionTitle, questionIndex } = step;
  const value = answers[field.id];
  const meta = prefillMeta[field.id];
  const needsConfirm = Boolean(meta && !meta.verified && isAnswered(value));
  const original = field.originalLabel && field.originalLabel !== field.plainQuestion ? field.originalLabel : null;
  const needsContinue = !['single_choice', 'boolean', 'scale'].includes(field.type);

  const renderAnswer = () => {
    switch (field.type) {
      case 'single_choice':
        return (
          <div role="radiogroup" aria-label={questionText(field, childName, fallbackName)} style={{ display: 'grid', gap: spacing.xs }}>
            {choiceOptions(field, schema).map((opt, i) => {
              const selected = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswer(field, opt.value, true)}
                  style={bigOptionStyle(selected)}
                >
                  <span>
                    {opt.label}
                    {opt.hint && (
                      <span style={{ display: 'block', fontFamily: fonts.body, fontWeight: 400, fontSize: '14px', color: colors['ink-muted'] }}>
                        {opt.hint}
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true" style={keyHintStyle}>{selected ? <CheckIcon /> : i + 1}</span>
                </button>
              );
            })}
          </div>
        );
      case 'boolean':
        return (
          <div role="radiogroup" aria-label={questionText(field, childName, fallbackName)} style={{ display: 'grid', gap: spacing.xs }}>
            {[
              { val: true as SmartFormAnswerValue, label: t('smartForms.wizard.yes') },
              { val: false as SmartFormAnswerValue, label: t('smartForms.wizard.no') },
              { val: 'na' as SmartFormAnswerValue, label: t('smartForms.wizard.na') },
            ].map((opt, i) => {
              const selected = value === opt.val;
              return (
                <button
                  key={String(opt.val)}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAnswer(field, opt.val, true)}
                  style={bigOptionStyle(selected)}
                >
                  {opt.label}
                  <span aria-hidden="true" style={keyHintStyle}>{selected ? <CheckIcon /> : i + 1}</span>
                </button>
              );
            })}
          </div>
        );
      case 'scale': {
        const min = field.scaleMin ?? 1;
        const max = field.scaleMax ?? 5;
        const nums = Array.from({ length: Math.max(2, max - min + 1) }, (_, i) => min + i);
        return (
          <Box>
            <Flex gap="2" wrap="wrap" role="radiogroup" aria-label={questionText(field, childName, fallbackName)}>
              {nums.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={Number(value) === n}
                  onClick={() => setAnswer(field, n, true)}
                  style={{ ...bigOptionStyle(Number(value) === n), width: '60px', justifyContent: 'center' }}
                >
                  {n}
                </button>
              ))}
            </Flex>
            {(field.scaleMinLabel || field.scaleMaxLabel) && (
              <Flex justify="between" mt="2">
                <GumroadText level="caption" as="span" color={colors['ink-muted']}>{field.scaleMinLabel}</GumroadText>
                <GumroadText level="caption" as="span" color={colors['ink-muted']}>{field.scaleMaxLabel}</GumroadText>
              </Flex>
            )}
          </Box>
        );
      }
      case 'multi_choice': {
        const list = Array.isArray(value) ? value.map(String) : [];
        return (
          <div style={{ display: 'grid', gap: spacing.xs }}>
            {choiceOptions(field, schema).map((opt) => {
              const checked = list.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() =>
                    setAnswer(field, checked ? list.filter((v) => v !== opt.value) : [...list, opt.value])
                  }
                  style={bigOptionStyle(checked)}
                >
                  {opt.label}
                  <span aria-hidden="true" style={keyHintStyle}>{checked ? <CheckIcon /> : ''}</span>
                </button>
              );
            })}
          </div>
        );
      }
      case 'date':
        return (
          <input
            id={`sf-simple-${field.id}`}
            type="date"
            aria-label={questionText(field, childName, fallbackName)}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setAnswer(field, e.target.value)}
            style={{ ...inputBaseStyle, maxWidth: '280px', height: '56px' }}
          />
        );
      case 'signature':
        return (
          <SignaturePadInput
            value={typeof value === 'string' ? value : ''}
            onChange={(v) => setAnswer(field, v)}
            fieldLabel={questionText(field, childName, fallbackName)}
          />
        );
      case 'textarea':
        return (
          <Box>
            <textarea
              id={`sf-simple-${field.id}`}
              rows={4}
              aria-label={questionText(field, childName, fallbackName)}
              placeholder={t('smartForms.simple.speakOrType')}
              value={typeof value === 'string' ? value : ''}
              onChange={(e) => setAnswer(field, e.target.value)}
              style={{ ...inputBaseStyle, resize: 'vertical' }}
            />
            <Flex mt="2">
              <DictateButton
                fieldLabel={questionText(field, childName, fallbackName)}
                onText={(text) => {
                  const prev = typeof value === 'string' ? value.trim() : '';
                  setAnswer(field, prev ? `${prev} ${text.trim()}` : text.trim());
                }}
              />
            </Flex>
          </Box>
        );
      default:
        return (
          <Box>
            <Box>
              <input
                id={`sf-simple-${field.id}`}
                type="text"
                aria-label={questionText(field, childName, fallbackName)}
                placeholder={t('smartForms.simple.speakOrType')}
                value={typeof value === 'string' ? value : ''}
                onChange={(e) => setAnswer(field, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    next();
                  }
                }}
                style={{ ...inputBaseStyle, height: '56px' }}
              />
            </Box>
            <Flex mt="2">
              <DictateButton
                fieldLabel={questionText(field, childName, fallbackName)}
                onText={(text) => setAnswer(field, text.trim())}
              />
            </Flex>
          </Box>
        );
    }
  };

  return (
    <Box style={{ maxWidth: '640px', margin: '0 auto' }}>
      {header}
      <GumroadCard color="white" shadow="md" padding="lg">
        <GumroadText level="caption" as="p" color={colors['ink-muted']}>
          {t('smartForms.simple.questionKicker', { n: questionIndex + 1, total: questionSteps, section: sectionTitle })}
        </GumroadText>
        <h2
          ref={headingRef}
          tabIndex={-1}
          style={{
            outline: 'none',
            margin: `${spacing.xs} 0 0`,
            fontFamily: fonts.display,
            fontSize: 'clamp(22px, 5vw, 28px)',
            lineHeight: 1.25,
            fontWeight: 700,
            color: colors.ink,
          }}
        >
          {questionText(field, childName, fallbackName)}
          {field.required && <span style={{ color: colors.error }} aria-label={t('smartForms.simple.required')}> *</span>}
        </h2>

        {field.example && (
          <GumroadText level="body-md" as="p" color={colors['ink-muted']} style={{ marginTop: spacing.xs }}>
            {personalize(field.example, childName, fallbackName)}
          </GumroadText>
        )}

        <Flex gap="3" mt="3" wrap="wrap">
          {(field.helperHint || original) && (
            <button
              type="button"
              aria-expanded={helpOpen}
              onClick={() => setHelpOpen((o) => !o)}
              style={linkButtonStyle}
            >
              <QuestionMarkCircledIcon aria-hidden="true" /> {t('smartForms.simple.didntUnderstand')}
            </button>
          )}
          {pageUrls.length > 0 && (
            <button type="button" onClick={() => setPaperOpen(true)} style={linkButtonStyle}>
              <EyeOpenIcon aria-hidden="true" /> {t('smartForms.simple.seeOnPaper')}
            </button>
          )}
        </Flex>

        {helpOpen && (
          <Box
            mt="2"
            style={{ padding: '12px 14px', borderRadius: radii.md, backgroundColor: colors['surface-cream'], border: borders.hairline }}
          >
            {field.helperHint && (
              <GumroadText level="body-md" as="p">{personalize(field.helperHint, childName, fallbackName)}</GumroadText>
            )}
            {original && (
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginTop: field.helperHint ? spacing.xs : 0 }}>
                {t('smartForms.simple.onPaperItSays')} “{original}”
              </GumroadText>
            )}
          </Box>
        )}

        {needsConfirm && meta && (
          <Flex
            align="center"
            justify="between"
            gap="2"
            wrap="wrap"
            mt="4"
            style={{ padding: '10px 14px', borderRadius: radii.md, backgroundColor: colors['accent-soft'] }}
          >
            <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
              {t('smartForms.simple.prefilledFrom', { source: meta.sourceLabel })}
            </GumroadText>
            <GumroadButton variant="primary" size="sm" onClick={() => confirmPrefill(field)}>
              <CheckIcon aria-hidden="true" /> {t('smartForms.simple.looksRight')}
            </GumroadButton>
          </Flex>
        )}

        <Box mt="4">{renderAnswer()}</Box>

        <Flex justify="between" align="center" gap="3" mt="5" wrap="wrap">
          <GumroadButton variant="secondary" onClick={back} aria-label={t('smartForms.simple.back')}>
            <ArrowLeftIcon aria-hidden="true" /> {t('smartForms.simple.back')}
          </GumroadButton>
          <Flex gap="2" align="center" style={{ flex: 1, justifyContent: 'flex-end' }}>
            {!isAnswered(value) && (
              <button type="button" onClick={next} style={linkButtonStyle}>
                {t('smartForms.simple.skip')}
              </button>
            )}
            {(needsContinue || isAnswered(value)) && (
              <GumroadButton variant="primary" onClick={needsConfirm ? () => confirmPrefill(field) : next} style={{ minHeight: '48px' }}>
                {t('smartForms.simple.next')}
              </GumroadButton>
            )}
          </Flex>
        </Flex>
      </GumroadCard>

      <GumroadModal
        open={paperOpen}
        onClose={() => setPaperOpen(false)}
        title={t('smartForms.preview.originalPageTitle')}
        variant="sheet"
      >
        <OriginalPagePreview
          pageUrls={pageUrls}
          activePage={previewPage}
          onPageChange={setPreviewPage}
          activeField={field}
        />
      </GumroadModal>
    </Box>
  );
};

const FocusTitle = React.forwardRef<HTMLHeadingElement, { children: React.ReactNode; size: string }>(
  ({ children, size }, ref) => (
    <h2
      ref={ref}
      tabIndex={-1}
      style={{ outline: 'none', margin: 0, fontFamily: fonts.display, fontSize: size, lineHeight: 1.25, fontWeight: 700, color: colors.ink }}
    >
      {children}
    </h2>
  ),
);
FocusTitle.displayName = 'FocusTitle';

const linkButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  padding: '10px 4px',
  minHeight: '44px',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  fontFamily: fonts.display,
  fontSize: '15px',
  fontWeight: 600,
  color: colors.ink,
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
  cursor: 'pointer',
};

const linkRowStyle: React.CSSProperties = {
  textAlign: 'left',
  minHeight: '44px',
  padding: '10px 14px',
  borderRadius: radii.md,
  border: borders.hairline,
  backgroundColor: colors.surface,
  color: colors.ink,
  fontFamily: fonts.body,
  fontSize: '15px',
  cursor: 'pointer',
};

const keyHintStyle: React.CSSProperties = {
  flexShrink: 0,
  width: '28px',
  height: '28px',
  borderRadius: radii.pill,
  border: borders.hairline,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  fontFamily: fonts.display,
  color: colors['ink-muted'],
};

export default SimpleFillFlow;
