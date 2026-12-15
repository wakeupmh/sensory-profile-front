import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BreathingPanel from '../components/crise/BreathingPanel';
import '../styles/crise.css';

const VALUE_IDS = ['paciencia', 'presenca', 'cuidar', 'leveza', 'conexao', 'coragem'] as const;
type ValueId = (typeof VALUE_IDS)[number];

const LAST_VALUE_KEY = 'vela.pausa.lastValue';

const isValueId = (value: unknown): value is ValueId =>
  typeof value === 'string' && (VALUE_IDS as readonly string[]).includes(value);

function readLastValue(): ValueId | null {
  try {
    const stored = window.localStorage.getItem(LAST_VALUE_KEY);
    return isValueId(stored) ? stored : null;
  } catch {
    return null;
  }
}

function saveLastValue(value: ValueId): void {
  try {
    window.localStorage.setItem(LAST_VALUE_KEY, value);
  } catch {
    // Armazenamento indisponível (modo privado, cota cheia): a escolha só vale nesta tela.
  }
}

/** Só caminho relativo ao app: começa com "/" e não é "//" nem "/\" (que o navegador trata como externo). */
function safeReturnPath(from: string | null): string | null {
  if (!from || !from.startsWith('/')) return null;
  if (from.startsWith('//') || from.startsWith('/\\')) return null;
  return from;
}

/**
 * Pausa para a pessoa cuidadora, no mesmo visual da tela de crise. Primeiro a respiração,
 * depois uma escolha de valor com uma pequena ação sugerida. Nada aqui promete resultado.
 */
export default function PausaPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const returnTo = safeReturnPath(searchParams.get('from')) ?? '/dashboard';

  const [step, setStep] = useState<'breath' | 'value'>('breath');
  const [selected, setSelected] = useState<ValueId | null>(readLastValue);
  const [done, setDone] = useState(false);

  const choose = (value: ValueId) => {
    setSelected(value);
    setDone(false);
    saveLastValue(value);
  };

  return (
    <div className="crise-page">
      <header className="crise-top">
        <Link to={returnTo} className="crise-link">{t('pausa.back')}</Link>
      </header>

      <main className="crise-main">
        <h1 className="crise-title">{t('pausa.title')}</h1>
        <p className="crise-muted crise-intro">{t('pausa.intro')}</p>

        {step === 'breath' ? (
          <BreathingPanel onClose={() => setStep('value')} />
        ) : (
          <section aria-labelledby="pausa-values-title" className="crise-stack">
            <h2 id="pausa-values-title" className="crise-h2">{t('pausa.valuesTitle')}</h2>
            <div className="crise-chips">
              {VALUE_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="crise-chip"
                  aria-pressed={selected === id}
                  onClick={() => choose(id)}
                >
                  {t(`pausa.values.${id}`)}
                </button>
              ))}
            </div>

            {selected && (
              <div className="crise-stack" aria-live="polite">
                <p className="crise-body">{t(`pausa.actions.${selected}`)}</p>
                {!done ? (
                  <button type="button" className="crise-btn crise-btn--primary" onClick={() => setDone(true)}>
                    {t('pausa.done')}
                  </button>
                ) : (
                  <>
                    <p className="crise-body" role="status">{t('pausa.closing')}</p>
                    <Link to="/cuidar-de-voce" className="crise-btn">{t('pausa.moreIdeas')}</Link>
                  </>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="crise-bottom">
        <p className="crise-muted">
          {t('pausa.footnote')}{' '}
          <a href="tel:188" className="crise-link">{t('pausa.call')}</a>
        </p>
      </footer>
    </div>
  );
}
