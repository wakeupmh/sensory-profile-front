import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { colors } from '../../theme/tokens';
import type { RenderedCallScript } from './callScripts';

export interface SaveDenialInput {
  protocol: string;
  item: string;
}

interface CallScriptPanelProps {
  script: RenderedCallScript;
  /** Só para Plano de saúde: guarda o protocolo como negativa. */
  onSaveDenial?: (input: SaveDenialInput) => Promise<void>;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'needItem' | 'error';

/**
 * Roteiro para ler em voz alta durante a ligação: o que ter na mão, a frase
 * exata, perguntas com resposta pronta e o que confirmar antes de desligar.
 */
export default function CallScriptPanel({ script, onSaveDenial }: CallScriptPanelProps) {
  const { t } = useTranslation();
  const protocolId = useId();
  const itemId = useId();
  const [protocol, setProtocol] = useState('');
  const [item, setItem] = useState(() => t('messages.call.itemDefault'));
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const save = async () => {
    // Já salvo: um segundo toque criaria a mesma negativa de novo.
    if (!onSaveDenial || saveState === 'saving' || saveState === 'saved') return;
    if (!item.trim()) {
      setSaveState('needItem');
      return;
    }
    setSaveState('saving');
    try {
      await onSaveDenial({ protocol: protocol.trim(), item: item.trim() });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  return (
    <Flex direction="column" gap="4" className="call-script">
      <GumroadText level="body-sm" as="p" color={colors.ink}>{t('messages.call.intro')}</GumroadText>

      <section className="call-script__block" aria-labelledby={`${protocolId}-bring`}>
        <h3 id={`${protocolId}-bring`} className="call-script__title">{t('messages.call.bring')}</h3>
        <ul className="call-script__list">
          {script.bring.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <section className="call-script__block" aria-labelledby={`${protocolId}-say`}>
        <h3 id={`${protocolId}-say`} className="call-script__title">{t('messages.call.say')}</h3>
        <p className="call-script__say">{script.say}</p>
      </section>

      {script.pairs.length > 0 && (
        <section className="call-script__block" aria-label={t('messages.call.pairs')}>
          <h3 className="call-script__title">{t('messages.call.pairs')}</h3>
          <dl className="call-script__pairs">
            {script.pairs.map((pair) => (
              <div key={pair.ask} className="call-script__pair">
                <dt>
                  <span className="call-script__label">{t('messages.call.pairsAsk')}:</span> {pair.ask}
                </dt>
                <dd>
                  <span className="call-script__label">{t('messages.call.pairsAnswer')}:</span> {pair.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="call-script__block" aria-labelledby={`${protocolId}-end`}>
        <h3 id={`${protocolId}-end`} className="call-script__title">{t('messages.call.beforeHangUp')}</h3>
        <ul className="call-script__list">
          {script.beforeHangUp.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      <section className="call-script__block call-script__protocol" >
        <label htmlFor={protocolId} className="call-script__field-label call-script__title">{t('messages.call.protocolField')}</label>
        <input
          id={protocolId}
          className="call-script__input"
          value={protocol}
          onChange={(e) => {
            setProtocol(e.target.value);
            if (saveState !== 'saving') setSaveState('idle');
          }}
          autoComplete="off"
        />
        <span className="msg-card__hint">{t('messages.call.protocolHint')}</span>

        {onSaveDenial && (
          <>
            <label htmlFor={itemId} className="call-script__field-label">{t('messages.call.itemField')}</label>
            <input
              id={itemId}
              className="call-script__input"
              value={item}
              onChange={(e) => {
                setItem(e.target.value);
                setSaveState('idle');
              }}
            />
            <div className="msg-card__action">
              <GumroadButton variant="secondary" size="sm" onClick={save} loading={saveState === 'saving'} disabled={saveState === 'saved'}>
                {t('messages.call.saveDenial')}
              </GumroadButton>
              <span className="msg-card__hint">{t('messages.call.saveDenialHint')}</span>
            </div>
          </>
        )}

        <div role="status" aria-live="polite">
          {saveState === 'saved' && <p className="call-script__status">{t('messages.call.saved')}</p>}
          {saveState === 'needItem' && <p className="call-script__status">{t('messages.call.needItem')}</p>}
          {saveState === 'error' && <p className="call-script__status">{t('messages.call.saveError')}</p>}
        </div>
      </section>
    </Flex>
  );
}
