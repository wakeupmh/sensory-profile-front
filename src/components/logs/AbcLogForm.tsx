import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex, Box } from '@radix-ui/themes';
import { colors, shadows, radii, fonts, spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import DictateButton from '../design-system/DictateButton';
import type { AbcData } from '../../types/logs';

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  backgroundColor: 'transparent',
  border: `2px solid ${colors.ink}`,
  borderRadius: radii.md,
  boxShadow: shadows.input,
  fontFamily: fonts.body,
  fontSize: '15px',
  color: colors.ink,
  resize: 'vertical',
  minHeight: '72px',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: fonts.display,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.ink,
  marginBottom: spacing.xxs,
};

interface AbcLogFormProps {
  onSubmit: (data: AbcData) => void;
  /** Valores de um registro existente ("Adicionar detalhes"). */
  initial?: AbcData;
  isLoading?: boolean;
}

export default function AbcLogForm({ onSubmit, isLoading, initial }: AbcLogFormProps) {
  const { t } = useTranslation();
  const uid = useId();
  const [antecedent, setAntecedent] = useState(initial?.antecedent ?? '');
  const [behavior, setBehavior] = useState(initial?.behavior ?? '');
  const [consequence, setConsequence] = useState(initial?.consequence ?? '');
  const [intensity, setIntensity] = useState<1|2|3|4|5|null>(initial?.intensity ?? null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const nothingFilled = !antecedent.trim() && !behavior.trim() && !consequence.trim() && intensity === null;

  // Os três campos são opcionais; o backend exige texto, então o que ficar vazio vira "Não informado".
  // Só não salva se não houver nada nenhum (nem um campo nem a intensidade).
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nothingFilled) {
      setSubmitAttempted(true);
      return;
    }
    const notInformed = t('oneTapLog.notInformed');
    const data: AbcData = {
      antecedent: antecedent.trim() || notInformed,
      behavior: behavior.trim() || notInformed,
      consequence: consequence.trim() || notInformed,
      ...(intensity !== null ? { intensity } : {}),
    };
    onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Flex direction="column" gap="4">
        <Box>
          <label htmlFor={`${uid}-a`} style={labelStyle}>{t('p2Logs.abc.antecedent')}</label>
          <textarea
            id={`${uid}-a`}
            style={inputStyle}
            value={antecedent}
            onChange={e => setAntecedent(e.target.value)}
            placeholder={t('p2Logs.abc.antecedentPh')}
          />
          <DictateButton
            onText={(text) => setAntecedent((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()))}
            fieldLabel={t('p2Logs.abc.antecedent')}
          />
        </Box>

        <Box>
          <label htmlFor={`${uid}-b`} style={labelStyle}>{t('p2Logs.abc.behavior')}</label>
          <textarea
            id={`${uid}-b`}
            style={inputStyle}
            value={behavior}
            onChange={e => setBehavior(e.target.value)}
            placeholder={t('p2Logs.abc.behaviorPh')}
          />
          <DictateButton
            onText={(text) => setBehavior((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()))}
            fieldLabel={t('p2Logs.abc.behavior')}
          />
        </Box>

        <Box>
          <label htmlFor={`${uid}-c`} style={labelStyle}>{t('p2Logs.abc.consequence')}</label>
          <textarea
            id={`${uid}-c`}
            style={inputStyle}
            value={consequence}
            onChange={e => setConsequence(e.target.value)}
            placeholder={t('p2Logs.abc.consequencePh')}
          />
          <DictateButton
            onText={(text) => setConsequence((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()))}
            fieldLabel={t('p2Logs.abc.consequence')}
          />
        </Box>

        <Box>
          <div id={`${uid}-i`} style={labelStyle}>{t('p2Logs.abc.intensity')}</div>
          <Flex gap="2" role="group" aria-labelledby={`${uid}-i`}>
            {([1, 2, 3, 4, 5] as const).map(n => (
              <button className="press-in"
                key={n}
                type="button"
                onClick={() => setIntensity(intensity === n ? null : n)}
                title={t(`p2Logs.abc.i${n}`)}
                aria-label={t(`p2Logs.abc.i${n}`)}
                aria-pressed={intensity === n}
                style={{
                  flex: 1,
                  height: '44px',
                  backgroundColor: intensity === n ? colors['brand-yellow'] : colors.surface,
                  border: `2px solid ${colors.ink}`,
                  borderRadius: radii.md,
                  boxShadow: intensity === n ? shadows['button-active'] : shadows.button,
                  cursor: 'pointer',
                  fontFamily: fonts.display,
                  fontSize: '16px',
                  fontWeight: 700,
                  color: colors.ink,
                  transform: intensity === n ? 'translate(2px, 2px)' : 'translate(0, 0)',
                  transition: 'transform 0.1s ease, background-color 0.1s ease',
                }}
              >
                {n}
              </button>
            ))}
          </Flex>
        </Box>

        <GumroadButton type="submit" variant="primary" size="lg" disabled={isLoading}>
          {isLoading ? t('p2Logs.saving') : t('p2Logs.save')}
        </GumroadButton>

        {submitAttempted && nothingFilled && (
          <p role="alert" style={{ margin: 0, fontFamily: fonts.display, fontSize: '13px', color: colors.error }}>
            {t('simplifyLogs.abc.allEmpty')}
          </p>
        )}
        <p style={{ margin: 0, fontFamily: fonts.body, fontSize: '13px', color: colors['ink-muted'] }}>
          {t('simplifyLogs.abc.optionalHint')}
        </p>
      </Flex>
    </form>
  );
}
