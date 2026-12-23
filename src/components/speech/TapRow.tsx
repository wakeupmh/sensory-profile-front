import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FoodData, MoodData, SleepData } from '../../types/logs';
import type { OneTapKind } from '../logs/OneTapLogSheet';

export interface Tap { kind: OneTapKind; level?: MoodData['level']; quality?: NonNullable<SleepData['quality']>; amount?: NonNullable<FoodData['amount']> }

const KINDS: { kind: OneTapKind; emoji: string }[] = [
  { kind: 'sleep', emoji: '🌙' },
  { kind: 'mood', emoji: '😊' },
  { kind: 'food', emoji: '🍽️' },
  { kind: 'toileting', emoji: '🚿' },
  { kind: 'crisis', emoji: '🌩️' },
];
const MOODS = [[1, '😣'], [2, '😕'], [3, '😐'], [4, '🙂'], [5, '😄']] as const;
const NIGHTS = [1, 2, 3] as const;
const AMOUNTS = [1, 2, 3] as const;

/** Sem palavras: um toque no que aconteceu; sono, humor e comida perguntam só como foi. */
export default function TapRow({ disabled, onTap }: { disabled: boolean; onTap: (tap: Tap) => void }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState<'sleep' | 'mood' | 'food' | null>(null);

  if (asking) {
    return (
      <div className="tell-taps" role="group" aria-label={t(`tell.ask.${asking}`)}>
        <p className="tell-taps__title">{t(`tell.ask.${asking}`)}</p>
        <div className="tell-taps__row">
          {asking === 'mood'
            ? MOODS.map(([level, emoji]) => (
                <button key={level} type="button" className="tell-tap" disabled={disabled} aria-label={t(`oneTapLog.moodLevel.${level}`)} onClick={() => onTap({ kind: 'mood', level })}>
                  <span className="tell-tap__emoji" aria-hidden="true">{emoji}</span>
                </button>
              ))
            : asking === 'food'
              ? AMOUNTS.map((amount) => (
                  <button key={amount} type="button" className="tell-tap tell-tap--word" disabled={disabled} onClick={() => onTap({ kind: 'food', amount })}>
                    {t(`tell.amount.${amount}`)}
                  </button>
                ))
              : NIGHTS.map((quality) => (
                <button key={quality} type="button" className="tell-tap tell-tap--word" disabled={disabled} onClick={() => onTap({ kind: 'sleep', quality })}>
                  {t(`p2Logs.sleep.q${quality}`)}
                </button>
              ))}
        </div>
        <button type="button" className="vela-quiet-link" onClick={() => setAsking(null)}>{t('p2Logs.quick.back')}</button>
      </div>
    );
  }

  return (
    <div className="tell-taps" role="group" aria-label={t('tell.tapTitle')}>
      <p className="tell-taps__title">{t('tell.tapTitle')}</p>
      <div className="tell-taps__row">
        {KINDS.map(({ kind, emoji }) => (
          <button key={kind} type="button" className="tell-tap" disabled={disabled} onClick={() => (kind === 'sleep' || kind === 'mood' || kind === 'food' ? setAsking(kind) : onTap({ kind }))}>
            <span className="tell-tap__emoji" aria-hidden="true">{emoji}</span>
            <span className="tell-tap__label">{t(`tell.kinds.${kind}`)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
