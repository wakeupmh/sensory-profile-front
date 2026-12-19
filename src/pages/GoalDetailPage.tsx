import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex, AlertDialog } from '@radix-ui/themes';
import { ArrowLeftIcon, Pencil1Icon, PlusIcon, TrashIcon } from '@radix-ui/react-icons';
import { goalApi, goalCommentApi, goalProgressApi } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import type { Goal, GoalProgressEntry, GoalProgressSummary, CreateGoalPayload, UpdateGoalPayload, CreateGoalProgressPayload } from '../types/goals';
import { colors, fonts, spacing } from '../theme/tokens';
import GoalVoyage from '../components/goals/GoalVoyage';
import { goalPercent, measureOf, reachedButOpen, SUPPORT_MAX } from '../components/goals/goalProgress';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import { ErrorState } from '../components/domain/ErrorState';
import GoalProgressChart from '../components/goals/GoalProgressChart';
import GoalProgressForm from '../components/goals/GoalProgressForm';
import GoalFormPanel from '../components/goals/GoalFormPanel';
import GoalNotesThread from '../components/goals/GoalNotesThread';
import { formatShortDate as formatDate } from '../utils/date';

export default function GoalDetailPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();

  const [goal, setGoal] = useState<Goal | null>(null);
  const [entries, setEntries] = useState<GoalProgressEntry[]>([]);
  const [summary, setSummary] = useState<GoalProgressSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progressFormOpen, setProgressFormOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const commentsClient = useMemo(() => (id ? goalCommentApi.forGoal(id) : null), [id]);

  const fetchAll = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const [g, e, s] = await Promise.all([
        goalApi.get(token, id),
        goalProgressApi.list(token, id),
        goalProgressApi.summary(token, id).catch(() => null),
      ]);
      setGoal(g);
      setEntries(e);
      setSummary(s);
    } catch {
      setError(t('p1GoalDetail.errLoad'));
    } finally {
      setLoading(false);
    }
  }, [id, getToken, t]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleAddProgress = async (payload: CreateGoalProgressPayload) => {
    if (!id) return;
    const token = await getToken();
    await goalProgressApi.create(token, id, payload);
    await fetchAll();
  };

  const handleEditGoal = async (payload: CreateGoalPayload | UpdateGoalPayload) => {
    if (!id) return;
    const token = await getToken();
    await goalApi.update(token, id, payload as UpdateGoalPayload);
    setEditOpen(false);
    await fetchAll();
  };

  const handleDeleteGoal = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      const token = await getToken();
      await goalApi.delete(token, id);
      navigate('/evolucao?aba=metas');
    } catch {
      setError(t('p1GoalDetail.errDelete'));
      setDeleting(false);
    }
  };

  const handleMarkAchieved = async () => {
    if (!id) return;
    const token = await getToken();
    await goalApi.update(token, id, { status: 'achieved' });
    await fetchAll();
  };

  const isAchieved = goal?.status === 'achieved';
  const support = goal ? measureOf(goal) === 'support' : false;
  const valueLabel = (v: number | null) =>
    v == null ? '—' : support ? t(`goalVoyage.support.${Math.round(v)}`, { defaultValue: String(v) }) : `${v}${goal?.unit ? ` ${goal.unit}` : ''}`;
  const markFor = (v: number | null) => {
    if (!goal || v == null) return null;
    if (support) return (v / SUPPORT_MAX) * 100;
    if (goal.targetValue == null) return null;
    const b = goal.baselineValue ?? 0;
    return goal.targetValue === b ? (v >= b ? 100 : 0) : Math.max(0, Math.min(100, ((v - b) / (goal.targetValue - b)) * 100));
  };
  const marks = [...entries]
    .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime())
    .map((e) => markFor(e.value))
    .filter((m): m is number => m != null);

  return (
    <Box style={{ maxWidth: '720px', margin: '0 auto' }}>
      <Box style={{ marginBottom: spacing.md }}>
        <GumroadButton variant="secondary" size="sm" onClick={() => navigate('/evolucao?aba=metas')}>
          <ArrowLeftIcon aria-hidden="true" /> {t('p1GoalDetail.back')}
        </GumroadButton>
      </Box>

      {loading ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <LoadingSpinner size="large" text={t('p1GoalDetail.loading')} />
        </GumroadCard>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAll} retryLabel={t('p1Common.retry')} />
      ) : goal ? (
        <>
          <GumroadCard color="white" className={isAchieved ? 'vela-row vela-achieved' : 'vela-row'} shadow="md" padding="lg" style={{ marginBottom: spacing.lg }}>
            <p style={{ margin: 0, fontFamily: fonts.display, fontSize: '12px', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: colors['ink-muted'] }}>
              {t(`p1Common.goalDomain.${goal.domain}`)}
              {goal.status !== 'active' && ` · ${t(`p1Common.goalStatus.${goal.status}`)}`}
            </p>
            <GumroadHeading level="display-sm" as="h1" style={{ margin: `${spacing.xxs} 0 ${spacing.md}`, wordBreak: 'break-word' }}>
              {goal.title}
            </GumroadHeading>

            <GoalVoyage percent={goalPercent(goal, summary)} arrived={isAchieved} marks={marks} large />

            <p style={{ margin: `${spacing.sm} 0 0`, fontSize: '15px', color: colors.ink }}>
              {isAchieved ? (
                <strong>🏁 {t('goalVoyage.detail.achieved')}. </strong>
              ) : null}
              {isAchieved
                ? t('goalVoyage.detail.achievedBody')
                : summary?.latestRecordedAt
                  ? t('goalVoyage.card.last', { value: valueLabel(summary.latestValue), when: formatDate(summary.latestRecordedAt, i18n.language) })
                  : t('goalVoyage.card.noEntries')}
            </p>

            {reachedButOpen(goal, summary) && (
              <div className="sky-line" style={{ marginTop: spacing.md, padding: spacing.md, borderRadius: '14px', background: colors['accent-soft'], color: colors['accent-soft-ink'], border: `2px solid ${colors.accent}` }}>
                <p style={{ margin: `0 0 ${spacing.sm}`, fontWeight: 600 }}>{t('goalVoyage.detail.arrivedAsk')}</p>
                <GumroadButton variant="primary" size="sm" onClick={handleMarkAchieved}>
                  {t('goalVoyage.detail.markAchieved')}
                </GumroadButton>
              </div>
            )}

            {goal.masteryCriteria && (
              <Box style={{ marginTop: spacing.md }}>
                <GumroadText level="caption-uppercase" as="p" style={{ opacity: 0.6, marginBottom: '4px' }}>{t('p1GoalDetail.criteria')}</GumroadText>
                <GumroadText level="body-sm" as="p">{goal.masteryCriteria}</GumroadText>
              </Box>
            )}
            {goal.description && (
              <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.sm, color: colors['ink-muted'] }}>{goal.description}</GumroadText>
            )}

            <Flex gap="2" mt="4" wrap="wrap">
              {goal.status === 'active' && (
                <GumroadButton variant="primary" size="md" onClick={() => setProgressFormOpen(true)} style={{ flex: 1, minHeight: '48px', whiteSpace: 'nowrap' }}>
                  <PlusIcon aria-hidden="true" /> {support ? t('goalVoyage.checkIn.title') : t('p1GoalDetail.logProgress')}
                </GumroadButton>
              )}
              <GumroadButton variant="secondary" size="md" onClick={() => setEditOpen(true)}>
                <Pencil1Icon aria-hidden="true" /> {t('p1GoalDetail.edit')}
              </GumroadButton>
            </Flex>
          </GumroadCard>

          <GumroadCard color="cream" shadow="md" padding="lg" style={{ marginBottom: spacing.lg }}>
            <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.sm }}>{t('goalVoyage.detail.history')}</GumroadHeading>
            <GoalProgressChart entries={entries} baseline={goal.baselineValue ?? 0} target={goal.targetValue} />
          </GumroadCard>

          <Box>
            <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.sm }}>{t('p1GoalDetail.entries')}</GumroadHeading>
            {entries.length === 0 ? (
              <GumroadCard color="white" shadow="sm" padding="md">
                <GumroadText level="body-sm" as="p" style={{ opacity: 0.6, fontStyle: 'italic' }}>
                  {t('p1GoalDetail.noEntries')}
                </GumroadText>
              </GumroadCard>
            ) : (
              <Flex direction="column" gap="2">
                {[...entries]
                  .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())
                  .map((entry) => (
                    <GumroadCard key={entry.id} color="white" shadow="sm" padding="md">
                      <Flex justify="between" align="center" gap="3" wrap="wrap">
                        <Box>
                          <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
                            {valueLabel(entry.value)}
                          </GumroadText>
                          <GumroadText level="caption" as="p" style={{ opacity: 0.6 }}>
                            {formatDate(entry.recordedAt, i18n.language)}
                          </GumroadText>
                          {entry.notes && (
                            <GumroadText level="body-sm" as="p" style={{ opacity: 0.75, marginTop: '4px' }}>
                              {entry.notes}
                            </GumroadText>
                          )}
                        </Box>
                        {entry.therapySessionId && <span className="vela-status"><span className="vela-dot" aria-hidden="true" />{t('p1GoalDetail.linkedSession')}</span>}
                      </Flex>
                    </GumroadCard>
                  ))}
              </Flex>
            )}
          </Box>

          {commentsClient && (
            <GumroadCard color="cream" shadow="sm" padding="lg" style={{ marginTop: spacing.lg }}>
              <GoalNotesThread client={commentsClient} entries={entries} />
            </GumroadCard>
          )}

          {/* Deleting is rare and final: a quiet link at the end, with a confirmation. */}
          <Flex justify="center" mt="6">
            <AlertDialog.Root>
              <AlertDialog.Trigger>
                <button type="button" className="vela-text-action" style={{ color: colors.error }}>
                  <TrashIcon aria-hidden="true" style={{ marginRight: 6 }} /> {t('goalVoyage.detail.deleteQuiet')}
                </button>
              </AlertDialog.Trigger>
              <AlertDialog.Content size="2">
                <AlertDialog.Title>{t('p1GoalDetail.deleteTitle')}</AlertDialog.Title>
                <AlertDialog.Description size="2">{t('p1GoalDetail.deleteBody')}</AlertDialog.Description>
                <Flex gap="3" mt="4" justify="end">
                  <AlertDialog.Cancel>
                    <GumroadButton variant="secondary" size="sm">{t('p1GoalDetail.cancel')}</GumroadButton>
                  </AlertDialog.Cancel>
                  <AlertDialog.Action>
                    <GumroadButton variant="danger" size="sm" disabled={deleting} onClick={handleDeleteGoal}>
                      {deleting ? t('p1GoalDetail.deleting') : t('p1GoalDetail.delete')}
                    </GumroadButton>
                  </AlertDialog.Action>
                </Flex>
              </AlertDialog.Content>
            </AlertDialog.Root>
          </Flex>

          <GoalProgressForm
            isOpen={progressFormOpen}
            onClose={() => setProgressFormOpen(false)}
            childId={goal.childId}
            unit={goal.unit}
            measure={measureOf(goal)}
            goalTitle={goal.title}
            onSubmit={handleAddProgress}
          />

          <GoalFormPanel
            isOpen={editOpen}
            onClose={() => setEditOpen(false)}
            childId={goal.childId}
            goal={goal}
            onSubmit={handleEditGoal}
          />
        </>
      ) : null}
    </Box>
  );
}
