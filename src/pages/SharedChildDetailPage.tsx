import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Flex, Tabs } from '@radix-ui/themes';
import SharedAboutCard from '../components/about/SharedAboutCard';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon, ExclamationTriangleIcon, EyeOpenIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../context/AuthContext';
import { sharedChildrenApi } from '../services/api';
import type { ChildShareScope, SharedChildSummary } from '../types/childSharing';
import type {
  ConsolidatedAssessments,
  ConsolidatedLogs,
  ConsolidatedTherapy,
  ConsolidatedMedical,
  ConsolidatedDevelopment,
} from '../types/consolidatedReport';
import { colors, spacing } from '../theme/tokens';
import { SKIES, waveSvg } from '../components/smart-forms/conversation/SkyVoyage';
import { dayPart } from '../components/smart-forms/conversation/companion';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import SectionCard from '../components/consolidated-report/SectionCard';
import AssessmentsSection from '../components/consolidated-report/AssessmentsSection';
import LogsSummary from '../components/consolidated-report/LogsSummary';
import TherapySection from '../components/consolidated-report/TherapySection';
import MedicalSection from '../components/consolidated-report/MedicalSection';
import DevelopmentSection from '../components/consolidated-report/DevelopmentSection';
import SharedUpcomingPrepLinks from '../components/appointment-prep/SharedUpcomingPrepLinks';
import MyNotesPanel from '../components/notes/MyNotesPanel';
import SharedGoalsSection from '../components/goals/SharedGoalsSection';
import type { SharedGoal } from '../types/goalComments';

interface DomainData {
  assessments?: ConsolidatedAssessments;
  daily_logs?: ConsolidatedLogs;
  therapy?: ConsolidatedTherapy;
  medical?: ConsolidatedMedical;
  development?: ConsolidatedDevelopment;
  goals?: SharedGoal[];
}

const SCOPE_ORDER: ChildShareScope[] = ['assessments', 'daily_logs', 'therapy', 'medical', 'development', 'goals'];

export default function SharedChildDetailPage() {
  const { t } = useTranslation();
  const { childId } = useParams<{ childId: string }>();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();
  const [part] = useState(() => dayPart(new Date()));
  const sky = SKIES[part];
  const skyInk = part === 'dusk' || part === 'night' ? '#FFFFFF' : '#0A0A1A';

  const [child, setChild] = useState<SharedChildSummary | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [domainData, setDomainData] = useState<DomainData>({});
  const [domainErrors, setDomainErrors] = useState<Partial<Record<ChildShareScope, string>>>({});

  const fetchAll = useCallback(async () => {
    if (!childId) return;
    try {
      setLoading(true);
      setError(null);
      setNotFound(false);
      const token = await getToken();
      const list = await sharedChildrenApi.list(token);
      const match = list.find((c) => c.id === childId);
      if (!match) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setChild(match);
      // Opening the child marks it as seen on the professional dashboard; best-effort.
      sharedChildrenApi.markSeen(token, childId).catch(() => undefined);

      const fetchers: Record<ChildShareScope, () => Promise<unknown>> = {
        assessments: () => sharedChildrenApi.getAssessments(token, childId),
        daily_logs: () => sharedChildrenApi.getDailyLogs(token, childId),
        therapy: () => sharedChildrenApi.getTherapy(token, childId),
        medical: () => sharedChildrenApi.getMedical(token, childId),
        development: () => sharedChildrenApi.getDevelopment(token, childId),
        goals: () => sharedChildrenApi.getGoals(token, childId),
      };

      const results = await Promise.allSettled(
        match.scopes.map(async (scope) => [scope, await fetchers[scope]()] as const),
      );

      const nextData: DomainData = {};
      const nextErrors: Partial<Record<ChildShareScope, string>> = {};
      for (const result of results) {
        if (result.status === 'fulfilled') {
          const [scope, data] = result.value;
          (nextData as Record<string, unknown>)[scope] = data;
        }
      }
      for (let i = 0; i < match.scopes.length; i++) {
        if (results[i].status === 'rejected') {
          nextErrors[match.scopes[i]] = t('p2Share.detail.domainError');
        }
      }
      setDomainData(nextData);
      setDomainErrors(nextErrors);
    } catch {
      setError(t('p2Share.detail.loadError'));
    } finally {
      setLoading(false);
    }
  }, [childId, getToken, t]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return (
    <Box style={{ maxWidth: '720px', margin: '0 auto' }}>
      <Box style={{ marginBottom: spacing.md }}>
        <GumroadButton variant="secondary" size="sm" onClick={() => navigate('/shared/children')}>
          <ArrowLeftIcon /> {t('p2Share.back')}
        </GumroadButton>
      </Box>

      {loading ? (
        <GumroadCard color="cream" shadow="sm" padding="xl" style={{ textAlign: 'center' }}>
          <LoadingSpinner size="large" text={t('p2Share.loading')} />
        </GumroadCard>
      ) : notFound ? (
        <GumroadCard color="cream" shadow="sm" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="3">
            <ExclamationTriangleIcon width={32} height={32} />
            <GumroadHeading level="title-md" as="h3">{t('p2Share.detail.notFoundTitle')}</GumroadHeading>
            <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
              {t('p2Share.detail.notFound')}
            </GumroadText>
          </Flex>
        </GumroadCard>
      ) : error ? (
        <GumroadCard role="alert" color="cream" shadow="sm" padding="lg">
          <Flex align="center" gap="3" wrap="wrap">
            <ExclamationTriangleIcon />
            <GumroadText level="body-md" as="p">{error}</GumroadText>
            <GumroadButton variant="secondary" size="sm" onClick={fetchAll}>{t('p2Share.retry')}</GumroadButton>
          </Flex>
        </GumroadCard>
      ) : child ? (
        <>
          <GumroadCard
            color="cream"
            shadow="md"
            padding="lg"
            className="vela-sky-hero"
            style={{ marginBottom: spacing.lg, background: sky.sky, color: skyInk, position: 'relative', overflow: 'hidden', paddingBottom: 52 }}
          >
            <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 18, background: sky.sea, pointerEvents: 'none', zIndex: 0 }}>
              <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(sky.sea), backgroundRepeat: 'repeat-x' }} />
            </div>
            <GumroadHeading level="display-sm" as="h1" style={{ position: 'relative', zIndex: 1, marginBottom: spacing.xs, color: skyInk, wordBreak: 'break-word' }}>
              {child.name}
            </GumroadHeading>
            <Flex align="center" gap="2" style={{ position: 'relative', zIndex: 1, opacity: 0.9 }}>
              <EyeOpenIcon aria-hidden="true" />
              <GumroadText level="body-sm" as="span" color={skyInk}>
                {t('p2Share.detail.viewOnly')}
              </GumroadText>
            </Flex>
          </GumroadCard>

          {childId && <SharedAboutCard childId={childId} />}

          <Tabs.Root defaultValue={child.scopes[0]}>
            <Tabs.List>
              {SCOPE_ORDER.filter((s) => child.scopes.includes(s)).map((scope) => (
                <Tabs.Trigger key={scope} value={scope}>
                  {t(`p2Share.scope.${scope}`)}
                </Tabs.Trigger>
              ))}
            </Tabs.List>

            <Box pt="4">
              {child.scopes.includes('assessments') && (
                <Tabs.Content value="assessments">
                  <DomainTabContent error={domainErrors.assessments}>
                    {domainData.assessments && (
                      <SectionCard title={t('p2Share.detail.sec.assessments')} icon="🧠" accentColor={colors['brand-cyan']}>
                        <AssessmentsSection data={domainData.assessments} />
                      </SectionCard>
                    )}
                  </DomainTabContent>
                </Tabs.Content>
              )}
              {child.scopes.includes('daily_logs') && (
                <Tabs.Content value="daily_logs">
                  <DomainTabContent error={domainErrors.daily_logs}>
                    {domainData.daily_logs && (
                      <SectionCard title={t('p2Share.detail.sec.daily_logs')} icon="📋" accentColor={colors['brand-yellow']}>
                        <LogsSummary data={domainData.daily_logs} />
                      </SectionCard>
                    )}
                  </DomainTabContent>
                </Tabs.Content>
              )}
              {child.scopes.includes('therapy') && (
                <Tabs.Content value="therapy">
                  <DomainTabContent error={domainErrors.therapy}>
                    {domainData.therapy && (
                      <SectionCard title={t('p2Share.detail.sec.therapy')} icon="🏥" accentColor={colors['brand-mint']}>
                        <TherapySection data={domainData.therapy} />
                      </SectionCard>
                    )}
                  </DomainTabContent>
                </Tabs.Content>
              )}
              {child.scopes.includes('medical') && (
                <Tabs.Content value="medical">
                  <DomainTabContent error={domainErrors.medical}>
                    {domainData.medical && (
                      <SectionCard title={t('p2Share.detail.sec.medical')} icon="💊" accentColor={colors['brand-salmon']}>
                        {childId && <SharedUpcomingPrepLinks childId={childId} medical={domainData.medical} />}
                        <MedicalSection data={domainData.medical} />
                      </SectionCard>
                    )}
                  </DomainTabContent>
                </Tabs.Content>
              )}
              {child.scopes.includes('development') && (
                <Tabs.Content value="development">
                  <DomainTabContent error={domainErrors.development}>
                    {domainData.development && (
                      <SectionCard title={t('p2Share.detail.sec.development')} icon="🌱" accentColor="#22c55e">
                        <DevelopmentSection data={domainData.development} />
                      </SectionCard>
                    )}
                  </DomainTabContent>
                </Tabs.Content>
              )}
              {child.scopes.includes('goals') && (
                <Tabs.Content value="goals">
                  <DomainTabContent error={domainErrors.goals}>
                    {domainData.goals && <SharedGoalsSection childId={child.id} goals={domainData.goals} />}
                  </DomainTabContent>
                </Tabs.Content>
              )}
            </Box>
          </Tabs.Root>

          <Box style={{ marginTop: spacing.xl }}>
            <MyNotesPanel childId={child.id} therapySessions={domainData.therapy?.recentSessions} />
          </Box>
        </>
      ) : null}
    </Box>
  );
}

function DomainTabContent({ error, children }: { error?: string; children: ReactNode }) {
  if (error) {
    return (
      <GumroadCard color="cream" shadow="sm" padding="md">
        <Flex align="center" gap="2">
          <ExclamationTriangleIcon />
          <GumroadText level="body-sm" as="span">{error}</GumroadText>
        </Flex>
      </GumroadCard>
    );
  }
  return <>{children}</>;
}
