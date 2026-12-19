import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useOfflineLogQueue } from '../hooks/useOfflineLogQueue';
import QuietTag from './domain/QuietTag';

/**
 * Aviso global e discreto da caixa de saída: sem conexão e/ou registros
 * aguardando envio. Montado no Layout, também mantém a sincronização viva em
 * qualquer tela (não só na de registros).
 */
export default function OfflineIndicator() {
  const { t } = useTranslation();
  const { online, queuedCount, failedCount } = useOfflineLogQueue();
  if (online && queuedCount === 0 && failedCount === 0) return null;

  const parts: string[] = [];
  if (!online) parts.push(t('outbox.offline'));
  if (queuedCount > 0) parts.push(t('outbox.waiting', { count: queuedCount }));
  if (failedCount > 0) parts.push(t('outbox.failed', { count: failedCount }));

  const label = parts.join(' — ');
  const tone = failedCount > 0 ? 'salmon' : online ? 'peach' : 'cream';
  const hasQueueAction = queuedCount > 0 || failedCount > 0;

  return (
    <div role="status" aria-live="polite" className="vela-offline-indicator" style={{ display: 'flex', justifyContent: 'center', padding: '6px 12px' }}>
      {hasQueueAction ? (
        <Link
          to="/logs"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            minHeight: 44,
            textDecoration: 'none',
            color: 'inherit',
          }}
        >
          <QuietTag tone={tone}>{label}</QuietTag>
        </Link>
      ) : (
        <QuietTag tone={tone}>{label}</QuietTag>
      )}
    </div>
  );
}
