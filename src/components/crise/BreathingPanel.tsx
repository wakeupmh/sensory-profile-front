import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Tempos de respiração: 4 s para encher (inspirar), 6 s para esvaziar (soltar devagar). */
export const BREATHE_IN_MS = 4000;
export const BREATHE_OUT_MS = 6000;

type Phase = 'in' | 'out';

/**
 * Respiração para a pessoa adulta. O texto troca por um temporizador e o círculo
 * anima por CSS, sincronizado pelo mesmo `data-phase`. Com movimento reduzido,
 * o CSS para o círculo e só o texto muda.
 */
export default function BreathingPanel({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>('in');

  useEffect(() => {
    const id = window.setTimeout(
      () => setPhase((current) => (current === 'in' ? 'out' : 'in')),
      phase === 'in' ? BREATHE_IN_MS : BREATHE_OUT_MS,
    );
    return () => window.clearTimeout(id);
  }, [phase]);

  return (
    <section aria-label={t('papeis.crise.breathe')} className="crise-breath">
      <div className="crise-breath__stage" aria-hidden="true">
        <div className="crise-breath__circle" data-phase={phase} />
      </div>
      <p className="crise-breath__text">
        {phase === 'in' ? t('papeis.crise.breatheIn') : t('papeis.crise.breatheOut')}
      </p>
      <button type="button" className="crise-btn" onClick={onClose}>
        {t('papeis.crise.breatheClose')}
      </button>
    </section>
  );
}
