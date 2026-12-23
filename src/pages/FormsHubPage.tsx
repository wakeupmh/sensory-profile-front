import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertDialog, Box, Flex } from '@radix-ui/themes';
import { FileTextIcon, PlusCircledIcon, ReaderIcon, TrashIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { smartFormApi } from '../services/api';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { useToast } from '../context/ToastContext';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { ErrorState } from '../components/domain/ErrorState';
import { borders, colors, fonts, radii, spacing } from '../theme/tokens';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import type { SmartFormSubmission, SmartFormTemplate } from '../types/smartForms';

type HubFilter = 'all' | 'draft' | 'completed' | 'templates';

export default function FormsHubPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const {
    children,
    childrenLoaded,
    childrenError,
    reloadChildren,
    selectedChildId,
    setSelectedChildId,
    effectiveChildId,
    getTokenRef,
  } = useDomainPage();

  const [filter, setFilter] = useState<HubFilter>('all');
  const [deletingSubmission, setDeletingSubmission] = useState<SmartFormSubmission | null>(null);
  const [creatingFromTemplate, setCreatingFromTemplate] = useState<string | null>(null);

  const {
    data: submissionsData,
    loading: loadingSubmissions,
    error: submissionsError,
    reload: reloadSubmissions,
    setData: setSubmissionsData,
  } = useDomainResource(
    (token) => smartFormApi.listSubmissions(token, { childId: effectiveChildId }),
    [effectiveChildId],
    { errorMessage: t('smartForms.hub.errLoad'), enabled: Boolean(effectiveChildId) },
  );

  const {
    data: templatesData,
    loading: loadingTemplates,
    reload: reloadTemplates,
  } = useDomainResource(
    (token) => smartFormApi.listTemplates(token),
    [],
    { errorMessage: t('smartForms.hub.errLoad'), enabled: Boolean(effectiveChildId) },
  );

  const submissions = useMemo(() => submissionsData ?? [], [submissionsData]);
  const templates = useMemo(() => (templatesData ?? []).filter((tpl) => tpl.status === 'ready'), [templatesData]);

  const filteredSubmissions = useMemo(() => {
    if (filter === 'draft') return submissions.filter((s) => s.status === 'draft');
    if (filter === 'completed') return submissions.filter((s) => s.status === 'completed');
    return submissions;
  }, [submissions, filter]);

  const handleUseTemplate = async (template: SmartFormTemplate) => {
    if (!effectiveChildId) return;
    setCreatingFromTemplate(template.id);
    try {
      const token = await getTokenRef.current();
      const created = await smartFormApi.createSubmission(token, {
        templateId: template.id,
        childId: effectiveChildId,
        title: template.title,
      });
      navigate(`/forms/${created.id}`);
    } catch {
      toast.error(t('smartForms.hub.errStartFromTemplate'));
    } finally {
      setCreatingFromTemplate(null);
    }
  };

  const handleDeleteSubmission = async () => {
    if (!deletingSubmission) return;
    const id = deletingSubmission.id;
    setDeletingSubmission(null);
    try {
      const token = await getTokenRef.current();
      await smartFormApi.deleteSubmission(token, id);
      setSubmissionsData((prev) => (prev ?? []).filter((s) => s.id !== id));
      toast.success(t('smartForms.hub.deleted'));
    } catch {
      toast.error(t('smartForms.hub.deleteFail'));
    }
  };

  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('smartForms.hub.title')} subtitle={t('smartForms.hub.subtitle')} />;
  }

  return (
    <Box>
      <Flex justify="between" align={{ initial: 'start', sm: 'center' }} mb="6" gap="4" direction={{ initial: 'column', sm: 'row' }}>
        <Box>
          <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
            {t('smartForms.hub.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
            {t('smartForms.hub.subtitle')}
          </GumroadText>
        </Box>
        {filteredSubmissions.length > 0 && (
          <GumroadButton variant="primary" size="md" onClick={() => navigate('/forms/new')} disabled={!effectiveChildId}>
            <PlusCircledIcon aria-hidden="true" />
            {t('smartForms.hub.uploadCta')}
          </GumroadButton>
        )}
      </Flex>

      <ChildSelector
        children={children}
        selectedChildId={selectedChildId}
        onChange={setSelectedChildId}
        loading={!childrenLoaded}
      />

      {childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !effectiveChildId ? null : (
        <>
          {/* Built-in Vela forms quick strip */}
          <GumroadCard color="cream" shadow="sm" padding="md" style={{ marginBottom: spacing.lg }}>
            <Flex justify="between" align="center" wrap="wrap" gap="3">
              <Box>
                <GumroadHeading level="title-sm" as="h2">
                  {t('smartForms.hub.builtInTitle')}
                </GumroadHeading>
                <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                  {t('smartForms.hub.builtInSubtitle')}
                </GumroadText>
              </Box>
              <Flex gap="2" wrap="wrap">
                <GumroadButton variant="secondary" size="sm" onClick={() => navigate('/assessment/new')}>
                  {t('smartForms.hub.openSensory')}
                </GumroadButton>
                <GumroadButton variant="secondary" size="sm" onClick={() => navigate('/anamnese/new')}>
                  {t('smartForms.hub.openAnamnese')}
                </GumroadButton>
              </Flex>
            </Flex>
          </GumroadCard>

          {/* Filter pills */}
          <Flex gap="2" wrap="wrap" mb="4" role="tablist" aria-label={t('smartForms.hub.filterAria')}>
            {(
              [
                { id: 'all', label: t('smartForms.hub.filterAll', { count: submissions.length }) },
                { id: 'draft', label: t('smartForms.hub.filterDrafts', { count: submissions.filter((s) => s.status === 'draft').length }) },
                { id: 'completed', label: t('smartForms.hub.filterCompleted', { count: submissions.filter((s) => s.status === 'completed').length }) },
                { id: 'templates', label: t('smartForms.hub.filterTemplates', { count: templates.length }) },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  style={{
                    minHeight: '44px',
                    padding: '8px 16px',
                    borderRadius: radii.pill,
                    border: active ? `2px solid ${colors.accent}` : borders.default,
                    backgroundColor: active ? colors['accent-soft'] : colors.surface,
                    color: active ? colors['accent-soft-ink'] : colors.ink,
                    fontFamily: fonts.display,
                    fontSize: '13px',
                    fontWeight: active ? 700 : 500,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    transition: 'background-color 140ms ease, border-color 140ms ease',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </Flex>

          {filter === 'templates' ? (
            loadingTemplates ? (
              <LoadingSpinner size="medium" />
            ) : templates.length === 0 ? (
              <GumroadCard color="cream" padding="xl" style={{ textAlign: 'center' }}>
                <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                  {t('smartForms.hub.emptyTemplates')}
                </GumroadText>
              </GumroadCard>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: spacing.md }}>
                {templates.map((tpl) => (
                  <GumroadCard key={tpl.id} color="white" shadow="sm" padding="md">
                    <Flex direction="column" gap="3">
                      <Flex align="center" gap="2">
                        <FileTextIcon aria-hidden="true" />
                        <GumroadHeading level="title-sm" as="h3">{tpl.title}</GumroadHeading>
                      </Flex>
                      <GumroadText level="caption" as="p" color={colors['ink-muted']}>
                        {t('smartForms.upload.pagesBadge', { pages: tpl.pageCount })}
                      </GumroadText>
                      <GumroadButton
                        variant="primary"
                        size="sm"
                        loading={creatingFromTemplate === tpl.id}
                        onClick={() => handleUseTemplate(tpl)}
                      >
                        {t('smartForms.hub.useTemplate')}
                      </GumroadButton>
                    </Flex>
                  </GumroadCard>
                ))}
              </div>
            )
          ) : loadingSubmissions ? (
            <Box py="8" style={{ display: 'flex', justifyContent: 'center' }}>
              <LoadingSpinner size="medium" text={t('smartForms.hub.loading')} />
            </Box>
          ) : submissionsError ? (
            <ErrorState message={submissionsError} onRetry={() => { void reloadSubmissions(); void reloadTemplates(); }} />
          ) : filteredSubmissions.length === 0 ? (
            <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
              <Flex direction="column" align="center" gap="3">
                <ReaderIcon width={36} height={36} aria-hidden="true" />
                <Box>
                  <GumroadHeading level="title-md" as="h3" style={{ marginBottom: spacing.xs }}>
                    {t('smartForms.hub.emptyTitle')}
                  </GumroadHeading>
                  <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                    {t('smartForms.hub.emptyBody')}
                  </GumroadText>
                </Box>
                <GumroadButton variant="primary" size="md" onClick={() => navigate('/forms/new')}>
                  {t('smartForms.hub.uploadCta')}
                </GumroadButton>
              </Flex>
            </GumroadCard>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: spacing.md }}>
              {filteredSubmissions.map((sub) => (
                <GumroadCard key={sub.id} color="white" shadow="sm" padding="md" className="vela-row">
                  <Flex direction="column" gap="3">
                    <Flex justify="between" align="start" gap="2">
                      <GumroadHeading level="title-sm" as="h3" style={{ flex: 1 }}>
                        {sub.title}
                      </GumroadHeading>
                      <span className="vela-status" data-tone={sub.status === 'completed' ? 'ok' : 'wait'}><span className="vela-dot" aria-hidden="true" />
                        {sub.status === 'completed' ? t('smartForms.hub.statusCompleted') : t('smartForms.hub.statusDraft')}
                      </span>
                    </Flex>

                    <GumroadText level="caption" as="p" color={colors['ink-muted']}>
                      {t('smartForms.hub.updatedAt', { date: new Date(sub.updatedAt).toLocaleDateString() })}
                    </GumroadText>

                    <Flex gap="2" wrap="wrap">
                      <GumroadButton variant="secondary" size="sm" onClick={() => navigate(`/forms/${sub.id}`)}>
                        {sub.status === 'completed' ? t('smartForms.hub.reviewAction') : t('smartForms.hub.continueAction')}
                      </GumroadButton>
                      <GumroadButton variant="ghost" size="sm" onClick={() => navigate(`/forms/${sub.id}?print=1`)}>
                        {t('smartForms.hub.printAction')}
                      </GumroadButton>
                      <GumroadButton
                        variant="ghost"
                        className="quiet-danger"
                        size="sm"
                        aria-label={t('smartForms.hub.deleteAria', {
                          title: sub.title,
                          defaultValue: `Excluir ${sub.title}`,
                        })}
                        onClick={() => setDeletingSubmission(sub)}
                      >
                        <TrashIcon aria-hidden="true" />
                      </GumroadButton>
                    </Flex>
                  </Flex>
                </GumroadCard>
              ))}
            </div>
          )}
        </>
      )}

      <AlertDialog.Root open={Boolean(deletingSubmission)} onOpenChange={(open) => !open && setDeletingSubmission(null)}>
        <AlertDialog.Content size="2">
          <AlertDialog.Title>{t('smartForms.hub.deleteTitle')}</AlertDialog.Title>
          <AlertDialog.Description size="2">
            {t('smartForms.hub.deleteBody')}
          </AlertDialog.Description>
          <Flex gap="3" mt="4" justify="end">
            <AlertDialog.Cancel>
              <GumroadButton variant="secondary" size="sm">{t('smartForms.hub.cancel')}</GumroadButton>
            </AlertDialog.Cancel>
            <AlertDialog.Action>
              <GumroadButton variant="danger" size="sm" onClick={handleDeleteSubmission}>
                {t('smartForms.hub.confirmDelete')}
              </GumroadButton>
            </AlertDialog.Action>
          </Flex>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </Box>
  );
}
