import React from 'react';
import { Flex } from '@radix-ui/themes';
import { TrashIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../../theme/tokens';
import { GumroadText } from '../design-system/GumroadHeading';
import QuietTag from '../learnings/QuietTag';
import DocumentTypeIcon from './DocumentTypeIcon';
import type { DocumentRecord } from '../../types/documents';
import { DOCUMENT_RESOURCE_TYPE_LABELS, formatFileSize, getExpiryStatus } from '../../types/documents';

function formatExpiresAt(iso: string, lang: string): string {
  return new Date(iso).toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

interface DocumentCardProps {
  document: DocumentRecord;
  onOpen: (document: DocumentRecord) => void;
  onDelete: (id: string) => void;
}

const DocumentCard: React.FC<DocumentCardProps> = ({ document, onOpen, onDelete }) => {
  const { t, i18n } = useTranslation();
  const expiryStatus = getExpiryStatus(document.expiresAt);

  return (
    <div className="vela-paper vela-doc">
      {/* Abrir é um botão de verdade (foco, Enter e Espaço); o botão de remover
          fica ao lado, e não dentro, para não aninhar controles interativos. */}
      <button
        type="button"
        onClick={() => onOpen(document)}
        style={{
          all: 'unset',
          boxSizing: 'border-box',
          width: '100%',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Flex
          align="center"
          justify="center"
          aria-hidden="true"
          className="vela-doc__thumb"
        >
          <DocumentTypeIcon mimeType={document.mimeType} size={40} />
        </Flex>
        <Flex direction="column" gap="1" style={{ padding: '10px 12px', width: '100%', boxSizing: 'border-box' }}>
          <GumroadText
            level="body-sm"
            as="p"
            style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {document.title}
          </GumroadText>
          <GumroadText level="caption" as="span" style={{ color: colors['ink-muted'] }}>
            {formatFileSize(document.sizeBytes)}
          </GumroadText>
          {document.resourceType && (
            <QuietTag tone="lavender">
              {t(`cDocuments.resourceType.${document.resourceType}`, { defaultValue: DOCUMENT_RESOURCE_TYPE_LABELS[document.resourceType] })}
            </QuietTag>
          )}
          {expiryStatus === 'expired' && (
            <QuietTag tone="salmon">
              {t('cDocuments.expiredOn', { date: formatExpiresAt(document.expiresAt!, i18n.language) })}
            </QuietTag>
          )}
          {expiryStatus === 'expiring-soon' && (
            <QuietTag tone="yellow">
              {t('cDocuments.expiresOn', { date: formatExpiresAt(document.expiresAt!, i18n.language) })}
            </QuietTag>
          )}
        </Flex>
      </button>
      <button
        type="button"
        onClick={() => onDelete(document.id)}
        aria-label={t('cDocuments.removeAria')}
        title={t('cDocuments.removeAria')}
        className="vela-doc__remove"
      >
        <TrashIcon aria-hidden="true" />
      </button>
    </div>
  );
};

export default DocumentCard;
