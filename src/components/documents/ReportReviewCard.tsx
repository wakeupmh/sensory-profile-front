import React from 'react';
import { useTranslation } from 'react-i18next';
import QuietTag from '../domain/QuietTag';
import './reports.css';

export type ReviewItemStatus = 'idle' | 'saved' | 'error';

export type TagTone = 'cyan' | 'lavender' | 'peach' | 'yellow' | 'mint' | 'salmon' | 'cream' | 'ink';

export interface ReviewTag {
  label: string;
  tone: TagTone;
}

export interface ReportReviewCardProps {
  id: string;
  title: string;
  description?: string | null;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
  status?: ReviewItemStatus;
  tags?: ReviewTag[];
}

/** Checkable suggestion card used inside the Relatórios & Devolutivas review sheet. */
const ReportReviewCard: React.FC<ReportReviewCardProps> = ({
  id,
  title,
  description,
  checked,
  onToggle,
  disabled = false,
  status = 'idle',
  tags = [],
}) => {
  const { t } = useTranslation();
  const isSaved = status === 'saved';
  const isError = status === 'error';
  const isDisabled = disabled || isSaved;

  const classes = [
    'report-review__card',
    checked && !isSaved ? 'report-review__card--checked' : '',
    isSaved ? 'report-review__card--saved' : '',
    isError ? 'report-review__card--error' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <label htmlFor={id} className={classes}>
      <input
        id={id}
        type="checkbox"
        className="report-review__checkbox"
        checked={isSaved ? true : checked}
        disabled={isDisabled}
        onChange={onToggle}
      />
      <div className="report-review__body">
        <p className="report-review__title">{title}</p>
        {description && <p className="report-review__desc">{description}</p>}
        {(tags.length > 0 || isSaved || isError) && (
          <div className="report-review__tags">
            {tags.map((tag, idx) => (
              <QuietTag key={`${tag.label}-${idx}`} tone={tag.tone}>
                {tag.label}
              </QuietTag>
            ))}
            {isSaved && (
              <span className="report-review__status-note" role="status">
                {t('docsQuick.reports.review.itemSaved')}
              </span>
            )}
            {isError && (
              <span className="report-review__status-note report-review__status-note--error" role="alert">
                {t('docsQuick.reports.review.itemError')}
              </span>
            )}
          </div>
        )}
      </div>
    </label>
  );
};

export default ReportReviewCard;
