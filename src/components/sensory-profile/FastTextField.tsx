import React, { useState, useEffect, useId, useRef, memo } from 'react';
import { TextField as RadixTextField, Text } from '@radix-ui/themes';
import { colors, shadows, radii, typography } from '../../theme/tokens';

// Definir um tipo específico para a propriedade 'type'
type InputType = 'text' | 'number' | 'search' | 'time' | 'tel' | 'url' | 'email' | 'date' | 'datetime-local' | 'month' | 'password' | 'week';

interface FastTextFieldProps {
  name: string;
  label: string;
  placeholder?: string;
  initialValue?: string;
  disabled?: boolean;
  type?: InputType;
  required?: boolean;
  onValueChange?: (name: string, value: string) => void;
}

/**
 * Um componente de campo de texto otimizado para desempenho que gerencia seu próprio estado
 * em vez de depender do estado do componente pai, seguindo a abordagem da Epic React.
 * Sincroniza mudanças com debounce (400ms) além do blur para que o autosave de rascunho
 * nunca perca digitação ativa.
 */
const FastTextField = memo(({
  name,
  label,
  placeholder = '',
  initialValue = '',
  disabled = false,
  type = 'text',
  required = false,
  onValueChange
}: FastTextFieldProps) => {
  // Estado local para o valor do campo
  const inputId = useId();
  const [value, setValue] = useState(initialValue);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCommittedRef = useRef(initialValue);

  // Atualizar o valor inicial se ele mudar externamente
  useEffect(() => {
    setValue(initialValue);
    lastCommittedRef.current = initialValue;
  }, [initialValue]);

  useEffect(() => () => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
  }, []);

  // Manipulador de alteração que atualiza estado local + agenda sync para autosave
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setValue(newValue);
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    if (onValueChange) {
      syncTimerRef.current = setTimeout(() => {
        if (newValue !== lastCommittedRef.current) {
          lastCommittedRef.current = newValue;
          onValueChange(name, newValue);
        }
      }, 400);
    }
  };

  // Garantir sync imediato ao perder foco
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

  return (
    <div style={{ width: '100%' }}>
      {label && (
        <Text
          as="label"
          htmlFor={inputId}
          size="2"
          weight="bold"
          mb="1"
          style={{
            display: 'block',
            fontFamily: typography['title-sm'].font,
            fontWeight: typography['title-sm'].weight,
            fontSize: typography['title-sm'].size,
            marginBottom: '6px',
          }}
        >
          {label} {required && <span style={{ color: colors.error }} aria-hidden="true">*</span>}
        </Text>
      )}
      <RadixTextField.Root
        id={inputId}
        size="2"
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={handleChange}
        disabled={disabled}
        required={required}
        style={{
          backgroundColor: 'transparent',
          color: colors.ink,
          border: `2px solid ${colors.ink}`,
          borderRadius: radii.md,
          boxShadow: shadows.input,
          height: '48px',
          padding: '12px 16px',
          fontFamily: typography['body-md'].font,
          fontSize: typography['body-md'].size,
          width: '100%',
          transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
        }}
        onFocus={(e) => {
          (e.currentTarget as HTMLInputElement).style.borderColor = colors.accent;
          (e.currentTarget as HTMLInputElement).style.boxShadow = `3px 3px 0px ${colors.accent}`;
        }}
        onBlur={(e) => {
          (e.currentTarget as HTMLInputElement).style.borderColor = colors.ink;
          (e.currentTarget as HTMLInputElement).style.boxShadow = shadows.input;
          handleBlur();
        }}
      />
    </div>
  );
});

export default FastTextField;
