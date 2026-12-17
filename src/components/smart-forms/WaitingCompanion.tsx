import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts, radii } from '../../theme/tokens';
import type { RasterizedPage } from './pdfExport';
import type { SmartFormParseProgress } from './parseProgress';
import { personalize } from './simpleFlow';

const TIP_COUNT = 5;
const TIP_EVERY_MS = 9000;
const SHOWN_QUESTIONS = 3;

interface WaitingCompanionProps {
  progress: SmartFormParseProgress;
  pages: RasterizedPage[];
  childName: string;
}

/**
 * Company while the AI reads: the caregiver's own pages with the one being
 * read, the questions as they are found (already in plain words once the
 * compiler gets to them), what comes next, and a breath if they want one.
 * Everything is optional to look at; nothing here needs an answer.
 */
const WaitingCompanion: React.FC<WaitingCompanionProps> = ({ progress, pages, childName }) => {
  const { t } = useTranslation();
  const [tip, setTip] = useState(0);
  const [breathing, setBreathing] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setTip((n) => (n + 1) % TIP_COUNT), TIP_EVERY_MS);
    return () => window.clearInterval(id);
  }, []);

  const found = progress.foundQuestions ?? [];
  const latest = found.slice(-SHOWN_QUESTIONS).reverse();
  const fallbackName = t('smartForms.simple.theChild');
  const reading = progress.stage === 'identifying' ? progress.parsedPages : -1;
  const pagesDone = progress.stage === 'uploading' ? 0 : progress.stage === 'identifying' ? progress.parsedPages : pages.length;

  return (
    <section aria-label={t('smartForms.wait.title')} className="sf-wait">
      <h3 className="sf-wait__title">{t('smartForms.wait.title')}</h3>

      {pages.length > 1 && (
        <ol className="sf-wait__pages" aria-label={t('smartForms.wait.pagesAria', { done: pagesDone, total: pages.length })}>
          {pages.map((p, i) => (
            <li
              key={p.pageNumber}
              className={i === reading ? 'sf-wait__page sf-wait__page--reading' : i < pagesDone ? 'sf-wait__page sf-wait__page--done' : 'sf-wait__page'}
            >
              <img src={p.previewUrl} alt="" />
              {i < pagesDone && <span aria-hidden="true">✓</span>}
            </li>
          ))}
        </ol>
      )}

      {found.length > 0 && (
        <div className="sf-wait__found">
          <p className="sf-wait__count" aria-live="polite">
            {t('smartForms.wait.found', { count: found.length })}
          </p>
          <ul>
            {latest.map((q, i) => (
              <li key={`${found.length - i}-${q}`} className="sf-wait__question">
                {personalize(q, childName, fallbackName)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="sf-wait__tip">
        <span className="sf-wait__tip-label">{t('smartForms.wait.nextLabel')}</span>
        <p key={tip} className="sf-reassure">
          {t(`smartForms.wait.tip${tip + 1}`, { child: personalize('{crianca}', childName, fallbackName) })}
        </p>
        <button type="button" className="sf-wait__link" onClick={() => setTip((n) => (n + 1) % TIP_COUNT)}>
          {t('smartForms.wait.nextTip')}
        </button>
      </div>

      {breathing ? (
        <div className="sf-breath">
          <Breath />
          <button type="button" className="sf-wait__link" onClick={() => setBreathing(false)}>
            {t('smartForms.wait.breatheStop')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setBreathing(true)}
          style={{
            alignSelf: 'center',
            minHeight: '44px',
            padding: '8px 18px',
            fontFamily: fonts.display,
            fontSize: '14px',
            fontWeight: 600,
            color: colors.ink,
            background: colors.surface,
            border: `2px solid ${colors.ink}`,
            borderRadius: radii.pill,
            cursor: 'pointer',
          }}
        >
          {t('smartForms.wait.breathe')}
        </button>
      )}
    </section>
  );
};

/** 4 s in, 6 s out: the circle grows and shrinks by CSS; under reduced motion it stays still and only the words change. */
const Breath: React.FC = () => {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  useEffect(() => {
    const id = window.setTimeout(() => setPhase((p) => (p === 'in' ? 'out' : 'in')), phase === 'in' ? 4000 : 6000);
    return () => window.clearTimeout(id);
  }, [phase]);
  return (
    <>
      <div className="sf-breath__circle" data-phase={phase} aria-hidden="true" />
      {/* Not a live region: a screen reader calling "inspire… expire" every
          few seconds would be the opposite of a breath. */}
      <p className="sf-breath__text">
        {phase === 'in' ? t('smartForms.wait.breatheIn') : t('smartForms.wait.breatheOut')}
      </p>
    </>
  );
};

export default WaitingCompanion;
