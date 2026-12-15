import React, { useCallback, useEffect, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { FileTextIcon, PlusIcon } from '@radix-ui/react-icons';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import HorizonGlyph from '../domain/HorizonGlyph';
import GumroadHeading from '../design-system/GumroadHeading';
import { GumroadText } from '../design-system/GumroadHeading';
import GumroadModal from '../design-system/GumroadModal';
import MedicationCard from './MedicationCard';
import MedicationForm from './MedicationForm';
import ReadPrescriptionFlow from './ReadPrescriptionFlow';
import type { Medication, CreateMedicationPayload, UpdateMedicationPayload } from '../../types/medical';
import { usePanelCrud } from '../../hooks/usePanelCrud';
import { useToast } from '../../context/ToastContext';
import { useAuthContext } from '../../context/AuthContext';
import { medicationDoseApi } from '../../services/api';
import type { MedicationDose } from '../../types/medical';
import { confirmTap } from '../../utils/haptics';

interface MedicationsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  childId: string;
  medications: Medication[];
  onAdd: (payload: CreateMedicationPayload) => Promise<void>;
  onEdit: (id: string, payload: UpdateMedicationPayload) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  /** Chamado depois que a leitura de receita salva remédios; a página recarrega a lista. */
  onImported?: () => void | Promise<void>;
}

const MedicationsPanel: React.FC<MedicationsPanelProps> = ({
  isOpen,
  onClose,
  childId,
  medications,
  onAdd,
  onEdit,
  onDelete,
  onImported,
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
  const { getToken } = useAuthContext();
  const [doses, setDoses] = useState<MedicationDose[]>([]);
  const [givingId, setGivingId] = useState<string | null>(null);
  const [prescriptionOpen, setPrescriptionOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) setPrescriptionOpen(false);
  }, [isOpen]);

  // Doses das últimas 24 h: o cartão mostra quando foi a última.
  useEffect(() => {
    if (!isOpen || !childId) return;
    const controller = new AbortController();
    (async () => {
      try {
        const token = await getToken();
        const list = await medicationDoseApi.list(token, childId, controller.signal);
        if (!controller.signal.aborted) setDoses(list);
      } catch {
        // Sem a lista, o botão continua funcionando; só não mostra a última dose.
      }
    })();
    return () => controller.abort();
  }, [isOpen, childId, getToken]);

  const lastDoseOf = (medicationId: string) => doses.find((d) => d.medicationId === medicationId) ?? null;

  const undoDose = useCallback(async (dose: MedicationDose) => {
    setDoses((prev) => prev.filter((d) => d.id !== dose.id));
    try {
      const token = await getToken();
      await medicationDoseApi.remove(token, childId, dose.id);
    } catch {
      setDoses((prev) => [dose, ...prev].sort((a, b) => b.givenAt.localeCompare(a.givenAt)));
      toast.error(t('p2Medical.meds.dose.undoError'));
    }
  }, [childId, getToken, toast, t]);

  const handleGive = async (med: Medication) => {
    if (givingId) return;
    setGivingId(med.id);
    try {
      const token = await getToken();
      const dose = await medicationDoseApi.give(token, childId, med.id);
      confirmTap();
      setDoses((prev) => [dose, ...prev]);
      toast.success(t('p2Medical.meds.dose.given', { name: med.name }), undefined, {
        actions: [{ label: t('p2Medical.meds.dose.undo'), onClick: () => void undoDose(dose) }],
      });
    } catch {
      toast.error(t('p2Medical.meds.dose.error'));
    } finally {
      setGivingId(null);
    }
  };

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
        {view === 'list' && !prescriptionOpen && (
          <>
            <Flex gap="2" mb="4" wrap="wrap">
              <GumroadButton
                variant="primary"
                size="md"
                onClick={() => setView('add')}
                style={{ flex: '1 1 160px' }}
              >
                <Flex align="center" gap="1">
                  <PlusIcon />
                  {t('p2Medical.meds.add')}
                </Flex>
              </GumroadButton>
              <GumroadButton
                variant="secondary"
                size="md"
                onClick={() => setPrescriptionOpen(true)}
                style={{ flex: '1 1 160px' }}
              >
                <Flex align="center" gap="1">
                  <FileTextIcon />
                  {t('integrations.prescription.open')}
                </Flex>
              </GumroadButton>
            </Flex>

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
                      lastDose={lastDoseOf(med.id)}
                      onGive={med.active ? handleGive : undefined}
                      giving={givingId === med.id}
                    />
                  )
                )}
              </Flex>
            )}
          </>
        )}

        {view === 'list' && prescriptionOpen && (
          <>
            <GumroadHeading level="title-md" style={{ marginBottom: '16px' }}>
              {t('integrations.prescription.title')}
            </GumroadHeading>
            <ReadPrescriptionFlow
              childId={childId}
              onCancel={() => setPrescriptionOpen(false)}
              onAddByHand={() => {
                setPrescriptionOpen(false);
                setView('add');
              }}
              onSaved={async () => {
                setPrescriptionOpen(false);
                await onImported?.();
              }}
            />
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
