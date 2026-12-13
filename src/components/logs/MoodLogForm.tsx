import { MOOD_EMOJI } from '../../utils/logSummary';
import React, { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex, Box } from '@radix-ui/themes';
import { colors, shadows, radii, fonts, spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import type { MoodData } from '../../types/logs';
import TideScale from '../smart-forms/conversation/TideScale';

const MOOD_LEVELS = ([1, 2, 3, 4, 5] as const).map((value) => ({ value, emoji: MOOD_EMOJI[value] }));

const MOOD_TAGS = ['calmo', 'agitado', 'feliz', 'triste', 'ansioso', 'frustrado'];

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: fonts.display,
  fontSize: '13px',
  fontWeight: 600,
  color: colors.ink,
  marginBottom: spacing.xxs,
};

interface MoodLogFormProps {
  onSubmit: (data: MoodData) => void;
  /** Valores de um registro existente ("Adicionar detalhes"). */
  initial?: MoodData;
  isLoading?: boolean;
}

export default function MoodLogForm({ onSubmit, isLoading, initial }: MoodLogFormProps) {
  const { t } = useTranslation();
  const uid = useId();
  const [level, setLevel] = useState<1|2|3|4|5|null>(initial?.level ?? null);
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [missingLevel, setMissingLevel] = useState(false);
  const levelsRef = useRef<HTMLDivElement>(null);

  const toggleTag = (tag: string) => {
    setTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (level === null) {
      // Save stays tappable (a faded disabled button reads as broken); explain what's missing instead.
      setMissingLevel(true);
      levelsRef.current?.querySelector('button')?.focus();
      return;
    }
    const data: MoodData = { level, ...(tags.length > 0 ? { tags } : {}) };
    onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Flex direction="column" gap="4">
        <Box>
          <div id={`${uid}-l`} style={labelStyle}>{t('p2Logs.mood.how')} <span style={{ color: colors.error }} aria-hidden="true">*</span></div>
          {/* One gesture, the same horizon as the home: rough sea for agitated, still water for calm. */}
          <div
            ref={levelsRef}
            role="group"
            aria-labelledby={`${uid}-l`}
            aria-describedby={missingLevel ? `${uid}-err` : undefined}
          >
            <TideScale
              options={MOOD_LEVELS.map(({ value, emoji }) => ({ value: String(value), label: `${emoji} ${t(`p2Logs.mood.l${value}`)}`, level: value }))}
              value={level ? String(level) : null}
              questionLabel={t('p2Logs.mood.how')}
              hint={t('sky.hint')}
              waves="calming"
              reselectable
              onAnswer={(v) => {
                setLevel(Number(v) as 1 | 2 | 3 | 4 | 5);
                setMissingLevel(false);
              }}
            />
          </div>
        </Box>

        <Box>
          <div id={`${uid}-t`} style={labelStyle}>{t('p2Logs.mood.tags')}</div>
          <Flex gap="2" wrap="wrap" role="group" aria-labelledby={`${uid}-t`}>
            {MOOD_TAGS.map(tag => {
              const isSelected = tags.includes(tag);
              return (
                <button className="press-in"
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-pressed={isSelected}
                  style={{
                    padding: '6px 14px',
                    backgroundColor: isSelected ? colors['brand-lavender'] : colors.surface,
                    border: `2px solid ${colors.ink}`,
                    borderRadius: radii.pill,
                    boxShadow: isSelected ? shadows['button-active'] : shadows.button,
                    cursor: 'pointer',
                    fontFamily: fonts.display,
                    fontSize: '13px',
                    fontWeight: 600,
                    color: colors.ink,
                    transform: isSelected ? 'translate(2px, 2px)' : 'translate(0, 0)',
                    transition: 'transform 0.1s ease, background-color 0.1s ease',
                  }}
                >
                  {t(`p2Logs.mood.tag.${tag}`)}
                </button>
              );
            })}
          </Flex>
        </Box>

        {level === null && (
          <p
            id={`${uid}-err`}
            role={missingLevel ? 'alert' : undefined}
            style={{
              margin: 0,
              fontFamily: fonts.display,
              fontSize: '14px',
              fontWeight: missingLevel ? 700 : 500,
              color: missingLevel ? colors.error : colors.ink,
            }}
          >
            {t('p2Logs.mood.pickLevel')}
          </p>
        )}
        <GumroadButton type="submit" variant="primary" size="lg" loading={isLoading}>
          {isLoading ? t('p2Logs.saving') : t('p2Logs.save')}
        </GumroadButton>
      </Flex>
    </form>
  );
}
