import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { nextIndex } from '../papeis/crise';

/**
 * Um cartão por vez, com "Ajudou" (marca, continua no mesmo cartão) e "Tentar outra".
 * `strategies` já vem na ordem certa; quem marca "Ajudou" guarda o texto no pai.
 */
export default function StrategyDeck({
  strategies,
  helped,
  onToggleHelped,
  onInteract,
}: {
  strategies: string[];
  helped: string[];
  onToggleHelped: (text: string) => void;
  /** Primeiro toque no baralho: quem usa congela a ordem para o cartão não trocar sob o dedo. */
  onInteract?: () => void;
}) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const total = strategies.length;
  const current = strategies[Math.min(index, total - 1)] ?? '';
  const currentNumber = Math.min(index, total - 1) + 1;
  const isHelped = helped.includes(current);

  return (
    <section aria-label={t('papeis.crise.deckLabel')} className="crise-deck">
      <p className="crise-muted crise-deck__counter">
        {t('papeis.crise.strategyCounter', { current: currentNumber, total })}
      </p>
      <p className="crise-card">{current}</p>
      <div className="crise-deck__actions">
        <button
          type="button"
          className="crise-btn"
          aria-pressed={isHelped}
          onClick={() => {
            onInteract?.();
            onToggleHelped(current);
          }}
        >
          {isHelped && <span aria-hidden="true">✓ </span>}
          {t('papeis.crise.helped')}
        </button>
        <button type="button" className="crise-btn" onClick={() => {
            onInteract?.();
            setIndex((i) => nextIndex(i, total));
          }}
        >
          {t('papeis.crise.tryAnother')}
        </button>
      </div>
    </section>
  );
}
