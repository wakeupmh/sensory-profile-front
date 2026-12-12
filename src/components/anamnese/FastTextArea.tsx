import React, { useState, useEffect, useId, useRef, memo } from 'react';
import { Flex, TextArea } from '@radix-ui/themes';
import { colors, shadows, radii, typography } from '../../theme/tokens';
import DictateButton from '../design-system/DictateButton';

interface FastTextAreaProps {
  name: string;
  label: string;
  placeholder?: string;
  initialValue?: string;
  disabled?: boolean;
  required?: boolean;
  rows?: number;
  enableDictation?: boolean;
  onValueChange?: (name: string, value: string) => void;
}

const FastTextArea = memo(({
  name,
  label,
  placeholder = '',
  initialValue = '',
  disabled = false,
  required = false,
  rows = 3,
  enableDictation = false,
  onValueChange,
}: FastTextAreaProps) => {
  const [value, setValue] = useState(initialValue);
  const id = useId();
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCommittedRef = useRef(initialValue);

  useEffect(() => {
    setValue(initialValue);
    lastCommittedRef.current = initialValue;
  }, [initialValue]);

  useEffect(() => () => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
  }, []);

  const scheduleSync = (nextValue: string) => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    if (!onValueChange) return;
    syncTimerRef.current = setTimeout(() => {
      if (nextValue !== lastCommittedRef.current) {
        lastCommittedRef.current = nextValue;
        onValueChange(name, nextValue);
      }
    }, 400);
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = e.target.value;
    setValue(nextValue);
    scheduleSync(nextValue);
  };

  const handleBlur = () => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (onValueChange && value !== lastCommittedRef.current) {
      lastCommittedRef.current = value;
      onValueChange(name, value);
    }
  };

  const handleDictation = (transcribed: string) => {
    const trimmed = transcribed.trim();
    if (!trimmed) return;
    setValue((prev) => {
      const nextValue = prev ? `${prev.trimEnd()} ${trimmed}` : trimmed;
      if (onValueChange && nextValue !== lastCommittedRef.current) {
        lastCommittedRef.current = nextValue;
        onValueChange(name, nextValue);
      }
      return nextValue;
    });
  };

  return (
    <div style={{ width: '100%' }}>
      {(label || (enableDictation && !disabled)) && (
        <Flex align="center" justify="between" gap="2" mb="1" wrap="wrap">
          {label ? (
            <label
              htmlFor={id}
              style={{
                display: 'block',
                fontFamily: typography['title-sm'].font,
                fontWeight: typography['title-sm'].weight,
                fontSize: typography['title-sm'].size,
              }}
            >
              {label} {required && <span style={{ color: colors.error }} aria-hidden="true">*</span>}
            </label>
          ) : <span />}
          {enableDictation && !disabled && (
            <DictateButton onText={handleDictation} fieldLabel={label || name} />
          )}
        </Flex>
      )}
      <TextArea
        id={id}
        size="2"
        placeholder={placeholder}
        value={value}
        onChange={handleChange}
        disabled={disabled}
        required={required}
        rows={rows}
        style={{
          backgroundColor: colors.canvas,
          color: colors.ink,
          border: `2px solid ${colors.ink}`,
          borderRadius: radii.md,
          boxShadow: shadows.input,
          padding: '12px 16px',
          fontFamily: typography['body-md'].font,
          fontSize: typography['body-md'].size,
          width: '100%',
          transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
          minHeight: '80px',
        }}
        onFocus={(e) => {
          (e.currentTarget as HTMLTextAreaElement).style.borderColor = colors.accent;
          (e.currentTarget as HTMLTextAreaElement).style.boxShadow = `3px 3px 0px ${colors.accent}`;
        }}
        onBlur={(e) => {
          (e.currentTarget as HTMLTextAreaElement).style.borderColor = colors.ink;
          (e.currentTarget as HTMLTextAreaElement).style.boxShadow = shadows.input;
          handleBlur();
        }}
      />
    </div>
  );
});

FastTextArea.displayName = 'FastTextArea';

export default FastTextArea;
