import React, { useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii } from '../../theme/tokens';
import { GumroadText } from '../design-system/GumroadHeading';
import '../../styles/docsQuick.css';
import { DOC_TYPE_PRESETS, presetExpiry, type DocTypePreset, type DocTypePresetId } from './docTypePresets';

interface DocumentTypeChipsProps {
  /** Recebe a data sugerida. Quem usa o componente guarda a data e deixa a família trocá-la. */
  onPick: (expiresOn: string, preset: DocTypePreset) => void;
  disabled?: boolean;
  today?: Date;
}

/** Chips de tipo de documento: cada um sugere uma data de validade. Não trava o campo de data. */
const DocumentTypeChips: React.FC<DocumentTypeChipsProps> = ({ onPick, disabled = false, today }) => {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<DocTypePresetId | null>(null);
  const selectedPreset = DOC_TYPE_PRESETS.find((p) => p.id === selected) ?? null;

  return (
    <div className="docs-quick">
      <GumroadText level="caption" as="p" style={{ fontWeight: 600, marginBottom: 6 }}>
        {t('docsQuick.chips.label')}
      </GumroadText>
      <Flex gap="2" wrap="wrap" role="group" aria-label={t('docsQuick.chips.label')}>
        {DOC_TYPE_PRESETS.map((preset) => {
          const isOn = selected === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isOn}
              disabled={disabled}
              className="docs-quick__chip"
              data-on={isOn ? 'true' : 'false'}
              onClick={() => {
                setSelected(preset.id);
                onPick(presetExpiry(preset, today), preset);
              }}
              style={{
                fontFamily: fonts.display,
                backgroundColor: isOn ? colors['brand-lavender'] : colors.surface,
                color: colors.ink,
                border: `2px solid ${colors.ink}`,
                borderRadius: radii.pill,
              }}
            >
              {t(`docsQuick.types.${preset.id}.label`)}
            </button>
          );
        })}
      </Flex>
      {selectedPreset && (
        <GumroadText level="caption" as="p" role="status" style={{ marginTop: 6, opacity: 0.75 }}>
          {t(`docsQuick.types.${selectedPreset.id}.hint`, { defaultValue: t('docsQuick.chips.hint') })}
        </GumroadText>
      )}
    </div>
  );
};

export default DocumentTypeChips;
