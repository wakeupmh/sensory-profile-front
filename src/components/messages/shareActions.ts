/** Ações de copiar, enviar e abrir no WhatsApp. Não guardam nada e não enviam sozinhas. */

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function canShareText(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

/** true se copiou. Sem clipboard (ou sem permissão), devolve false e a tela avisa. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Abre o menu de compartilhar do aparelho. Cancelar não é erro para o usuário,
 * então devolve 'cancelled' em vez de lançar.
 */
export async function shareText(text: string, title: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareText()) return 'unsupported';
  try {
    await navigator.share({ text, title });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    // Recusado pelo aparelho (ex.: NotAllowedError): a tela sugere Copiar.
    return 'unsupported';
  }
}

export function openWhatsApp(text: string): void {
  window.open(whatsappUrl(text), '_blank', 'noopener,noreferrer');
}
