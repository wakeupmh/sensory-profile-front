import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii } from '../../theme/tokens';
import { formatDuration } from '../../hooks/useAudioRecorder';
import { useVoiceDictation } from '../../hooks/useVoiceDictation';

interface DictateButtonProps {
  /** Recebe o texto transcrito. O chamador decide se anexa ou substitui. */
  onText: (text: string) => void;
  /** Rótulo acessível do campo que este botão preenche ("observações", "pergunta"). */
  fieldLabel: string;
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
/** Only the tail of a long dictation fits under the button. */
const LIVE_TAIL = 160;

export default function DictateButton({ onText, fieldLabel }: DictateButtonProps) {
  const { t } = useTranslation();
  const dictation = useVoiceDictation(onText);
  if (!dictation.isSupported) return null;

  const busy = dictation.state === 'sending' || dictation.state === 'transcribing';
  const recording = dictation.state === 'recording';

  return (
    <Flex direction="column" align="end" gap="1">
      <button
        type="button"
        onClick={() => (recording ? dictation.stop() : dictation.start())}
        disabled={busy}
        aria-pressed={recording}
        aria-label={recording ? t('cDesignSystem.dictateStopAria', { field: fieldLabel }) : t('cDesignSystem.dictateStartAria', { field: fieldLabel })}
        className="press-in"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          minHeight: '44px',
          padding: '4px 14px',
          fontFamily: fonts.display,
          fontSize: '12px',
          fontWeight: 600,
          color: colors.ink,
          backgroundColor: recording ? colors['brand-salmon'] : colors.surface,
          border: `2px solid ${colors.ink}`,
          borderRadius: radii.pill,
          cursor: busy ? 'progress' : 'pointer',
          opacity: busy ? 0.7 : 1,
        }}
      >
        <span aria-hidden="true">{recording ? '⏹️' : '🎙️'}</span>
        {recording ? `${t('cDesignSystem.dictate.recording')} ${formatDuration(dictation.seconds)}` : t(`cDesignSystem.dictate.${dictation.state}`)}
      </button>

      {/* O que já foi ouvido, enquanto a pessoa fala. Fora da região role=status
          de propósito: um leitor de tela anunciando cada palavra parcial
          atropelaria a própria fala; o texto final entra no campo. */}
      {dictation.liveText && (recording || busy) && (
        <p className="dictate-live" data-testid="dictate-live">
          {dictation.liveText.length > LIVE_TAIL ? `…${dictation.liveText.slice(-LIVE_TAIL)}` : dictation.liveText}
        </p>
      )}

      {/* role=status: o texto chega segundos depois, então o progresso precisa
          ser anunciado a quem não está olhando para o botão. */}
      {(recording || busy || dictation.error) && (
        <Flex align="center" gap="2" role="status">
          {(recording || busy) && (
            <span aria-hidden="true" className={recording ? 'dictate-pulse dictate-pulse--live' : 'dictate-pulse'}>
              <i />
              <i />
              <i />
              <i />
            </span>
          )}
          <span style={{ fontFamily: fonts.display, fontSize: '11px', color: colors['ink-muted'], fontStyle: 'italic' }}>
            {dictation.error ??
              (recording
                ? t('cDesignSystem.dictateListening')
                : dictation.state === 'transcribing'
                  ? t('cDesignSystem.dictateWait')
                  : t('cDesignSystem.dictate.sending'))}
          </span>
          {dictation.error && dictation.canRetry && (
            <button
              type="button"
              onClick={() => void dictation.retry()}
              style={{
                minHeight: '44px',
                padding: '2px 14px',
                fontFamily: fonts.display,
                fontSize: '11px',
                fontWeight: 700,
                color: colors.ink,
                background: 'transparent',
                border: `1.5px solid ${colors.ink}`,
                borderRadius: radii.pill,
                cursor: 'pointer',
              }}
            >
              {t('cDesignSystem.dictateRetry')}
            </button>
          )}
        </Flex>
      )}
    </Flex>
  );
}
