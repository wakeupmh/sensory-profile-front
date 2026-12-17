import React, { useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { colors, shadows, radii, fonts } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import DictateButton from '../design-system/DictateButton';
import type { Goal, CreateGoalPayload, UpdateGoalPayload, GoalDomain, GoalMeasure, GoalStatus } from '../../types/goals';
import { SUPPORT_MAX, measureOf } from './goalProgress';
import { GOAL_DOMAIN_LABELS, GOAL_STATUS_LABELS } from '../../types/goals';

interface GoalFormProps {
  childId: string;
  initialValues?: Partial<Goal>;
  onSubmit: (payload: CreateGoalPayload | UpdateGoalPayload) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

const chip = (on: boolean): React.CSSProperties => ({
  minHeight: '44px',
  padding: '6px 14px',
  borderRadius: radii.pill,
  border: `2px solid ${colors.ink}`,
  background: on ? colors.ink : colors.surface,
  color: on ? colors.canvas : colors.ink,
  fontFamily: fonts.display,
  fontWeight: 600,
  fontSize: '14px',
  cursor: 'pointer',
});

const choice = (on: boolean): React.CSSProperties => ({
  flex: 1,
  minWidth: '200px',
  textAlign: 'left',
  padding: '12px 14px',
  borderRadius: radii.md,
  border: `2px solid ${on ? colors.accent : colors.ink}`,
  background: on ? colors['accent-soft'] : colors.surface,
  boxShadow: on ? `0 0 0 2px ${colors.accent}` : 'none',
  cursor: 'pointer',
  color: colors.ink,
  fontFamily: fonts.body,
});

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '44px',
  padding: '0 12px',
  border: `2px solid ${colors.ink}`,
  borderRadius: radii.md,
  fontFamily: fonts.display,
  fontSize: '16px',
  color: colors.ink,
  backgroundColor: 'transparent',
  boxSizing: 'border-box',
  boxShadow: shadows.input,
};

const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  height: 'auto',
  padding: '10px 12px',
  resize: 'vertical',
  minHeight: '64px',
};

const labelStyle: React.CSSProperties = {
  fontFamily: fonts.display,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.ink,
  marginBottom: '6px',
  display: 'block',
};

const domainOptions = Object.entries(GOAL_DOMAIN_LABELS) as [GoalDomain, string][];
const statusOptions = Object.entries(GOAL_STATUS_LABELS) as [GoalStatus, string][];

const GoalForm: React.FC<GoalFormProps> = ({ childId, initialValues = {}, onSubmit, onCancel, loading = false }) => {
  const { t } = useTranslation();
  const editing = Boolean(initialValues.id);
  const [title, setTitle] = useState(initialValues.title ?? '');
  const [domain, setDomain] = useState<GoalDomain>(initialValues.domain ?? 'comunicacao');
  // New goals start with the measure that fits almost everything; existing ones keep theirs.
  const [measure, setMeasure] = useState<GoalMeasure>(editing ? measureOf(initialValues) : 'support');
  const [description, setDescription] = useState(initialValues.description ?? '');
  const [criteria, setCriteria] = useState(initialValues.masteryCriteria ?? '');
  const [baseline, setBaseline] = useState(initialValues.baselineValue?.toString() ?? '0');
  const [target, setTarget] = useState(measureOf(initialValues) === 'number' ? initialValues.targetValue?.toString() ?? '' : '');
  const [unit, setUnit] = useState(initialValues.unit ?? '');
  const [status, setStatus] = useState<GoalStatus>(initialValues.status ?? 'active');
  const [targetDate, setTargetDate] = useState(initialValues.targetDate?.slice(0, 10) ?? '');
  const [submitting, setSubmitting] = useState(false);
  const hasDetails = Boolean(initialValues.masteryCriteria || initialValues.description || initialValues.targetDate);

  const numbers = measure === 'number';
  const isDisabled = submitting || loading || !title.trim() || (numbers && target === '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDisabled) return;
    setSubmitting(true);
    try {
      await onSubmit({
        childId,
        title: title.trim(),
        domain,
        measure,
        description: description.trim() || undefined,
        masteryCriteria: criteria.trim() || undefined,
        // Support goals run from full help (0) to on their own (SUPPORT_MAX).
        baselineValue: numbers ? Number(baseline) || 0 : null,
        targetValue: numbers ? Number(target) : SUPPORT_MAX,
        unit: numbers ? unit.trim() || undefined : null,
        status,
        targetDate: targetDate || undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Flex direction="column" gap="4">
        <div>
          <label style={{ ...labelStyle, fontSize: '16px' }} htmlFor="goal-titulo-da">
            {t('goalVoyage.form.what')} <span style={{ color: colors.error }} aria-hidden="true">*</span>
          </label>
          <input id="goal-titulo-da"
            type="text"
            maxLength={255}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('goalVoyage.form.whatPh')}
            style={{ ...inputStyle, height: '52px', fontSize: '16px' }}
            required
          />
        </div>

        <div role="group" aria-labelledby="goal-area-l">
          <span id="goal-area-l" style={labelStyle}>{t('goalVoyage.form.area')}</span>
          <Flex gap="2" wrap="wrap">
            {domainOptions.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={domain === value} onClick={() => setDomain(value)} style={chip(domain === value)} className="press-in">
                {t(`cGoals.domain.${value}`, { defaultValue: label })}
              </button>
            ))}
          </Flex>
        </div>

        <div role="radiogroup" aria-labelledby="goal-how-l">
          <span id="goal-how-l" style={labelStyle}>{t('goalVoyage.form.how')}</span>
          <Flex gap="2" wrap="wrap">
            {(['support', 'number'] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={measure === m} onClick={() => setMeasure(m)} style={choice(measure === m)}>
                <span style={{ display: 'block', fontFamily: fonts.display, fontWeight: 700, fontSize: '15px' }}>
                  {t(m === 'support' ? 'goalVoyage.form.howSupport' : 'goalVoyage.form.howNumber')}
                </span>
                <span style={{ display: 'block', marginTop: '2px', fontSize: '13px', color: colors['ink-muted'] }}>
                  {t(m === 'support' ? 'goalVoyage.form.howSupportHint' : 'goalVoyage.form.howNumberHint')}
                </span>
              </button>
            ))}
          </Flex>
        </div>

        {numbers && (
          <Flex gap="3" direction={{ initial: 'column', sm: 'row' }} className="sky-line">
            <div style={{ flex: 1 }}>
              <label style={labelStyle} htmlFor="goal-baseline">{t('goalVoyage.form.from')}</label>
              <input id="goal-baseline" type="number" step="any" inputMode="decimal" value={baseline} onChange={(e) => setBaseline(e.target.value)} style={inputStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle} htmlFor="goal-meta">
                {t('goalVoyage.form.to')} <span style={{ color: colors.error }} aria-hidden="true">*</span>
              </label>
              <input id="goal-meta" type="number" step="any" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} style={inputStyle} required />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle} htmlFor="goal-unidade">{t('goalVoyage.form.unit')}</label>
              <input id="goal-unidade" type="text" maxLength={30} value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={t('goalVoyage.form.unitPh')} style={inputStyle} />
            </div>
          </Flex>
        )}

        <details open={hasDetails} style={{ borderTop: `1px solid ${colors['border-subtle']}`, paddingTop: '12px' }}>
          <summary style={{ cursor: 'pointer', fontFamily: fonts.display, fontWeight: 600, fontSize: '14px', color: colors.ink, minHeight: '44px', padding: '11px 0', boxSizing: 'border-box' }}>
            {t('goalVoyage.form.more')}
          </summary>
          <Flex direction="column" gap="3" mt="3">
            <div>
              <label style={labelStyle} htmlFor="goal-criterio-de">{t('cGoals.form.criteria')}</label>
              <textarea id="goal-criterio-de" maxLength={1000} value={criteria} onChange={(e) => setCriteria(e.target.value)} placeholder={t('cGoals.form.criteriaPh')} style={textareaStyle} />
              <DictateButton onText={(text) => setCriteria((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, 1000))} fieldLabel={t('cGoals.form.criteria')} />
            </div>
            <div>
              <label style={labelStyle} htmlFor="goal-descricao">{t('cGoals.form.description')}</label>
              <textarea id="goal-descricao" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('cGoals.form.descriptionPh')} style={textareaStyle} />
              <DictateButton onText={(text) => setDescription((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, 1000))} fieldLabel={t('cGoals.form.description')} />
            </div>
            <Flex gap="3" direction={{ initial: 'column', sm: 'row' }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle} htmlFor="goal-data-alvo">{t('cGoals.form.targetDate')}</label>
                <input id="goal-data-alvo" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} style={inputStyle} />
              </div>
              {editing && (
                <div style={{ flex: 1 }}>
                  <label style={labelStyle} htmlFor="goal-status">{t('goalVoyage.form.status')}</label>
                  <select id="goal-status" value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)} style={inputStyle}>
                    {statusOptions.map(([value, label]) => (
                      <option key={value} value={value}>{t(`cGoals.status.${value}`, { defaultValue: label })}</option>
                    ))}
                  </select>
                </div>
              )}
            </Flex>
          </Flex>
        </details>

        <Flex gap="2" mt="1">
          <GumroadButton variant="primary" size="md" type="submit" disabled={isDisabled} loading={submitting || loading} style={{ flex: 1, minHeight: '48px' }}>
            {submitting || loading ? t('cGoals.saving') : t('cGoals.save')}
          </GumroadButton>
          <GumroadButton variant="secondary" size="md" type="button" onClick={onCancel}>
            {t('cGoals.cancel')}
          </GumroadButton>
        </Flex>
      </Flex>
    </form>
  );
};

export default GoalForm;
