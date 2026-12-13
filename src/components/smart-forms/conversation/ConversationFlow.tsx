import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SpeakerLoudIcon, SpeakerOffIcon, StopIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii, spacing } from '../../../theme/tokens';
import type {
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormPrefillEntry,
  SmartFormSchema,
} from '../../../types/smartForms';
import GumroadButton from '../../design-system/GumroadButton';
import {
  answerLabel,
  buildSimpleFlow,
  choiceOptions,
  crossedMilestone,
  firstPendingStepIndex,
  hasStarted,
  isAnswered,
  personalize,
  questionText,
  spokenQuestion,
  type SimpleStep,
} from '../simpleFlow';
import { useReadAloud } from '../useReadAloud';
import { AnswerBubble, GuideBubble, TypingDots } from './ChatBubbles';
import type { GuideMood } from './GuideAvatar';
import QuickReplies from './QuickReplies';
import { chipStyle } from './chipStyle';

interface ConversationFlowProps {
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  prefillMeta: Record<string, SmartFormPrefillEntry>;
  childName: string;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  completing?: boolean;
  onChangeAnswers: (
    nextAnswers: Record<string, SmartFormAnswerValue>,
    nextPrefillMeta?: Record<string, SmartFormPrefillEntry>,
  ) => void;
  onComplete: () => void;
}

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.reducedMotion === 'true');

const TYPING_MS = 550;
const RECENT_TURNS = 6;
const READ_ALOUD_KEY = 'vela.smartForms.readAloud';

const pillStyle = (on = false): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  minHeight: '40px',
  padding: '6px 14px',
  borderRadius: radii.pill,
  border: on ? `2px solid ${colors.accent}` : borders.hairline,
  backgroundColor: on ? colors['accent-soft'] : 'transparent',
  color: colors.ink,
  fontFamily: fonts.body,
  fontSize: '14px',
  fontWeight: 600,
  cursor: 'pointer',
});

/**
 * "Conversa com a Vela": the same plain-language steps as simple mode, told as
 * a chat. The guide asks, the caregiver taps a reply, and every answer stays
 * in the transcript where a tap reopens it.
 */
const ConversationFlow: React.FC<ConversationFlowProps> = ({
  schema,
  answers,
  prefillMeta,
  childName,
  saveStatus,
  completing,
  onChangeAnswers,
  onComplete,
}) => {
  const { t, i18n } = useTranslation();
  const fallbackName = t('smartForms.simple.theChild');
  const voice = useReadAloud(i18n.language || 'pt-BR');
  const flow = useMemo(() => buildSimpleFlow(schema, answers, prefillMeta), [schema, answers, prefillMeta]);
  const [cursor, setCursor] = useState(() =>
    firstPendingStepIndex(buildSimpleFlow(schema, answers, prefillMeta), answers, prefillMeta),
  );
  const [typing, setTyping] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [milestone, setMilestone] = useState<number | null>(null);
  const [autoRead, setAutoRead] = useState(() => {
    try {
      return localStorage.getItem(READ_ALOUD_KEY) === '1';
    } catch {
      return false;
    }
  });
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  const live = flow.steps[Math.min(cursor, flow.steps.length - 1)];
  const total = flow.stats.questionCount;
  const answered = total - flow.stats.remainingCount;
  const pct = total > 0 ? Math.round((answered / total) * 100) : 0;
  const words = {
    yes: t('smartForms.wizard.yes'),
    no: t('smartForms.wizard.no'),
    na: t('smartForms.wizard.na'),
    signed: t('smartForms.chat.signed'),
  };

  useEffect(() => () => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
  }, []);

  // The guide "types" briefly before each new message, then the reply dock is focused.
  const advance = (to: number) => {
    voice.stop();
    setCorrecting(false);
    const next = Math.min(flow.steps.length - 1, to);
    setCursor(next);
    if (reducedMotion()) return;
    setTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), TYPING_MS);
  };

  useEffect(() => {
    if (typing) return;
    liveRef.current?.focus({ preventScroll: true });
    dockRef.current?.scrollIntoView?.({ block: 'end', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [cursor, typing]);

  const prevAnswered = useRef(answered);
  useEffect(() => {
    const hit = crossedMilestone(prevAnswered.current, answered, total);
    prevAnswered.current = answered;
    if (hit != null) setMilestone(hit);
  }, [answered, total]);

  const commit = (field: SmartFormField, value: SmartFormAnswerValue | undefined) => {
    const meta = prefillMeta[field.id];
    const nextMeta = meta && !meta.verified ? { ...prefillMeta, [field.id]: { ...meta, verified: true } } : undefined;
    const nextAnswers = { ...answers };
    if (value === undefined) delete nextAnswers[field.id];
    else nextAnswers[field.id] = value;
    onChangeAnswers(nextAnswers, nextMeta);
  };

  const onReply = (field: SmartFormField, value: SmartFormAnswerValue) => {
    commit(field, value);
    try {
      navigator.vibrate?.(8);
    } catch {
      /* haptics are optional */
    }
    if (editing != null) {
      setEditing(null);
      return;
    }
    setMilestone(null);
    advance(cursor + 1);
  };

  const onSkip = () => {
    if (editing != null) {
      setEditing(null);
      return;
    }
    setMilestone(null);
    advance(cursor + 1);
  };

  const guideText = (st: SimpleStep): string => {
    if (st.kind === 'intro') return t('smartForms.chat.hello', { child: personalize('{crianca}', childName, fallbackName) });
    if (st.kind === 'scaleIntro')
      return st.group.intro ? personalize(st.group.intro, childName, fallbackName) : t('smartForms.simple.scaleIntroFallback');
    if (st.kind === 'review') return t('smartForms.simple.reviewSummary', { answered, total });
    return questionText(st.field, childName, fallbackName);
  };

  const spokenFor = (st: SimpleStep): string => {
    if (st.kind === 'intro') return `${guideText(st)} ${introLines().join(' ')}`;
    if (st.kind === 'scaleIntro') return `${guideText(st)} ${st.group.options.map((o) => o.plainLabel).join('; ')}.`;
    if (st.kind === 'review') return guideText(st);
    const f = st.field;
    const opts =
      f.type === 'single_choice' || f.type === 'multi_choice'
        ? choiceOptions(f, schema).map((o) => o.label)
        : f.type === 'boolean'
          ? [words.yes, words.no, words.na]
          : [];
    return spokenQuestion(guideText(st), f.example ? personalize(f.example, childName, fallbackName) : null, opts, t('smartForms.simple.optionsAre'));
  };

  useEffect(() => {
    if (autoRead && voice.supported && !typing) voice.speak(spokenFor(live));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor, typing, autoRead]);

  const toggleAutoRead = () => {
    const on = !autoRead;
    setAutoRead(on);
    if (!on) voice.stop();
    try {
      localStorage.setItem(READ_ALOUD_KEY, on ? '1' : '0');
    } catch {
      /* storage is optional */
    }
  };

  function introLines(): string[] {
    const s = flow.stats;
    return [
      schema.knownInstrument
        ? t('smartForms.simple.recognized', { name: schema.knownInstrument === 'mchat-r' ? 'M-CHAT-R' : 'ATEC' })
        : null,
      s.prefilledCount > 0 ? t('smartForms.simple.introPrefilled', { count: s.prefilledCount }) : null,
      s.professionalCount > 0 ? t('smartForms.simple.introProfessional', { count: s.professionalCount }) : null,
      t('smartForms.simple.introRemaining', {
        count: s.remainingCount,
        time: t('smartForms.simple.minutesLeft', { count: s.estimatedMinutes }),
      }),
    ].filter(Boolean) as string[];
  }

  const exampleFor = (field: SmartFormField) =>
    field.example ? personalize(field.example, childName, fallbackName) : null;

  // ── Transcript of past turns ───────────────────────────────────────────
  const pastTurns = flow.steps.slice(0, cursor).map((st, i) => ({ st, i }));
  const hiddenCount = showAll ? 0 : Math.max(0, pastTurns.length - RECENT_TURNS);
  const visibleTurns = pastTurns.slice(hiddenCount);

  const renderPast = ({ st, i }: { st: SimpleStep; i: number }) => {
    if (st.kind === 'intro' || st.kind === 'scaleIntro') {
      return (
        <React.Fragment key={i}>
          <GuideBubble>{guideText(st)}</GuideBubble>
          <AnswerBubble>{st.kind === 'intro' ? t('smartForms.chat.letsGo') : t('smartForms.simple.gotIt')}</AnswerBubble>
        </React.Fragment>
      );
    }
    if (st.kind !== 'question') return null;
    const label = answerLabel(st.field, schema, answers[st.field.id], words);
    return (
      <React.Fragment key={i}>
        <GuideBubble>{guideText(st)}</GuideBubble>
        {editing === i ? (
          editDock(st.field, i)
        ) : (
          <AnswerBubble muted={!label} onEdit={() => setEditing(i)} editLabel={t('smartForms.chat.editAnswer')}>
            {label ?? t('smartForms.chat.skipped')}
          </AnswerBubble>
        )}
      </React.Fragment>
    );
  };

  const editDock = (field: SmartFormField, i: number) => (
    <div style={{ display: 'grid', gap: spacing.xs, paddingLeft: '48px' }}>
      <QuickReplies
        key={`edit-${i}`}
        field={field}
        schema={schema}
        value={answers[field.id]}
        questionLabel={guideText(flow.steps[i])}
        onAnswer={(v) => onReply(field, v)}
        onSkip={() => setEditing(null)}
      />
      <button type="button" onClick={() => setEditing(null)} style={{ ...pillStyle(), justifySelf: 'end' }}>
        {t('smartForms.chat.keepAnswer')}
      </button>
    </div>
  );

  // ── The live turn ──────────────────────────────────────────────────────
  const mood: GuideMood = voice.speaking ? 'talking' : milestone != null ? 'happy' : 'idle';
  const listen = voice.supported ? (
    <button
      type="button"
      onClick={() => (voice.speaking ? voice.stop() : voice.speak(spokenFor(live)))}
      style={pillStyle(voice.speaking)}
    >
      {voice.speaking ? <StopIcon aria-hidden="true" /> : <SpeakerLoudIcon aria-hidden="true" />}
      {voice.speaking ? t('smartForms.simple.stopListening') : t('smartForms.simple.listen')}
    </button>
  ) : null;

  const renderLive = () => {
    if (live.kind === 'intro') {
      return (
        <>
          <GuideBubble mood={mood} emphasis headingRef={liveRef} actions={listen}>
            {guideText(live)}
          </GuideBubble>
          <GuideBubble showAvatar={false} aside={t('smartForms.chat.howItWorks')}>
            {introLines().join(' ')}
          </GuideBubble>
          <Dock>
            <button type="button" className="vg-chip" style={chipStyle(true)} onClick={() => advance(cursor + 1)}>
              {hasStarted(flow, answers, prefillMeta) ? t('smartForms.simple.continue') : t('smartForms.chat.letsGo')}
            </button>
          </Dock>
        </>
      );
    }
    if (live.kind === 'scaleIntro') {
      return (
        <>
          <GuideBubble mood={mood} emphasis headingRef={liveRef} actions={listen}>
            {guideText(live)}
          </GuideBubble>
          <GuideBubble showAvatar={false}>
            <span style={{ display: 'grid', gap: '6px' }}>
              {live.group.options.map((o) => (
                <span key={o.value}>
                  <strong>{o.plainLabel}</strong>
                  {o.hint ? <span style={{ color: colors['ink-muted'] }}> — {o.hint}</span> : null}
                </span>
              ))}
            </span>
          </GuideBubble>
          <Dock>
            <button type="button" className="vg-chip" style={chipStyle(true)} onClick={() => advance(cursor + 1)}>
              {t('smartForms.simple.gotIt')}
            </button>
          </Dock>
        </>
      );
    }
    if (live.kind === 'review') {
      const skipped = flow.steps
        .map((s, i) => ({ s, i }))
        .filter((x): x is { s: Extract<SimpleStep, { kind: 'question' }>; i: number } =>
          x.s.kind === 'question' && !isAnswered(answers[x.s.field.id]),
        );
      const requiredMissing = skipped.filter((x) => x.s.field.required);
      return (
        <>
          <GuideBubble mood="happy" emphasis headingRef={liveRef}>
            {skipped.length === 0 ? t('smartForms.simple.reviewAllDone') : t('smartForms.simple.reviewAlmost')}{' '}
            {guideText(live)}
          </GuideBubble>
          {skipped.length > 0 && (
            <GuideBubble showAvatar={false} aside={t('smartForms.chat.tapToAnswer')}>
              {t('smartForms.simple.reviewSkipped', { count: skipped.length })}
            </GuideBubble>
          )}
          {skipped.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs, paddingLeft: '48px' }}>
              {skipped.slice(0, 12).map(({ s, i }) => (
                <button
                  key={s.field.id}
                  type="button"
                  onClick={() => {
                    setShowAll(true);
                    setEditing(i);
                  }}
                  style={{ ...pillStyle(), borderColor: s.field.required ? colors.error : undefined, textAlign: 'left' }}
                >
                  {questionText(s.field, childName, fallbackName)}
                </button>
              ))}
            </div>
          )}
          {flow.professionalFields.length > 0 && (
            <GuideBubble showAvatar={false}>
              {t('smartForms.simple.reviewProfessional')}{' '}
              <span style={{ color: colors['ink-muted'] }}>
                {flow.professionalFields.slice(0, 8).map((f) => f.label).join(' · ')}
                {flow.professionalFields.length > 8 ? ' …' : ''}
              </span>
            </GuideBubble>
          )}
          <Dock>
            <div style={{ display: 'grid', gap: spacing.xs, width: '100%' }}>
              {requiredMissing.length > 0 && (
                <p role="alert" style={{ margin: 0, color: colors.error, fontWeight: 700 }}>
                  {t('smartForms.simple.requiredLeft', { count: requiredMissing.length })}
                </p>
              )}
              <GumroadButton
                variant="primary"
                loading={completing}
                disabled={requiredMissing.length > 0}
                onClick={onComplete}
                style={{ width: '100%', minHeight: '52px' }}
              >
                {t('smartForms.simple.finish')}
              </GumroadButton>
            </div>
          </Dock>
        </>
      );
    }

    const { field } = live;
    const value = answers[field.id];
    const meta = prefillMeta[field.id];
    const needsConfirm = Boolean(meta && !meta.verified && isAnswered(value)) && !correcting;
    const original = field.originalLabel && field.originalLabel !== field.plainQuestion ? field.originalLabel : null;
    return (
      <>
        <GuideBubble
          mood={mood}
          emphasis
          headingRef={liveRef}
          aside={exampleFor(field)}
          actions={
            <>
              {listen}
              {original && <HelpToggle original={original} />}
            </>
          }
        >
          {guideText(live)}
        </GuideBubble>
        {needsConfirm && (
          <GuideBubble showAvatar={false} aside={meta?.sourceLabel ?? undefined}>
            {t('smartForms.chat.alreadyKnow', { value: answerLabel(field, schema, value, words) })}
          </GuideBubble>
        )}
        <Dock>
          {needsConfirm ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'flex-end' }}>
              <button type="button" className="vg-chip" style={chipStyle(true)} onClick={() => onReply(field, value)}>
                {t('smartForms.chat.yesRight')}
              </button>
              <button type="button" className="vg-chip" style={chipStyle(false)} onClick={() => setCorrecting(true)}>
                {t('smartForms.chat.fix')}
              </button>
            </div>
          ) : (
            <QuickReplies
              key={`live-${cursor}`}
              field={field}
              schema={schema}
              value={value}
              questionLabel={guideText(live)}
              onAnswer={(v) => onReply(field, v)}
              onSkip={onSkip}
            />
          )}
        </Dock>
      </>
    );
  };

  const saveLabel =
    saveStatus === 'saving'
      ? t('smartForms.wizard.saving')
      : saveStatus === 'saved'
        ? t('smartForms.wizard.saved')
        : saveStatus === 'error'
          ? t('smartForms.wizard.saveError')
          : '';

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto' }}>
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 2,
          padding: `${spacing.xs} 0`,
          backgroundColor: colors.canvas,
          display: 'grid',
          gap: '6px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
          <span style={{ fontSize: '14px', color: colors['ink-muted'] }}>
            {t('smartForms.simple.progress', { answered, total })}
            {saveLabel && <span aria-live="polite"> · {saveLabel}</span>}
          </span>
          {voice.supported && (
            <button type="button" onClick={toggleAutoRead} aria-pressed={autoRead} style={pillStyle(autoRead)}>
              {autoRead ? <SpeakerLoudIcon aria-hidden="true" /> : <SpeakerOffIcon aria-hidden="true" />}
              {autoRead ? t('smartForms.simple.readAloudOn') : t('smartForms.simple.readAloudOff')}
            </button>
          )}
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label={t('smartForms.simple.progressAria')}
          style={{ height: '6px', borderRadius: radii.pill, backgroundColor: colors['surface-cream'], overflow: 'hidden' }}
        >
          <div style={{ width: `${pct}%`, height: '100%', backgroundColor: colors.accent, transition: 'width 0.3s ease' }} />
        </div>
      </div>

      <div role="log" aria-label={t('smartForms.chat.transcript')} style={{ display: 'grid', gap: spacing.sm, paddingTop: spacing.sm }}>
        {hiddenCount > 0 && (
          <button type="button" onClick={() => setShowAll(true)} style={{ ...pillStyle(), justifySelf: 'center' }}>
            {t('smartForms.chat.showEarlier', { count: hiddenCount })}
          </button>
        )}
        {visibleTurns.map(renderPast)}
        {milestone != null && (
          <GuideBubble mood="happy">
            {t(`smartForms.simple.milestone${milestone}`)}
          </GuideBubble>
        )}
        {typing ? <TypingDots label={t('smartForms.chat.typing')} /> : renderLive()}
        <div ref={dockRef} style={{ height: '1px' }} />
      </div>
    </div>
  );
};

/** Reply area, indented under the guide's avatar column. */
const Dock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingLeft: '48px', paddingTop: '4px' }}>{children}</div>
);

/** "Não entendi": shows the wording printed on the paper. */
const HelpToggle: React.FC<{ original: string }> = ({ original }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={pillStyle(open)}>
        {t('smartForms.simple.didntUnderstand')}
      </button>
      {open && (
        <span style={{ flexBasis: '100%', fontSize: '15px', color: colors['ink-muted'] }}>
          {t('smartForms.simple.onPaperItSays')} “{original}”
        </span>
      )}
    </>
  );
};

export default ConversationFlow;
