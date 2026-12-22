import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Flex } from '@radix-ui/themes';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { logApi } from '../services/api';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import OneTapLogSheet from '../components/logs/OneTapLogSheet';
import PendingCrisesCard from '../components/diario/PendingCrisesCard';
import SleepSummaryCard from '../components/diario/SleepSummaryCard';
import WeeklyPracticeCard from '../components/diario/WeeklyPracticeCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import { colors, spacing } from '../theme/tokens';
import { formatDateTime } from '../utils/date';
import { logSummary } from '../utils/logSummary';
import type { DailyLog, LogType } from '../types/logs';

/** Modos que o ?modo= da URL pode abrir direto (ex.: link da Home ou de um lembrete). */
const REDIRECT_MODES = ['relato', 'fechar', 'turno'] as const;
type RedirectMode = (typeof REDIRECT_MODES)[number];

const isRedirectMode = (value: string | null): value is RedirectMode =>
  value !== null && (REDIRECT_MODES as readonly string[]).includes(value);

const LOG_TYPES: LogType[] = ['abc', 'mood', 'sleep', 'food', 'toileting'];

/** Caminho de cada modo; `null` quando o modo ainda não tem criança escolhida. */
function modePath(mode: RedirectMode | 'logs', childId: string | null): string | null {
  if (mode === 'relato') return '/relato-do-dia';
  // Registros já abre na criança escolhida (a escolha é compartilhada entre as telas).
  if (mode === 'logs') return '/logs';
  if (!childId) return null;
  const id = encodeURIComponent(childId);
  return mode === 'fechar' ? `/children/${id}/fechar-o-dia` : `/children/${id}/turno`;
}

const CARD_MODES = ['talk', 'closeDay', 'handoff', 'logs'] as const;
type CardMode = (typeof CARD_MODES)[number];

const CARD_TARGET: Record<CardMode, RedirectMode | 'logs'> = {
  talk: 'relato',
  closeDay: 'fechar',
  handoff: 'turno',
  logs: 'logs',
};

const linkReset = { display: 'block', textDecoration: 'none', color: colors.ink, borderRadius: '24px' } as const;

export default function DiarioPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const modo = searchParams.get('modo');
  const {
    children,
    childrenLoaded,
    childrenError,
    selectedChildId,
    setSelectedChildId,
    effectiveChildId,
  } = useDomainPage();
  const [sheetOpen, setSheetOpen] = useState(false);
  const redirected = useRef(false);

  // Criança "conhecida": escolhida na lista, ou a única da conta. Com várias
  // e nenhuma escolhida, o effectiveChildId seria só o primeiro da lista — e
  // não uma escolha de quem usa a tela — então não conta.
  const childKnown = Boolean(selectedChildId) || children.length === 1;
  const linkChildId = childKnown ? effectiveChildId : null;

  // ?modo=: leva direto ao modo pedido, com replace para o botão voltar não
  // cair de novo no ?modo=. Com várias crianças e nenhuma escolhida, a
  // lista aparece primeiro e o redirecionamento acontece quando houver escolha.
  useEffect(() => {
    if (redirected.current || !isRedirectMode(modo)) return;
    if (modo === 'relato') {
      redirected.current = true;
      navigate('/relato-do-dia', { replace: true });
      return;
    }
    if (!childrenLoaded || !childKnown || !effectiveChildId) return;
    redirected.current = true;
    navigate(modePath(modo, effectiveChildId) ?? '/diario', { replace: true });
  }, [modo, childrenLoaded, childKnown, effectiveChildId, navigate]);

  const recent = useDomainResource<DailyLog[]>(
    async (token, signal) => {
      const page = await logApi.getLogs(token, { childId: effectiveChildId, limit: 3 }, signal);
      return (page.data ?? []).slice(0, 3);
    },
    [effectiveChildId],
    { enabled: Boolean(effectiveChildId), errorMessage: t('diario.recent.error') },
  );

  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('diario.title')} subtitle={t('diario.subtitle')} />;
  }

  return (
    <Box>
      <Flex direction="column" mb="5" gap="2">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('diario.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('diario.subtitle')}
        </GumroadText>
      </Flex>

      <ChildSelector
        children={children}
        selectedChildId={selectedChildId}
        onChange={setSelectedChildId}
        loading={!childrenLoaded}
      />

      <Flex direction="column" gap="2" mb="6">
        <GumroadButton
          variant="primary"
          size="lg"
          onClick={() => setSheetOpen(true)}
          style={{ width: '100%', justifyContent: 'center' }}
        >
          {t('diario.register')}
        </GumroadButton>
      </Flex>

      {linkChildId && <PendingCrisesCard childId={linkChildId} />}

      <section aria-label={t('diario.modesTitle')} style={{ marginBottom: spacing.xl }}>
        <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.md }}>
          {t('diario.modesTitle')}
        </GumroadHeading>
        <Flex direction="column" gap="3">
          {CARD_MODES.map((card) => {
            const path = modePath(CARD_TARGET[card], linkChildId);
            const title = t(`diario.modes.${card}.title`);
            const hint = t(`diario.modes.${card}.hint`);

            if (!path) {
              return (
                <GumroadCard key={card} shadow="none" padding="md" color="cream">
                  <GumroadText level="body-sm" as="p" color={colors.ink} style={{ fontWeight: 700, opacity: 0.6 }}>
                    {title}
                  </GumroadText>
                  <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.6 }}>
                    {t('diario.needChild')}
                  </GumroadText>
                </GumroadCard>
              );
            }

            return (
              <Link key={card} to={path} style={linkReset}>
                <GumroadCard shadow="sm" padding="md" color="white" style={{ minHeight: '44px' }}>
                  <GumroadText level="body-sm" as="span" color={colors.ink} style={{ display: 'block', fontWeight: 700 }}>
                    {title}
                  </GumroadText>
                  <GumroadText level="body-sm" as="span" color={colors.ink} style={{ display: 'block', opacity: 0.7 }}>
                    {hint}
                  </GumroadText>
                </GumroadCard>
              </Link>
            );
          })}
        </Flex>
      </section>

      {linkChildId && (
        <Flex direction="column" mb="6">
          <WeeklyPracticeCard childId={linkChildId} />
          <SleepSummaryCard childId={linkChildId} />
        </Flex>
      )}

      <section aria-label={t('diario.recent.title')}>
        <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.md }}>
          {t('diario.recent.title')}
        </GumroadHeading>
        {!effectiveChildId ? null : recent.error ? (
          <GumroadText level="body-sm" as="p" color={colors.ink} role="status">
            {t('diario.recent.error')}
          </GumroadText>
        ) : recent.loading && !recent.data ? null : (recent.data ?? []).length === 0 ? (
          <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
            {t('diario.recent.empty')}
          </GumroadText>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
            {(recent.data ?? []).map((log) => {
              const type = LOG_TYPES.includes(log.logType as LogType) ? (log.logType as LogType) : null;
              const summary = logSummary(log, t);
              return (
                <li key={log.id}>
                  <GumroadText level="body-sm" as="p" color={colors.ink}>
                    <strong>{type ? t(`diario.recent.types.${type}`) : log.logType}</strong>
                    {' · '}
                    <time dateTime={log.occurredAt}>{formatDateTime(log.occurredAt, i18n.language)}</time>
                  </GumroadText>
                  {[summary, log.notes].filter(Boolean).map((line, i) => (
                    <GumroadText key={i} level="body-sm" as="p" color={i === 0 ? colors.ink : colors['ink-muted']} className="line-clamp-2">
                      {line}
                    </GumroadText>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <OneTapLogSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        childrenList={children}
        preferredChildId={selectedChildId || undefined}
        onMore={(childId) => {
          setSheetOpen(false);
          navigate(`/logs?new=${encodeURIComponent(childId)}`);
        }}
        onChanged={() => recent.reload()}
      />
    </Box>
  );
}
