import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { childApi, logApi, type ChildData } from '../../services/api';
import type { LogData } from '../../types/logs';
import {
  helpedForSave,
  splitLines,
  type CrisisLogData,
} from '../papeis/crise';

type Mood = 'good' | 'tired' | 'bad';

/**
 * Perguntas opcionais depois de salvar. Nada aqui é obrigatório. O humor não é salvo
 * em lugar nenhum: serve só para mostrar o link de autocuidado.
 */
export default function CrisisDebrief({
  child,
  logId,
  savedData,
  strategies,
  helpedInitial,
  notInformed,
  onDone,
}: {
  child: ChildData;
  logId: string;
  savedData: CrisisLogData;
  strategies: string[];
  helpedInitial: string[];
  notInformed: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const triggers = splitLines(child.sensoryTriggers);

  const [cause, setCause] = useState<string | null>(null);
  const [helped, setHelped] = useState<string[]>(helpedInitial);
  const [other, setOther] = useState('');
  const [saveToProfile, setSaveToProfile] = useState(true);
  const [mood, setMood] = useState<Mood | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleHelped = (text: string) =>
    setHelped((current) => (current.includes(text) ? current.filter((x) => x !== text) : [...current, text]));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      const list = helpedForSave([...helped, other]);
      const data: CrisisLogData = { ...savedData, antecedent: cause ?? notInformed };
      if (list.length > 0) data.helped = list;
      else delete data.helped;
      try {
        // logType junto faz o servidor validar o registro ABC (inclusive `helped`).
        await logApi.updateLog(token, logId, { logType: 'abc', data: data as LogData });
      } catch {
        setError(t('papeis.crise.debriefError'));
        return;
      }

      const text = other.trim();
      if (saveToProfile && text) {
        const existing = child.calmingStrategies?.trimEnd();
        try {
          await childApi.update(child.id, { calmingStrategies: existing ? `${existing}\n${text}` : text }, token);
        } catch {
          setError(t('papeis.crise.profileError'));
          return;
        }
      }
      onDone();
    } catch {
      setError(t('papeis.crise.debriefError'));
    } finally {
      setBusy(false);
    }
  };

  const unknownLabel = t('papeis.crise.causeUnknown');

  return (
    <section aria-labelledby="crise-debrief-title" className="crise-debrief">
      <h2 id="crise-debrief-title" className="crise-h2">{t('papeis.crise.debriefTitle')}</h2>

      <fieldset className="crise-fieldset">
        <legend className="crise-h3">{t('papeis.crise.causeTitle')}</legend>
        <div className="crise-chips">
          {triggers.map((line) => (
            <button
              key={line}
              type="button"
              className="crise-chip"
              aria-pressed={cause === line}
              onClick={() => setCause(cause === line ? null : line)}
            >
              {line}
            </button>
          ))}
          <button
            type="button"
            className="crise-chip"
            aria-pressed={cause === null}
            onClick={() => setCause(null)}
          >
            {unknownLabel}
          </button>
        </div>
      </fieldset>

      <fieldset className="crise-fieldset">
        <legend className="crise-h3">{t('papeis.crise.helpedTitle')}</legend>
        <div className="crise-chips">
          {strategies.map((text) => (
            <button
              key={text}
              type="button"
              className="crise-chip"
              aria-pressed={helped.includes(text)}
              onClick={() => toggleHelped(text)}
            >
              {text}
            </button>
          ))}
        </div>
        <label className="crise-field">
          <span>{t('papeis.crise.otherHelp')}</span>
          <input
            type="text"
            className="crise-input"
            value={other}
            maxLength={200}
            onChange={(e) => setOther(e.target.value)}
          />
        </label>
        {other.trim() && (
          <label className="crise-check">
            <input
              type="checkbox"
              checked={saveToProfile}
              onChange={(e) => setSaveToProfile(e.target.checked)}
            />
            <span>{t('papeis.crise.saveToProfile')}</span>
          </label>
        )}
      </fieldset>

      <fieldset className="crise-fieldset">
        <legend className="crise-h3">{t('papeis.crise.moodTitle')}</legend>
        <div className="crise-chips">
          {(['good', 'tired', 'bad'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className="crise-chip"
              aria-pressed={mood === value}
              onClick={() => setMood(value)}
            >
              {t(`papeis.crise.mood.${value}`)}
            </button>
          ))}
        </div>
        {(mood === 'tired' || mood === 'bad') && (
          <Link to="/cuidar-de-voce" className="crise-link">{t('papeis.crise.selfCare')}</Link>
        )}
      </fieldset>

      {error && <p role="alert" className="crise-error">{error}</p>}

      <div className="crise-debrief__actions">
        <button type="button" className="crise-btn crise-btn--primary" onClick={save} disabled={busy}>
          {busy ? t('papeis.crise.debriefSaving') : t('papeis.crise.debriefSave')}
        </button>
        <button type="button" className="crise-btn" onClick={onDone} disabled={busy}>
          {t('papeis.crise.debriefSkip')}
        </button>
      </div>
    </section>
  );
}
