import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SpeakerLoudIcon, SpeakerOffIcon, StopIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { appendNote, shortSource } from '../helpers/velaNotes';
import FieldAssist, { delegable, hasAssist } from '../helpers/FieldAssist';
import PauseSheet from '../helpers/PauseSheet';
import ShareQuestionsSheet from '../helpers/ShareQuestionsSheet';
import type { FillHelpers } from '../helpers/useFillHelpers';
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
  endsSection,
  sectionStarts,
  sectionTilt,
  choiceOptions,
  crossedMilestone,
  firstPendingStepIndex,
  hasStarted,
  isAnswered,
  isForProfessional,
  personalize,
  questionText,
  simpleHelpText,
  spokenQuestion,
  type SimpleStep,
} from '../simpleFlow';
import { useReadAloud } from '../useReadAloud';
import { AnswerBubble, GuideBubble, TypingDots } from './ChatBubbles';
import FreeTalkPanel from './FreeTalkPanel';
import type { GuideMood } from './GuideAvatar';
import QuickReplies from './QuickReplies';
import { chipStyle } from './chipStyle';
import { DomainEyebrow, detectFieldDomain } from './domainCues';
import SkyVoyage from './SkyVoyage';
import {
  STUCK_AFTER_MS,
  isAckTurn,
  nextVariant,
  dayPart,
  greetingKey,
  beginVisit,
  nudgeAfterTurn,
  paceOf,
  saveMemory,
  typingMs,
  type CompanionSignals,
  type Nudge,
} from './companion';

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
  /** From useFillHelpers(submission, schema): notes, last time's answers, asking someone else. Optional. */
  helpers?: FillHelpers;
  /** Submission id for organic free-talk multi-field extraction & inline plain-language explain. */
  submissionId?: string;
  formTitle?: string;
  /** Leaves the form with everything saved ("Pausar"). Pause is offered only when this is given. */
  onLeave?: () => void;
}

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.reducedMotion === 'true');

// Sizes of the phrase pools in smartForms.chat.* (keep in sync with the locales).
const ACK_COUNT = 12;
const SECTION_INTRO_COUNT = 5;
const REACTION_COUNT = 3;
const STUCK_COUNT = 3;
const RECENT_TURNS = 6;
const READ_ALOUD_KEY = 'vela.smartForms.readAloud';

const pillStyle = (on = false): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  minHeight: '44px',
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
  helpers,
  submissionId,
  formTitle,
  onLeave,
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
  const [assistOpen, setAssistOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareFor, setShareFor] = useState<string | null>(null);
  const [autoRead, setAutoRead] = useState(() => {
    try {
      return localStorage.getItem(READ_ALOUD_KEY) === '1';
    } catch {
      return false;
    }
  });
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The companion: what the guide notices about this caregiver, on this device only.
  const [now] = useState(() => new Date());
  const [memory] = useState(beginVisit);
  // Decided once, so the greeting in the transcript doesn't change after the first answer.
  const [returning] = useState(
    () => memory.visits > 0 || hasStarted(buildSimpleFlow(schema, answers, prefillMeta), answers, prefillMeta),
  );
  const [nudge, setNudge] = useState<Nudge | null>(null);
  const [resting, setResting] = useState(false);
  const [ack, setAck] = useState<string | null>(null);
  const signals = useRef<CompanionSignals>({
    durations: [],
    answeredSinceRest: 0,
    skipsInRow: 0,
    listens: 0,
    autoRead: false,
    shown: [],
  });
  const shownAt = useRef(Date.now());
  const phraseHistory = useRef<Record<string, number[]>>({});
  const stuckCount = useRef(0);
  const [stuckLine, setStuckLine] = useState(0);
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

  // A nudge appears under the question: bring it into view.
  useEffect(() => {
    if (nudge) dockRef.current?.scrollIntoView?.({ block: 'end', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [nudge]);

  // The guide "types" briefly before each new message, then the reply dock is focused.
  const advance = (to: number) => {
    voice.stop();
    setCorrecting(false);
    setAssistOpen(false);
    const next = Math.min(flow.steps.length - 1, to);
    setCursor(next);
    if (reducedMotion()) return;
    setTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    const d = signals.current.durations;
    typingTimer.current = setTimeout(() => setTyping(false), typingMs(d.length >= 3 ? paceOf(d) : memory.pace));
  };

  useEffect(() => {
    if (typing) return;
    shownAt.current = Date.now();
    liveRef.current?.focus({ preventScroll: true });
    dockRef.current?.scrollIntoView?.({ block: 'end', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [cursor, typing]);

  const prevAnswered = useRef(answered);
  useEffect(() => {
    const hit = crossedMilestone(prevAnswered.current, answered, total);
    prevAnswered.current = answered;
    if (hit != null) setMilestone(hit);
  }, [answered, total]);

  // Quietly stuck on a tap question? Offer to read it or skip it (typing answers take time, so not those).
  const tapQuestion = live.kind === 'question' && ['single_choice', 'boolean', 'scale'].includes(live.field.type);
  useEffect(() => {
    if (!tapQuestion || typing || editing != null || resting || nudge) return;
    const id = setTimeout(() => {
      setStuckLine(stuckCount.current % STUCK_COUNT);
      stuckCount.current += 1;
      setNudge('stuck');
    }, STUCK_AFTER_MS);
    return () => clearTimeout(id);
  }, [cursor, tapQuestion, typing, editing, resting, nudge]);

  /** After a live answer or skip: learn from it, then maybe say something kind. */
  const childFirst = personalize('{crianca}', childName, fallbackName);
  const pick = (pool: string, count: number) => {
    const history = phraseHistory.current[pool] ?? [];
    const v = nextVariant(count, history);
    phraseHistory.current[pool] = [...history.slice(-8), v];
    return v;
  };

  /** Closing a block: describe what the caregiver marked, without judging it. */
  const reactionFor = (stepIndex: number, nextAnswers: Record<string, SmartFormAnswerValue>): string | null => {
    const st = flow.steps[stepIndex];
    if (st?.kind !== 'question' || !endsSection(flow, stepIndex)) return null;
    const tilt = sectionTilt(schema, st.sectionId, nextAnswers);
    if (!tilt) return null;
    const own = schema.sections.find((s) => s.id === st.sectionId)?.guide;
    const line = tilt === 'high' ? own?.reactionHigh : own?.reactionLow;
    if (line) return personalize(line, childName, fallbackName);
    const pool = tilt === 'high' ? 'reactionHigh' : 'reactionLow';
    return t(`smartForms.chat.${pool}.${pick(pool, REACTION_COUNT)}`, { child: childFirst });
  };

  const afterTurn = (
    answeredIt: boolean,
    newlyAnswered: boolean,
    nextAnswers: Record<string, SmartFormAnswerValue> = answers,
  ) => {
    const sig = signals.current;
    if (answeredIt) {
      sig.durations = [...sig.durations.slice(-11), (Date.now() - shownAt.current) / 1000];
      sig.skipsInRow = 0;
      sig.answeredSinceRest += 1;
    } else {
      sig.skipsInRow += 1;
    }
    sig.autoRead = autoRead;
    const n = nudgeAfterTurn(sig);
    if (n) sig.shown = [...sig.shown, n];
    setNudge(n);
    const nextAnswered = answered + (newlyAnswered ? 1 : 0);
    // A nudge silences everything; a block's reaction still shows next to a milestone cheer,
    // but the generic ack gives way to both.
    const reaction = n ? null : reactionFor(cursor, nextAnswers);
    const ackLine =
      n || reaction || crossedMilestone(answered, nextAnswered, total) != null || !newlyAnswered || !isAckTurn(nextAnswered)
        ? null
        : t(`smartForms.chat.ack.${pick('ack', ACK_COUNT)}`, { child: childFirst });
    setAck(reaction ?? ackLine);
    if (sig.durations.length >= 3) saveMemory({ visits: memory.visits + 1, pace: paceOf(sig.durations) });
  };

  const turnOnAutoRead = () => {
    if (!autoRead) toggleAutoRead();
  };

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
    afterTurn(true, !isAnswered(answers[field.id]), { ...answers, [field.id]: value });
    advance(cursor + 1);
  };

  const onSkip = () => {
    if (editing != null) {
      setEditing(null);
      return;
    }
    setMilestone(null);
    afterTurn(false, false);
    advance(cursor + 1);
  };

  const guideText = (st: SimpleStep): string => {
    if (st.kind === 'intro')
      return t(returning ? 'smartForms.chat.helloAgain' : 'smartForms.chat.hello', {
        greeting: t(`smartForms.chat.greet.${greetingKey(now)}`),
        child: personalize('{crianca}', childName, fallbackName),
      });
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
    return spokenQuestion(
      guideText(st),
      f.example ? personalize(f.example, childName, fallbackName) : null,
      opts,
      t('smartForms.simple.optionsAre'),
      simpleHelpText(f, childName, fallbackName),
    );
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
      schema.knownInstrument === 'atec' ? t('smartForms.simple.recognized', { name: 'ATEC' }) : null,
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

  // ── Helpers: last time's answer, the notes, asking someone else ─────────
  /** Last time's answer for this question, when the caregiver hasn't answered it yet. */
  const suggested = (field: SmartFormField): SmartFormAnswerValue | undefined => {
    if (!helpers?.previous || isAnswered(answers[field.id])) return undefined;
    return helpers.previous.answers[field.id];
  };

  /** Unanswered questions someone else could answer: the chosen one, its section, then the rest. */
  const shareCandidates = (firstId: string | null) => {
    const qs = flow.steps.filter(
      (s): s is Extract<SimpleStep, { kind: 'question' }> =>
        s.kind === 'question' && delegable(s.field) && (s.field.id === firstId || !isAnswered(answers[s.field.id])),
    );
    const first = qs.find((s) => s.field.id === firstId);
    const rank = (s: (typeof qs)[number]) => (s.field.id === firstId ? 0 : first && s.sectionTitle === first.sectionTitle ? 1 : 2);
    return [...qs]
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, 30)
      .map((s) => ({ id: s.field.id, text: questionText(s.field, childName, fallbackName) }));
  };

  const openShare = (fieldId: string | null) => {
    setShareFor(fieldId);
    setShareOpen(true);
  };

  // ── Transcript of past turns ───────────────────────────────────────────
  const pastTurns = flow.steps.slice(0, cursor).map((st, i) => ({ st, i }));
  const hiddenCount = showAll ? 0 : Math.max(0, pastTurns.length - RECENT_TURNS);
  const visibleTurns = pastTurns.slice(hiddenCount);

  // Opening line for each block of the form, fixed per block so the transcript reads the same on return.
  const starts = sectionStarts(flow);
  const sectionIntro = (i: number) => {
    const id = starts.get(i);
    if (!id) return null;
    const idx = schema.sections.findIndex((s) => s.id === id);
    const section = schema.sections[idx];
    const text = section?.guide?.intro
      ? personalize(section.guide.intro, childName, fallbackName)
      : t(`smartForms.chat.sectionIntro.${idx % SECTION_INTRO_COUNT}`, { section: section?.title ?? '' });
    return <GuideBubble key={`sec-${i}`}>{text}</GuideBubble>;
  };

  const renderPast = ({ st, i }: { st: SimpleStep; i: number }) => {
    if (st.kind === 'intro' || st.kind === 'scaleIntro') {
      return (
        <React.Fragment key={i}>
          {sectionIntro(i)}
          <GuideBubble>{guideText(st)}</GuideBubble>
          <AnswerBubble>{st.kind === 'intro' ? t('smartForms.chat.letsGo') : t('smartForms.simple.gotIt')}</AnswerBubble>
        </React.Fragment>
      );
    }
    if (st.kind !== 'question') return null;
    const label = answerLabel(st.field, schema, answers[st.field.id], words);
    return (
      <React.Fragment key={i}>
        {sectionIntro(i)}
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
        childName={childName}
        onAnswer={(v) => onReply(field, v)}
        onSkip={() => setEditing(null)}
      />
      <button type="button" onClick={() => setEditing(null)} style={{ ...pillStyle(), justifySelf: 'end' }}>
        {t('smartForms.chat.keepAnswer')}
      </button>
    </div>
  );

  const onApplyBatch = (patch: Record<string, SmartFormAnswerValue>) => {
    const nextAnswers = { ...answers, ...patch };
    const nextMeta = { ...prefillMeta };
    for (const fieldId of Object.keys(patch)) {
      if (nextMeta[fieldId]) nextMeta[fieldId] = { ...nextMeta[fieldId], verified: true };
    }
    onChangeAnswers(nextAnswers, nextMeta);
    const nextFlow = buildSimpleFlow(schema, nextAnswers, nextMeta);
    const nextIdx = firstPendingStepIndex(nextFlow, nextAnswers, nextMeta);
    setCursor(Math.min(nextFlow.steps.length - 1, Math.max(cursor + 1, nextIdx)));
  };

  // ── The live turn ──────────────────────────────────────────────────────
  const mood: GuideMood = voice.speaking ? 'talking' : milestone != null ? 'happy' : 'idle';
  const listen = voice.supported ? (
    <button
      type="button"
      onClick={() => {
        if (voice.speaking) return voice.stop();
        signals.current.listens += 1;
        voice.speak(spokenFor(live));
      }}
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
      const requiredMissing = skipped.filter((x) => x.s.field.required && !isForProfessional(x.s.field));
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
    const simpleHelp = simpleHelpText(field, childName, fallbackName);
    const example = exampleFor(field);
    const asideHelp = [simpleHelp, example].filter(Boolean).join(' · ') || null;
    const isProf = isForProfessional(field);
    const assist = helpers !== undefined && !needsConfirm && hasAssist(field, helpers, value);
    const suggestion = needsConfirm ? undefined : suggested(field);
    const suggestionText = suggestion !== undefined ? answerLabel(field, schema, suggestion, words) : null;
    const notes = helpers && !needsConfirm ? helpers.notesFor(field) : [];
    const domain = detectFieldDomain(field, live.sectionTitle);
    const eyebrowNode =
      isProf || domain ? (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {isProf && (
            <span
              data-testid="professional-field-badge"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '2px 8px',
                borderRadius: radii.pill,
                backgroundColor: colors['accent-soft'],
                border: `1px solid ${colors.accent}`,
                color: colors.ink,
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              {t('smartForms.chat.professionalBadge')}
            </span>
          )}
          {domain && <DomainEyebrow domain={domain} label={t(`smartChat.domain.${domain}`)} />}
        </span>
      ) : undefined;
    return (
      <>
        <GuideBubble
          mood={mood}
          emphasis
          headingRef={liveRef}
          eyebrow={eyebrowNode}
          aside={asideHelp ?? undefined}
          actions={
            <>
              {listen}
              {assist && (
                <button type="button" aria-expanded={assistOpen} onClick={() => setAssistOpen(!assistOpen)} style={pillStyle(assistOpen)}>
                  {t('smartChat.assist.open')}
                </button>
              )}
            </>
          }
        >
          {guideText(live)}
        </GuideBubble>
        {needsConfirm && (
          <GuideBubble showAvatar={false} aside={meta?.sourceLabel ? shortSource(meta, t) : undefined}>
            {t('smartForms.chat.alreadyKnow', { value: answerLabel(field, schema, value, words) })}
          </GuideBubble>
        )}
        {suggestion !== undefined && suggestionText && (
          <>
            <GuideBubble showAvatar={false}>{t('smartChat.previous.ask', { value: suggestionText })}</GuideBubble>
            <Dock>
              <button type="button" className="vg-chip" style={chipStyle(true)} onClick={() => onReply(field, suggestion)}>
                {t('smartChat.previous.keep')}
              </button>
            </Dock>
          </>
        )}
        {notes.length > 0 && (
          <>
            <GuideBubble showAvatar={false}>{t('smartChat.notes.lead')}</GuideBubble>
            <Dock>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'flex-end' }}>
                {notes.map((note) => (
                  <button
                    key={note}
                    type="button"
                    className="vg-chip"
                    style={chipStyle(false)}
                    onClick={() => onReply(field, appendNote(typeof value === 'string' ? value : '', note))}
                  >
                    {note}
                  </button>
                ))}
              </div>
            </Dock>
          </>
        )}
        {assistOpen && helpers && assist && (
          <div style={{ paddingLeft: '48px' }}>
            <FieldAssist
              field={field}
              schema={schema}
              value={value}
              questionText={questionText(field, childName, fallbackName)}
              helpers={helpers}
              onAnswer={(v) => onReply(field, v)}
              onAskedDoctor={onSkip}
              onShare={() => openShare(field.id)}
            />
          </div>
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
              childName={childName}
              onAnswer={(v) => onReply(field, v)}
              onSkip={onSkip}
            />
          )}
        </Dock>
        {submissionId && !needsConfirm && (
          <FreeTalkPanel
            key={`freetalk-${field.id}`}
            submissionId={submissionId}
            field={field}
            schema={schema}
            childName={childName}
            answers={answers}
            onApplyBatch={onApplyBatch}
            onAnswerCurrent={(v) => onReply(field, v)}
          />
        )}
      </>
    );
  };

  // ── The companion speaking up ──────────────────────────────────────────
  const dismiss = () => setNudge(null);
  const chip = (label: string, onClick: () => void, primary = false) => (
    <button key={label} type="button" className="vg-chip" style={chipStyle(primary)} onClick={onClick}>
      {label}
    </button>
  );
  const renderNudge = (n: Nudge) => {
    const actions: React.ReactNode[] =
      n === 'stuck'
        ? [
            voice.supported &&
              chip(t('smartForms.chat.actions.readIt'), () => {
                dismiss();
                voice.speak(spokenFor(live));
              }, true),
            chip(t('smartForms.chat.actions.skipThis'), () => {
              dismiss();
              onSkip();
            }),
          ]
        : n === 'confused'
          ? [
              voice.supported &&
                chip(t('smartForms.chat.actions.readForMe'), () => {
                  turnOnAutoRead();
                  dismiss();
                }, true),
              chip(t('smartForms.chat.actions.continue'), dismiss, !voice.supported),
            ]
          : n === 'offerVoice'
            ? [
                chip(t('smartForms.chat.actions.yesRead'), () => {
                  turnOnAutoRead();
                  dismiss();
                }, true),
                chip(t('smartForms.chat.actions.notNow'), dismiss),
              ]
            : [
                chip(t('smartForms.chat.actions.pause'), () => {
                  voice.stop();
                  dismiss();
                  setResting(true);
                }, true),
                chip(t('smartForms.chat.actions.keepGoing'), () => {
                  signals.current.answeredSinceRest = 0;
                  dismiss();
                }),
              ];
    return (
      <>
        <GuideBubble mood={n === 'rest' ? 'happy' : 'idle'} showAvatar={n !== 'stuck'}>
          {n === 'stuck'
            ? t(`smartForms.chat.nudge.stuckLines.${stuckLine}`)
            : t(`smartForms.chat.nudge.${n}`, { count: signals.current.answeredSinceRest })}
        </GuideBubble>
        <Dock>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'flex-end' }}>{actions}</div>
        </Dock>
      </>
    );
  };

  const renderResting = () => (
    <>
      <GuideBubble emphasis headingRef={liveRef}>
        {t('smartForms.chat.nudge.resting', { child: personalize('{crianca}', childName, fallbackName) })}
      </GuideBubble>
      <Dock>
        {chip(t('smartForms.chat.actions.resume'), () => {
          signals.current.answeredSinceRest = 0;
          setResting(false);
          advance(cursor);
        }, true)}
      </Dock>
    </>
  );

  // Header helpers: "Pedir para alguém responder" starts with the live question when it can be sent.
  const liveShareId =
    live.kind === 'question' && delegable(live.field) && !isAnswered(answers[live.field.id]) ? live.field.id : null;
  const canAskSomeone = Boolean(helpers) && shareCandidates(null).length > 0;
  const canPause = Boolean(helpers && onLeave) && flow.stats.remainingCount > 0 && live.kind !== 'review';

  const saveLabel =
    saveStatus === 'saving'
      ? t('smartForms.wizard.saving')
      : saveStatus === 'saved'
        ? t('smartForms.wizard.saved')
        : saveStatus === 'error'
          ? t('smartForms.wizard.saveError')
          : '';

  const compactHeaderPill = (on = false): React.CSSProperties => ({
    ...pillStyle(on),
    minHeight: '36px',
    padding: '4px 12px',
    fontSize: '13px',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  });

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto' }}>
      <div
        style={{
          padding: `${spacing.xs} ${spacing.xs}`,
          backgroundColor: colors.canvas,
          display: 'grid',
          gap: '8px',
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
          <span style={{ fontSize: '14px', color: colors['ink-muted'], paddingLeft: '2px' }}>
            {t('smartForms.simple.progress', { answered, total })}
            {saveLabel && <span aria-live="polite"> · {saveLabel}</span>}
          </span>
          {(voice.supported || (helpers && (canAskSomeone || canPause))) && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'nowrap',
                gap: '6px',
                overflowX: 'auto',
                maxWidth: '100%',
                scrollbarWidth: 'none',
              }}
            >
              {voice.supported && (
                <button type="button" onClick={toggleAutoRead} aria-pressed={autoRead} style={compactHeaderPill(autoRead)}>
                  {autoRead ? <SpeakerLoudIcon aria-hidden="true" /> : <SpeakerOffIcon aria-hidden="true" />}
                  {autoRead ? t('smartForms.simple.readAloudOn') : t('smartForms.simple.readAloudOff')}
                </button>
              )}
              {helpers && canAskSomeone && (
                <button type="button" onClick={() => openShare(liveShareId)} style={compactHeaderPill()}>
                  {t('smartChat.askSomeone')}
                </button>
              )}
              {helpers && canPause && (
                <button type="button" onClick={() => setPauseOpen(true)} style={compactHeaderPill()}>
                  {t('smartChat.pause')}
                </button>
              )}
            </div>
          )}
        </div>
        <SkyVoyage
          progress={pct}
          dayPart={dayPart(now)}
          label={t('smartForms.chat.voyage', { answered, total })}
          celebrating={milestone != null}
        />
      </div>

      <div role="log" aria-label={t('smartForms.chat.transcript')} style={{ display: 'grid', gap: spacing.sm, paddingTop: spacing.sm }}>
        {hiddenCount > 0 && (
          <button type="button" onClick={() => setShowAll(true)} style={{ ...pillStyle(), justifySelf: 'center' }}>
            {t('smartForms.chat.showEarlier', { count: hiddenCount })}
          </button>
        )}
        {visibleTurns.map(renderPast)}
        {ack && !typing && <GuideBubble mood="happy">{ack}</GuideBubble>}
        {milestone != null && (
          <GuideBubble mood="happy">
            {t(`smartForms.simple.milestone${milestone}`)}
          </GuideBubble>
        )}
        {typing ? (
          <TypingDots label={t('smartForms.chat.typing')} />
        ) : resting ? (
          renderResting()
        ) : nudge && nudge !== 'stuck' ? (
          renderNudge(nudge)
        ) : (
          <>
            {sectionIntro(cursor)}
            {renderLive()}
            {nudge === 'stuck' && renderNudge('stuck')}
          </>
        )}
        <div ref={dockRef} style={{ height: '1px' }} />
      </div>

      {helpers && (
        <>
          <ShareQuestionsSheet
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            childName={childName}
            candidates={shareCandidates(shareFor)}
            initialIds={shareFor ? [shareFor] : []}
            onCreate={helpers.createPart}
          />
          {onLeave && (
            <PauseSheet
              open={pauseOpen}
              onClose={() => setPauseOpen(false)}
              formTitle={formTitle ?? ''}
              remaining={flow.stats.remainingCount}
              minutes={flow.stats.estimatedMinutes}
              onRemind={helpers.remindLater}
              onLeave={onLeave}
            />
          )}
        </>
      )}
    </div>
  );
};

/** Reply area, indented under the guide's avatar column. */
const Dock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingLeft: '48px', paddingTop: '4px' }}>{children}</div>
);

export default ConversationFlow;
