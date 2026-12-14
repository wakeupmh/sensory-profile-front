import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import CalmHelpSheet from '../components/calm/CalmHelpSheet';
import { buildOneTapPayload } from '../components/logs/OneTapLogSheet';
import { useAuthContext } from '../context/AuthContext';
import { useOutbox } from '../hooks/useOfflineLogQueue';
import { LOG_KIND } from '../services/offlineLogQueue';
import { childApi, logApi, type ChildData } from '../services/api';
import type { CreateLogPayload } from '../types/logs';
import { announceHardDay } from '../utils/hardDay';
import { colors, spacing } from '../theme/tokens';
import { durationNote, formatTimer, minutesSince, splitLines } from '../components/papeis/crise';

interface Ending {
  endedAt: number;
  minutes: number;
  payload: CreateLogPayload;
}

/**
 * Tela para usar durante a crise: poucos elementos, texto grande, sem animação e sem som.
 * "Acabou" anota o registro com a duração; se falhar, a duração fica guardada para tentar de novo.
 */
export default function CrisePage() {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const { submit } = useOutbox();
  const [searchParams] = useSearchParams();

  const [children, setChildren] = useState<ChildData[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [pickedId, setPickedId] = useState(() => searchParams.get('child') ?? '');
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await childApi.list(await getTokenRef.current());
        if (!cancelled) setChildren(list);
      } catch {
        if (!cancelled) setLoadError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Cronômetro: para quando a crise é anotada. Sem animação; só o número muda.
  useEffect(() => {
    if (ending) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [ending]);

  const child = children
    ? children.find((c) => c.id === pickedId) ?? (children.length === 1 ? children[0] : null)
    : null;
  const elapsedMs = (ending ? ending.endedAt : now) - startedAt;
  const elapsedMinutes = Math.floor(elapsedMs / 60_000);

  const save = async (pending: Ending) => {
    setSaveState('saving');
    try {
      const outcome = await submit(LOG_KIND, pending.payload, (token) => logApi.createLog(token, pending.payload));
      setSaveState('saved');
      const logId = outcome.queued ? undefined : outcome.result.id;
      announceHardDay({ logId, childId: pending.payload.childId });
    } catch {
      setSaveState('error');
    }
  };

  const finish = () => {
    if (!child || ending) return;
    const endedAt = Date.now();
    const payload = buildOneTapPayload(
      'crisis',
      child.id,
      { crisis: t('oneTapLog.crisisBehavior'), notInformed: t('oneTapLog.notInformed') },
      undefined,
      new Date(startedAt),
    );
    const minutes = minutesSince(startedAt, endedAt);
    payload.notes = durationNote(t, minutes);
    const pending: Ending = { endedAt, minutes, payload };
    setEnding(pending);
    void save(pending);
  };

  const retry = () => {
    if (ending) void save(ending);
  };

  const lines = splitLines(child?.calmingStrategies);
  const triggers = splitLines(child?.sensoryTriggers);

  return (
    <Box style={{ maxWidth: 640, margin: '0 auto' }}>
      <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
        {t('papeis.crise.title')}
      </GumroadHeading>
      <GumroadText level="body-md" as="p" color={colors.ink} style={{ marginBottom: spacing.lg }}>
        {t('papeis.crise.intro')}
      </GumroadText>

      {loadError && (
        <GumroadText level="body-md" as="p" color={colors.ink}>{t('papeis.crise.loadError')}</GumroadText>
      )}

      {children !== null && children.length === 0 && (
        <Flex direction="column" gap="3" align="start">
          <GumroadText level="body-md" as="p" color={colors.ink}>{t('papeis.crise.noChildren')}</GumroadText>
          <GumroadButton variant="secondary" size="lg" asChild>
            <Link to="/children" style={{ textDecoration: 'none' }}>{t('papeis.crise.addChild')}</Link>
          </GumroadButton>
        </Flex>
      )}

      {children !== null && children.length > 1 && !child && (
        <section aria-labelledby="crise-pick-title" style={{ marginBottom: spacing.lg }}>
          <h2 id="crise-pick-title" style={{ fontSize: 20, fontWeight: 700, margin: '0 0 12px' }}>
            {t('papeis.crise.pickChild')}
          </h2>
          <Flex direction="column" gap="2">
            {children.map((c) => (
              <GumroadButton key={c.id} variant="secondary" size="lg" onClick={() => setPickedId(c.id)}>
                {c.name}
              </GumroadButton>
            ))}
          </Flex>
        </section>
      )}

      {child && (
        <>
          <section aria-labelledby="crise-calm-title" style={{ marginBottom: spacing.lg }}>
            <h2 id="crise-calm-title" style={{ fontSize: 18, fontWeight: 700, margin: '0 0 8px' }}>
              {t('papeis.crise.strategiesTitle')}
            </h2>
            {lines.length > 0 ? (
              <ul style={{ fontSize: 24, lineHeight: 1.4, margin: 0, paddingLeft: 22 }}>
                {lines.map((line) => <li key={line} style={{ marginBottom: 6 }}>{line}</li>)}
              </ul>
            ) : (
              <Flex direction="column" gap="2" align="start">
                <GumroadText level="body-md" as="p" color={colors.ink}>{t('papeis.crise.emptyStrategies')}</GumroadText>
                <GumroadButton variant="secondary" size="md" asChild>
                  <Link to={`/children/${encodeURIComponent(child.id)}`} style={{ textDecoration: 'none' }}>
                    {t('papeis.crise.profileLink')}
                  </Link>
                </GumroadButton>
              </Flex>
            )}
            {triggers.length > 0 && (
              <>
                <h3 style={{ fontSize: 15, fontWeight: 600, margin: '16px 0 4px' }}>{t('papeis.crise.triggersTitle')}</h3>
                <ul style={{ fontSize: 15, lineHeight: 1.4, margin: 0, paddingLeft: 20, opacity: 0.8 }}>
                  {triggers.map((line) => <li key={line}>{line}</li>)}
                </ul>
              </>
            )}
          </section>

          <section aria-label={t('papeis.crise.timerLabel')} style={{ marginBottom: spacing.lg }}>
            <p style={{ margin: 0, fontSize: 16 }}>{t('papeis.crise.timerLabel')}</p>
            <p style={{ margin: 0, fontSize: 56, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {formatTimer(elapsedMs)}
            </p>
            {/* Anúncio discreto, no máximo um por minuto. O cronômetro em si não é região viva. */}
            <p className="sr-only" role="status" aria-live="polite">
              {elapsedMinutes >= 1 ? t('papeis.crise.announce', { count: elapsedMinutes }) : ''}
            </p>
          </section>

          {saveState !== 'saved' && (
            <Flex direction="column" gap="3">
              <GumroadButton
                variant="primary"
                size="lg"
                onClick={finish}
                disabled={!!ending}
                loading={saveState === 'saving'}
              >
                {saveState === 'saving' ? t('papeis.crise.saving') : t('papeis.crise.done')}
              </GumroadButton>
              <GumroadButton variant="secondary" size="lg" onClick={() => setHelpOpen(true)}>
                {t('papeis.crise.askHelp')}
              </GumroadButton>
            </Flex>
          )}

          {saveState === 'error' && ending && (
            <Flex direction="column" gap="2" mt="4">
              <GumroadText level="body-md" as="p" color={colors.ink} role="alert">{t('papeis.crise.saveError')}</GumroadText>
              <GumroadText level="body-sm" as="p" color={colors.ink}>{durationNote(t, ending.minutes)}</GumroadText>
              <GumroadButton variant="primary" size="lg" onClick={retry}>{t('papeis.crise.retry')}</GumroadButton>
            </Flex>
          )}

          {saveState === 'saved' && (
            <Flex direction="column" gap="3" mt="4" role="status">
              <GumroadText level="body-md" as="p" color={colors.ink}>{t('papeis.crise.saved')}</GumroadText>
              {ending && <GumroadText level="body-sm" as="p" color={colors.ink}>{durationNote(t, ending.minutes)}</GumroadText>}
              <GumroadButton variant="secondary" size="lg" asChild>
                <Link to="/logs" style={{ textDecoration: 'none' }}>{t('papeis.crise.logsLink')}</Link>
              </GumroadButton>
              <GumroadButton variant="secondary" size="lg" asChild>
                <Link to="/dashboard" style={{ textDecoration: 'none' }}>{t('papeis.crise.backHome')}</Link>
              </GumroadButton>
            </Flex>
          )}

          <CalmHelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} childId={child.id} />
        </>
      )}
    </Box>
  );
}
