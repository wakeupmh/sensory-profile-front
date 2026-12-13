import { useState, useEffect, useCallback, useRef } from 'react';
import { calculateAgeYears } from '../utils/date';
import { apiErrorDetail } from '../utils/apiError';
import { Box, Flex, AlertDialog } from '@radix-ui/themes';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlusIcon, Pencil1Icon, TrashIcon } from '@radix-ui/react-icons';
import { childApi, ChildData } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { colors, spacing } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import GumroadModal from '../components/design-system/GumroadModal';
import ChildForm, { ChildFormValue } from '../components/sensory-profile/ChildForm';
import { ChildrenListSkeleton } from '../components/skeletons/PageSkeletons';
import { ErrorState } from '../components/domain/ErrorState';
import axios from 'axios';
import HorizonGlyph from '../components/domain/HorizonGlyph';

const GENDER_KEYS = ['male', 'female', 'other'];

const emptyFormValue = (): ChildFormValue => ({
  name: '',
  birthDate: '',
  gender: '',
  nationalIdentity: '',
  otherInfo: '',
});

function childDataToFormValue(child: ChildData): ChildFormValue {
  return {
    name: child.name,
    birthDate: child.birthDate,
    gender: child.gender ?? '',
    nationalIdentity: child.nationalIdentity ?? '',
    otherInfo: child.otherInfo ?? '',
  };
}

interface ChildFormModalProps {
  open: boolean;
  title: string;
  value: ChildFormValue;
  onChange: (field: keyof ChildFormValue, value: string) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  error?: string | null;
}

// Bottom-sheet modal compartilhado por adicionar/editar criança
const ChildFormModal = ({ open, title, value, onChange, onSave, onCancel, saving, error }: ChildFormModalProps) => {
  const { t } = useTranslation();
  return (
  <GumroadModal open={open} onClose={onCancel} title={title} closeDisabled={saving}>
    <ChildForm value={value} onChange={onChange} disabled={saving} />
    {error && (
      <Box
        role="alert"
        mt="3"
        style={{
          padding: `${spacing.sm} ${spacing.md}`,
          backgroundColor: colors.surface,
          border: `1px solid ${colors.error}`,
          borderRadius: '8px',
        }}
      >
        <GumroadText level="body-sm" as="p" color={colors.error}>
          {error}
        </GumroadText>
      </Box>
    )}
    <Flex gap="3" mt="4">
      <GumroadButton
        variant="primary"
        size="sm"
        onClick={onSave}
        disabled={saving || !value.name || !value.birthDate}
      >
        {saving ? t('p1Children.saving') : t('p1Children.save')}
      </GumroadButton>
      <GumroadButton variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
        {t('p1Children.cancel')}
      </GumroadButton>
    </Flex>
  </GumroadModal>
  );
};

type ChildModalState =
  | { mode: 'closed' }
  | { mode: 'add'; value: ChildFormValue; saving: boolean; error: string | null }
  | { mode: 'edit'; childId: string; value: ChildFormValue; saving: boolean; error: string | null };

const Children = () => {
  const { t } = useTranslation();
  const [children, setChildren] = useState<ChildData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ChildModalState>({ mode: 'closed' });
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);

  const { getToken, isLoaded, session } = useAuthContext();
  const toast = useToast();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const fetchChildren = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getTokenRef.current();
      const data = await childApi.list(token);
      setChildren(data);
      setError(null);
    } catch {
      setError(t('p1Children.errLoad'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  // O id, não o objeto `session`: o Supabase entrega um objeto novo a cada
  // evento (renovação de token, foco na aba), e cada um recarregava a página.
  const userId = session?.user?.id;
  useEffect(() => {
    if (isLoaded && userId) {
      fetchChildren();
    }
  }, [fetchChildren, isLoaded, userId]);

  const handleStartEdit = (child: ChildData) => {
    setModal({ mode: 'edit', childId: child.id, value: childDataToFormValue(child), saving: false, error: null });
  };

  const handleStartAdd = () => {
    setModal({ mode: 'add', value: emptyFormValue(), saving: false, error: null });
  };

  const handleCloseModal = () => {
    setModal({ mode: 'closed' });
  };

  const handleModalFieldChange = (field: keyof ChildFormValue, value: string) => {
    setModal((prev) => (prev.mode === 'closed' ? prev : { ...prev, value: { ...prev.value, [field]: value } }));
  };

  const handleSaveModal = async () => {
    if (modal.mode === 'closed') return;
    const current = modal;
    setModal((prev) => (prev.mode === 'closed' ? prev : { ...prev, saving: true, error: null }));
    try {
      const token = await getTokenRef.current();
      if (current.mode === 'edit') {
        const payload = {
          name: current.value.name.trim(),
          birthDate: current.value.birthDate,
          gender: current.value.gender ? (current.value.gender as 'male' | 'female' | 'other') : null,
          nationalIdentity: (current.value.nationalIdentity ?? '').trim() || null,
          otherInfo: (current.value.otherInfo ?? '').trim() || null,
        };
        await childApi.update(current.childId, payload, token);
        await fetchChildren();
        setModal({ mode: 'closed' });
        toast.success(t('p1Children.toastSaved'));
      } else {
        const nationalIdentity = (current.value.nationalIdentity ?? '').trim();
        const otherInfo = (current.value.otherInfo ?? '').trim();
        const payload = {
          name: current.value.name.trim(),
          birthDate: current.value.birthDate,
          ...(current.value.gender ? { gender: current.value.gender as 'male' | 'female' | 'other' } : {}),
          ...(nationalIdentity ? { nationalIdentity } : {}),
          ...(otherInfo ? { otherInfo } : {}),
        };
        await childApi.create(payload, token);
        await fetchChildren();
        setModal({ mode: 'closed' });
        toast.success(t('p1Children.toastAdded'));
      }
    } catch (err) {
      const fallback = current.mode === 'edit' ? t('p1Children.errSave') : t('p1Children.errCreate');
      const message = apiErrorDetail(err) ?? fallback;
      setModal((prev) => (prev.mode === 'closed' ? prev : { ...prev, saving: false, error: message }));
    }
  };

  const handleDelete = async (child: ChildData) => {
    setDeleteLoading(child.id);
    try {
      const token = await getTokenRef.current();
      await childApi.delete(child.id, token);
      setChildren((prev) => prev.filter((c) => c.id !== child.id));
      toast.success(t('p1Children.toastDeleted'));
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        toast.error(t('p1Children.errHasAssessments'));
      } else {
        setError(t('p1Children.errDelete'));
      }
    } finally {
      setDeleteLoading(null);
    }
  };

  return (
    <Box>
      {/* Header */}
      <Flex
        justify="between"
        align={{ initial: 'start', sm: 'center' }}
        mb="6"
        gap="4"
        direction={{ initial: 'column', sm: 'row' }}
      >
        <Box>
          <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
            {t('p1Children.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
            {t('p1Children.subtitle')}
          </GumroadText>
        </Box>
        <GumroadButton
          variant="primary"
          size="md"
          onClick={handleStartAdd}
          disabled={modal.mode === 'add'}
        >
          <PlusIcon aria-hidden="true" />
          {t('p1Children.add')}
        </GumroadButton>
      </Flex>

      {/* Error banner */}
      {error && (
        <Box mb="5">
          <ErrorState message={error} onRetry={fetchChildren} retryLabel={t('p1Common.retry')} />
        </Box>
      )}

      {/* Add / Edit form — bottom-sheet modal */}
      <ChildFormModal
        open={modal.mode !== 'closed'}
        title={modal.mode === 'edit' ? t('p1Children.editTitle') : t('p1Children.newTitle')}
        value={modal.mode !== 'closed' ? modal.value : emptyFormValue()}
        onChange={handleModalFieldChange}
        onSave={handleSaveModal}
        onCancel={handleCloseModal}
        saving={modal.mode !== 'closed' ? modal.saving : false}
        error={modal.mode !== 'closed' ? modal.error : null}
      />

      {/* Content */}
      {loading ? (
        <ChildrenListSkeleton />
      ) : !error && children.length === 0 && modal.mode !== 'add' ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <HorizonGlyph size={56} />
            <Box>
              <GumroadHeading level="title-md" as="h3" style={{ marginBottom: spacing.xs }}>
                {t('p1Children.emptyTitle')}
              </GumroadHeading>
              <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
                {t('p1Children.emptyBody')}
              </GumroadText>
            </Box>
            <GumroadButton variant="primary" size="md" onClick={handleStartAdd}>
              <PlusIcon aria-hidden="true" />
              {t('p1Children.add')}
            </GumroadButton>
          </Flex>
        </GumroadCard>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: '20px',
          }}
        >
          {children.map((child, i) => {
            return (
              <GumroadCard
                key={child.id}
                color="white"
                shadow="md"
                padding="lg"
                className="stagger-item vela-row vela-stretch"
                style={{ ['--i' as string]: Math.min(i, 8) }}
              >
                <Flex direction="column" gap="3" style={{ height: '100%' }}>
                  {(
                    <>
                      {/* Card header */}
                      <Flex justify="between" align="start" gap="2">
                        <GumroadHeading
                          level="title-lg"
                          as="h3"
                          style={{ wordBreak: 'break-word', flex: 1 }}
                        >
                          {child.name}
                        </GumroadHeading>
                        {child.gender && (
                          <span className="vela-status">
                            {GENDER_KEYS.includes(child.gender) ? t(`p1Children.${child.gender}`) : child.gender}
                          </span>
                        )}
                      </Flex>

                      {/* Details */}
                      <Flex direction="column" gap="1">
                        {child.birthDate && (
                          <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
                            <strong>{t('p1Children.age')}</strong> {t('p1Children.years', { count: Math.max(calculateAgeYears(child.birthDate), 0) })}
                          </GumroadText>
                        )}
                        {child.nationalIdentity && (
                          <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
                            <strong>{t('p1Children.document')}</strong> {child.nationalIdentity}
                          </GumroadText>
                        )}
                        {child.otherInfo && (
                          <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>
                            <strong>{t('p1Children.notes')}</strong> {child.otherInfo}
                          </GumroadText>
                        )}
                      </Flex>

                      {/* Actions */}
                      <Flex gap="2" mt="auto" pt="2" wrap="wrap">
                        <GumroadButton variant="ghost" size="sm" asChild style={{ flex: '1 1 auto', whiteSpace: 'nowrap' }}>
                          <Link
                            className="vela-stretch-link"
                            to={`/children/${child.id}`}
                            aria-label={t('p1Children.viewProfileFor', { name: child.name })}
                            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                          >
                            {t('p1Children.viewProfile')}
                          </Link>
                        </GumroadButton>
                        <GumroadButton
                          variant="ghost"
                          size="sm"
                          className="vela-above"
                          onClick={() => handleStartEdit(child)}
                          aria-label={t('p1Children.editFor', { name: child.name })}
                          style={{ flex: '1 1 auto', whiteSpace: 'nowrap' }}
                        >
                          <Pencil1Icon aria-hidden="true" />
                          {t('p1Children.edit')}
                        </GumroadButton>
                        <AlertDialog.Root>
                          <AlertDialog.Trigger>
                            <GumroadButton
                              variant="ghost" className="quiet-danger vela-above"
                              size="sm"
                              disabled={deleteLoading === child.id}
                              aria-label={t('p1Children.deleteFor', { name: child.name })}
                              style={{ flex: '1 1 auto', whiteSpace: 'nowrap' }}
                            >
                              <TrashIcon aria-hidden="true" />
                              {deleteLoading === child.id ? t('p1Children.deleting') : t('p1Children.delete')}
                            </GumroadButton>
                          </AlertDialog.Trigger>
                          <AlertDialog.Content size="2">
                            <AlertDialog.Title>{t('p1Children.deleteTitle')}</AlertDialog.Title>
                            <AlertDialog.Description size="2">
                              {t('p1Children.deleteConfirm', { name: child.name })}
                            </AlertDialog.Description>
                            <Flex gap="3" mt="4" justify="end">
                              <AlertDialog.Cancel>
                                <GumroadButton variant="secondary" size="sm">{t('p1Children.cancel')}</GumroadButton>
                              </AlertDialog.Cancel>
                              <AlertDialog.Action>
                                <GumroadButton variant="danger" size="sm" onClick={() => handleDelete(child)}>
                                  {t('p1Children.delete')}
                                </GumroadButton>
                              </AlertDialog.Action>
                            </Flex>
                          </AlertDialog.Content>
                        </AlertDialog.Root>
                      </Flex>
                    </>
                  )}
                </Flex>
              </GumroadCard>
            );
          })}
        </div>
      )}
    </Box>
  );
};

export default Children;
