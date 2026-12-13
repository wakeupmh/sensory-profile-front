import type { ReactNode } from 'react';
import { AlertDialog, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';

interface ConfirmRevokeDialogProps {
  /** Botão que abre o diálogo (ex.: "Revogar"). Omitido no modo controlado. */
  trigger?: ReactNode;
  /** Modo controlado: quando a revogação nasce de outra ação (ex.: desligar o último escopo). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Quem perde o acesso. */
  who: string;
  /** De qual criança (ou recurso) o acesso é removido. */
  what: string;
  onConfirm: () => void;
  title?: string;
  description?: string;
  confirmLabel?: string;
}

/**
 * Confirmação única para toda ação que tira acesso de alguém a uma criança.
 * Radix AlertDialog já foca "Cancelar" ao abrir; a ação perigosa é explícita.
 */
export default function ConfirmRevokeDialog({ trigger, open, onOpenChange, who, what, onConfirm, title, description, confirmLabel }: ConfirmRevokeDialogProps) {
  const { t } = useTranslation();
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <AlertDialog.Trigger>{trigger}</AlertDialog.Trigger>}
      <AlertDialog.Content size="2" maxWidth="440px">
        <AlertDialog.Title>{title ?? t('confirmRevoke.title', { who })}</AlertDialog.Title>
        <AlertDialog.Description size="2">
          {description ?? t('confirmRevoke.description', { who, what })}
        </AlertDialog.Description>
        <Flex gap="3" mt="4" justify="end" wrap="wrap">
          <AlertDialog.Cancel>
            <GumroadButton variant="secondary" size="sm">{t('confirmRevoke.cancel')}</GumroadButton>
          </AlertDialog.Cancel>
          <AlertDialog.Action>
            <GumroadButton variant="danger" size="sm" onClick={onConfirm}>
              {confirmLabel ?? t('confirmRevoke.confirm')}
            </GumroadButton>
          </AlertDialog.Action>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}
