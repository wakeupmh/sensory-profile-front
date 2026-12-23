import React, { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex, Box } from '@radix-ui/themes';
import { borders, colors, shadows, radii, fonts, spacing } from '../../theme/tokens';
import '../../styles/tasks.css';
import GumroadButton from '../design-system/GumroadButton';
import type { FoodData } from '../../types/logs';

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  backgroundColor: 'transparent',
  border: borders.default,
  borderRadius: radii.md,
  boxShadow: shadows.input,
  fontFamily: fonts.body,
  fontSize: '15px',
  color: colors.ink,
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

const MEAL_OPTIONS = ['cafe', 'almoco', 'jantar', 'lanche'] as const;

function parseList(raw: string): string[] {
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

interface FoodLogFormProps {
  onSubmit: (data: FoodData) => void;
  /** Valores de um registro existente ("Adicionar detalhes"). */
  initial?: FoodData;
  isLoading?: boolean;
}

export default function FoodLogForm({ onSubmit, isLoading, initial }: FoodLogFormProps) {
  const { t } = useTranslation();
  const uid = useId();
  const [meal, setMeal] = useState<FoodData['meal'] | null>(initial?.meal ?? null);
  const [amount, setAmount] = useState<FoodData['amount']>(initial?.amount);
  const [accepted, setAccepted] = useState((initial?.accepted ?? []).join(', '));
  const [refused, setRefused] = useState((initial?.refused ?? []).join(', '));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const acceptedList = parseList(accepted);
    const refusedList = parseList(refused);
    const data: FoodData = {
      ...(meal ? { meal } : {}),
      ...(amount ? { amount } : {}),
      ...(acceptedList.length > 0 ? { accepted: acceptedList } : {}),
      ...(refusedList.length > 0 ? { refused: refusedList } : {}),
    };
    onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Flex direction="column" gap="4">
        <Box>
          <div id={`${uid}-m`} style={labelStyle}>{t('p2Logs.food.meal')}</div>
          <Flex gap="2" wrap="wrap" role="group" aria-labelledby={`${uid}-m`}>
            {MEAL_OPTIONS.map((value) => (
              <button className="press-in"
                key={value}
                type="button"
                aria-pressed={meal === value}
                onClick={() => setMeal(meal === value ? null : value)}
                style={{
                  padding: '8px 14px',
                  backgroundColor: meal === value ? colors['brand-peach'] : colors.surface,
                  border: borders.default,
                  borderRadius: radii.pill,
                  boxShadow: meal === value ? shadows['button-active'] : shadows.button,
                  cursor: 'pointer',
                  fontFamily: fonts.display,
                  fontSize: '13px',
                  fontWeight: 600,
                  color: colors.ink,
                  transform: meal === value ? 'translate(2px, 2px)' : 'translate(0, 0)',
                  transition: 'transform 0.1s ease, background-color 0.1s ease',
                }}
              >
                {t(`p2Logs.food.${value}`)}
              </button>
            ))}
          </Flex>
        </Box>

        <Box>
          <div id={`${uid}-n`} style={labelStyle}>{t('tell.ask.food')}</div>
          <Flex gap="2" wrap="wrap" role="group" aria-labelledby={`${uid}-n`}>
            {([3, 2, 1] as const).map((value) => (
              <button key={value} type="button" className="tasks-chip press-in" aria-pressed={amount === value} onClick={() => setAmount(amount === value ? undefined : value)}>
                {t(`tell.amount.${value}`)}
              </button>
            ))}
          </Flex>
        </Box>

        <Box>
          <label htmlFor={`${uid}-acc`} style={labelStyle}>{t('p2Logs.food.accepted')}</label>
          <input
            id={`${uid}-acc`}
            type="text"
            style={inputStyle}
            value={accepted}
            onChange={e => setAccepted(e.target.value)}
            placeholder={t('p2Logs.food.acceptedPh')}
          />
        </Box>

        <Box>
          <label htmlFor={`${uid}-ref`} style={labelStyle}>{t('p2Logs.food.refused')}</label>
          <input
            id={`${uid}-ref`}
            type="text"
            style={inputStyle}
            value={refused}
            onChange={e => setRefused(e.target.value)}
            placeholder={t('p2Logs.food.refusedPh')}
          />
        </Box>

        <GumroadButton type="submit" variant="primary" size="lg" disabled={isLoading}>
          {isLoading ? t('p2Logs.saving') : t('p2Logs.save')}
        </GumroadButton>
      </Flex>
    </form>
  );
}
