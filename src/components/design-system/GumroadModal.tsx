import React, { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Theme, Flex, Box } from '@radix-ui/themes';
import { Cross2Icon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { colors, shadows, radii, spacing, zIndex, applyTypography, fonts } from '../../theme/tokens';
import { ACCENT_RADIX_MAP, useOptionalTheme } from '../../context/ThemeContext';
import GumroadButton from './GumroadButton';

export interface GumroadModalProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  /** 'sheet' desliza do rodapé (padrão); 'center' centraliza na tela */
  variant?: 'sheet' | 'center';
  maxWidth?: string;
  /** Bloqueia fechar (Escape / clique fora / botão) enquanto salva */
  closeDisabled?: boolean;
  /** Pede confirmação inline antes de descartar alterações ao fechar */
  isDirty?: boolean;
  dirtyConfirmMessage?: string;
  hideClose?: boolean;
  style?: React.CSSProperties;
}

const closeButtonStyle: React.CSSProperties = {
  background: 'none',
  color: colors.ink,
  border: `2px solid ${colors.ink}`,
  borderRadius: radii.md,
  minWidth: '44px',
  minHeight: '44px',
  width: '44px',
  height: '44px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  boxShadow: shadows.button,
  flexShrink: 0,
};

/**
 * Modal acessível padrão do design system, construído sobre o Radix Dialog:
 * role="dialog", aria-modal, título ligado via aria-labelledby, foco preso e
 * restaurado, Escape/clique-fora fecham, scroll da página travado, animações
 * de entrada e saída via .modal-overlay/.modal-sheet.
 */
const GumroadModal: React.FC<GumroadModalProps> = ({
  open,
  onClose,
  title,
  children,
  variant = 'sheet',
  maxWidth = '600px',
  closeDisabled = false,
  isDirty = false,
  dirtyConfirmMessage,
  hideClose = false,
  style,
}) => {
  const { t } = useTranslation();
  const themeCtx = useOptionalTheme();
  const resolvedTheme = themeCtx?.resolvedTheme ?? 'light';
  const radixAccent = themeCtx?.accent
    ? ACCENT_RADIX_MAP[themeCtx.accent]
    : 'teal';
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  useEffect(() => {
    if (!open || !isDirty) setConfirmingDiscard(false);
  }, [open, isDirty]);

  const attemptClose = () => {
    if (closeDisabled) return;
    if (isDirty && !confirmingDiscard) {
      setConfirmingDiscard(true);
      return;
    }
    setConfirmingDiscard(false);
    onClose();
  };

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    // Only the part of the screen the keyboard leaves visible (iosViewport).
    left: 0,
    right: 0,
    top: 'var(--vv-top, 0px)',
    height: 'var(--vvh, 100dvh)',
    zIndex: zIndex.modal,
    display: 'flex',
    alignItems: variant === 'center' ? 'center' : 'flex-end',
    justifyContent: 'center',
    padding: variant === 'center' ? spacing.md : 0,
  };

  const contentStyle: React.CSSProperties =
    variant === 'center'
      ? {
          backgroundColor: colors.canvas,
          border: `2px solid ${colors.ink}`,
          borderRadius: radii.lg,
          boxShadow: shadows['card-hover'],
          width: '100%',
          maxWidth,
          maxHeight: 'calc(var(--vvh, 100dvh) * 0.88 - env(safe-area-inset-top, 0px))',
          overflowY: 'auto',
          padding: spacing.xl,
          ...style,
        }
      : {
          backgroundColor: colors.canvas,
          border: `2px solid ${colors.ink}`,
          borderBottom: 'none',
          borderRadius: `${radii.xl} ${radii.xl} 0 0`,
          boxShadow: shadows['card-hover'],
          width: '100%',
          maxWidth,
          maxHeight: 'calc(var(--vvh, 100dvh) - 24px - env(safe-area-inset-top, 0px))',
          overflowY: 'auto',
          padding: spacing.xl,
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)',
          ...style,
        };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) attemptClose();
      }}
    >
      <Dialog.Portal>
        {/* O portal renderiza fora do escopo .radix-themes do app — o Theme
            aninhado garante que componentes Radix internos mantenham o estilo */}
        <Theme accentColor={radixAccent} grayColor="sand" radius="large" appearance={resolvedTheme}>
          <Dialog.Overlay className="modal-overlay" style={overlayStyle}>
            <Dialog.Content
              className="modal-sheet"
              style={contentStyle}
              aria-modal="true"
              aria-describedby={undefined}
              onEscapeKeyDown={(e) => {
                if (closeDisabled || (isDirty && !confirmingDiscard)) {
                  e.preventDefault();
                  if (!closeDisabled && isDirty) setConfirmingDiscard(true);
                }
              }}
              onPointerDownOutside={(e) => {
                if (closeDisabled || (isDirty && !confirmingDiscard)) {
                  e.preventDefault();
                  if (!closeDisabled && isDirty) setConfirmingDiscard(true);
                }
              }}
            >
              <Flex justify="between" align="center" mb="4" gap="3">
                <Dialog.Title
                  style={{ ...applyTypography('title-lg'), margin: 0, color: colors.ink }}
                >
                  {title}
                </Dialog.Title>
                {!hideClose && (
                  <button
                    type="button"
                    aria-label={t('cDesignSystem.close')}
                    disabled={closeDisabled}
                    onClick={attemptClose}
                    style={closeButtonStyle}
                  >
                    <Cross2Icon width={16} height={16} />
                  </button>
                )}
              </Flex>

              {confirmingDiscard && (
                <Box
                  role="alert"
                  mb="4"
                  style={{
                    padding: spacing.md,
                    backgroundColor: colors['brand-yellow'],
                    border: `2px solid ${colors.ink}`,
                    borderRadius: radii.md,
                    boxShadow: shadows['card-sm'],
                  }}
                >
                  <p
                    style={{
                      margin: `0 0 ${spacing.sm}`,
                      fontFamily: fonts.display,
                      fontSize: '14px',
                      fontWeight: 600,
                      color: colors['ink-on-brand'],
                    }}
                  >
                    {dirtyConfirmMessage ??
                      t('formsUx.discardConfirm', {
                        defaultValue: 'Você tem alterações não salvas. Deseja descartar?',
                      })}
                  </p>
                  <Flex gap="2" wrap="wrap">
                    <GumroadButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmingDiscard(false)}
                    >
                      {t('formsUx.keepEditing', { defaultValue: 'Continuar editando' })}
                    </GumroadButton>
                    <GumroadButton
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setConfirmingDiscard(false);
                        onClose();
                      }}
                    >
                      {t('formsUx.discardLeave', { defaultValue: 'Descartar e sair' })}
                    </GumroadButton>
                  </Flex>
                </Box>
              )}

              {children}
            </Dialog.Content>
          </Dialog.Overlay>
        </Theme>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default GumroadModal;
