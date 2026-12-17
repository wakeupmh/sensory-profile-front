import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDuration } from '../../hooks/useAudioRecorder';
import { useVoiceDictation } from '../../hooks/useVoiceDictation';
import './DictateButton.css';

interface DictateButtonProps {
  /** Recebe o texto transcrito. O chamador decide se anexa ou substitui. */
  onText: (text: string) => void;
  /** Rótulo acessível do campo que este botão preenche ("observações", "pergunta"). */
  fieldLabel: string;
}

/** Only the tail of a long dictation fits under the button. */
const LIVE_TAIL = 160;

function MicIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="17" x2="12" y2="21" />
      <line x1="9" y1="21" x2="15" y2="21" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" />
    </svg>
  );
}

/**
 * Botão de ditado reutilizável: acompanha qualquer campo de texto do app.
 *
 * Deliberadamente pequeno e sem estado próprio de texto — quem decide o que
 * fazer com a transcrição é o campo, via `onText`. O campo permanece editável
 * durante todo o processo: a transcrição é feita no servidor e leva alguns
 * segundos, e travar a digitação nesse intervalo trocaria uma conveniência por
 * uma espera obrigatória.
 */
export default function DictateButton({ onText, fieldLabel }: DictateButtonProps) {
  const { t } = useTranslation();
  const dictation = useVoiceDictation(onText);
  if (!dictation.isSupported) return null;

  const busy = dictation.state === 'sending' || dictation.state === 'transcribing';
  const recording = dictation.state === 'recording';

  const waveStyle = {
    '--voice-level': dictation.audioLevel.toFixed(2),
  } as CSSProperties;

  const buttonClass = [
    'dictate-btn',
    'press-in',
    recording ? 'dictate-btn--recording' : '',
    busy ? 'dictate-btn--busy' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="dictate-wrap">
      <div className="dictate-controls">
        <button
          type="button"
          onClick={() => void (recording ? dictation.stop() : dictation.start())}
          disabled={busy}
          aria-pressed={recording}
          aria-label={
            recording
              ? t('cDesignSystem.dictateStopAria', { field: fieldLabel })
              : t('cDesignSystem.dictateStartAria', { field: fieldLabel })
          }
          className={buttonClass}
        >
          {recording ? <StopIcon /> : <MicIcon />}
          {recording ? (
            <>
              <span>{t('cDesignSystem.dictate.recording')}</span>
              <span className="dictate-timer">{formatDuration(dictation.seconds)}</span>
            </>
          ) : (
            <span>{t(`cDesignSystem.dictate.${dictation.state}`)}</span>
          )}
        </button>

        {(recording || busy) && (
          <button
            type="button"
            className="dictate-cancel"
            onClick={() => dictation.cancel()}
            aria-label={t('dictation.cancelAria', { field: fieldLabel })}
          >
            {t('dictation.cancel')}
          </button>
        )}
      </div>

      {/* O que já foi ouvido, enquanto a pessoa fala. Fora da região role=status
          de propósito: um leitor de tela anunciando cada palavra parcial
          atropelaria a própria fala; o texto final entra no campo. */}
      {dictation.liveText && (recording || busy) && (
        <p className="dictate-live-bubble" data-testid="dictate-live">
          {dictation.liveText.length > LIVE_TAIL ? `…${dictation.liveText.slice(-LIVE_TAIL)}` : dictation.liveText}
        </p>
      )}

      {/* role=status: o texto chega segundos depois, então o progresso precisa
          ser anunciado a quem não está olhando para o botão. */}
      {(recording || busy || dictation.error) && (
        <div className="dictate-status-row" role="status">
          {(recording || busy) && (
            <span
              aria-hidden="true"
              className={`dictate-wave ${recording ? 'dictate-wave--listening' : 'dictate-wave--busy'}`}
              style={waveStyle}
              data-testid="dictate-wave"
            >
              <i className="dictate-wave__bar" />
              <i className="dictate-wave__bar" />
              <i className="dictate-wave__bar" />
              <i className="dictate-wave__bar" />
              <i className="dictate-wave__bar" />
            </span>
          )}
          <span className={`dictate-status-text${dictation.error ? ' dictate-status-text--error' : ''}`}>
            {dictation.error ??
              (recording
                ? t('cDesignSystem.dictateListening')
                : dictation.state === 'transcribing'
                  ? t('cDesignSystem.dictateWait')
                  : t('cDesignSystem.dictate.sending'))}
          </span>
          {dictation.error && (
            <button
              type="button"
              className="dictate-retry"
              onClick={() => void (dictation.canRetry ? dictation.retry() : dictation.start())}
            >
              {dictation.canRetry ? t('cDesignSystem.dictateRetry') : t('dictation.recordAgain')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
