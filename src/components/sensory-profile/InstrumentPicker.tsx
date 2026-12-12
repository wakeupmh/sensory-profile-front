import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Flex, Heading, Text } from '@radix-ui/themes';
import { listInstruments } from '../../instruments';
import { borders, colors, radii, shadows } from '../../theme/tokens';
import { calculateAgeMonths } from '../../utils/date';

interface InstrumentPickerProps {
  value: string;
  onChange: (instrumentId: string) => void;
  disabled?: boolean;
  childBirthDate?: string | null;
}

const formatAgeRange = (
  minMonths: number,
  maxMonths: number,
  allAges: string,
  monthSuffix: string,
  yearSuffix: string,
): string => {
  if (maxMonths >= 9000) {
    return minMonths <= 0 ? allAges : `${minMonths}${monthSuffix}+`;
  }
  const toLabel = (m: number) =>
    m >= 12 ? `${Math.floor(m / 12)}${yearSuffix}` : `${m}${monthSuffix}`;
  return `${toLabel(minMonths)}–${toLabel(maxMonths)}`;
};

const InstrumentPicker: React.FC<InstrumentPickerProps> = memo(({ value, onChange, disabled, childBirthDate }) => {
  const { t } = useTranslation();
  // Instrumentos de acompanhamento só são abertos a partir da avaliação-mãe
  const instruments = listInstruments().filter((i) => !i.parentInstrumentId || i.id === value);
  const ageMonths = calculateAgeMonths(childBirthDate);

  const hasSpecificMatch =
    ageMonths !== null &&
    instruments.some(
      (i) => i.ageRange.maxMonths < 9000 && ageMonths >= i.ageRange.minMonths && ageMonths <= i.ageRange.maxMonths,
    );

  return (
    <Card mb="4">
      <Flex direction="column" gap="2" mb="3">
        <Heading size="4">{t('assessmentForm.picker.title')}</Heading>
        <Text size="2" color="gray">
          {t('assessmentForm.picker.help')}
        </Text>
      </Flex>
      <div role="radiogroup" aria-label={t('assessmentForm.picker.title')} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: '12px' }}>
        {instruments.map((i) => {
          const isSelected = value === i.id;
          const isRecommended =
            ageMonths !== null &&
            ageMonths >= i.ageRange.minMonths &&
            ageMonths <= i.ageRange.maxMonths &&
            (!hasSpecificMatch || i.ageRange.maxMonths < 9000);

          return (
            <button
              key={i.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => !disabled && onChange(i.id)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                textAlign: 'left',
                padding: '16px',
                borderRadius: radii.md,
                border: borders.default,
                boxShadow: isSelected ? shadows['card-sm'] : shadows.input,
                backgroundColor: isSelected ? colors.accent : colors.surface,
                color: isSelected ? colors['accent-ink'] : colors.ink,
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.7 : 1,
                transform: isSelected ? 'translate(2px, 2px)' : 'none',
                transition: 'background-color 0.15s ease, box-shadow 0.15s ease, transform 0.1s ease',
                width: '100%',
              }}
            >
              <Flex align="center" justify="between" gap="2" wrap="wrap" style={{ width: '100%' }}>
                <span style={{ fontWeight: 700, fontSize: '14px', color: 'inherit' }}>
                  {t(`instruments.${i.id}.name`, { defaultValue: i.name })}
                </span>
                {isRecommended && (
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: radii.pill,
                      border: `1.5px solid ${colors.ink}`,
                      backgroundColor: isSelected ? colors.surface : colors['accent-soft'],
                      color: colors.ink,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t('formsUx.recommendedForAge', { defaultValue: 'Recomendado para a idade' })}
                  </span>
                )}
              </Flex>
              <span style={{ fontSize: '12px', color: isSelected ? colors['accent-ink'] : colors['ink-muted'] }}>
                {t('assessmentForm.picker.ageRange')}:{' '}
                {formatAgeRange(
                  i.ageRange.minMonths,
                  i.ageRange.maxMonths,
                  t('assessmentForm.picker.allAges'),
                  t('instruments.ageMonthSuffix', { defaultValue: 'm' }),
                  t('instruments.ageYearSuffix', { defaultValue: 'a' }),
                )}
                {i.sections.length > 0 && ` · ${t('assessmentForm.picker.sections', { count: i.sections.length })}`}
              </span>
              <span style={{ fontSize: '13px', marginTop: '4px', color: 'inherit' }}>
                {t(`instruments.${i.id}.description`, { defaultValue: i.description })}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
});

InstrumentPicker.displayName = 'InstrumentPicker';

export default InstrumentPicker;
