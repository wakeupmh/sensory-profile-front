import React from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { PlusIcon } from '@radix-ui/react-icons';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import HorizonGlyph from '../domain/HorizonGlyph';
import GumroadHeading from '../design-system/GumroadHeading';
import { GumroadText } from '../design-system/GumroadHeading';
import GumroadModal from '../design-system/GumroadModal';
import ComorbidityCard from './ComorbidityCard';
import ComorbidityForm from './ComorbidityForm';
import type { Comorbidity, CreateComorbidityPayload } from '../../types/medical';
import { usePanelCrud } from '../../hooks/usePanelCrud';
import { useToast } from '../../context/ToastContext';

interface ComorbiditiesPanelProps {
  isOpen: boolean;
  onClose: () => void;
  childId: string;
  comorbidities: Comorbidity[];
  onAdd: (payload: CreateComorbidityPayload) => Promise<void>;
  onEdit: (id: string, payload: Omit<CreateComorbidityPayload, 'childId'>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const ComorbiditiesPanel: React.FC<ComorbiditiesPanelProps> = ({
  isOpen,
  onClose,
  childId,
  comorbidities,
  onAdd,
  onEdit,
  onDelete,
}) => {
  const toast = useToast();
  const { t } = useTranslation();
  const {
    editingItem: editingComorbidity,
    setEditingItem: setEditingComorbidity,
    deletingId,
    setDeletingId,
    isLoading,
    setIsLoading,
    view,
    setView,
    startEdit,
  } = usePanelCrud<Comorbidity>({ isOpen, onClose });

  const handleAdd = async (payload: CreateComorbidityPayload | Omit<CreateComorbidityPayload, 'childId'>) => {
    setIsLoading(true);
    try {
      await onAdd(payload as CreateComorbidityPayload);
      setView('list');
      toast.success(t('p2Medical.comorb.added'));
    } catch {
      toast.error(t('p2Medical.saveError'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = async (payload: CreateComorbidityPayload | Omit<CreateComorbidityPayload, 'childId'>) => {
    if (!editingComorbidity) return;
    setIsLoading(true);
    try {
      await onEdit(editingComorbidity.id, payload as Omit<CreateComorbidityPayload, 'childId'>);
      setView('list');
      setEditingComorbidity(null);
      toast.success(t('p2Medical.changesSaved'));
    } catch {
      toast.error(t('p2Medical.saveError'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingId) return;
    setIsLoading(true);
    try {
      await onDelete(deletingId);
      setDeletingId(null);
      toast.success(t('p2Medical.comorb.removed'));
    } catch {
      toast.error(t('p2Medical.removeError'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <GumroadModal open={isOpen} onClose={onClose} title={t('p2Medical.comorb.title')} closeDisabled={isLoading}>
      <>

        {view === 'list' && (
          <>
            <GumroadButton
              variant="primary"
              size="md"
              onClick={() => setView('add')}
              style={{ width: '100%', marginBottom: '16px' }}
            >
              <Flex align="center" gap="1">
                <PlusIcon />
                {t('p2Medical.comorb.add')}
              </Flex>
            </GumroadButton>

            {comorbidities.length === 0 ? (
              <GumroadCard color="white" className="vela-paper" padding="lg" style={{ textAlign: 'center' }}>
                <HorizonGlyph size={44} />
                <GumroadText level="body-md" style={{ opacity: 0.7 }}>
                  {t('p2Medical.comorb.empty')}
                </GumroadText>
              </GumroadCard>
            ) : (
              <Flex direction="column" gap="3">
                {comorbidities.map((c) =>
                  deletingId === c.id ? (
                    <GumroadCard key={c.id} color="white" className="vela-paper vela-confirm" padding="md" shadow="md">
                      <GumroadText level="body-md">
                        {t('p2Medical.meds.confirm', { name: c.conditionName })}
                      </GumroadText>
                      <Flex gap="2" mt="2">
                        <GumroadButton
                          variant="danger"
                          size="sm"
                          onClick={handleConfirmDelete}
                          disabled={isLoading}
                        >
                          {t('p2Medical.remove')}
                        </GumroadButton>
                        <GumroadButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingId(null)}
                        >
                          {t('p2Medical.cancel')}
                        </GumroadButton>
                      </Flex>
                    </GumroadCard>
                  ) : (
                    <ComorbidityCard
                      key={c.id}
                      comorbidity={c}
                      onEdit={startEdit}
                      onDelete={(id) => setDeletingId(id)}
                    />
                  )
                )}
              </Flex>
            )}
          </>
        )}

        {view === 'add' && (
          <>
            <GumroadHeading level="title-md" style={{ marginBottom: '16px' }}>
              {t('p2Medical.comorb.new')}
            </GumroadHeading>
            <ComorbidityForm
              childId={childId}
              onSubmit={handleAdd}
              onCancel={() => setView('list')}
              loading={isLoading}
            />
          </>
        )}

        {view === 'edit' && (
          <>
            <GumroadHeading level="title-md" style={{ marginBottom: '16px' }}>
              {t('p2Medical.comorb.edit')}
            </GumroadHeading>
            <ComorbidityForm
              childId={childId}
              initialValues={editingComorbidity ?? {}}
              onSubmit={handleEdit}
              onCancel={() => setView('list')}
              loading={isLoading}
            />
          </>
        )}
      </>
    </GumroadModal>
  );
};

export default ComorbiditiesPanel;
