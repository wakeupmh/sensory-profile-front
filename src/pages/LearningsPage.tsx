import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import {
  Cross2Icon,
  MagicWandIcon,
  MagnifyingGlassIcon,
  PlusIcon,
} from '@radix-ui/react-icons';
import { AIRateLimitError, learningApi } from '../services/api';
import type { AIRateLimitInfo } from '../types/aiSummaries';
import {
  LEARNING_CATEGORIES,
  LEARNING_CATEGORY_COLORS,
  LEARNING_OUTCOMES,
  LEARNING_OUTCOME_COLORS,
  LEARNING_STATUSES,
  type CreateLearningPayload,
  type Learning,
  type LearningCategory,
  type LearningOutcome,
  type LearningQueryParams,
  type LearningStatus,
  type LearningSuggestion,
  type UpdateLearningPayload,
} from '../types/learnings';
import { useDomainPage } from '../hooks/useDomainPage';
import { useDomainResource } from '../hooks/useDomainResource';
import { useToast } from '../context/ToastContext';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { FilterPill } from '../components/domain/FilterPill';
import { ErrorState } from '../components/domain/ErrorState';
import { colors, fonts, radii, shadows, spacing } from '../theme/tokens';
import GumroadBadge from '../components/design-system/GumroadBadge';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import GumroadModal from '../components/design-system/GumroadModal';
import LearningCard from '../components/learnings/LearningCard';
import LearningForm from '../components/learnings/LearningForm';
import { DomainListSkeleton } from '../components/skeletons/PageSkeletons';
import HorizonGlyph from '../components/domain/HorizonGlyph';

type CategoryFilter = 'all' | LearningCategory;
type OutcomeFilter = 'all' | LearningOutcome;
type StatusFilter = 'all' | LearningStatus;

const PAGE_LIMIT = 20;
const SEARCH_DEBOUNCE_MS = 300;

function useCountdown(retryAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!retryAt) return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [retryAt]);
  if (!retryAt) return 0;
  return Math.max(0, Math.ceil((retryAt - now) / 1000));
}

function isAbortError(err: unknown, signal: AbortSignal): boolean {
  if (signal.aborted) return true;
  if (axios.isCancel(err)) return true;
  return err instanceof Error && (err.name === 'AbortError' || err.name === 'CanceledError');
}

export default function LearningsPage() {
  const { t } = useTranslation();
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

  const childNames = useMemo(() => new Map(children.map((c) => [c.id, c.name])), [children]);

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLearning, setEditingLearning] = useState<Learning | null>(null);

  const [deletingLearning, setDeletingLearning] = useState<Learning | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<LearningSuggestion[] | null>(null);
  const [savingSuggestionIdx, setSavingSuggestionIdx] = useState<number | null>(null);
  const [rateLimit, setRateLimit] = useState<AIRateLimitInfo | null>(null);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const extractAbortRef = useRef<AbortController | null>(null);
  const retrySeconds = useCountdown(retryAt);

  useEffect(() => {
    if (retryAt && retrySeconds === 0) setRetryAt(null);
  }, [retryAt, retrySeconds]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setDebouncedSearch(trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  useEffect(() => {
    extractAbortRef.current?.abort();
    extractAbortRef.current = null;
    setExtracting(false);
    setSuggestions(null);
    setExtractError(null);
  }, [effectiveChildId]);

  useEffect(() => {
    return () => {
      extractAbortRef.current?.abort();
      extractAbortRef.current = null;
    };
  }, []);

  const { data, loading, error, reload: fetchLearnings, setData } = useDomainResource(
    async (token, signal) => {
      const params: LearningQueryParams = {
        ...(selectedChildId ? { childId: selectedChildId } : {}),
        ...(categoryFilter !== 'all' ? { category: categoryFilter } : {}),
        ...(outcomeFilter !== 'all' ? { outcome: outcomeFilter } : {}),
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        page,
        limit: PAGE_LIMIT,
      };
      return learningApi.list(token, params, signal);
    },
    [selectedChildId, categoryFilter, outcomeFilter, statusFilter, debouncedSearch, page],
    { errorMessage: t('learnings.errors.load') },
  );

  const learnings = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  useEffect(() => {
    if (data && page > totalPages) {
      setPage(totalPages);
    }
  }, [data, page, totalPages]);

  const hasFilters =
    categoryFilter !== 'all' ||
    outcomeFilter !== 'all' ||
    statusFilter !== 'all' ||
    debouncedSearch !== '';

  const handleChildChange = (childId: string) => {
    setPage(1);
    setSelectedChildId(childId);
  };

  const handleOpenCreate = () => {
    setEditingLearning(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (learning: Learning) => {
    setEditingLearning(learning);
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingLearning(null);
  };

  const handleFormSubmit = async (payload: CreateLearningPayload | UpdateLearningPayload) => {
    const token = await getTokenRef.current();
    if (editingLearning) {
      await learningApi.update(token, editingLearning.id, payload as UpdateLearningPayload);
      toast.success(t('learnings.toast.updated'));
    } else {
      await learningApi.create(token, payload as CreateLearningPayload);
      toast.success(t('learnings.toast.created'));
    }
    handleCloseForm();
    await fetchLearnings();
  };

  const handleApply = async (learning: Learning) => {
    setApplyingId(learning.id);
    try {
      const token = await getTokenRef.current();
      const updated = await learningApi.apply(token, learning.id);
      setData((prev) =>
        prev
          ? {
              ...prev,
              data: prev.data.map((item) => (item.id === updated.id ? updated : item)),
            }
          : { data: [updated], total: 1, page: 1, limit: PAGE_LIMIT },
      );
      toast.success(t('learnings.toast.applied'));
    } catch {
      toast.error(t('learnings.errors.apply'));
    } finally {
      setApplyingId(null);
    }
  };

  const handleToggleArchive = async (learning: Learning) => {
    const nextStatus: LearningStatus = learning.status === 'archived' ? 'active' : 'archived';
    setArchivingId(learning.id);
    try {
      const token = await getTokenRef.current();
      await learningApi.update(token, learning.id, { status: nextStatus });
      toast.success(
        nextStatus === 'archived' ? t('learnings.toast.archived') : t('learnings.toast.restored'),
      );
      await fetchLearnings();
    } catch {
      toast.error(t('learnings.errors.archive'));
    } finally {
      setArchivingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingLearning) return;
    setDeleting(true);
    try {
      const token = await getTokenRef.current();
      await learningApi.delete(token, deletingLearning.id);
      setDeletingLearning(null);
      toast.success(t('learnings.toast.deleted'));
      await fetchLearnings();
    } catch {
      toast.error(t('learnings.errors.delete'));
    } finally {
      setDeleting(false);
    }
  };

  const handleSuggestFromLogs = async () => {
    if (!effectiveChildId || extracting || retrySeconds > 0) return;
    extractAbortRef.current?.abort();
    const controller = new AbortController();
    extractAbortRef.current = controller;

    setExtracting(true);
    setExtractError(null);
    try {
      const token = await getTokenRef.current();
      const { suggestions: items, rateLimit: rl } = await learningApi.extract(
        token,
        { childId: effectiveChildId, periodDays: 30 },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setSuggestions(items);
      setRateLimit(rl);
    } catch (err) {
      if (isAbortError(err, controller.signal)) return;
      if (err instanceof AIRateLimitError) {
        setRateLimit(err.info);
        if (err.info.retryAfterSeconds) {
          setRetryAt(Date.now() + err.info.retryAfterSeconds * 1000);
          setExtractError(null);
        } else {
          setExtractError(t('learnings.extract.rateLimitGeneric'));
        }
      } else {
        setExtractError(t('learnings.extract.error'));
      }
    } finally {
      if (!controller.signal.aborted) {
        setExtracting(false);
      }
    }
  };

  const handleSaveSuggestion = async (suggestion: LearningSuggestion, index: number) => {
    if (!effectiveChildId) return;
    setSavingSuggestionIdx(index);
    try {
      const token = await getTokenRef.current();
      await learningApi.create(token, {
        childId: effectiveChildId,
        category: suggestion.category,
        outcome: suggestion.outcome ?? 'effective',
        title: suggestion.title,
        summary: suggestion.summary,
        context: suggestion.context ?? undefined,
        actionTaken: suggestion.actionTaken ?? undefined,
        tags: suggestion.tags ?? [],
        confidence: suggestion.confidence ?? undefined,
        sourceType: suggestion.sourceType ?? 'ai_extracted',
        ...(suggestion.sourceId ? { sourceId: suggestion.sourceId } : {}),
      });
      setSuggestions((prev) => (prev ? prev.filter((_, i) => i !== index) : null));
      toast.success(t('learnings.toast.created'));
      await fetchLearnings();
    } catch {
      toast.error(t('learnings.errors.save'));
    } finally {
      setSavingSuggestionIdx(null);
    }
  };

  const quotaLabel = useMemo(() => {
    if (retryAt) return null;
    if (!rateLimit || rateLimit.remaining === null) return null;
    return t('learnings.extract.quota', {
      remaining: rateLimit.remaining,
      limit: rateLimit.limit,
    });
  }, [rateLimit, retryAt, t]);

  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('learnings.title')} subtitle={t('learnings.subtitle')} />;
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
            {t('learnings.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
            {t('learnings.subtitle')}
          </GumroadText>
        </Box>

        <Flex gap="2" wrap="wrap" align="center">
          <GumroadButton
            variant="secondary"
            size="md"
            onClick={handleSuggestFromLogs}
            disabled={!effectiveChildId || retrySeconds > 0}
            loading={extracting}
          >
            <MagicWandIcon aria-hidden="true" />
            {extracting ? t('learnings.suggesting') : t('learnings.suggestFromLogs')}
          </GumroadButton>

          <GumroadButton
            variant="primary"
            size="md"
            onClick={handleOpenCreate}
            disabled={!effectiveChildId}
          >
            <PlusIcon aria-hidden="true" />
            {t('learnings.newLearning')}
          </GumroadButton>
        </Flex>
      </Flex>

      {quotaLabel && (
        <GumroadText
          level="caption"
          as="p"
          style={{ opacity: 0.7, marginBottom: spacing.sm }}
        >
          {quotaLabel}
        </GumroadText>
      )}

      {retryAt && retrySeconds > 0 && (
        <GumroadCard
          color="yellow"
          shadow="sm"
          padding="md"
          role="status"
          style={{ marginBottom: spacing.md }}
        >
          <GumroadText level="body-sm" as="p">
            {t('learnings.extract.rateLimitSeconds', { seconds: retrySeconds })}
          </GumroadText>
        </GumroadCard>
      )}

      {extractError && (
        <GumroadCard
          color="salmon"
          shadow="sm"
          padding="md"
          role="alert"
          style={{ marginBottom: spacing.md }}
        >
          <GumroadText level="body-sm" as="p">
            {extractError}
          </GumroadText>
        </GumroadCard>
      )}

      {suggestions !== null && (
        <GumroadCard
          color="lavender"
          shadow="md"
          padding="lg"
          style={{ marginBottom: spacing.lg }}
        >
          <Flex justify="between" align="start" gap="3" mb="3">
            <Box>
              <GumroadHeading level="title-md" as="h2">
                {t('learnings.extract.panelTitle')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" style={{ opacity: 0.75 }}>
                {t('learnings.extract.panelSubtitle')}
              </GumroadText>
            </Box>
            <GumroadButton
              variant="secondary"
              size="sm"
              onClick={() => setSuggestions(null)}
              aria-label={t('learnings.extract.closePanel')}
            >
              <Cross2Icon aria-hidden="true" />
            </GumroadButton>
          </Flex>

          {suggestions.length === 0 ? (
            <GumroadText level="body-sm" as="p">
              {t('learnings.extract.empty')}
            </GumroadText>
          ) : (
            <Flex direction="column" gap="3">
              {suggestions.map((suggestion, index) => (
                <GumroadCard key={`${suggestion.title}-${index}`} color="white" shadow="sm" padding="md">
                  <Flex direction="column" gap="2">
                    <Flex gap="2" wrap="wrap">
                      <GumroadBadge color={LEARNING_CATEGORY_COLORS[suggestion.category]}>
                        {t(`learnings.categories.${suggestion.category}`)}
                      </GumroadBadge>
                      <GumroadBadge color={LEARNING_OUTCOME_COLORS[suggestion.outcome]}>
                        {t(`learnings.outcomes.${suggestion.outcome}`)}
                      </GumroadBadge>
                    </Flex>
                    <GumroadHeading level="title-sm" as="h3">
                      {suggestion.title}
                    </GumroadHeading>
                    <GumroadText level="body-sm" as="p">
                      {suggestion.summary}
                    </GumroadText>
                    {suggestion.actionTaken && (
                      <GumroadText level="caption" as="p" style={{ opacity: 0.8 }}>
                        <strong>{t('learnings.card.actionTaken')}:</strong> {suggestion.actionTaken}
                      </GumroadText>
                    )}
                    <Flex gap="2" wrap="wrap" mt="1">
                      <GumroadButton
                        variant="primary"
                        size="sm"
                        loading={savingSuggestionIdx === index}
                        onClick={() => handleSaveSuggestion(suggestion, index)}
                      >
                        {savingSuggestionIdx === index
                          ? t('learnings.extract.savingSuggestion')
                          : t('learnings.extract.saveSuggestion')}
                      </GumroadButton>
                      <GumroadButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setSuggestions((prev) =>
                            prev ? prev.filter((_, i) => i !== index) : null,
                          )
                        }
                      >
                        {t('learnings.extract.dismissSuggestion')}
                      </GumroadButton>
                    </Flex>
                  </Flex>
                </GumroadCard>
              ))}
            </Flex>
          )}
        </GumroadCard>
      )}

      <Flex gap="3" align="center" wrap="wrap" mb="4">
        <ChildSelector
          children={children}
          selectedChildId={selectedChildId}
          onChange={handleChildChange}
          loading={!childrenLoaded}
        />

        <Box style={{ flex: 1, minWidth: '220px', maxWidth: '420px', marginBottom: '16px', position: 'relative' }}>
          <label htmlFor="learnings-search" className="sr-only">
            {t('learnings.searchLabel')}
          </label>
          <MagnifyingGlassIcon
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
              color: colors.ink,
            }}
          />
          <input
            id="learnings-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('learnings.searchPlaceholder')}
            style={{
              width: '100%',
              height: '44px',
              padding: '0 36px 0 36px',
              border: `2px solid ${colors.ink}`,
              borderRadius: radii.md,
              backgroundColor: colors.surface,
              fontFamily: fonts.display,
              fontSize: '14px',
              color: colors.ink,
              boxShadow: shadows['card-sm'],
              boxSizing: 'border-box',
            }}
          />
          {searchInput && (
            <button
              type="button"
              aria-label={t('learnings.clearSearch')}
              onClick={() => {
                setSearchInput('');
                setDebouncedSearch('');
                setPage(1);
              }}
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: colors.ink,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '4px',
              }}
            >
              <Cross2Icon aria-hidden="true" />
            </button>
          )}
        </Box>
      </Flex>

      <Flex align="center" gap="2" mb="3" wrap="nowrap" className="filter-row">
        <GumroadText level="body-sm" as="span" style={{ opacity: 0.7, whiteSpace: 'nowrap' }}>
          {t('learnings.filters.category')}
        </GumroadText>
        {(['all', ...LEARNING_CATEGORIES] as CategoryFilter[]).map((value) => (
          <FilterPill
            key={value}
            active={categoryFilter === value}
            label={value === 'all' ? t('learnings.all') : t(`learnings.categories.${value}`)}
            onClick={() => {
              setPage(1);
              setCategoryFilter(value);
            }}
          />
        ))}
      </Flex>

      <Flex align="center" gap="2" mb="3" wrap="nowrap" className="filter-row">
        <GumroadText level="body-sm" as="span" style={{ opacity: 0.7, whiteSpace: 'nowrap' }}>
          {t('learnings.filters.outcome')}
        </GumroadText>
        {(['all', ...LEARNING_OUTCOMES] as OutcomeFilter[]).map((value) => (
          <FilterPill
            key={value}
            active={outcomeFilter === value}
            label={value === 'all' ? t('learnings.all') : t(`learnings.outcomes.${value}`)}
            onClick={() => {
              setPage(1);
              setOutcomeFilter(value);
            }}
          />
        ))}
      </Flex>

      <Flex align="center" gap="2" mb="5" wrap="nowrap" className="filter-row">
        <GumroadText level="body-sm" as="span" style={{ opacity: 0.7, whiteSpace: 'nowrap' }}>
          {t('learnings.filters.status')}
        </GumroadText>
        {(['all', ...LEARNING_STATUSES] as StatusFilter[]).map((value) => (
          <FilterPill
            key={value}
            active={statusFilter === value}
            label={value === 'all' ? t('learnings.all') : t(`learnings.statuses.${value}`)}
            onClick={() => {
              setPage(1);
              setStatusFilter(value);
            }}
          />
        ))}
      </Flex>

      {loading ? (
        <DomainListSkeleton />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={fetchLearnings}
          retryLabel={t('learnings.retry')}
        />
      ) : childrenError ? (
        <ErrorState message={childrenError} onRetry={reloadChildren} />
      ) : !childrenLoaded ? null : learnings.length === 0 ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <HorizonGlyph size={56} />
            <Box>
              <GumroadHeading level="title-md" as="h3" style={{ marginBottom: spacing.xs }}>
                {t('learnings.empty.title')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
                {hasFilters ? t('learnings.empty.filteredBody') : t('learnings.empty.body')}
              </GumroadText>
            </Box>
            {effectiveChildId && !hasFilters && (
              <GumroadButton variant="primary" size="md" onClick={handleOpenCreate}>
                <PlusIcon aria-hidden="true" />
                {t('learnings.empty.cta')}
              </GumroadButton>
            )}
          </Flex>
        </GumroadCard>
      ) : (
        <>
          <Flex direction="column" gap="3">
            {learnings.map((learning) => (
              <LearningCard
                key={learning.id}
                learning={learning}
                childName={!selectedChildId ? childNames.get(learning.childId) : undefined}
                applying={applyingId === learning.id}
                archiving={archivingId === learning.id}
                onApply={handleApply}
                onEdit={handleOpenEdit}
                onToggleArchive={handleToggleArchive}
                onDelete={(item) => setDeletingLearning(item)}
              />
            ))}
          </Flex>

          {totalPages > 1 && (
            <Flex justify="between" align="center" mt="5" gap="3" wrap="wrap">
              <GumroadText level="caption" as="span" style={{ opacity: 0.75 }}>
                {t('learnings.pagination.summary', {
                  shown: learnings.length,
                  total,
                })}
              </GumroadText>
              <Flex gap="2" align="center">
                <GumroadButton
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {t('learnings.pagination.previous')}
                </GumroadButton>
                <GumroadText level="caption" as="span">
                  {t('learnings.pagination.page', { page, totalPages })}
                </GumroadText>
                <GumroadButton
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  {t('learnings.pagination.next')}
                </GumroadButton>
              </Flex>
            </Flex>
          )}
        </>
      )}

      <LearningForm
        isOpen={formOpen}
        onClose={handleCloseForm}
        childId={editingLearning?.childId ?? effectiveChildId}
        childrenList={children}
        learning={editingLearning}
        onSubmit={handleFormSubmit}
      />

      <GumroadModal
        open={deletingLearning !== null}
        onClose={() => !deleting && setDeletingLearning(null)}
        title={t('learnings.deleteDialog.title')}
        variant="center"
        closeDisabled={deleting}
      >
        <Flex direction="column" gap="4">
          <GumroadText level="body-md" as="p">
            {t('learnings.deleteDialog.description', {
              title: deletingLearning?.title ?? '',
            })}
          </GumroadText>
          <Flex gap="2" justify="end">
            <GumroadButton
              variant="secondary"
              size="sm"
              disabled={deleting}
              onClick={() => setDeletingLearning(null)}
            >
              {t('learnings.deleteDialog.cancel')}
            </GumroadButton>
            <GumroadButton
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting
                ? t('learnings.deleteDialog.deleting')
                : t('learnings.deleteDialog.confirm')}
            </GumroadButton>
          </Flex>
        </Flex>
      </GumroadModal>
    </Box>
  );
}
