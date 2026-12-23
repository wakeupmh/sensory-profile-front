import { useState, useEffect, useRef, useMemo } from 'react';
import { announceHardDay } from '../utils/hardDay';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Box, Flex } from '@radix-ui/themes';
import { UpdateIcon } from '@radix-ui/react-icons';
import { logApi } from '../services/api';
import { LOG_TYPES } from '../types/logs';
import type { CreateLogPayload, DailyLog, LogType } from '../types/logs';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { useOfflineLogQueue } from '../hooks/useOfflineLogQueue';
import { isNetworkError, LOG_KIND, type QueuedLog } from '../services/offlineLogQueue';
import { todayLocal } from '../utils/date';
import { dayLabel, groupByDay } from '../utils/logDays';
import { logSummary } from '../utils/logSummary';
import { useToast } from '../context/ToastContext';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { FilterPill } from '../components/domain/FilterPill';
import { ErrorState } from '../components/domain/ErrorState';
import { borders, colors, spacing } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import QuietTag from '../components/domain/QuietTag';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import QuickLogSheet from '../components/logs/QuickLogSheet';
import OneTapLogSheet from '../components/logs/OneTapLogSheet';
import { LogsListSkeleton } from '../components/skeletons/PageSkeletons';
import HorizonGlyph from '../components/domain/HorizonGlyph';
import SectionHint from '../components/hints/SectionHint';

type BadgeColor = 'salmon' | 'yellow' | 'lavender' | 'mint' | 'cyan';

const LOG_TYPE_COLORS: Record<LogType, BadgeColor> = {
  abc: 'salmon',
  mood: 'yellow',
  sleep: 'lavender',
  food: 'mint',
  toileting: 'cyan',
};

type FilterType = 'all' | LogType;

// Derivado da tabela canônica: um tipo novo em LOG_TYPES aparece no filtro
// sozinho, em vez de compilar limpo e sumir da tela.
const FILTER_VALUES: FilterType[] = ['all', ...LOG_TYPES];

export default function LogsPage() {
  const { t, i18n } = useTranslation();
  const { children, childrenLoaded, childrenError, reloadChildren, selectedChildId, setSelectedChildId, effectiveChildId, getTokenRef } = useDomainPage();
  const toast = useToast();
  const childNames = useMemo(() => new Map(children.map((c) => [c.id, c.name])), [children]);
  const { entries: outboxEntries, queuedCount, syncing, flush, enqueue, retry, discard } = useOfflineLogQueue({
    onRejected: (count) => toast.error(t('p1Logs.offlineRejected', { count })),
  });

  const [filter, setFilter] = useState<FilterType>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [oneTapOpen, setOneTapOpen] = useState(false);
  // Criança do formulário completo: a do filtro, ou a escolhida no registro rápido ("Outro").
  const [sheetChildId, setSheetChildId] = useState<string | null>(null);
  // Registro sendo completado via "Adicionar detalhes" (?edit=<id>).
  const [editLog, setEditLog] = useState<DailyLog | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get('edit');

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    void (async () => {
      try {
        const log = await logApi.getLog(await getTokenRef.current(), editId);
        if (cancelled) return;
        setEditLog(log);
        setSheetChildId(log.childId);
        setSheetOpen(true);
      } catch {
        if (!cancelled) toast.error(t('oneTapLog.editLoadError'));
      } finally {
        if (!cancelled) {
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.delete('edit');
            return next;
          }, { replace: true });
        }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  // ?quick=1 | ?quick=mood: atalho da tela inicial do celular abre o registro rápido.
  const quick = searchParams.get('quick');
  const [oneTapMood, setOneTapMood] = useState(false);
  useEffect(() => {
    if (!quick) return;
    setOneTapMood(quick === 'mood');
    setOneTapOpen(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('quick');
      return next;
    }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quick]);

  // ?new=<childId>: o "Outro" do registro rápido da Home abre o formulário completo.
  const newFor = searchParams.get('new');
  useEffect(() => {
    if (!newFor) return;
    setSheetChildId(newFor);
    setSheetOpen(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('new');
      return next;
    }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newFor]);

  const closeSheet = () => {
    setSheetOpen(false);
    setEditLog(null);
    setSheetChildId(null);
  };

  const { data, loading, error, reload: fetchLogs, setData } = useDomainResource(
    async (token) => {
      const params = {
        ...(selectedChildId ? { childId: selectedChildId } : {}),
        ...(filter !== 'all' ? { logType: filter } : {}),
      };
      const result = await logApi.getLogs(token, params);
      return result.data;
    },
    [selectedChildId, filter],
    { errorMessage: t('p1Logs.errLoad') },
  );

  const logs = data ?? [];
  // O nome só ajuda quando a lista mistura crianças.
  const whose = (childId: string) => (!selectedChildId && children.length > 1 ? childNames.get(childId) : undefined);
  const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });
  // Registros ainda na caixa de saída: aparecem já, marcados como pendentes.
  const queuedLogs = (outboxEntries.filter((e) => (e.kind ?? LOG_KIND) === LOG_KIND) as QueuedLog[]).filter(
    (e) =>
      (!selectedChildId || e.payload.childId === selectedChildId)
      && (filter === 'all' || e.payload.logType === filter),
  );
  // Atualização otimista de um registro já na tela, sem rebuscar a lista.
  const setLogs = (update: (previous: DailyLog[]) => DailyLog[]) =>
    setData((previous) => update(previous ?? []));

  // Registros pendentes acabaram de sincronizar — atualiza a lista para
  // mostrá-los sem exigir um refresh manual.
  const previousQueuedCount = useRef(queuedCount);
  useEffect(() => {
    if (previousQueuedCount.current > queuedCount) {
      fetchLogs();
    }
    previousQueuedCount.current = queuedCount;
  }, [queuedCount, fetchLogs]);

  const handleCreateLog = async (payload: CreateLogPayload, photo?: File | null) => {
    const token = await getTokenRef.current();
    try {
      const log = editLog
        ? await logApi.updateLog(token, editLog.id, {
            logType: payload.logType,
            occurredAt: payload.occurredAt,
            data: payload.data,
            notes: payload.notes,
          })
        : await logApi.createLog(token, payload);
      if (photo) {
        try {
          const { uploadUrl } = await logApi.requestAttachmentUpload(token, log.id, {
            mimeType: photo.type || 'image/jpeg',
            sizeBytes: photo.size,
          });
          await logApi.uploadAttachmentToPresignedUrl(uploadUrl, photo);
        } catch {
          toast.info(t('p1Logs.photoFail'));
        }
      }
      // A new crisis (ABC) is saved: open the calm moment, after the save.
      if (!editLog && payload.logType === 'abc') announceHardDay({ logId: log.id, childId: payload.childId });
      await fetchLogs();
      return true;
    } catch (err) {
      // Sem conexão: guarda localmente em vez de perder o registro. Não
      // relança o erro — para o usuário, o registro "foi salvo" (fica
      // pendente de sincronização, não bloqueia o fluxo). A foto não entra
      // na fila offline — precisa do id do registro, que só existe depois
      // de sincronizar.
      if (isNetworkError(err) && !editLog) {
        enqueue(payload);
        if (payload.logType === 'abc') announceHardDay({ childId: payload.childId });
        toast.info(
          photo
            ? t('p1Logs.offlinePhoto')
            : t('p1Logs.offline'),
        );
        return false;
      }
      throw err;
    }
  };

  const handleDeleteAttachment = async (logId: string, attachmentId: string) => {
    const token = await getTokenRef.current();
    try {
      await logApi.deleteAttachment(token, logId, attachmentId);
      setLogs((prev) =>
        prev.map((log) =>
          log.id === logId
            ? { ...log, attachments: (log.attachments ?? []).filter((a) => a.id !== attachmentId) }
            : log,
        ),
      );
    } catch {
      toast.error(t('p1Logs.removePhotoFail'));
    }
  };


  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('p1Logs.title')} subtitle={t('p1Logs.subtitle')} />;
  }
  return (
    <Box>
      <Flex
        justify="between"
        align={{ initial: 'start', sm: 'center' }}
        mb="6"
        gap="4"
        direction={{ initial: 'column', sm: 'row' }}
      >
        <Box>
          <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
            {t('p1Logs.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
            {t('p1Logs.subtitle')}
          </GumroadText>
        </Box>
      </Flex>

      <SectionHint id="logs">{t('hints.logs')}</SectionHint>
      {queuedCount > 0 && (
        <GumroadCard color="white" className="vela-paper" shadow="sm" padding="md" style={{ marginBottom: spacing.md }}>
          <Flex align="center" justify="between" gap="3" wrap="wrap">
            <GumroadText level="body-sm" as="p">
              {t('p1Logs.pending', { count: queuedCount })}
            </GumroadText>
            <GumroadButton variant="secondary" size="sm" onClick={flush} disabled={syncing}>
              <UpdateIcon aria-hidden="true" />
              {syncing ? t('p1Logs.syncing') : t('p1Logs.syncNow')}
            </GumroadButton>
          </Flex>
        </GumroadCard>
      )}

      <ChildSelector
        children={children}
        selectedChildId={selectedChildId}
        onChange={setSelectedChildId}
        loading={!childrenLoaded}
      />

      <Flex align="center" gap="2" mb="5" wrap="nowrap" className="filter-row">
        {FILTER_VALUES.map((value) => (
          <FilterPill
            key={value}
            active={filter === value}
            label={value === 'all' ? t('p1Logs.all') : t(`p1Common.logType.${value}`)}
            onClick={() => setFilter(value)}
          />
        ))}
      </Flex>

      {loading ? (
        <LogsListSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchLogs} retryLabel={t('p1Common.retry')} />
      ) : childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !childrenLoaded || children.length === 0 ? null : logs.length === 0 && queuedLogs.length === 0 ? (
        <GumroadCard color="white" className="vela-paper" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <HorizonGlyph size={56} />
            <Box>
              <GumroadHeading level="title-md" as="h3" style={{ marginBottom: spacing.xs }}>
                {t('p1Logs.emptyTitle')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                {t('p1Logs.emptyBody')}
              </GumroadText>
            </Box>
            <GumroadButton variant="primary" size="md" asChild>
              <Link to="/falar" style={{ textDecoration: 'none' }}>{t('tell.nav')}</Link>
            </GumroadButton>
          </Flex>
        </GumroadCard>
      ) : (
        <Flex direction="column" gap="3">
          {queuedLogs.map((entry) => {
            const failed = entry.status === 'failed';
            return (
              <GumroadCard key={entry.id} color="white" className="vela-paper" shadow="sm" padding="md">
                <Flex justify="between" align="start" gap="2">
                  <Flex direction="column" gap="1" style={{ flex: 1, minWidth: 0 }}>
                    <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ fontSize: '12px' }}>
                      {[whose(entry.payload.childId), dayLabel(todayLocal(new Date(entry.payload.occurredAt)), i18n.language, t), timeOf(entry.payload.occurredAt)].filter(Boolean).join(' · ')}
                    </GumroadText>
                    {entry.payload.notes && (
                      <GumroadText level="body-sm" as="p" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {entry.payload.notes}
                      </GumroadText>
                    )}
                    {failed && (
                      <Flex gap="2" mt="1" wrap="wrap">
                        <GumroadButton variant="secondary" size="sm" onClick={() => retry(entry.id)}>
                          {t('outbox.retry')}
                        </GumroadButton>
                        <GumroadButton variant="secondary" size="sm" onClick={() => discard(entry.id)}>
                          {t('outbox.discard')}
                        </GumroadButton>
                      </Flex>
                    )}
                  </Flex>
                  <Flex direction="column" align="end" gap="1">
                    <QuietTag tone={LOG_TYPE_COLORS[entry.payload.logType]}>
                      {t(`p1Common.logType.${entry.payload.logType}`)}
                    </QuietTag>
                    <QuietTag tone={failed ? 'salmon' : 'cream'}>
                      {failed ? t('outbox.failedTag') : t('outbox.pendingTag')}
                    </QuietTag>
                  </Flex>
                </Flex>
              </GumroadCard>
            );
          })}
          {groupByDay(logs).map(({ day, logs: ofDay }) => (
            <section key={day} aria-labelledby={`logs-${day}`}>
              <h2 id={`logs-${day}`} className="log-day">{dayLabel(day, i18n.language, t)}</h2>
              <Flex direction="column" gap="3">
                {ofDay.map((log) => (
                  <GumroadCard key={log.id} color="white" className="vela-paper" shadow="md" padding="md">
                    <Flex justify="between" align="start" gap="2">
                      <Flex direction="column" gap="1" style={{ flex: 1, minWidth: 0 }}>
                        <GumroadText
                          level="body-sm"
                          as="p"
                          color={colors['ink-muted']}
                          style={{ fontSize: '12px' }}
                        >
                          {[whose(log.childId), timeOf(log.occurredAt)].filter(Boolean).join(' · ')}
                        </GumroadText>
                        {logSummary(log, t) && (
                          <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
                            {logSummary(log, t)}
                          </GumroadText>
                        )}
                        {log.notes && (
                          <GumroadText
                            level="body-sm"
                            as="p"
                            style={{
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {log.notes.length > 80 ? log.notes.slice(0, 80) + '…' : log.notes}
                          </GumroadText>
                        )}
                        {log.attachments && log.attachments.length > 0 && (
                          <Flex gap="2" wrap="wrap" mt="1">
                            {log.attachments.map((att) => (
                              <Box key={att.id} style={{ position: 'relative' }}>
                                <a href={att.url} target="_blank" rel="noopener noreferrer">
                                  <img
                                    src={att.url}
                                    alt={t('p1Logs.photoAlt')}
                                    style={{
                                      width: '56px',
                                      height: '56px',
                                      objectFit: 'cover',
                                      borderRadius: '8px',
                                      border: borders.default,
                                      display: 'block',
                                    }}
                                  />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAttachment(log.id, att.id)}
                                  aria-label={t('p1Common.removePhoto')}
                                  style={{
                                    position: 'absolute',
                                    top: '-8px',
                                    right: '-8px',
                                    width: '24px',
                                    height: '24px',
                                    borderRadius: '9999px',
                                    border: borders.default,
                                    backgroundColor: colors['brand-salmon'],
                                    color: colors['ink-on-brand'],
                                    cursor: 'pointer',
                                    fontSize: '13px',
                                    fontWeight: 700,
                                    lineHeight: 1,
                                    padding: 0,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  ×
                                </button>
                              </Box>
                            ))}
                          </Flex>
                        )}
                      </Flex>
                      <QuietTag tone={LOG_TYPE_COLORS[log.logType]}>
                        {t(`p1Common.logType.${log.logType}`)}
                      </QuietTag>
                    </Flex>
                  </GumroadCard>
                ))}
              </Flex>
            </section>
          ))}
        </Flex>
      )}

      <OneTapLogSheet
        open={oneTapOpen}
        startOnMood={oneTapMood}
        onClose={() => {
          setOneTapOpen(false);
          setOneTapMood(false);
        }}
        childrenList={children}
        preferredChildId={effectiveChildId || undefined}
        onMore={(id) => {
          setSheetChildId(id);
          setSheetOpen(true);
        }}
        onChanged={() => void fetchLogs()}
      />

      <QuickLogSheet
        isOpen={sheetOpen && !!(sheetChildId ?? effectiveChildId)}
        onClose={closeSheet}
        onSubmit={handleCreateLog}
        childId={sheetChildId ?? effectiveChildId}
        editLog={editLog}
      />
    </Box>
  );
}
