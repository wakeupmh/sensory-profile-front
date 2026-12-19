import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { DownloadIcon, ExclamationTriangleIcon, ReloadIcon, StopIcon } from '@radix-ui/react-icons';
import { borders, colors, radii, spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import GumroadModal from '../design-system/GumroadModal';
import {
  formatDuration,
  isAudioRecordingSupported,
  useAudioRecorder,
  MAX_RECORDING_SECONDS,
} from '../../hooks/useAudioRecorder';
import type { AudioRecording } from '../../hooks/useAudioRecorder';

interface DailyReportRecorderProps {
  /**
   * O relato que já existe para esta data, se houver. Gravar de novo o
   * substitui — há um relato por criança por dia — então o usuário precisa
   * saber disso *antes* de falar, não depois de perder o anterior.
   */
  replaces?: import('../../types/dailyReports').DailyReport | null;
  isOpen: boolean;
  onClose: () => void;
  /** Recebe a gravação já finalizada; faz upload, dispara a transcrição e resolve. */
  onFinish: (recording: AudioRecording) => Promise<void>;
  reportDate: string;
}

/** Abaixo disso quase nunca há relato de verdade — geralmente um toque sem querer. */
const MIN_USEFUL_SECONDS = 3;

function audioExtension(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'mp4';
  if (mimeType.includes('mpeg')) return 'mp3';
  return 'webm';
}

export default function DailyReportRecorder({
  isOpen,
  onClose,
  onFinish,
  reportDate,
  replaces = null,
}: DailyReportRecorderProps) {
  const { t, i18n } = useTranslation();
  const { isRecording, seconds, error, start, stop, cancel } = useAudioRecorder();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastRecording, setLastRecording] = useState<AudioRecording | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const supported = isAudioRecordingSupported();

  useEffect(() => {
    if (isOpen) {
      setSubmitError(null);
      return;
    }
    // Fechar a folha solta o microfone para não deixar o indicador aceso
    cancel();
    setLastRecording(null);
  }, [isOpen, cancel]);

  useEffect(() => {
    if (!lastRecording || typeof URL.createObjectURL !== 'function') {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(lastRecording.blob);
    setPreviewUrl(url);
    return () => {
      if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    };
  }, [lastRecording]);

  const submitRecording = async (recording: AudioRecording) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onFinish(recording);
      setLastRecording(null);
      onClose();
    } catch {
      setLastRecording(recording);
      setSubmitError(t('p2Logs.report.sendError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStop = async () => {
    const recording = await stop();
    if (!recording) {
      setSubmitError(t('p2Logs.report.nothing'));
      return;
    }
    if (recording.durationSeconds < MIN_USEFUL_SECONDS) {
      setSubmitError(t('p2Logs.report.tooShort'));
      return;
    }
    await submitRecording(recording);
  };

  const handleDownload = () => {
    if (!lastRecording || !previewUrl) return;
    const anchor = document.createElement('a');
    anchor.href = previewUrl;
    anchor.download = `relato-${reportDate}.${audioExtension(lastRecording.mimeType)}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleDiscardAndReset = () => {
    setLastRecording(null);
    setSubmitError(null);
  };

  const remaining = MAX_RECORDING_SECONDS - seconds;
  const displayedSeconds = lastRecording && !isRecording ? lastRecording.durationSeconds : seconds;

  return (
    <GumroadModal
      open={isOpen}
      onClose={onClose}
      title={t('p2Logs.report.title')}
      maxWidth="520px"
      closeDisabled={submitting || isRecording || seconds > 0}
      isDirty={isRecording || seconds > 0 || Boolean(lastRecording)}
      dirtyConfirmMessage={t('formsUx.discardRecording', {
        defaultValue: 'A gravação está em andamento. Deseja descartar e fechar?',
      })}
    >
      <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'], marginBottom: spacing.md }}>
        {new Date(`${reportDate}T12:00:00`).toLocaleDateString(i18n.language, {
          weekday: 'long',
          day: '2-digit',
          month: 'long',
        })}
        {' — '}
        {t('p2Logs.report.intro')}
      </GumroadText>

      {replaces && (
        <Box
          role="alert"
          style={{
            backgroundColor: colors['brand-yellow'],
            border: borders.default,
            borderRadius: radii.md,
            padding: spacing.sm,
            marginBottom: spacing.md,
          }}
        >
          <GumroadText level="body-sm" as="p" style={{ color: colors['ink-on-brand'] }}>
            {replaces.status === 'ready'
              ? t('p2Logs.report.replacesReady')
              : t('p2Logs.report.replacesOther')}
          </GumroadText>
        </Box>
      )}

      {!supported ? (
        <Flex align="center" gap="2" style={{ color: colors.ink }}>
          <ExclamationTriangleIcon />
          <GumroadText level="body-sm" as="p">
            {t('p2Logs.report.unsupported')}
          </GumroadText>
        </Flex>
      ) : (
        <Flex direction="column" align="center" gap="4">
          <Box
            aria-live="polite"
            style={{
              fontSize: '40px',
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              color: isRecording ? colors['brand-salmon'] : colors.ink,
            }}
          >
            {formatDuration(displayedSeconds)}
          </Box>

          {isRecording && remaining <= 60 && (
            <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'] }}>
              {t('p2Logs.report.autoStop', { time: formatDuration(remaining) })}
            </GumroadText>
          )}

          {submitting ? (
            <GumroadText level="body-md" as="p">{t('p2Logs.report.sending')}</GumroadText>
          ) : isRecording ? (
            <GumroadButton variant="primary" size="lg" onClick={handleStop}>
              <StopIcon />
              {t('p2Logs.report.stop')}
            </GumroadButton>
          ) : lastRecording ? (
            <Flex direction="column" align="center" gap="3" style={{ width: '100%' }}>
              <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'], textAlign: 'center' }}>
                {t('p2Logs.report.savedLocally')}
              </GumroadText>
              {previewUrl && (
                <audio
                  controls
                  src={previewUrl}
                  aria-label={t('p2Logs.report.previewAria')}
                  style={{ width: '100%' }}
                />
              )}
              <GumroadButton variant="primary" size="lg" onClick={() => void submitRecording(lastRecording)}>
                <ReloadIcon aria-hidden="true" />
                {t('p2Logs.report.retrySend')}
              </GumroadButton>
              <Flex gap="2" wrap="wrap" justify="center">
                {previewUrl && (
                  <GumroadButton variant="secondary" size="sm" onClick={handleDownload}>
                    <DownloadIcon aria-hidden="true" />
                    {t('p2Logs.report.downloadAudio')}
                  </GumroadButton>
                )}
                <GumroadButton variant="ghost" size="sm" onClick={handleDiscardAndReset}>
                  {t('p2Logs.report.discardRerecord')}
                </GumroadButton>
              </Flex>
            </Flex>
          ) : (
            <GumroadButton variant="primary" size="lg" onClick={start}>
              {t('p2Logs.report.start')}
            </GumroadButton>
          )}

          {(error || submitError) && (
            <Flex align="center" gap="2" role="alert">
              <ExclamationTriangleIcon />
              <GumroadText level="body-sm" as="p">{error ?? submitError}</GumroadText>
            </Flex>
          )}
        </Flex>
      )}
    </GumroadModal>
  );
}
