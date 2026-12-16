import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { colors, spacing } from '../../theme/tokens';
import {
  loadPracticeState,
  practiceForWeek,
  savePracticeState,
  type PracticeState,
  type TryKind,
} from './practice';

interface WeeklyPracticeCardProps {
  childId: string;
}

const TRY_BUTTONS: { kind: TryKind; key: string }[] = [
  { kind: 'worked', key: 'diarioExtras.practice.worked' },
  { kind: 'some', key: 'diarioExtras.practice.some' },
  { kind: 'notYet', key: 'diarioExtras.practice.notYet' },
];

export default function WeeklyPracticeCard({ childId }: WeeklyPracticeCardProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<PracticeState>(() => loadPracticeState(childId));
  const [status, setStatus] = useState('');

  // Outra criança: carrega o estado dela e limpa a linha de status da anterior.
  useEffect(() => {
    setState(loadPracticeState(childId));
    setStatus('');
  }, [childId]);

  const practiceId = practiceForWeek(state.week, state.offset);
  const total = state.tries.worked + state.tries.some + state.tries.notYet;

  function recordTry(kind: TryKind) {
    const next: PracticeState = {
      ...state,
      tries: { ...state.tries, [kind]: state.tries[kind] + 1 },
    };
    setState(next);
    savePracticeState(childId, next);
    setStatus(t('diarioExtras.practice.tried', { count: total + 1 }));
  }

  function swapPractice() {
    const next: PracticeState = {
      week: state.week,
      offset: state.offset + 1,
      tries: { worked: 0, some: 0, notYet: 0 },
    };
    setState(next);
    savePracticeState(childId, next);
    setStatus(t('diarioExtras.practice.swapped'));
  }

  return (
    <GumroadCard shadow="sm" padding="md" color="white">
      <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.sm }}>
        {t('diarioExtras.practice.title')}
      </GumroadHeading>

      <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ fontWeight: 700 }}>
        {t(`diarioExtras.practice.items.${practiceId}.moment`)}
      </GumroadText>
      <GumroadHeading level="title-sm" as="h3" style={{ margin: `4px 0 ${spacing.sm}` }}>
        {t(`diarioExtras.practice.items.${practiceId}.title`)}
      </GumroadHeading>
      <GumroadText level="body-sm" as="p" color={colors.ink} style={{ marginBottom: spacing.sm }}>
        {t(`diarioExtras.practice.items.${practiceId}.how`)}
      </GumroadText>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm }}>
        {TRY_BUTTONS.map(({ kind, key }) => (
          <GumroadButton key={kind} variant="secondary" size="md" onClick={() => recordTry(kind)}>
            {t(key)}
          </GumroadButton>
        ))}
      </div>

      <div aria-live="polite">
        {status && (
          <GumroadText level="body-sm" as="p" color={colors.ink} style={{ marginBottom: spacing.sm }}>
            {status}
          </GumroadText>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ flex: '1 1 220px' }}>
          {t('diarioExtras.practice.footnote')}
        </GumroadText>
        {/* A text action, aligned with the text above it, like the sleep card's link. */}
        <button
          type="button"
          onClick={swapPractice}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            minHeight: '44px',
            padding: 0,
            border: 'none',
            background: 'none',
            color: colors.ink,
            font: 'inherit',
            fontWeight: 700,
            textDecoration: 'underline',
            cursor: 'pointer',
          }}
        >
          {t('diarioExtras.practice.swap')}
        </button>
      </div>
    </GumroadCard>
  );
}
