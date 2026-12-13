import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { colors, radii, typography } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import SensoryProcessingSection from './SensoryProcessingSection';
import type { FormData, FrequencyResponse } from './types';
import type { InstrumentSection } from '../../instruments/types';
import { getInstrument } from '../../instruments';

export type AnswerMode = 'list' | 'one';
export const ANSWER_MODE_KEY = 'vela.sensoryProfile.answerMode';
const AUTO_ADVANCE_MS = 350;

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.reducedMotion === 'true');

export function readAnswerMode(): AnswerMode {
  try {
    const saved = window.localStorage.getItem(ANSWER_MODE_KEY);
    if (saved === 'list' || saved === 'one') return saved;
  } catch {
    /* storage unavailable */
  }
  return typeof window !== 'undefined' && window.innerWidth < 640 ? 'one' : 'list';
}

const frequencyOptionKeys = [
  ['não se aplica', 'notApplicable'],
  ['quase nunca', 'almostNever'],
  ['ocasionalmente', 'occasionally'],
  ['metade do tempo', 'halfTheTime'],
  ['frequentemente', 'frequently'],
  ['quase sempre', 'almostAlways'],
] as const;

interface FlatQuestion {
  sectionKey: string;
  sectionTitle: string;
  itemId: number;
  description: string;
  response: FrequencyResponse | null;
  allowedValues?: string[];
}

interface Props {
  formData: FormData;
  sections?: InstrumentSection[];
  updateItemResponse: (section: string, itemId: number, response: FrequencyResponse) => void;
  updateFormData: (path: string, value: unknown) => void;
  disabled?: boolean;
}

/** Uma pergunta por vez: escreve no mesmo estado (updateItemResponse) que a lista. */
export const OneQuestionFlow: React.FC<Omit<Props, 'updateFormData' | 'disabled'>> = ({
  formData,
  sections,
  updateItemResponse,
}) => {
  const { t } = useTranslation();
  const instrument = getInstrument(formData.instrumentId);
  const sectionDefs = sections ?? instrument.sections;

  const questions = useMemo<FlatQuestion[]>(
    () =>
      sectionDefs.flatMap((s) =>
        (formData.sections?.[s.key]?.items ?? []).map((item) => ({
          sectionKey: s.key,
          sectionTitle: s.title,
          itemId: item.id,
          description: item.description,
          response: item.response,
          allowedValues: s.allowedValues,
        })),
      ),
    [sectionDefs, formData.sections],
  );

  const firstUnanswered = questions.findIndex((q) => !q.response);
  const [index, setIndex] = useState(() => Math.max(0, firstUnanswered));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = questions.length;
  const current = questions[Math.min(index, total - 1)];

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const options = useMemo(() => {
    const raw = instrument.scale?.options?.length
      ? instrument.scale.options.map((o) => ({ value: o.value, label: o.label }))
      : frequencyOptionKeys.map(([value, key]) => ({ value, label: t(`assessmentForm.frequency.${key}`) }));
    const allowed = current?.allowedValues;
    return allowed && allowed.length > 0 ? raw.filter((o) => allowed.includes(o.value)) : raw;
  }, [instrument.scale, current?.allowedValues, t]);

  const go = useCallback(
    (next: number) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      setIndex(Math.max(0, Math.min(total - 1, next)));
    },
    [total],
  );

  const answer = useCallback(
    (value: string) => {
      if (!current) return;
      updateItemResponse(current.sectionKey, current.itemId, value as FrequencyResponse);
      if (index >= total - 1) return;
      if (reducedMotion()) return;
      if (timer.current) clearTimeout(timer.current);
      const target = index + 1;
      timer.current = setTimeout(() => {
        timer.current = null;
        setIndex(target);
      }, AUTO_ADVANCE_MS);
    },
    [current, index, total, updateItemResponse],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') return;
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= options.length) {
      e.preventDefault();
      answer(options[n - 1].value);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      go(index + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      go(index - 1);
    }
  };

  if (!current) return null;
  const sectionQuestions = questions.filter((q) => q.sectionKey === current.sectionKey);
  const posInSection = sectionQuestions.findIndex((q) => q.itemId === current.itemId) + 1;

  return (
    <Box
      tabIndex={0}
      onKeyDown={onKeyDown}
      data-testid="one-question-flow"
      style={{ outline: 'none' }}
      aria-label={t('assessmentForm.oneQuestion.oneMode')}
    >
      <Flex justify="between" align="center" wrap="wrap" gap="2" mb="2">
        <span style={{ fontFamily: typography['title-sm'].font, fontWeight: 600 }} aria-live="polite">
          {t('assessmentForm.oneQuestion.progress', {
            section: current.sectionTitle,
            n: posInSection,
            total: sectionQuestions.length,
          })}
        </span>
        <span style={{ fontSize: '14px', opacity: 0.75 }}>
          {index + 1} / {total}
        </span>
      </Flex>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={questions.filter((q) => q.response).length}
        style={{ height: 6, background: colors['surface-cream'], borderRadius: radii.md, marginBottom: 16 }}
      >
        <div
          style={{
            height: '100%',
            width: `${(questions.filter((q) => q.response).length / Math.max(1, total)) * 100}%`,
            background: colors.ink,
            borderRadius: radii.md,
          }}
        />
      </div>

      <p
        style={{
          fontFamily: typography['body-md'].font,
          fontSize: '20px',
          lineHeight: 1.5,
          color: colors.ink,
          margin: '0 0 16px',
        }}
      >
        {current.description}
      </p>

      <div role="radiogroup" aria-label={t('assessmentForm.oneQuestion.answersLabel')} style={{ display: 'grid', gap: 10 }}>
        {options.map((o, i) => {
          const selected = current.response === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => answer(o.value)}
              style={{
                minHeight: 56,
                padding: '12px 16px',
                textAlign: 'left',
                fontSize: '18px',
                fontFamily: typography['body-md'].font,
                border: `2px solid ${colors.ink}`,
                borderRadius: radii.md,
                background: selected ? colors.ink : colors.canvas,
                color: selected ? colors.canvas : colors.ink,
                cursor: 'pointer',
              }}
            >
              <span aria-hidden="true" style={{ opacity: 0.6, marginRight: 12 }}>{i + 1}</span>
              {o.label}
            </button>
          );
        })}
      </div>

      <Flex gap="2" mt="4" wrap="wrap" justify="between">
        <GumroadButton variant="secondary" size="md" type="button" onClick={() => go(index - 1)} disabled={index === 0}>
          {t('assessmentForm.oneQuestion.back')}
        </GumroadButton>
        <Flex gap="2" wrap="wrap">
          {firstUnanswered >= 0 && firstUnanswered !== index && (
            <GumroadButton variant="secondary" size="md" type="button" onClick={() => go(firstUnanswered)}>
              {t('assessmentForm.oneQuestion.firstUnanswered')}
            </GumroadButton>
          )}
          <GumroadButton variant="secondary" size="md" type="button" onClick={() => go(index + 1)} disabled={index >= total - 1}>
            {current.response ? t('assessmentForm.oneQuestion.next') : t('assessmentForm.oneQuestion.skip')}
          </GumroadButton>
        </Flex>
      </Flex>
      {firstUnanswered < 0 && (
        <p style={{ marginTop: 12 }} role="status">{t('assessmentForm.oneQuestion.allAnswered')}</p>
      )}
      <p style={{ fontSize: '13px', opacity: 0.7, marginTop: 12 }}>
        {t('assessmentForm.oneQuestion.keyboardHint', { max: options.length })}
      </p>
    </Box>
  );
};

/** Alterna entre a lista completa e uma pergunta por vez; lembra a escolha. */
const SensoryAnswerModes: React.FC<Props> = memo((props) => {
  const { t } = useTranslation();
  const [mode, setMode] = useState<AnswerMode>(readAnswerMode);
  const choose = (m: AnswerMode) => {
    setMode(m);
    try {
      window.localStorage.setItem(ANSWER_MODE_KEY, m);
    } catch {
      /* ignore */
    }
  };

  if (props.disabled) return <SensoryProcessingSection {...props} />;

  return (
    <>
      <div role="group" aria-label={t('assessmentForm.oneQuestion.modeLabel')} style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {(['one', 'list'] as const).map((m) => (
          <GumroadButton
            key={m}
            type="button"
            size="md"
            variant={mode === m ? 'primary' : 'secondary'}
            aria-pressed={mode === m}
            onClick={() => choose(m)}
          >
            {t(m === 'one' ? 'assessmentForm.oneQuestion.oneMode' : 'assessmentForm.oneQuestion.listMode')}
          </GumroadButton>
        ))}
      </div>
      {mode === 'one' ? <OneQuestionFlow {...props} /> : <SensoryProcessingSection {...props} />}
    </>
  );
});

SensoryAnswerModes.displayName = 'SensoryAnswerModes';
export default SensoryAnswerModes;
