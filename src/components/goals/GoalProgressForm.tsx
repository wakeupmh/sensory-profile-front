import React, { useEffect, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { colors, shadows, radii, fonts } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import GumroadModal from '../design-system/GumroadModal';
import { therapyApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import type { TherapySessionSummary, TherapyType } from '../../types/therapy';
import type { CreateGoalProgressPayload } from '../../types/goals';
import { todayLocal } from '../../utils/date';

const THERAPY_TYPE_FALLBACK: Record<TherapyType, string> = {
  aba: 'ABA',
  ot: 'Terapia Ocupacional',
  fonoaudiologia: 'Fonoaudiologia',
  psicologia: 'Psicologia',
  fisioterapia: 'Fisioterapia',
};

interface GoalProgressFormProps {
  isOpen: boolean;
  onClose: () => void;
  childId: string;
  unit?: string | null;
  onSubmit: (payload: CreateGoalProgressPayload) => Promise<void>;
}

const inputStyle: React.CSSProperties = {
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

const textareaStyle: React.CSSProperties = { ...inputStyle, height: 'auto', padding: '10px 12px', resize: 'vertical', minHeight: '64px' };

const labelStyle: React.CSSProperties = {
  fontFamily: fonts.display,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.ink,
  marginBottom: '6px',
  display: 'block',
};

const GoalProgressForm: React.FC<GoalProgressFormProps> = ({ isOpen, onClose, childId, unit, onSubmit }) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const [value, setValue] = useState('');
  const [recordedOn, setRecordedOn] = useState(todayLocal);
  const [notes, setNotes] = useState('');
  const [therapySessionId, setTherapySessionId] = useState('');
  const [sessions, setSessions] = useState<TherapySessionSummary[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !childId) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const result = await therapyApi.getSessions(token, { childId, limit: 20 });
        if (!cancelled) setSessions(result.data);
      } catch {
        // optional linkage — silently ignore fetch failure
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen, childId, getToken]);

  const reset = () => {
    setValue('');
    setRecordedOn(todayLocal());
    setNotes('');
    setTherapySessionId('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (value === '') return;
    setSubmitting(true);
    try {
      await onSubmit({
        value: Number(value),
        // Meio-dia local: o dia escolhido continua o mesmo em qualquer fuso.
        recordedAt: new Date(`${recordedOn}T12:00:00`).toISOString(),
        notes: notes.trim() || undefined,
        therapySessionId: therapySessionId || undefined,
      });
      reset();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GumroadModal
      open={isOpen}
      onClose={handleClose}
      title={t('cGoals.progressForm.title')}
      variant="center"
      maxWidth="440px"
      closeDisabled={submitting}
    >
      <form onSubmit={handleSubmit}>
          <Flex direction="column" gap="3">
            <div>
              <label style={labelStyle} htmlFor="goalprog-valor">
                {t('cGoals.progressForm.value')} {unit ? `(${unit})` : ''} <span style={{ color: colors.error }} aria-hidden="true">*</span>
              </label>
              <input id="goalprog-valor" type="number" step="any" value={value} onChange={(e) => setValue(e.target.value)} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle} htmlFor="goalprog-data">{t('cGoals.progressForm.date')} <span style={{ color: colors.error }} aria-hidden="true">*</span></label>
              <input id="goalprog-data" type="date" value={recordedOn} onChange={(e) => setRecordedOn(e.target.value)} style={inputStyle} required />
            </div>
            {sessions.length > 0 && (
              <div>
                <label style={labelStyle} htmlFor="goalprog-vincular-a">{t('cGoals.progressForm.linkSession')}</label>
                <select id="goalprog-vincular-a" value={therapySessionId} onChange={(e) => setTherapySessionId(e.target.value)} style={inputStyle}>
                  <option value="">{t('cGoals.progressForm.none')}</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {new Date(s.occurredAt).toLocaleDateString(i18n.language)} — {t(`cGoals.therapyType.${s.therapyType}`, { defaultValue: THERAPY_TYPE_FALLBACK[s.therapyType] })}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label style={labelStyle} htmlFor="goalprog-observacao-500">
                {t('cGoals.progressForm.notes')}
                <span style={{ fontWeight: 400, color: colors['ink-muted'], marginLeft: '6px' }}>({notes.length}/500)</span>
              </label>
              <textarea id="goalprog-observacao-500" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('cGoals.progressForm.notesPh')} style={textareaStyle} />
            </div>
            <Flex gap="2" mt="2">
              <GumroadButton variant="primary" size="md" type="submit" disabled={submitting || value === ''} loading={submitting}>
                {submitting ? t('cGoals.saving') : t('cGoals.save')}
              </GumroadButton>
              <GumroadButton variant="secondary" size="md" type="button" onClick={handleClose}>
                {t('cGoals.cancel')}
              </GumroadButton>
            </Flex>
          </Flex>
        </form>
    </GumroadModal>
  );
};

export default GoalProgressForm;
