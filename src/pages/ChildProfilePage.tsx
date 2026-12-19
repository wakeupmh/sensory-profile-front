import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, DropdownMenu, Flex } from '@radix-ui/themes';
import {
  ArrowLeftIcon,
  Pencil1Icon,
  Share1Icon,
  GroupIcon,
  BadgeIcon,
  ChatBubbleIcon,
  ActivityLogIcon,
  CalendarIcon,
  DownloadIcon,
  FaceIcon, IdCardIcon,
  DotsHorizontalIcon,
  BarChartIcon,
  TargetIcon,
  ArchiveIcon,
  LoopIcon,
} from '@radix-ui/react-icons';
import { childApi, dataExportApi } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { borders, colors, spacing, tapTargetStyle } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import GumroadModal from '../components/design-system/GumroadModal';
import { SKIES, waveSvg } from '../components/smart-forms/conversation/SkyVoyage';
import { dayPart } from '../components/smart-forms/conversation/companion';
import { ErrorState } from '../components/domain/ErrorState';
import DomainStatsCard from '../components/child-profile/DomainStatsCard';
import UnifiedTimeline from '../components/child-profile/UnifiedTimeline';
import BehaviorInsightsPanel from '../components/behavior-insights/BehaviorInsightsPanel';
import PatternsCard from '../components/behavior-insights/PatternsCard';
import RemindersWidget from '../components/reminders/RemindersWidget';
import ConsultationBriefModal from '../components/consolidated-report/ConsultationBriefModal';
import ChildForm, { ChildFormValue } from '../components/sensory-profile/ChildForm';
import { ChildProfileSkeleton } from '../components/skeletons/PageSkeletons';
import { formatLocalDate } from '../utils/date';
import { apiErrorDetail } from '../utils/apiError';
import type { ChildProfile } from '../types/child';
import SectionHint from '../components/hints/SectionHint';

const PERIOD_OPTIONS = [30, 60, 90];

function childProfileToFormValue(profile: ChildProfile): ChildFormValue {
  return {
    name: profile.child.name,
    birthDate: profile.child.birthDate ?? '',
    gender: profile.child.gender ?? '',
    nationalIdentity: profile.child.nationalIdentity ?? '',
    otherInfo: profile.child.notes ?? '',
  };
}

const ChildProfilePage = () => {
  const { childId } = useParams<{ childId: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [part] = useState(() => dayPart(new Date()));
  const sky = SKIES[part];
  const skyInk = part === 'dusk' || part === 'night' ? '#FFFFFF' : '#0A0A1A';
  const { getToken } = useAuthContext();
  const toast = useToast();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [profile, setProfile] = useState<ChildProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [periodDays, setPeriodDays] = useState(30);
  const [briefModalOpen, setBriefModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleExportData = async () => {
    if (!childId) return;
    setExporting(true);
    try {
      const token = await getTokenRef.current();
      const { downloadUrl } = await dataExportApi.request(token, childId);
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
      toast.success(t('p1Profile.exportReady'), t('p1Profile.exportReadyDesc'));
    } catch {
      toast.error(t('p1Profile.exportFail'));
    } finally {
      setExporting(false);
    }
  };

  const [isEditing, setIsEditing] = useState(false);
  const [editFormValue, setEditFormValue] = useState<ChildFormValue>({ name: '', birthDate: '', gender: '', nationalIdentity: '', otherInfo: '' });
  const [editBaseline, setEditBaseline] = useState<ChildFormValue | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);

  // Só a resposta do pedido mais recente vale: trocar o período rápido cancela
  // o pedido anterior e evita sobrescrever a resposta nova com uma antiga.
  const latestRequest = useRef(0);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const fetchProfile = useCallback(async (period: number) => {
    if (!childId) return;
    fetchAbortRef.current?.abort();
    const ctrl = new AbortController();
    fetchAbortRef.current = ctrl;
    const request = ++latestRequest.current;
    try {
      setLoading(true);
      setError(null);
      const token = await getTokenRef.current();
      if (ctrl.signal.aborted || request !== latestRequest.current) return;
      const data = await childApi.getProfile(childId, token, period, ctrl.signal);
      if (!ctrl.signal.aborted && request === latestRequest.current) setProfile(data);
    } catch {
      if (!ctrl.signal.aborted && request === latestRequest.current) setError(t('p1Profile.errLoad'));
    } finally {
      if (!ctrl.signal.aborted && request === latestRequest.current) setLoading(false);
    }
  }, [childId, t]);

  useEffect(() => {
    fetchProfile(periodDays);
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, [fetchProfile, periodDays]);

  const handlePeriodChange = (days: number) => {
    setPeriodDays(days);
  };

  const handleStartEdit = () => {
    if (!profile) return;
    const initial = childProfileToFormValue(profile);
    setEditFormValue(initial);
    setEditBaseline(initial);
    setSaveError(null);
    setIsEditing(true);
  };

  const confirmDiscardEdit = () => {
    setDiscardModalOpen(false);
    setIsEditing(false);
    setEditBaseline(null);
    setSaveError(null);
  };

  const handleCancelEdit = () => {
    const isDirty =
      editBaseline !== null &&
      JSON.stringify(editFormValue) !== JSON.stringify(editBaseline);
    if (isDirty) {
      setDiscardModalOpen(true);
      return;
    }
    confirmDiscardEdit();
  };

  const handleSaveEdit = async () => {
    if (!childId) return;
    setSaveError(null);
    setEditSaving(true);
    try {
      const token = await getTokenRef.current();
      const payload = {
        name: editFormValue.name.trim(),
        ...(editFormValue.birthDate ? { birthDate: editFormValue.birthDate } : {}),
        gender: editFormValue.gender ? (editFormValue.gender as 'male' | 'female' | 'other') : null,
        nationalIdentity: (editFormValue.nationalIdentity ?? '').trim() || null,
        otherInfo: (editFormValue.otherInfo ?? '').trim() || null,
      };
      await childApi.update(childId, payload, token);
      setIsEditing(false);
      setEditBaseline(null);
      await fetchProfile(periodDays);
    } catch (err) {
      setSaveError(apiErrorDetail(err) ?? t('p1Profile.errSave'));
    } finally {
      setEditSaving(false);
    }
  };

  const stats = profile?.stats;
  const child = profile?.child;

  return (
    <Box>
      {/* Back button */}
      <Box style={{ marginBottom: spacing.md }}>
        <GumroadButton variant="secondary" size="sm" onClick={() => navigate('/children')}>
          <ArrowLeftIcon aria-hidden="true" />
          {t('p1Profile.back')}
        </GumroadButton>
      </Box>

      <SectionHint id="child">{t('hints.child')}</SectionHint>
      {/* Error */}
      {error && (
        <Box mb="5">
          <ErrorState message={error} onRetry={() => fetchProfile(periodDays)} retryLabel={t('p1Common.retry')} />
        </Box>
      )}

      {loading ? (
        <ChildProfileSkeleton />
      ) : profile && child ? (
        <>
          {/* Header card */}
          <GumroadCard
            color="cream"
            shadow="md"
            padding="lg"
            className={isEditing ? undefined : 'vela-sky-hero'}
            style={{
              marginBottom: spacing.lg,
              // The child's page opens under the caregiver's own sky; editing returns to paper.
              background: isEditing ? colors['surface-cream'] : sky.sky,
              color: isEditing ? colors.ink : skyInk,
              padding: isEditing ? spacing.xl : `${spacing.xl} ${spacing.xl} 52px`,
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {!isEditing && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 18,
                  background: sky.sea,
                  pointerEvents: 'none',
                  zIndex: 0,
                }}
              >
                <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(sky.sea), backgroundRepeat: 'repeat-x' }} />
              </div>
            )}
            <Flex justify="between" align="start" gap="3" wrap="wrap" style={{ position: 'relative', zIndex: 1 }}>
              <Box style={{ flex: '1 1 220px', minWidth: 'min(220px, 100%)' }}>
                <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs, wordBreak: 'break-word' }}>
                  {child.name}
                </GumroadHeading>
                {child.birthDate && (
                  <GumroadText level="body-sm" as="p" color={isEditing ? colors['ink-muted'] : skyInk} style={{ opacity: isEditing ? 1 : 0.9 }}>
                    {t('p1Profile.birth', { date: formatLocalDate(child.birthDate, i18n.language) })}
                  </GumroadText>
                )}
              </Box>
              {!isEditing && (
                <Flex gap="2" wrap="wrap">
                  <GumroadButton variant="secondary" size="md" onClick={handleStartEdit}>
                    <Pencil1Icon aria-hidden="true" />
                    {t('p1Profile.edit')}
                  </GumroadButton>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger>
                      <GumroadButton variant="secondary" size="md">
                        <DotsHorizontalIcon aria-hidden="true" />
                        {t('p1Profile.moreOptions')}
                      </GumroadButton>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      {[
                        { to: 'share', icon: <Share1Icon aria-hidden="true" />, label: t('p1Profile.share') },
                        { to: 'caregivers', icon: <GroupIcon aria-hidden="true" />, label: t('p1Profile.caregivers') },
                        { to: 'care-team', icon: <BadgeIcon aria-hidden="true" />, label: t('careTeam.manage.childLinkButton') },
                        { to: 'team-notes', icon: <ChatBubbleIcon aria-hidden="true" />, label: t('p1Profile.teamNotes') },
                        { to: 'access-log', icon: <ActivityLogIcon aria-hidden="true" />, label: t('p1Profile.accessLog') },
                        { to: 'ficha', icon: <IdCardIcon aria-hidden="true" />, label: t('p1Profile.ficha') },
                        { to: 'about', icon: <FaceIcon aria-hidden="true" />, label: t('about.menu') },
                      ].map((item) => (
                        <DropdownMenu.Item key={item.to} asChild style={{ minHeight: 44, gap: 8, fontSize: 15 }}>
                          <Link to={`/children/${childId}/${item.to}`}>
                            {item.icon}
                            {item.label}
                          </Link>
                        </DropdownMenu.Item>
                      ))}
                    </DropdownMenu.Content>
                  </DropdownMenu.Root>
                </Flex>
              )}
            </Flex>

            {child.notes && !isEditing && (
              <Box
                style={{
                  marginTop: spacing.sm,
                  padding: spacing.sm,
                  backgroundColor: 'rgba(255,255,255,0.86)',
                  color: '#0A0A1A',
                  borderRadius: '12px',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                <GumroadText level="body-sm" as="p">{child.notes}</GumroadText>
              </Box>
            )}

            {/* Edit form */}
            {isEditing && (
              <Box style={{ marginTop: spacing.md }}>
                <ChildForm
                  value={editFormValue}
                  onChange={(field, value) => setEditFormValue((prev) => ({ ...prev, [field]: value }))}
                  disabled={editSaving}
                />
                {saveError && (
                  <Box
                    role="alert"
                    mt="3"
                    style={{
                      padding: `${spacing.sm} ${spacing.md}`,
                      backgroundColor: colors['brand-salmon'],
                      border: borders.default,
                      borderRadius: '8px',
                    }}
                  >
                    <GumroadText level="body-sm" as="p" color={colors['ink-on-brand'] ?? colors.ink}>
                      {saveError}
                    </GumroadText>
                  </Box>
                )}
                <Flex gap="3" style={{ marginTop: spacing.md }}>
                  <GumroadButton
                    variant="primary"
                    size="sm"
                    onClick={handleSaveEdit}
                    disabled={editSaving || !editFormValue.name}
                  >
                    {editSaving ? t('p1Profile.saving') : t('p1Profile.save')}
                  </GumroadButton>
                  <GumroadButton variant="secondary" size="sm" onClick={handleCancelEdit} disabled={editSaving}>
                    {t('p1Profile.cancel')}
                  </GumroadButton>
                </Flex>
              </Box>
            )}
          </GumroadCard>

          <GumroadModal
            open={discardModalOpen}
            onClose={() => setDiscardModalOpen(false)}
            title={t('p1Profile.cancel')}
          >
            <GumroadText level="body-md" as="p" style={{ marginBottom: spacing.md }}>
              {t('p1Profile.discard')}
            </GumroadText>
            <Flex gap="3" justify="end">
              <GumroadButton variant="secondary" size="sm" onClick={() => setDiscardModalOpen(false)}>
                {t('p1Profile.cancel')}
              </GumroadButton>
              <GumroadButton variant="danger" size="sm" onClick={confirmDiscardEdit}>
                {t('p1Profile.discardConfirm', { defaultValue: 'Descartar' })}
              </GumroadButton>
            </Flex>
          </GumroadModal>

          {/* Reminders */}
          {childId && (
            <Box style={{ marginBottom: spacing.lg }}>
              <RemindersWidget childId={childId} />
            </Box>
          )}

          {/* Period selector */}
          <Box style={{ marginBottom: spacing.lg }}>
            <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.xs, fontWeight: 600 }}>
              {t('p1Profile.periodLabel')}
            </GumroadText>
            <Flex gap="2" wrap="wrap">
              {PERIOD_OPTIONS.map((days) => (
                <button
                  key={days}
                  type="button"
                  aria-pressed={periodDays === days}
                  onClick={() => handlePeriodChange(days)}
                  style={tapTargetStyle}
                >
                  <span
                    style={{
                      padding: '6px 16px',
                      border: borders.default,
                      borderRadius: '9999px',
                      fontFamily: 'Inter, sans-serif',
                      fontSize: '13px',
                      fontWeight: 600,
                      backgroundColor: periodDays === days ? colors.ink : 'transparent',
                      color: periodDays === days ? colors.canvas : colors.ink,
                      transition: 'background-color 0.12s ease, border-color 0.12s ease',
                    }}
                  >
                    {t('p1Profile.days', { count: days })}
                  </span>
                </button>
              ))}
            </Flex>
          </Box>

          {/* Stats grid */}
          {stats && (
            <Box style={{ marginBottom: spacing.lg }}>
              <GumroadHeading level="title-lg" as="h2" style={{ marginBottom: spacing.md }}>
                {t('p1Profile.summary')}
              </GumroadHeading>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: '12px',
                }}
              >
                <DomainStatsCard
                  label={t('p1Profile.assessments')}
                  count={stats.assessmentCount}
                  icon="🧠"
                  href={`/dashboard?childId=${childId}`}
                  accentColor="#C7B8FF"
                />
                <DomainStatsCard
                  label={t('p1Profile.logs')}
                  count={stats.logCount}
                  icon="📋"
                  href={`/logs?childId=${childId}`}
                  accentColor="#FFD93D"
                />
                <DomainStatsCard
                  label={t('p1Profile.sessions')}
                  count={stats.therapySessionCount}
                  icon="💉"
                  href={`/therapy?childId=${childId}`}
                  accentColor="#4ECDC4"
                />
                <DomainStatsCard
                  label={t('p1Profile.medications')}
                  count={stats.activeMedicationCount}
                  icon="💊"
                  href={`/medical?childId=${childId}`}
                  accentColor="#FF6B6B"
                />
                <DomainStatsCard
                  label={t('p1Profile.milestones')}
                  count={stats.achievedMilestoneCount}
                  icon="🌱"
                  href={`/evolucao?aba=desenvolvimento&childId=${childId}`}
                  accentColor="#B8F0C7"
                />
                <DomainStatsCard
                  label={t('p1Profile.eduPlans')}
                  count={stats.educationPlanCount}
                  icon="🎒"
                  href={`/education?childId=${childId}`}
                  accentColor="#A3D4FF"
                />
              </div>
            </Box>
          )}

          {/* Quick actions */}
          <Flex gap="3" wrap="wrap" style={{ marginBottom: spacing.xl }}>
            <GumroadButton variant="primary" size="md" asChild>
              <Link to={`/consolidated/${childId}`} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <BarChartIcon aria-hidden="true" /> {t('p1Profile.consolidated')}
              </Link>
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" asChild>
              <Link to={`/evolucao?aba=metas&childId=${childId}`} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <TargetIcon aria-hidden="true" /> {t('p1Profile.goals')}
              </Link>
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" asChild>
              <Link to={`/documents?childId=${childId}`} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <ArchiveIcon aria-hidden="true" /> {t('p1Profile.documents')}
              </Link>
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" onClick={() => setBriefModalOpen(true)}>
              <CalendarIcon aria-hidden="true" />
              {t('p1Profile.prepConsult')}
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" asChild>
              <Link to={`/children/${childId}/turno`} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <LoopIcon aria-hidden="true" /> {t('handoff.title')}
              </Link>
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" onClick={handleExportData} disabled={exporting}>
              <DownloadIcon aria-hidden="true" />
              {exporting ? t('p1Profile.exporting') : t('p1Profile.export')}
            </GumroadButton>
          </Flex>

          {/* Behavior insights */}
          {childId && (
            <Box style={{ marginBottom: spacing.xl }}>
              <BehaviorInsightsPanel childId={childId} />
            </Box>
          )}

          {childId && (
            <Box style={{ marginBottom: spacing.xl }}>
              <PatternsCard childId={childId} />
            </Box>
          )}

          {/* Timeline */}
          <Box>
            <GumroadHeading level="title-lg" as="h2" style={{ marginBottom: spacing.md }}>
              {t('p1Profile.timeline')}
            </GumroadHeading>
            {childId && <UnifiedTimeline childId={childId} />}
          </Box>
        </>
      ) : !error ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <GumroadText level="body-md" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.md }}>
            {t('p1Profile.notFound')}
          </GumroadText>
          <GumroadButton variant="primary" size="sm" asChild>
            <Link to="/children" style={{ textDecoration: 'none' }}>{t('p1Profile.toChildren')}</Link>
          </GumroadButton>
        </GumroadCard>
      ) : null}

      {childId && (
        <ConsultationBriefModal
          isOpen={briefModalOpen}
          onClose={() => setBriefModalOpen(false)}
          childId={childId}
          childName={profile?.child?.name}
        />
      )}
    </Box>
  );
};

// Uma instância por criança: ir de A para B (busca, link) sem desmontar
// manteria o formulário de A aberto, e salvar gravaria os dados de A em B.
export default function ChildProfileRoute() {
  const { childId } = useParams<{ childId: string }>();
  return <ChildProfilePage key={childId} />;
}
