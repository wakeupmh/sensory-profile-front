import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import {
  CheckIcon,
  Cross2Icon,
  Pencil1Icon,
  SpeakerLoudIcon,
  TrashIcon,
  UpdateIcon,
} from '@radix-ui/react-icons';
import { formatLocalDate } from '../../utils/date';
import { LOG_TYPE_LABELS } from '../../types/logs';
import type { LogType } from '../../types/logs';
import type { DailyReport, SuggestedLog } from '../../types/dailyReports';
import { colors, spacing, shadows, radii, fonts } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import QuietTag from '../domain/QuietTag';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import SuggestedLogValuesEditor from './SuggestedLogValuesEditor';

const STATUS_KEYS: Record<DailyReport['status'], string> = {
  draft: 'p1Daily.statusDraft',
  transcribing: 'p1Daily.statusTranscribing',
  ready: 'p1Daily.statusReady',
  failed: 'p1Daily.statusFailed',
};

export function readSuggestedLogs(report: DailyReport): SuggestedLog[] {
  const suggestions = report.structured?.suggestedLogs;
  if (!Array.isArray(suggestions)) return [];
  return suggestions.filter((s): s is SuggestedLog => !!s && typeof s === 'object' && s.logType in LOG_TYPE_LABELS);
}

function readStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export interface DailyReportCardProps {
  report: DailyReport;
  expanded: boolean;
  onToggleExpand: () => void;
  pollTimedOut: boolean;
  retrying: boolean;
  onRetry: () => void;
  audioUrl?: string;
  loadingAudio: boolean;
  onPlayAudio: () => void;
  onAudioError: () => void;
  onRequestDelete: () => void;
  savedLogs: Set<string>;
  /** Tipos já registrados para esta criança no dia do relato (sono/humor são checados). */
  existingLogTypes?: readonly LogType[];
  savingLogKey: string | null;
  adjustedData: Record<string, Record<string, unknown>>;
  editingSuggestionKey: string | null;
  onToggleEditSuggestion: (key: string) => void;
  onAdjustSuggestion: (key: string, next: Record<string, unknown>) => void;
  onConfirmLog: (suggestion: SuggestedLog, index: number) => void;
  onSaveTranscript: (transcript: string) => Promise<boolean>;
  savingTranscript: boolean;
}

export function DailyReportCard({
  report,
  expanded,
  onToggleExpand,
  pollTimedOut,
  retrying,
  onRetry,
  audioUrl,
  loadingAudio,
  onPlayAudio,
  onAudioError,
  onRequestDelete,
  savedLogs,
  existingLogTypes = [],
  savingLogKey,
  adjustedData,
  editingSuggestionKey,
  onToggleEditSuggestion,
  onAdjustSuggestion,
  onConfirmLog,
  onSaveTranscript,
  savingTranscript,
}: DailyReportCardProps) {
  const { t, i18n } = useTranslation();
  const [editingTranscript, setEditingTranscript] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState('');

  const handleSave = async () => {
    const ok = await onSaveTranscript(transcriptDraft);
    if (ok) setEditingTranscript(false);
  };

  return (
    <GumroadCard color="white" className="vela-paper" shadow="md" padding="md">
      <Flex justify="between" align="start" gap="2">
        <Box style={{ flex: 1, minWidth: 0 }}>
          <GumroadText level="body-sm" as="p" style={{ opacity: 0.6, fontSize: '12px' }}>
            {formatLocalDate(report.reportDate, i18n.language, {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
            })}
          </GumroadText>
          <GumroadText level="body-sm" as="p">
            {report.status === 'ready'
              ? report.structured?.summary ?? report.transcript ?? ''
              : report.status === 'failed'
                ? report.error ?? t('p1Daily.failedText')
                : pollTimedOut
                  ? t('p1Daily.slowText')
                  : t('p1Daily.transcribingText')}
          </GumroadText>
        </Box>
        <QuietTag
          tone={report.status === 'ready' ? 'mint' : report.status === 'failed' ? 'salmon' : 'yellow'}
        >
          {t(STATUS_KEYS[report.status])}
        </QuietTag>
      </Flex>

      <Flex gap="2" mt="3" wrap="wrap">
        {report.status === 'ready' && (
          <GumroadButton variant="secondary" size="sm" onClick={onToggleExpand}>
            {expanded ? t('p1Daily.hideDetails') : t('p1Daily.viewReport')}
          </GumroadButton>
        )}
        {report.status === 'failed' && report.hasAudio && (
          <GumroadButton variant="secondary" size="sm" disabled={retrying} onClick={onRetry}>
            <UpdateIcon aria-hidden="true" />
            {retrying ? t('p1Daily.resending') : t('p1Daily.retry')}
          </GumroadButton>
        )}
        {report.hasAudio && !audioUrl && (
          <GumroadButton variant="ghost" size="sm" disabled={loadingAudio} onClick={onPlayAudio}>
            <SpeakerLoudIcon aria-hidden="true" />
            {loadingAudio ? t('p1Daily.loadingAudio') : t('p1Daily.listen')}
          </GumroadButton>
        )}
        <GumroadButton variant="ghost" className="quiet-danger" size="sm" onClick={onRequestDelete}>
          <TrashIcon aria-hidden="true" />
          {t('p1Daily.delete')}
        </GumroadButton>
      </Flex>

      {audioUrl && (
        <Box mt="3">
          <audio
            controls
            autoPlay
            src={audioUrl}
            style={{ width: '100%' }}
            onError={onAudioError}
          >
            <track kind="captions" />
          </audio>
        </Box>
      )}

      {expanded && (
        <Box mt="4" style={{ borderTop: `2px solid ${colors.ink}`, paddingTop: spacing.md }}>
          {readStringList(report.structured?.highlights).length > 0 ? (
            <Box mb="3">
              <GumroadHeading level="title-sm" as="h4">{t('p1Daily.highlights')}</GumroadHeading>
              <ul style={{ margin: 0, paddingLeft: '20px' }}>
                {readStringList(report.structured?.highlights).map((item, i) => (
                  <li key={i}><GumroadText level="body-sm">{item}</GumroadText></li>
                ))}
              </ul>
            </Box>
          ) : null}

          {readStringList(report.structured?.concerns).length > 0 ? (
            <Box mb="3">
              <GumroadHeading level="title-sm" as="h4">{t('p1Daily.concerns')}</GumroadHeading>
              <ul style={{ margin: 0, paddingLeft: '20px' }}>
                {readStringList(report.structured?.concerns).map((item, i) => (
                  <li key={i}><GumroadText level="body-sm">{item}</GumroadText></li>
                ))}
              </ul>
            </Box>
          ) : null}

          {readSuggestedLogs(report).length > 0 ? (
            <Box mb="3">
              <GumroadHeading level="title-sm" as="h4">{t('p1Daily.suggested')}</GumroadHeading>
              <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: spacing.sm }}>
                {t('p1Daily.nothingSaved')}
              </GumroadText>
              <Flex direction="column" gap="2">
                {readSuggestedLogs(report).map((suggestion, i) => {
                  const key = `${report.id}:${i}`;
                  const saved = savedLogs.has(key);
                  const editing = editingSuggestionKey === key;
                  const currentData = adjustedData[key] ?? suggestion.data ?? {};
                  const alreadyLogged = !saved && (suggestion.logType === 'sleep' || suggestion.logType === 'mood') && existingLogTypes.includes(suggestion.logType);
                  return (
                    <Box
                      key={key}
                      style={{
                        border: `2px solid ${colors.ink}`,
                        borderRadius: radii.md,
                        padding: spacing.sm,
                      }}
                    >
                      <Flex justify="between" align="center" gap="2" wrap="wrap">
                        <Flex align="center" gap="2" style={{ flex: 1, minWidth: 0 }}>
                          <QuietTag tone="lavender">
                            {t(`p1Common.logType.${suggestion.logType}`)}
                          </QuietTag>
                          <GumroadText level="body-sm">{suggestion.notes ?? ''}</GumroadText>
                          {alreadyLogged && (
                            <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, fontSize: '12px' }}>
                              {t('simplifyLogs.daily.alreadyToday')}
                            </GumroadText>
                          )}
                        </Flex>
                        <Flex gap="2">
                          {!saved && (
                            <GumroadButton
                              variant="ghost"
                              size="sm"
                              onClick={() => onToggleEditSuggestion(key)}
                            >
                              <Pencil1Icon aria-hidden="true" /> {editing ? t('p1Daily.close') : t('p1Daily.adjust')}
                            </GumroadButton>
                          )}
                          <GumroadButton
                            variant={saved ? 'ghost' : 'secondary'}
                            size="sm"
                            disabled={saved || savingLogKey === key}
                            onClick={() => onConfirmLog(suggestion, i)}
                          >
                            {saved ? <><CheckIcon aria-hidden="true" /> {t('p1Daily.saved')}</> : savingLogKey === key ? t('p1Daily.saving') : alreadyLogged ? t('simplifyLogs.daily.saveAnyway') : t('p1Daily.saveLog')}
                          </GumroadButton>
                        </Flex>
                      </Flex>
                      {editing && !saved && (
                        <Box mt="3">
                          <SuggestedLogValuesEditor
                            logType={suggestion.logType}
                            data={currentData}
                            onChange={(next) => onAdjustSuggestion(key, next)}
                          />
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Flex>
            </Box>
          ) : null}

          {report.transcript && (
            <Box>
              <Flex justify="between" align="center" mb="1">
                <GumroadHeading level="title-sm" as="h4">{t('p1Daily.transcript')}</GumroadHeading>
                {!editingTranscript && (
                  <GumroadButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingTranscript(true);
                      setTranscriptDraft(report.transcript ?? '');
                    }}
                  >
                    <Pencil1Icon aria-hidden="true" /> {t('p1Daily.correct')}
                  </GumroadButton>
                )}
              </Flex>
              {editingTranscript ? (
                <Box>
                  <textarea
                    value={transcriptDraft}
                    onChange={(e) => setTranscriptDraft(e.target.value)}
                    autoFocus
                    aria-label={t('p1Daily.transcriptLabel')}
                    style={{
                      width: '100%',
                      minHeight: '140px',
                      padding: '10px 12px',
                      backgroundColor: 'transparent',
                      border: `2px solid ${colors.ink}`,
                      borderRadius: radii.sm,
                      boxShadow: shadows.input,
                      fontFamily: fonts.body,
                      fontSize: '14px',
                      color: colors.ink,
                      boxSizing: 'border-box',
                      whiteSpace: 'pre-wrap',
                      resize: 'vertical',
                    }}
                  />
                  <GumroadText level="body-sm" as="p" style={{ opacity: 0.65, marginTop: spacing.xxs }}>
                    {t('p1Daily.correctHint')}
                  </GumroadText>
                  <Flex gap="2" mt="2">
                    <GumroadButton variant="primary" size="sm" disabled={savingTranscript} onClick={handleSave}>
                      {savingTranscript ? t('p1Daily.saving') : t('p1Daily.saveCorrection')}
                    </GumroadButton>
                    <GumroadButton
                      variant="secondary"
                      size="sm"
                      disabled={savingTranscript}
                      onClick={() => setEditingTranscript(false)}
                    >
                      <Cross2Icon aria-hidden="true" /> {t('p1Daily.cancel')}
                    </GumroadButton>
                  </Flex>
                </Box>
              ) : (
                <GumroadText level="body-sm" as="p" style={{ whiteSpace: 'pre-wrap' }}>
                  {report.transcript}
                </GumroadText>
              )}
            </Box>
          )}
        </Box>
      )}
    </GumroadCard>
  );
}
