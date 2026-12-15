import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { assessmentApi, draftApi, childApi, DraftData } from '../services/api';
import type { ChildData } from '../services/api';
import { Box, Flex, AlertDialog, IconButton } from '@radix-ui/themes';
import { getInstrument } from '../instruments';
import {
  PlusIcon,
  EyeOpenIcon,
  Pencil1Icon,
  FileTextIcon,
  TrashIcon,
  ExclamationTriangleIcon,
} from '@radix-ui/react-icons';
import { useAuthContext } from '../context/AuthContext';
import { borders, colors, shadows, spacing } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import UpcomingConsultPrompt from '../components/appointment-prep/UpcomingConsultPrompt';
import ChildHubGrid from '../components/dashboard/ChildHubGrid';
import TodaySky from '../components/dashboard/TodaySky';
import CloseDayCard from '../components/closeday/CloseDayCard';
import HomeMoments from '../components/dashboard/HomeMoments';
import AddFab from '../components/domain/AddFab';
import OneTapLogSheet from '../components/logs/OneTapLogSheet';
import { DashboardSkeleton } from '../components/skeletons/PageSkeletons';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { formatDateTime, formatShortDate } from '../utils/date';
import HorizonGlyph from '../components/domain/HorizonGlyph';
import { useNightTone } from '../hooks/useNightTone';
import { useCalmMode } from '../components/calm/useCalmMode';
import CalmHome from '../components/calm/CalmHome';
import CalmReturnCard from '../components/calm/CalmReturnCard';
import QuietCalmEntry from '../components/calm/QuietCalmEntry';
import CarerHeavyCard from '../components/carer/CarerHeavyCard';
import AssignedToMeCard from '../components/reminders/AssignedToMeCard';

interface Assessment {
  id: string;
  childName: string;
  examinerName: string;
  createdAt: string;
  instrumentId?: string;
}

/** Na Home só as duas últimas; o resto é um "ver todas" discreto. */
const HOME_RECENT_LIMIT = 2;

const Home = () => {
  const { t, i18n } = useTranslation();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [children, setChildren] = useState<ChildData[]>([]);
  const [oneTapOpen, setOneTapOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [assessmentDraft, setAssessmentDraft] = useState<DraftData | null>(null);
  const [anamneseDraft, setAnamneseDraft] = useState<DraftData | null>(null);
  const [instrumentFilter, setInstrumentFilter] = useState<string>('all');
  const { getToken, isLoaded, session } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const navigate = useNavigate();
  // /assessments é a lista completa; /dashboard é o resumo com as mais recentes
  const isList = useLocation().pathname.startsWith('/assessments');
  const [actionError, setActionError] = useState<string | null>(null);
  // Modo noite (21:00–05:59): a Home fica com o céu, os momentos e o check-in;
  // o resto some atrás de "Mostrar mais".
  const night = useNightTone();
  const quietHidden = !isList && night.collapsed;
  // "Modo dia difícil": a Home só com três cartões, até o dia acabar.
  const calm = useCalmMode();

  const fetchAssessments = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getTokenRef.current();
      const [response, kids, ad, anmd] = await Promise.all([
        assessmentApi.getAllAssessments(token),
        childApi.list(token).catch(() => [] as ChildData[]),
        draftApi.getDraft('sensory_assessment', token).catch(() => null),
        draftApi.getDraft('anamnese', token).catch(() => null),
      ]);
      setAssessments(response.data);
      setChildren(kids);
      setAssessmentDraft(ad);
      setAnamneseDraft(anmd);
      setError(null);
    } catch (err) {
      setError(t('dashboard.errors.fetchAssessments'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [t]);

  // O id, não o objeto `session`: o Supabase entrega um objeto novo a cada
  // evento (renovação de token, foco na aba), e cada um recarregava a página.
  const userId = session?.user?.id;
  useEffect(() => {
    if (isLoaded && userId) {
      fetchAssessments();
    }
  }, [fetchAssessments, isLoaded, userId]);

  const handleDiscardDraft = async (formType: 'sensory_assessment' | 'anamnese') => {
    try {
      const token = await getTokenRef.current();
      await draftApi.deleteDraft(formType, token);
      // Also clear localStorage so /assessment/new doesn't restore from cache
      if (session?.user?.id) {
        localStorage.removeItem(`draft:${formType}:${session.user.id}`);
      }
      if (formType === 'sensory_assessment') setAssessmentDraft(null);
      else setAnamneseDraft(null);
    } catch (err) {
      console.error('Erro ao descartar rascunho:', err);
      setActionError(t('dashboard.errors.discardDraft'));
    }
  };

  const handleDeleteAssessment = async (id: string) => {
    try {
      setDeleteLoading(id);
      setActionError(null);
      const token = await getToken();
      await assessmentApi.deleteAssessment(id, token);
      setAssessments((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setActionError(t('dashboard.errors.deleteAssessment'));
      console.error(err);
    } finally {
      setDeleteLoading(null);
    }
  };

  const distinctInstrumentIds = useMemo(() => {
    const seen = new Set<string>();
    for (const a of assessments) {
      seen.add(a.instrumentId ?? 'crianca-3-14');
    }
    return Array.from(seen);
  }, [assessments]);

  const filteredAssessments = useMemo(() => {
    if (instrumentFilter === 'all') return assessments;
    return assessments.filter((a) => (a.instrumentId ?? 'crianca-3-14') === instrumentFilter);
  }, [assessments, instrumentFilter]);

  const visibleAssessments = isList ? filteredAssessments : filteredAssessments.slice(0, HOME_RECENT_LIMIT);
  const homeMore = !isList && !loading && children.length > 0 && !quietHidden;

  if (!isList && calm.active && children.length > 0) {
    return <CalmHome childrenList={children} />;
  }

  // Sem criança não há avaliação a fazer: o único passo é cadastrar uma.
  if (!loading && !error && children.length === 0) {
    return (
      <NoChildrenPage
        title={isList ? t('dashboard.title') : t('nav.dashboard')}
        subtitle={isList ? t('dashboard.subtitle') : t('home.subtitle')}
        description={t('home.noChildrenDescription')}
      />
    );
  }

  return (
    <Box>
      {/* The sky draws the home's h1 once the children are known; until then the page still needs one. */}
      {!isList && (loading || children.length === 0) && <h1 className="sr-only">{t('nav.dashboard')}</h1>}
      {/* Home: the sky at this hour, and at most one moment under it. The list keeps its header. */}
      {!isList && !loading && children.length > 0 && <TodaySky childrenList={children} quiet={night.isNight} />}
      {/* At night, the ritual first: close the day in three taps. */}
      {!isList && calm.expired && <CalmReturnCard />}
      {homeMore && <CarerHeavyCard childId={children[0]?.id} />}
      {!isList && !loading && children.length > 0 && <AssignedToMeCard quiet />}
      {!isList && !loading && children.length > 0 && <CloseDayCard childrenList={children} />}
      {!isList && !loading && children.length > 0 && <HomeMoments childrenList={children} />}
      {!isList && !loading && children.length > 0 && night.isNight && (
        <Flex justify="center" mb="4">
          <GumroadButton variant="ghost" size="sm" onClick={night.toggle} aria-expanded={!night.collapsed}>
            {night.collapsed ? t('nightTone.showMore') : t('nightTone.showLess')}
          </GumroadButton>
        </Flex>
      )}
      {isList && (
      <Flex
        justify="between"
        align={{ initial: 'start', sm: 'center' }}
        mb="6"
        gap="4"
        direction={{ initial: 'column', sm: 'row' }}
      >
        <Box>
          <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
            {isList ? t('dashboard.title') : t('dashboard.hub.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
            {isList ? t('dashboard.subtitle') : t('dashboard.hub.subtitle')}
          </GumroadText>
        </Box>
        {isList && (
          <GumroadButton variant="primary" size="md" asChild>
            <Link
              to="/assessment/new"
              style={{ textDecoration: 'none', display: 'inline-flex' }}
            >
              <PlusIcon aria-hidden="true" />
              {t('nav.newAssessment')}
            </Link>
          </GumroadButton>
        )}
      </Flex>
      )}

      {actionError && (
        <GumroadCard role="alert" color="white" className="vela-alert" shadow="md" padding="md" style={{ marginBottom: spacing.lg }}>
          <Flex align="center" justify="between" gap="3">
            <Flex align="center" gap="2">
              <ExclamationTriangleIcon aria-hidden="true" />
              <GumroadText level="body-md" as="p">
                {actionError}
              </GumroadText>
            </Flex>
            <GumroadButton variant="secondary" size="sm" onClick={() => setActionError(null)}>
              {t('home.dismiss')}
            </GumroadButton>
          </Flex>
        </GumroadCard>
      )}

      {/* Secundário, sempre visível de dia: consulta, rascunhos e crianças. */}
      {homeMore && (
        <UpcomingConsultPrompt childNames={Object.fromEntries(children.map((c) => [c.id, c.name]))} />
      )}

      {!isList && !loading && children.length > 0 && !quietHidden && <QuietCalmEntry />}

      {/* Draft Banners */}
      {!quietHidden && (assessmentDraft || anamneseDraft) && (
        <Flex direction="column" gap="3" mb="5">
          {assessmentDraft && (
            <GumroadCard color="cream" shadow="none" padding="md" className="vela-paper">
              <Flex justify="between" align="center" gap="4" wrap="wrap">
                <Box>
                  <GumroadText level="body-md" as="p" style={{ fontWeight: 600 }}>
                    {t('dashboard.draft.assessmentInProgress')}
                  </GumroadText>
                  <GumroadText level="body-sm" as="p" style={{ opacity: 0.85, marginTop: spacing.xxs }}>
                    {t('dashboard.draft.lastEdited', { date: formatDateTime(assessmentDraft.updatedAt, i18n.language) })}
                  </GumroadText>
                </Box>
                <Flex gap="2">
                  <GumroadButton
                    variant="primary"
                    size="sm"
                    onClick={() => navigate('/assessment/new')}
                  >
                    {t('dashboard.draft.continue')}
                  </GumroadButton>
                  <GumroadButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDiscardDraft('sensory_assessment')}
                  >
                    {t('dashboard.draft.discard')}
                  </GumroadButton>
                </Flex>
              </Flex>
            </GumroadCard>
          )}
          {anamneseDraft && (
            <GumroadCard color="cream" shadow="none" padding="md" className="vela-paper">
              <Flex justify="between" align="center" gap="4" wrap="wrap">
                <Box>
                  <GumroadText level="body-md" as="p" style={{ fontWeight: 600 }}>
                    {t('dashboard.draft.anamneseInProgress')}
                  </GumroadText>
                  <GumroadText level="body-sm" as="p" style={{ opacity: 0.85, marginTop: spacing.xxs }}>
                    {t('dashboard.draft.lastEdited', { date: formatDateTime(anamneseDraft.updatedAt, i18n.language) })}
                  </GumroadText>
                </Box>
                <Flex gap="2">
                  <GumroadButton
                    variant="primary"
                    size="sm"
                    onClick={() => navigate('/anamnese/new')}
                  >
                    {t('dashboard.draft.continue')}
                  </GumroadButton>
                  <GumroadButton
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDiscardDraft('anamnese')}
                  >
                    {t('dashboard.draft.discard')}
                  </GumroadButton>
                </Flex>
              </Flex>
            </GumroadCard>
          )}
        </Flex>
      )}

      {/* Care Hub: Child Hub Cards */}
      {homeMore && <ChildHubGrid childrenList={children} />}

      {/* Instrument Filter */}
      {isList && !loading && !error && assessments.length > 0 && distinctInstrumentIds.length > 1 && (
        <Flex align="center" gap="2" mb="4" wrap="wrap">
          <GumroadText level="body-sm" as="span" color={colors['ink-muted']} style={{ whiteSpace: 'nowrap' }}>
            {t('dashboard.filter.byInstrument')}
          </GumroadText>
          <button
            type="button"
            aria-pressed={instrumentFilter === 'all'}
            onClick={() => setInstrumentFilter('all')}
            style={{
              padding: '6px 14px',
              borderRadius: '9999px',
              border: borders.default,
              background: instrumentFilter === 'all' ? colors.accent : colors.surface,
              color: instrumentFilter === 'all' ? colors['accent-ink'] : colors.ink,
              fontWeight: 600,
              fontSize: '0.8rem',
              cursor: 'pointer',
              boxShadow: instrumentFilter === 'all' ? shadows.none : shadows.input,
            }}
          >
            {t('dashboard.filter.all')}
          </button>
          {distinctInstrumentIds.map((id) => {
            const inst = getInstrument(id);
            const active = instrumentFilter === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setInstrumentFilter(id)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '9999px',
                  border: borders.default,
                  background: active ? colors.accent : colors.surface,
                  color: active ? colors['accent-ink'] : colors.ink,
                  fontWeight: 600,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  boxShadow: active ? shadows.none : shadows.input,
                }}
              >
                {inst.shortName}
              </button>
            );
          })}
        </Flex>
      )}

      {quietHidden && !loading && !error ? null : loading ? (
        <DashboardSkeleton />
      ) : error ? (
        <GumroadCard role="alert" color="white" className="vela-alert" shadow="md" padding="lg">
          <Flex align="center" gap="2">
            <ExclamationTriangleIcon aria-hidden="true" />
            <GumroadText level="body-md" as="p" style={{ flex: 1 }}>
              {error}
            </GumroadText>
            <GumroadButton variant="secondary" size="sm" onClick={fetchAssessments}>
              {t('home.retry')}
            </GumroadButton>
          </Flex>
        </GumroadCard>
      ) : assessments.length === 0 ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <HorizonGlyph size={56} />
            <Box>
              <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xs }}>
                {t('dashboard.empty.noAssessments.title')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                {t('dashboard.empty.noAssessments.description', { action: t('nav.newAssessment') })}
              </GumroadText>
            </Box>
            <GumroadButton variant="primary" size="md" asChild>
              <Link to="/assessment/new" style={{ textDecoration: 'none' }}>
                {t('dashboard.empty.noAssessments.cta')}
              </Link>
            </GumroadButton>
          </Flex>
        </GumroadCard>
      ) : filteredAssessments.length === 0 ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <HorizonGlyph size={56} />
            <Box>
              <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xs }}>
                {t('dashboard.empty.noneForInstrument.title')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                {t('dashboard.empty.noneForInstrument.description', { all: t('dashboard.filter.all') })}
              </GumroadText>
            </Box>
          </Flex>
        </GumroadCard>
      ) : (
        <>
        {!isList && (
          <Flex justify="between" align="center" gap="3" wrap="wrap" style={{ marginBottom: spacing.md }}>
            <GumroadHeading level="title-md" as="h2">
              {t('home.recent')}
            </GumroadHeading>
            <GumroadButton variant="secondary" size="sm" asChild>
              <Link to="/assessment/new" style={{ textDecoration: 'none' }}>
                <PlusIcon aria-hidden="true" /> {t('nav.newAssessment')}
              </Link>
            </GumroadButton>
          </Flex>
        )}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: '20px',
          }}
        >
          {visibleAssessments.map((assessment, i) => {
            const instrument = getInstrument(assessment.instrumentId);
            return (
              <GumroadCard
                key={assessment.id}
                color="white"
                shadow="md"
                padding="lg"
                className="stagger-item vela-row"
                style={{ ['--i' as string]: Math.min(i, 8) }}
              >
                <Flex direction="column" gap="3" style={{ height: '100%' }}>
                  {/* Top row */}
                  <Flex justify="between" align="start" gap="2">
                    <GumroadHeading
                      level="title-md"
                      as={isList ? 'h2' : 'h3'}
                      style={{ wordBreak: 'break-word', flex: 1 }}
                    >
                      {assessment.childName}
                    </GumroadHeading>
                    <span className="vela-status" data-instrument={assessment.instrumentId}>
                      <span className="vela-dot" aria-hidden="true" />
                      {instrument.shortName}
                    </span>
                  </Flex>

                  {/* Details */}
                  <Flex direction="column" gap="1">
                    <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                      <strong>{t('dashboard.card.examiner')}</strong> {assessment.examinerName}
                    </GumroadText>
                    <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                      <strong>{t('dashboard.card.date')}</strong>{' '}
                      {formatShortDate(assessment.createdAt, i18n.language)}
                    </GumroadText>
                  </Flex>

                  {/* Ações: o relatório é o que se abre o cartão para ver; excluir fica à parte. */}
                  <Flex gap="2" mt="auto" pt="2" align="center" wrap="wrap">
                    <GumroadButton variant="secondary" size="sm" asChild>
                      <Link to={`/assessment/${assessment.id}/report`} style={{ textDecoration: 'none' }}>
                        <FileTextIcon aria-hidden="true" /> {t('dashboard.actions.report')}
                      </Link>
                    </GumroadButton>
                    <GumroadButton variant="ghost" size="sm" asChild>
                      <Link to={`/assessment/${assessment.id}`} style={{ textDecoration: 'none' }}>
                        <EyeOpenIcon aria-hidden="true" /> {t('dashboard.actions.view')}
                      </Link>
                    </GumroadButton>
                    <GumroadButton variant="ghost" size="sm" asChild>
                      <Link to={`/assessment/${assessment.id}/edit`} style={{ textDecoration: 'none' }}>
                        <Pencil1Icon aria-hidden="true" /> {t('dashboard.actions.edit')}
                      </Link>
                    </GumroadButton>
                    <Box style={{ marginLeft: 'auto' }}>
                    <AlertDialog.Root>
                      <AlertDialog.Trigger>
                        <IconButton
                          variant="ghost"
                          size="3"
                          className="quiet-danger"
                          title={t('dashboard.actions.delete')}
                          aria-label={t('dashboard.actions.deleteAssessment')}
                          style={{ borderRadius: '10px', cursor: 'pointer' }}
                        >
                          <TrashIcon />
                        </IconButton>
                      </AlertDialog.Trigger>
                      <AlertDialog.Content size="2">
                        <AlertDialog.Title>{t('dashboard.deleteDialog.title')}</AlertDialog.Title>
                        <AlertDialog.Description size="2">
                          {t('dashboard.deleteDialog.description')}
                        </AlertDialog.Description>
                        <Flex gap="3" mt="4" justify="end">
                          <AlertDialog.Cancel>
                            <GumroadButton variant="secondary" size="sm">
                              {t('dashboard.deleteDialog.cancel')}
                            </GumroadButton>
                          </AlertDialog.Cancel>
                          <AlertDialog.Action>
                            <GumroadButton
                              variant="danger"
                              size="sm"
                              disabled={deleteLoading === assessment.id}
                              onClick={() => handleDeleteAssessment(assessment.id)}
                            >
                              {deleteLoading === assessment.id ? t('dashboard.deleteDialog.deleting') : t('dashboard.actions.delete')}
                            </GumroadButton>
                          </AlertDialog.Action>
                        </Flex>
                      </AlertDialog.Content>
                    </AlertDialog.Root>
                    </Box>
                  </Flex>
                </Flex>
              </GumroadCard>
            );
          })}
        </div>
        {!isList && filteredAssessments.length > HOME_RECENT_LIMIT && (
          <Flex justify="center" mt="5">
            <GumroadButton variant="secondary" size="md" asChild>
              <Link to="/assessments" style={{ textDecoration: 'none' }}>
                {t('home.viewAll', { count: filteredAssessments.length })}
              </Link>
            </GumroadButton>
          </Flex>
        )}
        </>
      )}
      {!isList && !loading && children.length > 0 && (
        <>
          <AddFab label={t('oneTapLog.fab')} onClick={() => setOneTapOpen(true)} />
          <OneTapLogSheet
            open={oneTapOpen}
            onClose={() => setOneTapOpen(false)}
            childrenList={children}
            onMore={(childId) => navigate(`/logs?new=${encodeURIComponent(childId)}`)}
          />
        </>
      )}
    </Box>
  );
};

export default Home;
