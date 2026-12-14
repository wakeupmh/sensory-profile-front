import React, { useEffect, useRef, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { documentApi } from '../../services/api';
import { useAuthContext } from '../../context/AuthContext';
import type { DocumentRecord } from '../../types/documents';
import { colors, spacing } from '../../theme/tokens';
import '../../styles/docsQuick.css';
import { canShareFiles, childFirstName, documentDisplayName, downloadFile, shareFileName } from './requestedDocument';

interface RequestDocumentCardProps {
  documents: DocumentRecord[];
  /** Nome completo da criança selecionada; só o primeiro nome entra na frase. */
  childName: string | null | undefined;
}

const selectStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 44,
  padding: '0 12px',
  border: `2px solid ${colors.ink}`,
  borderRadius: 12,
  background: 'transparent',
  color: colors.ink,
  font: 'inherit',
  boxSizing: 'border-box',
};

/**
 * "Alguém pediu um documento?": escolhe um arquivo e envia o próprio arquivo
 * (folha de compartilhar, ou download) ou copia uma frase pronta.
 */
const RequestDocumentCard: React.FC<RequestDocumentCardProps> = ({ documents, childName }) => {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [selectedId, setSelectedId] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Se o documento escolhido sumiu (apagado, ou troca de criança), volta para o primeiro.
  useEffect(() => {
    if (!documents.some((d) => d.id === selectedId)) setSelectedId(documents[0]?.id ?? '');
  }, [documents, selectedId]);

  const doc = documents.find((d) => d.id === selectedId) ?? null;
  const child = childFirstName(childName);
  const message = doc
    ? child
      ? t('docsQuick.request.message', { document: documentDisplayName(doc.title), child })
      : t('docsQuick.request.messageNoChild', { document: documentDisplayName(doc.title) })
    : '';

  if (documents.length === 0) {
    return (
      <GumroadCard color="cream" shadow="md" padding="lg" style={{ marginBottom: spacing.lg }}>
        <GumroadHeading level="title-md" as="h2">{t('docsQuick.request.title')}</GumroadHeading>
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.7 }}>{t('docsQuick.request.empty')}</GumroadText>
      </GumroadCard>
    );
  }

  const handleShare = async () => {
    if (!doc) return;
    setBusy(true);
    setStatus(t('docsQuick.request.sharing'));
    try {
      const token = await getTokenRef.current();
      const { downloadUrl } = await documentApi.getDownloadUrl(token, doc.id);
      const response = await fetch(downloadUrl);
      if (!response.ok) throw new Error(`download ${response.status}`);
      const blob = await response.blob();
      const type = doc.mimeType || blob.type || 'application/octet-stream';
      const file = new File([blob], shareFileName(doc.title, type), { type });
      let shared = false;
      if (canShareFiles(file)) {
        try {
          await navigator.share({ files: [file], title: doc.title, text: message });
          shared = true;
        } catch (err) {
          const name = err instanceof DOMException ? err.name : '';
          // Cancelar a folha de compartilhar não é erro.
          if (name === 'AbortError') shared = true;
          // Download lento: o navegador esquece o toque e recusa a folha. Baixa em vez disso.
          else if (name !== 'NotAllowedError') throw err;
        }
      }
      if (shared) {
        setStatus(null);
      } else {
        downloadFile(file);
        setStatus(t('docsQuick.request.downloaded'));
      }
    } catch {
      setStatus(t('docsQuick.request.shareError'));
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setStatus(t('docsQuick.request.copied'));
    } catch {
      setStatus(t('docsQuick.request.copyError'));
    }
  };

  return (
    <GumroadCard color="cream" shadow="md" padding="lg" style={{ marginBottom: spacing.lg }}>
      <GumroadHeading level="title-md" as="h2" style={{ marginBottom: 4 }}>{t('docsQuick.request.title')}</GumroadHeading>
      <GumroadText level="body-sm" as="p" style={{ opacity: 0.75, marginBottom: spacing.sm }}>
        {t('docsQuick.request.intro')}
      </GumroadText>

      <Flex direction="column" gap="3">
        <div>
          <label htmlFor="docs-request-select" style={{ display: 'block', fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
            {t('docsQuick.request.docLabel')}
          </label>
          <select id="docs-request-select" value={selectedId} onChange={(e) => { setSelectedId(e.target.value); setStatus(null); }} style={selectStyle}>
            {documents.map((d) => (
              <option key={d.id} value={d.id}>{d.title}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="docs-request-ready" style={{ display: 'block', fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
            {t('docsQuick.request.readyLabel')}
          </label>
          <textarea id="docs-request-ready" readOnly value={message} className="docs-quick__ready" rows={2} />
        </div>

        <Flex gap="2" wrap="wrap">
          <GumroadButton variant="primary" size="md" onClick={handleShare} disabled={!doc || busy} loading={busy}>
            {t('docsQuick.request.share')}
          </GumroadButton>
          <GumroadButton variant="secondary" size="md" onClick={handleCopy} disabled={!doc}>
            {t('docsQuick.request.copy')}
          </GumroadButton>
        </Flex>

        {status && (
          <GumroadText level="body-sm" as="p" role="status">{status}</GumroadText>
        )}
      </Flex>
    </GumroadCard>
  );
};

export default RequestDocumentCard;
