import React from 'react';
import { Flex } from '@radix-ui/themes';
import { CalendarIcon, ReaderIcon, TrashIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { colors } from '../../theme/tokens';
import { GumroadText } from '../design-system/GumroadHeading';
import QuietTag from '../domain/QuietTag';
import DocumentTypeIcon from './DocumentTypeIcon';
import type { DocumentRecord } from '../../types/documents';
import { DOCUMENT_RESOURCE_TYPE_LABELS, formatFileSize, getExpiryStatus } from '../../types/documents';
import {
  canAnalyzeDocument,
  inferDocumentSpecialty,
  type ReportSpecialty,
} from '../../services/api/documents';
import './reports.css';

function formatShortDate(iso: string, lang: string): string {
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

interface DocumentCardProps {
  document: DocumentRecord;
  onOpen: (document: DocumentRecord) => void;
  onDelete: (id: string) => void;
  onAnalyze?: (document: DocumentRecord) => void;
  /** Optional specialty override learned from a completed AI analysis. */
  specialtyOverride?: ReportSpecialty;
  /** Optional report date (YYYY-MM-DD) learned from a completed AI analysis. */
  reportDateOverride?: string | null;
  /** Whether the user already reviewed and applied updates from this report. */
  analyzed?: boolean;
}

const DocumentCard: React.FC<DocumentCardProps> = ({
  document,
  onOpen,
  onDelete,
  onAnalyze,
  specialtyOverride,
  reportDateOverride,
  analyzed = false,
}) => {
  const { t, i18n } = useTranslation();
  const expiryStatus = getExpiryStatus(document.expiresAt);
  const analyzable = Boolean(onAnalyze && canAnalyzeDocument(document));
  const specialty = specialtyOverride ?? inferDocumentSpecialty(document);
  const displayDate = formatShortDate(reportDateOverride || document.createdAt, i18n.language);

  return (
    <div className="vela-paper vela-doc reports-doc-card">
      {/* Abrir é um botão de verdade (foco, Enter e Espaço); os botões de analisar
          e remover ficam ao lado, e não dentro, para não aninhar controles interativos. */}
      <button
        type="button"
        onClick={() => onOpen(document)}
        className="reports-doc-card__main"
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
          <Flex align="center" gap="2" wrap="wrap">
            {displayDate && (
              <span className="reports-doc-card__date">
                <CalendarIcon width={11} height={11} aria-hidden="true" />
                {displayDate}
              </span>
            )}
            <GumroadText level="caption" as="span" style={{ color: colors['ink-muted'] }}>
              {formatFileSize(document.sizeBytes)}
            </GumroadText>
          </Flex>
          {specialty !== 'outro' && (
            <QuietTag tone="cyan">
              {t(`docsQuick.reports.specialties.${specialty}`)}
            </QuietTag>
          )}
          {document.resourceType && (
            <QuietTag tone="lavender">
              {t(`cDocuments.resourceType.${document.resourceType}`, { defaultValue: DOCUMENT_RESOURCE_TYPE_LABELS[document.resourceType] })}
            </QuietTag>
          )}
          {expiryStatus === 'expired' && (
            <QuietTag tone="salmon">
              {t('cDocuments.expiredOn', { date: formatShortDate(document.expiresAt!, i18n.language) })}
            </QuietTag>
          )}
          {expiryStatus === 'expiring-soon' && (
            <QuietTag tone="yellow">
              {t('cDocuments.expiresOn', { date: formatShortDate(document.expiresAt!, i18n.language) })}
            </QuietTag>
          )}
        </Flex>
      </button>
      {analyzable && (
        <div className="reports-doc-card__footer">
          <button
            type="button"
            className={`reports-doc-card__analyze-btn${analyzed ? ' reports-doc-card__analyze-btn--done' : ''}`}
            onClick={() => onAnalyze?.(document)}
          >
            <ReaderIcon width={14} height={14} aria-hidden="true" />
            {analyzed
              ? t('docsQuick.reports.card.reanalyzeBtn')
              : t('docsQuick.reports.card.analyzeBtn')}
          </button>
        </div>
      )}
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
