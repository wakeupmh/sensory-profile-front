import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import { INSURANCE_DENIAL_STATUSES, type CreateInsuranceDenialPayload, type InsuranceDenial, type InsuranceDenialStatus } from '../../types/rights';
import { localIsoDate } from '../messages/messageValues';

interface DenialFormProps {
  childId: string;
  initial: InsuranceDenial | null;
  onSubmit: (payload: CreateInsuranceDenialPayload) => Promise<void>;
  onCancel: () => void;
}

const opt = (v: string): string | null => (v.trim() === '' ? null : v.trim());

/** Formulário de negativa. Quem salva é o pai/a mãe; a tela só mostra o erro. */
export default function DenialForm({ childId, initial, onSubmit, onCancel }: DenialFormProps) {
  const { t } = useTranslation();
  const uid = useId();
  const [deniedOn, setDeniedOn] = useState(initial?.deniedOn ?? localIsoDate());
  const [item, setItem] = useState(initial?.item ?? '');
  const [insurer, setInsurer] = useState(initial?.insurer ?? '');
  const [protocol, setProtocol] = useState(initial?.protocol ?? '');
  const [reason, setReason] = useState(initial?.reason ?? '');
  const [status, setStatus] = useState<InsuranceDenialStatus>(initial?.status ?? 'open');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!item.trim()) {
      setError(t('rights.denials.form.itemRequired'));
      return;
    }
    if (!deniedOn) {
      setError(t('rights.denials.form.dateRequired'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        childId,
        deniedOn,
        item: item.trim(),
        insurer: opt(insurer),
        protocol: opt(protocol),
        reason: opt(reason),
        status,
        notes: opt(notes),
      });
    } catch {
      setError(t('rights.denials.form.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="denial-form" onSubmit={submit} aria-labelledby={`${uid}-title`}>
      <h3 id={`${uid}-title`} className="rights-card__subtitle">
        {initial ? t('rights.denials.form.editTitle') : t('rights.denials.form.newTitle')}
      </h3>

      <label className="denial-form__field" htmlFor={`${uid}-date`}>
        {t('rights.denials.form.deniedOn')}
        <input id={`${uid}-date`} type="date" value={deniedOn} onChange={(e) => setDeniedOn(e.target.value)} max={localIsoDate()} required />
      </label>

      <label className="denial-form__field" htmlFor={`${uid}-item`}>
        {t('rights.denials.form.item')}
        <input id={`${uid}-item`} value={item} onChange={(e) => setItem(e.target.value)} maxLength={200} />
      </label>

      <label className="denial-form__field" htmlFor={`${uid}-insurer`}>
        {t('rights.denials.form.insurer')}
        <input id={`${uid}-insurer`} value={insurer} onChange={(e) => setInsurer(e.target.value)} maxLength={120} />
      </label>

      <label className="denial-form__field" htmlFor={`${uid}-protocol`}>
        {t('rights.denials.form.protocol')}
        <input id={`${uid}-protocol`} value={protocol} onChange={(e) => setProtocol(e.target.value)} maxLength={80} />
      </label>

      <label className="denial-form__field" htmlFor={`${uid}-reason`}>
        {t('rights.denials.form.reason')}
        <textarea id={`${uid}-reason`} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
      </label>

      <label className="denial-form__field" htmlFor={`${uid}-status`}>
        {t('rights.denials.form.status')}
        <select id={`${uid}-status`} value={status} onChange={(e) => setStatus(e.target.value as InsuranceDenialStatus)}>
          {INSURANCE_DENIAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`rights.denials.status.${s}`)}
            </option>
          ))}
        </select>
      </label>

      <label className="denial-form__field" htmlFor={`${uid}-notes`}>
        {t('rights.denials.form.notes')}
        <textarea id={`${uid}-notes`} value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
      </label>

      <div role="alert" aria-live="assertive">
        {error && <p className="denial-form__error">{error}</p>}
      </div>

      <div className="denial-form__actions">
        <GumroadButton type="submit" variant="primary" size="sm" loading={saving}>
          {t('rights.denials.form.save')}
        </GumroadButton>
        <GumroadButton type="button" variant="secondary" size="sm" onClick={onCancel}>
          {t('rights.denials.form.cancel')}
        </GumroadButton>
      </div>
    </form>
  );
}
