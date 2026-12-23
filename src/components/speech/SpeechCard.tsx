import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChildData } from '../../services/api';
import type { DailyLog, LogData } from '../../types/logs';
import type { SortedItem } from '../../types/speech';
import { formatLocalDate, todayLocal } from '../../utils/date';
import { logSummary } from '../../utils/logSummary';
import NotifyHere from '../reminders/NotifyHere';
import SuggestedLogValuesEditor from '../logs/SuggestedLogValuesEditor';
import { doseMedicine } from './doses';
import type { Draft } from './speechDraft';

interface SpeechCardProps {
  draft: Draft;
  childrenList: ChildData[];
  /** Quem cuida tentou guardar e falta o dia do lembrete. */
  needsDate: boolean;
  /** O sono ou humor que o dia já tinha. */
  existing: DailyLog | null;
  onChange: (next: Draft) => void;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** Um item entendido: o que é, as palavras que o sustentam, e o que dá para mudar. */
export default function SpeechCard({ draft, childrenList, needsDate, existing, onChange }: SpeechCardProps) {
  const { t, i18n } = useTranslation();
  const [editing, setEditing] = useState(false);
  const { item } = draft;
  const today = todayLocal();
  const locked = draft.status === 'saved' || draft.status === 'queued';

  const medicine = doseMedicine(draft);
  // Outro dia ou hora é outra dose: a hora já enviada deixa de valer.
  const setItem = (patch: Partial<SortedItem>) => onChange({ ...draft, givenAt: undefined, item: { ...item, ...patch } as SortedItem });
  // Uma dose só pode ser de quem tem o remédio cadastrado.
  const options = item.kind === 'dose' ? childrenList.filter((c) => draft.medicines?.some((m) => m.medication.childId === c.id)) : childrenList;
  const day = (ymd: string) =>
    ymd === today ? t('speech.today') : formatLocalDate(ymd, i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });

  const title = item.kind === 'log' ? t(`diario.recent.types.${item.logType}`) : t(`speech.kind.${item.kind}`);
  const line =
    item.kind === 'log'
      ? logSummary({ logType: item.logType, data: item.data as unknown as LogData }, t)
      : item.kind === 'reminder' ? item.title
        : medicine ? [medicine.medication.name, medicine.medication.dosage].filter(Boolean).join(', ') : null;
  const when = item.kind === 'moment' ? null : [item.date && day(item.date), item.time].filter(Boolean).join(', ');

  return (
    <li className="speech-card" data-off={!draft.on || undefined} data-status={draft.status}>
      <label className="speech-card__head">
        <input
          type="checkbox"
          checked={draft.on}
          disabled={locked}
          onChange={(e) => onChange({ ...draft, on: e.target.checked })}
        />
        <span className="speech-card__body">
          <span className="speech-card__title">{title}{when && <span className="speech-card__when"> · {when}</span>}</span>
          {line && <span className="speech-card__line">{line}</span>}
          <span className="speech-card__quote">“{item.quote}”</span>
        </span>
      </label>

      {!locked && draft.on && existing && (
        <p className="speech-card__existing" role="status">
          {t('speech.existing', {
            what: [
              logSummary(existing, t),
              new Date(existing.occurredAt).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }),
            ].filter(Boolean).join(', '),
          })}
        </p>
      )}

      {/* Dose repetida é o erro que importa evitar: a última aparece antes do sim. */}
      {!locked && draft.on && medicine && medicine.lastDose !== null && (
        <p className="speech-card__existing" role="status">
          {medicine.lastDose
            ? t('tell.dose.last', { when: [day(todayLocal(new Date(medicine.lastDose.givenAt))), new Date(medicine.lastDose.givenAt).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })].join(', ') })
            : t('tell.dose.unknown')}
        </p>
      )}

      {!locked && draft.on && (
        <div className="speech-card__tools">
          {item.kind === 'dose' && childrenList.length > 1 && options.length === 1 && <span className="speech-card__child">{t('speech.forWho')} {firstName(options[0].name)}</span>}
          {options.length > 1 && item.kind !== 'moment' && (
            <label className="speech-card__child">
              <span>{t('speech.forWho')}</span>
              <select value={draft.childId} onChange={(e) => onChange({ ...draft, childId: e.target.value })}>
                {options.map((c) => <option key={c.id} value={c.id}>{firstName(c.name)}</option>)}
              </select>
            </label>
          )}
          {item.kind !== 'moment' && (
            <button type="button" className="vela-quiet-link" aria-expanded={editing} aria-label={t(editing ? 'speech.closeEditOf' : 'speech.editOf', { what: title })} onClick={() => setEditing((v) => !v)}>
              {t(editing ? 'speech.closeEdit' : 'speech.edit')}
            </button>
          )}
        </div>
      )}

      {/* Sem o dia, o lembrete não tem quando tocar: o campo já vem aberto. */}
      {!locked && draft.on && item.kind !== 'moment' && (editing || (item.kind === 'reminder' && !item.date) || needsDate) && (
        <div className="speech-card__edit">
          {item.kind === 'reminder' && (
            <label>
              <span>{t('speech.reminderTitle')}</span>
              <input type="text" value={item.title} maxLength={255} onChange={(e) => setItem({ title: e.target.value })} />
            </label>
          )}
          <div className="speech-card__pair">
            <label>
              <span>{t('speech.day')}</span>
              <input
                type="date"
                value={item.date ?? ''}
                {...(item.kind === 'reminder' ? { min: today } : { max: today })}
                aria-invalid={needsDate || undefined}
                onChange={(e) => {
                  if (item.kind === 'reminder') setItem({ date: e.target.value || null });
                  else if (e.target.value && e.target.value <= today) setItem({ date: e.target.value });
                }}
              />
            </label>
            <label>
              <span>{t('speech.time')}</span>
              <input type="time" value={item.time ?? ''} onChange={(e) => setItem({ time: e.target.value || null })} />
            </label>
          </div>
          {item.kind === 'log' && editing && (
            <SuggestedLogValuesEditor logType={item.logType} data={item.data} onChange={(data) => setItem({ data })} />
          )}
        </div>
      )}
      {!locked && draft.on && item.kind === 'reminder' && item.time && <div className="speech-card__notify"><NotifyHere /></div>}
      {needsDate && <p role="alert" className="speech-card__problem">{t(item.kind === 'dose' ? 'tell.dose.needTime' : 'speech.needDate')}</p>}
      {draft.status === 'error' && <p role="alert" className="speech-card__problem">{t('speech.itemError')}</p>}
      {locked && <p className="speech-card__done">{t(draft.status === 'queued' ? 'speech.itemQueued' : 'speech.itemSaved')}</p>}
    </li>
  );
}
