import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDuration } from '../../hooks/useAudioRecorder';
import type { UseVoiceDictation } from '../../hooks/useVoiceDictation';

/** O botão grande: um toque para falar, outro para terminar. As ondas seguem a voz. */
export default function TalkButton({ dictation }: { dictation: UseVoiceDictation }) {
  const { t } = useTranslation();
  const recording = dictation.state === 'recording';
  const busy = dictation.state === 'sending' || dictation.state === 'transcribing';
  const label = t(recording ? 'speech.stop' : busy ? 'speech.hearing' : 'speech.start');

  return (
    <div className="talk" data-state={recording ? 'recording' : busy ? 'busy' : 'idle'} style={{ '--voice': dictation.audioLevel.toFixed(2) } as CSSProperties}>
      <button type="button" className="talk__button press-in" aria-pressed={recording} disabled={busy} onClick={() => void (recording ? dictation.stop() : dictation.start())} aria-label={label}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {recording ? (
            <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none" />
          ) : (
            <>
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0M12 17v4M9 21h6" />
            </>
          )}
        </svg>
      </button>
      <p className="talk__label" role="status">{label}</p>
      {recording && <span className="talk__time" aria-hidden="true">{formatDuration(dictation.seconds)}</span>}
      {(recording || busy) && (
        <button type="button" className="vela-quiet-link" onClick={() => dictation.cancel()}>{t('dictation.cancel')}</button>
      )}
      {dictation.error && (
        <p role="alert" className="talk__error">
          {dictation.error}{' '}
          <button type="button" className="vela-quiet-link" onClick={() => void (dictation.canRetry ? dictation.retry() : dictation.start())}>
            {t(dictation.canRetry ? 'cDesignSystem.dictateRetry' : 'dictation.recordAgain')}
          </button>
        </p>
      )}
    </div>
  );
}
