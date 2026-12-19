import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { ArrowLeftIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../context/AuthContext';
import { childApi, logApi } from '../services/api';
import { useOutbox } from '../hooks/useOfflineLogQueue';
import { LOG_KIND } from '../services/offlineLogQueue';
import { markDayClosed, todayAt } from '../services/closeDay';
import type { CreateLogPayload, MoodData, SleepData } from '../types/logs';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import DictateButton from '../components/design-system/DictateButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import TideScale from '../components/smart-forms/conversation/TideScale';
import { MOOD_EMOJI } from '../utils/logSummary';
import { colors, radii, spacing } from '../theme/tokens';

type Step = 1 | 2 | 3;
type Screen = Step | 'done';
type SavedLog = 'sleep' | 'mood';

const BEDTIMES = ['19:30', '20:00', '20:30', '21:00', '21:30', '22:00'];
const NOTE_MAX = 200;
const MOOD_LEVELS = ([1, 2, 3, 4, 5] as const).map((value) => ({ value, emoji: MOOD_EMOJI[value] }));

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

const chipStyle = (selected: boolean): CSSProperties => ({
  minHeight: 44,
  minWidth: 44,
  padding: '10px 16px',
  borderRadius: radii.pill,
  border: `1px solid ${colors['border-subtle']}`,
  background: selected ? colors['brand-lavender'] : colors.surface,
  color: selected ? colors['ink-on-brand'] : colors.ink,
  fontSize: 16,
  fontFamily: 'inherit',
  cursor: 'pointer',
});

/** /children/:childId/fechar-o-dia: três telas para fechar o dia sem três formulários. */
export default function CloseDayPage() {
  const { t } = useTranslation();
  const { childId } = useParams<{ childId: string }>();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const { submit } = useOutbox();

  const [childName, setChildName] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [screen, setScreen] = useState<Screen>(1);
  const [sleepTime, setSleepTime] = useState<string | null>(null);
  const [sleepSkipped, setSleepSkipped] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const [otherTime, setOtherTime] = useState('21:00');
  const [level, setLevel] = useState<MoodData['level'] | null>(null);
  const [good, setGood] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [queued, setQueued] = useState(false);
  // Logs já criados nesta tentativa: um retry não duplica o sono que já foi guardado.
  const savedRef = useRef(new Set<SavedLog>());

  const loadChild = async () => {
    if (!childId) return;
    setLoading(true);
    setLoadError(false);
    try {
      const child = await childApi.get(childId, await getTokenRef.current());
      setChildName(firstName(child.name));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadChild();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childId]);

  if (!childId) return null;

  const step: Step | null = screen === 'done' ? null : screen;

  const finish = async (note: string) => {
    if (saving || level === null) return;
    setSaving(true);
    setSaveError(false);
    const now = new Date();
    const send = async (payload: CreateLogPayload, which: SavedLog) => {
      const outcome = await submit(LOG_KIND, payload, (token) => logApi.createLog(token, payload));
      if (outcome.queued) setQueued(true);
      savedRef.current.add(which);
    };
    try {
      if (sleepTime && !savedRef.current.has('sleep')) {
        const sleep: SleepData = { bedtime: sleepTime };
        await send({ childId, logType: 'sleep', occurredAt: todayAt(sleepTime, now).toISOString(), data: sleep, notes: null }, 'sleep');
      }
      if (!savedRef.current.has('mood')) {
        const mood: MoodData = { level };
        await send({ childId, logType: 'mood', occurredAt: now.toISOString(), data: mood, notes: note.trim() || null }, 'mood');
      }
      markDayClosed(childId, now);
      setScreen('done');
    } catch {
      // Calmo: o que foi escolhido continua na tela e o retry reaproveita o que já foi guardado.
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const pickBedtime = (time: string) => {
    setSleepTime(time);
    setSleepSkipped(false);
    setShowOther(false);
    setScreen(2);
  };

  const skipSleep = () => {
    setSleepTime(null);
    setSleepSkipped(true);
    setShowOther(false);
    setScreen(2);
  };

  const shownSleepChoice = sleepSkipped ? 'awake' : sleepTime;

  if (loading) {
    return (
      <Flex justify="center" py="6">
        <LoadingSpinner />
      </Flex>
    );
  }

  if (loadError) {
    return (
      <Box style={{ maxWidth: 560, margin: '0 auto', padding: `${spacing.md} 0` }}>
        <GumroadCard color="white" shadow="none" padding="md" style={{ borderRadius: radii.xl }}>
          <p role="alert" style={{ margin: 0, color: colors.ink }}>{t('closeday.error.load')}</p>
          <GumroadButton type="button" variant="secondary" size="md" onClick={() => void loadChild()} style={{ marginTop: spacing.sm }}>
            {t('closeday.error.loadRetry')}
          </GumroadButton>
        </GumroadCard>
      </Box>
    );
  }

  return (
    <Box style={{ maxWidth: 560, margin: '0 auto', padding: `${spacing.md} 0` }}>
      {screen === 'done' ? null : (
        <Flex justify="between" align="center">
          {step === 1 ? (
            <Link
              to={`/children/${encodeURIComponent(childId)}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, color: colors['ink-muted'], textDecoration: 'none' }}
            >
              <ArrowLeftIcon aria-hidden="true" /> {t('closeday.back')}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setScreen((screen - 1) as Step)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, padding: 0, background: 'none', border: 'none', color: colors['ink-muted'], fontFamily: 'inherit', fontSize: 16, cursor: 'pointer' }}
            >
              <ArrowLeftIcon aria-hidden="true" /> {t('closeday.back')}
            </button>
          )}
          <div role="img" aria-label={t('closeday.progress', { current: step, total: 3 })} style={{ display: 'flex', gap: 8 }}>
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                aria-hidden="true"
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: n === step ? colors.ink : colors['border-subtle'],
                }}
              />
            ))}
          </div>
        </Flex>
      )}

      {step === 1 && (
        <section style={{ marginTop: spacing.lg }}>
          <GumroadHeading level="display-sm" as="h1" style={{ margin: `0 0 ${spacing.lg}` }}>
            {t('closeday.sleep.title', { name: childName })}
          </GumroadHeading>
          <Flex gap="2" wrap="wrap" role="group" aria-label={t('closeday.sleep.title', { name: childName })}>
            {BEDTIMES.map((time) => (
              <button
                key={time}
                type="button"
                aria-pressed={shownSleepChoice === time}
                style={chipStyle(shownSleepChoice === time)}
                onClick={() => pickBedtime(time)}
              >
                {time}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={showOther}
              style={chipStyle(showOther)}
              onClick={() => setShowOther((v) => !v)}
            >
              {t('closeday.sleep.other')}
            </button>
          </Flex>
          {showOther && (
            <Flex gap="2" align="end" mt="4" wrap="wrap">
              <label style={{ display: 'grid', gap: 4, color: colors.ink, fontWeight: 600 }}>
                {t('closeday.sleep.otherLabel')}
                <input
                  type="time"
                  value={otherTime}
                  onChange={(e) => setOtherTime(e.target.value)}
                  style={{ minHeight: 44, padding: '8px 12px', fontSize: 16, borderRadius: radii.md, border: `1px solid ${colors['border-subtle']}`, background: colors.surface }}
                />
              </label>
              <GumroadButton type="button" variant="secondary" size="md" disabled={!otherTime} onClick={() => pickBedtime(otherTime)}>
                {t('closeday.sleep.otherConfirm')}
              </GumroadButton>
            </Flex>
          )}
          <GumroadButton type="button" variant="ghost" size="lg" onClick={skipSleep} style={{ marginTop: spacing.lg }}>
            {t('closeday.sleep.awake')}
          </GumroadButton>
        </section>
      )}

      {step === 2 && (
        <section style={{ marginTop: spacing.lg }}>
          <GumroadHeading level="display-sm" as="h1" style={{ margin: `0 0 ${spacing.lg}` }}>
            {t('closeday.mood.title')}
          </GumroadHeading>
          <TideScale
            options={MOOD_LEVELS.map(({ value, emoji }) => ({
              value: String(value),
              label: `${emoji} ${t(`p2Logs.mood.l${value}`)}`,
              level: value,
            }))}
            value={level ? String(level) : null}
            questionLabel={t('closeday.mood.title')}
            hint={t('sky.hint')}
            waves="calming"
            reselectable
            onAnswer={(v) => {
              setLevel(Number(v) as MoodData['level']);
              setScreen(3);
            }}
          />
        </section>
      )}

      {step === 3 && (
        <section style={{ marginTop: spacing.lg }}>
          <GumroadHeading level="display-sm" as="h1" style={{ margin: `0 0 ${spacing.lg}` }}>
            {t('closeday.good.title')}
          </GumroadHeading>
          <label htmlFor="closeday-good" style={{ display: 'block', marginBottom: spacing.xs, color: colors.ink, fontWeight: 600 }}>
            {t('closeday.good.label')}
          </label>
          <textarea
            id="closeday-good"
            value={good}
            maxLength={NOTE_MAX}
            rows={3}
            placeholder={t('closeday.good.placeholder')}
            onChange={(e) => setGood(e.target.value)}
            style={{ width: '100%', minHeight: 88, padding: '10px 12px', borderRadius: radii.md, border: `1px solid ${colors['border-subtle']}`, background: colors.surface, color: colors.ink, fontSize: 16, fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' }}
          />
          <DictateButton onText={(text) => setGood((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, 200))} fieldLabel={t('closeday.good.label')} />
          {saveError && (
            <p role="alert" style={{ margin: `${spacing.sm} 0 0`, color: colors.ink }}>{t('closeday.error.save')}</p>
          )}
          <Flex direction="column" gap="2" mt="4">
            <GumroadButton type="button" variant="primary" size="lg" loading={saving} disabled={saving} onClick={() => void finish(good)}>
              {saving ? t('closeday.good.saving') : saveError ? t('closeday.error.retry') : t('closeday.good.finish')}
            </GumroadButton>
            {!saving && (
              <GumroadButton type="button" variant="ghost" size="md" onClick={() => { setGood(''); void finish(''); }}>
                {t('closeday.good.skip')}
              </GumroadButton>
            )}
          </Flex>
        </section>
      )}

      {screen === 'done' && (
        <section style={{ marginTop: spacing.xl, textAlign: 'center' }}>
          <GumroadHeading level="display-sm" as="h1" style={{ margin: `0 0 ${spacing.md}` }}>
            {t('closeday.done.title')}
          </GumroadHeading>
          {queued && (
            <GumroadText level="body-md" as="p" color={colors['ink-muted']} style={{ margin: `0 0 ${spacing.lg}` }}>
              {t('closeday.done.queued')}
            </GumroadText>
          )}
          <GumroadButton type="button" variant="primary" size="lg" onClick={() => navigate('/dashboard')}>
            {t('closeday.done.home')}
          </GumroadButton>
        </section>
      )}
    </Box>
  );
}
