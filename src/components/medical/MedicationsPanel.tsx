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
import MedicationCard from './MedicationCard';
import MedicationForm from './MedicationForm';
import type { Medication, CreateMedicationPayload, UpdateMedicationPayload } from '../../types/medical';
import { usePanelCrud } from '../../hooks/usePanelCrud';
import { useToast } from '../../context/ToastContext';

interface MedicationsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  childId: string;
  medications: Medication[];
  onAdd: (payload: CreateMedicationPayload) => Promise<void>;
  onEdit: (id: string, payload: UpdateMedicationPayload) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const MedicationsPanel: React.FC<MedicationsPanelProps> = ({
  isOpen,
  onClose,
  childId,
  medications,
  onAdd,
  onEdit,
  onDelete,
}) => {
  const toast = useToast();
  const { t } = useTranslation();
  const {
    editingItem: editingMedication,
    setEditingItem: setEditingMedication,
    deletingId,
    setDeletingId,
    isLoading,
    setIsLoading,
    view,
    setView,
    startEdit,
  } = usePanelCrud<Medication>({ isOpen, onClose });

  const handleAdd = async (payload: CreateMedicationPayload | UpdateMedicationPayload) => {
    setIsLoading(true);
    try {
      await onAdd(payload as CreateMedicationPayload);
      setView('list');
      toast.success(t('p2Medical.meds.added'));
    } catch {
      toast.error(t('p2Medical.saveError'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = async (payload: CreateMedicationPayload | UpdateMedicationPayload) => {
    if (!editingMedication) return;
    setIsLoading(true);
    try {
      await onEdit(editingMedication.id, payload as UpdateMedicationPayload);
      setView('list');
      setEditingMedication(null);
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
      toast.success(t('p2Medical.meds.removed'));
    } catch {
      toast.error(t('p2Medical.removeError'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <GumroadModal open={isOpen} onClose={onClose} title={t('p2Medical.meds.title')} closeDisabled={isLoading}>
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
                {t('p2Medical.meds.add')}
              </Flex>
            </GumroadButton>

            {medications.length === 0 ? (
              <GumroadCard color="white" className="vela-paper" padding="lg" style={{ textAlign: 'center' }}>
                <HorizonGlyph size={44} />
                <GumroadText level="body-md" style={{ opacity: 0.7 }}>
                  {t('p2Medical.meds.empty')}
                </GumroadText>
              </GumroadCard>
            ) : (
              <Flex direction="column" gap="3">
                {medications.map((med) =>
                  deletingId === med.id ? (
                    <GumroadCard key={med.id} color="white" className="vela-paper vela-confirm" padding="md" shadow="md">
                      <GumroadText level="body-md">
                        {t('p2Medical.meds.confirm', { name: med.name })}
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
                    <MedicationCard
                      key={med.id}
                      medication={med}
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
              {t('p2Medical.meds.new')}
            </GumroadHeading>
            <MedicationForm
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
              {t('p2Medical.meds.edit')}
            </GumroadHeading>
            <MedicationForm
              childId={childId}
              initialValues={editingMedication ?? {}}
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

export default MedicationsPanel;
