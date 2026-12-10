import axios from 'axios';

/**
 * O motivo de uma recusa de validação (400) ou conflito (409), em uma linha,
 * para mostrar a quem preencheu o formulário. `null` para qualquer outro erro —
 * aí "tente de novo" é o conselho certo; numa recusa de validação, não é.
 */
export function apiErrorDetail(err: unknown): string | null {
  if (!axios.isAxiosError(err)) return null;
  const status = err.response?.status;
  if (status !== 400 && status !== 409) return null;
  const errorObj = (err.response?.data as { error?: { details?: unknown; message?: string } })?.error;
  const details = Array.isArray(errorObj?.details) ? (errorObj.details as Array<{ message?: string }>) : [];
  const messages = [...new Set(details.map((d) => d?.message).filter((m): m is string => typeof m === 'string' && !!m))];
  if (messages.length > 0) return messages.join('; ');
  const fallback = typeof errorObj?.message === 'string' ? errorObj.message.trim() : '';
  return fallback || null;
}
