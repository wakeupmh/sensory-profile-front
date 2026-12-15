import { useRef, useState, type ChangeEvent, type CSSProperties, type FC } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii, shadows } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { documentApi, medicationApi, reminderApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { PrescriptionReading } from '../../types/prescription';
import {
  type PrescriptionDraftItem,
  formatIsoForDisplay,
  isIsoDate,
  renewalReminderDueAt,
  toDraftItems,
  toMedicationPayload,
} from './prescriptionPlan';

type Step = 'pick' | 'uploading' | 'reading' | 'unreadable' | 'review' | 'saving';

interface ReadPrescriptionFlowProps {
  childId: string;
  onCancel: () => void;
  /** Abre o formulário normal de remédio. */
  onAddByHand: () => void;
  /** Chamado depois de salvar; `created` é quantos remédios entraram. */
  onSaved: (created: number) => void | Promise<void>;
}

const inputStyle: CSSProperties = {
  width: '100%',
  height: '44px',
  padding: '0 12px',
  border: `2px solid ${colors.ink}`,
  borderRadius: radii.md,
  fontFamily: fonts.display,
  fontSize: '14px',
  color: colors.ink,
  backgroundColor: 'transparent',
  boxSizing: 'border-box',
  boxShadow: shadows.input,
};

const labelStyle: CSSProperties = {
  fontFamily: fonts.display,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.ink,
  marginBottom: '6px',
  display: 'block',
};

const ReadPrescriptionFlow: FC<ReadPrescriptionFlowProps> = ({ childId, onCancel, onAddByHand, onSaved }) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const toast = useToast();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>('pick');
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<PrescriptionReading | null>(null);
  const [items, setItems] = useState<PrescriptionDraftItem[]>([]);
  const [renew, setRenew] = useState(false);

  const validUntil = reading && isIsoDate(reading.validUntil) ? reading.validUntil : null;
  const renewalDueAt = validUntil ? renewalReminderDueAt(validUntil) : null;
  const checkedCount = items.filter((i) => i.checked && i.name.trim()).length;
  const busy = step === 'uploading' || step === 'reading' || step === 'saving';

  const handleFile = async (file: File) => {
    setError(null);
    setStep('uploading');
    let documentId: string;
    try {
      const token = await getToken();
      const today = new Date().toLocaleDateString(i18n.language);
      const { document, uploadUrl } = await documentApi.createUploadUrl(token, {
        childId,
        title: t('integrations.prescription.docTitle', { date: today }),
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      });
      await documentApi.uploadToPresignedUrl(uploadUrl, file);
      documentId = document.id;
    } catch {
      setStep('pick');
      setError(t('integrations.prescription.uploadError'));
      return;
    }

    setStep('reading');
    try {
      const token = await getToken();
      const result = await medicationApi.readPrescription(token, { childId, documentId });
      if (result.unreadable || !result.medications || result.medications.length === 0) {
        setStep('unreadable');
        return;
      }
      const nextValid = isIsoDate(result.validUntil) ? result.validUntil : null;
      setReading(result);
      setItems(toDraftItems(result.medications));
      setRenew(nextValid !== null && renewalReminderDueAt(nextValid) !== null);
      setStep('review');
    } catch {
      setStep('unreadable');
    }
  };

  const onPicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (file) void handleFile(file);
  };

  const updateItem = (key: string, patch: Partial<PrescriptionDraftItem>) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  const handleSave = async () => {
    if (!reading || checkedCount === 0) return;
    const chosen = items.filter((i) => i.checked && i.name.trim());
    setError(null);
    setStep('saving');

    let created = 0;
    let failed = 0;
    try {
      const token = await getToken();
      for (const item of chosen) {
        try {
          await medicationApi.create(token, toMedicationPayload(item, childId, reading));
          created += 1;
        } catch {
          failed += 1;
        }
      }
      if (created === 0) {
        setStep('review');
        setError(t('integrations.prescription.saveError'));
        return;
      }

      let reminderFailed = false;
      if (renew && renewalDueAt) {
        try {
          await reminderApi.create(token, {
            childId,
            title: t('integrations.prescription.renewTitle'),
            dueAt: renewalDueAt,
          });
        } catch {
          reminderFailed = true;
        }
      }

      if (failed > 0 || reminderFailed) toast.error(t('integrations.prescription.partialError'));
      else toast.success(t('integrations.prescription.saved', { count: created }));
      await onSaved(created);
    } catch {
      setStep('review');
      setError(t('integrations.prescription.saveError'));
    }
  };

  if (step === 'uploading' || step === 'reading') {
    return (
      <Flex direction="column" align="center" gap="3" py="6">
        <GumroadText level="body-md" as="p" role="status">
          {step === 'uploading'
            ? t('integrations.prescription.uploading')
            : t('integrations.prescription.reading')}
        </GumroadText>
      </Flex>
    );
  }

  if (step === 'unreadable') {
    return (
      <Flex direction="column" gap="3">
        <GumroadText level="body-md" as="p">{t('integrations.prescription.unreadable')}</GumroadText>
        <GumroadButton variant="primary" size="md" onClick={onAddByHand}>
          {t('integrations.prescription.addByHand')}
        </GumroadButton>
        <GumroadButton variant="secondary" size="md" onClick={() => { setError(null); setStep('pick'); }}>
          {t('integrations.prescription.tryAnother')}
        </GumroadButton>
        <GumroadButton variant="ghost" size="sm" onClick={onCancel}>
          {t('integrations.prescription.cancel')}
        </GumroadButton>
      </Flex>
    );
  }

  if (step === 'review' || step === 'saving') {
    const saving = step === 'saving';
    return (
      <Flex direction="column" gap="3">
        <GumroadHeading level="title-md">{t('integrations.prescription.reviewTitle')}</GumroadHeading>
        {reading?.doctorName && (
          <GumroadText level="body-sm" as="p" style={{ opacity: 0.8 }}>
            {t('integrations.prescription.doctor', { name: reading.doctorName })}
          </GumroadText>
        )}
        {validUntil && (
          <GumroadText level="body-sm" as="p" style={{ opacity: 0.8 }}>
            {t('integrations.prescription.validUntil', { date: formatIsoForDisplay(validUntil, i18n.language) })}
          </GumroadText>
        )}

        {items.map((item) => (
          <GumroadCard key={item.key} color="white" className="vela-paper" padding="md">
            <Flex align="center" gap="2" mb="3">
              <input
                type="checkbox"
                id={`rx-include-${item.key}`}
                checked={item.checked}
                disabled={saving}
                onChange={(e) => updateItem(item.key, { checked: e.currentTarget.checked })}
                style={{ width: '20px', height: '20px' }}
              />
              <label htmlFor={`rx-include-${item.key}`} style={{ ...labelStyle, marginBottom: 0 }}>
                {t('integrations.prescription.include', { name: item.name || '—' })}
              </label>
            </Flex>
            <Flex direction="column" gap="2" style={{ opacity: item.checked ? 1 : 0.5 }}>
              <div>
                <label style={labelStyle} htmlFor={`rx-name-${item.key}`}>{t('integrations.prescription.name')}</label>
                <input id={`rx-name-${item.key}`} value={item.name} disabled={saving}
                  onChange={(e) => updateItem(item.key, { name: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle} htmlFor={`rx-dose-${item.key}`}>{t('integrations.prescription.dose')}</label>
                <input id={`rx-dose-${item.key}`} value={item.dosage} disabled={saving}
                  onChange={(e) => updateItem(item.key, { dosage: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle} htmlFor={`rx-freq-${item.key}`}>{t('integrations.prescription.frequency')}</label>
                <input id={`rx-freq-${item.key}`} value={item.frequency} disabled={saving}
                  onChange={(e) => updateItem(item.key, { frequency: e.target.value })} style={inputStyle} />
              </div>
            </Flex>
          </GumroadCard>
        ))}

        {renewalDueAt && (
          <Flex align="center" gap="2">
            <input
              type="checkbox"
              id="rx-renew"
              checked={renew}
              disabled={saving}
              onChange={(e) => setRenew(e.currentTarget.checked)}
              style={{ width: '20px', height: '20px' }}
            />
            <label htmlFor="rx-renew" style={{ fontFamily: fonts.display, fontSize: '14px', color: colors.ink }}>
              {t('integrations.prescription.renewCheckbox')}
            </label>
          </Flex>
        )}

        <GumroadText level="caption" as="p" style={{ opacity: 0.7 }}>
          {t('integrations.prescription.footer')}
        </GumroadText>

        {error && (
          <GumroadText level="body-sm" as="p" role="alert" style={{ color: colors.error }}>
            {error}
          </GumroadText>
        )}

        <Flex gap="2" wrap="wrap" mt="2">
          <GumroadButton variant="primary" size="md" onClick={handleSave} disabled={saving || checkedCount === 0} loading={saving}>
            {saving
              ? t('integrations.prescription.saving')
              : t('integrations.prescription.saveButton', { count: checkedCount })}
          </GumroadButton>
          <GumroadButton variant="ghost" size="md" onClick={onCancel} disabled={saving}>
            {t('integrations.prescription.cancel')}
          </GumroadButton>
        </Flex>
      </Flex>
    );
  }

  // step === 'pick'
  return (
    <Flex direction="column" gap="3">
      <GumroadText level="body-sm" as="p" style={{ opacity: 0.8 }}>
        {t('integrations.prescription.intro')}
      </GumroadText>
      <GumroadButton variant="primary" size="md" onClick={() => cameraRef.current?.click()} disabled={busy}>
        {t('integrations.prescription.takePhoto')}
      </GumroadButton>
      <GumroadButton variant="secondary" size="md" onClick={() => fileRef.current?.click()} disabled={busy}>
        {t('integrations.prescription.pickFile')}
      </GumroadButton>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label={t('integrations.prescription.takePhoto')}
        onChange={onPicked}
        style={{ display: 'none' }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*,application/pdf"
        aria-label={t('integrations.prescription.pickFile')}
        onChange={onPicked}
        style={{ display: 'none' }}
      />
      {error && (
        <GumroadText level="body-sm" as="p" role="alert" style={{ color: colors.error }}>
          {error}
        </GumroadText>
      )}
      <GumroadButton variant="ghost" size="sm" onClick={onCancel}>
        {t('integrations.prescription.cancel')}
      </GumroadButton>
    </Flex>
  );
};

export default ReadPrescriptionFlow;
