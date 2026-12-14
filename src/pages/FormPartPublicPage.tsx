import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckIcon } from '@radix-ui/react-icons';
import { smartFormPartApi } from '../services/api';
import type { PublicSmartFormPart, SmartFormPartAnswer, SmartFormPartQuestion } from '../types/smartForms';
import GumroadButton from '../components/design-system/GumroadButton';
import LoadingSpinner from '../components/LoadingSpinner';
import SharedPageFrame from '../components/brand/SharedPageFrame';

type State = 'loading' | 'ready' | 'gone' | 'sent' | 'already';

const blank = (v: unknown) => v === undefined || v === '' || (Array.isArray(v) && v.length === 0);

/** "Pedir a outra pessoa": the questions someone was asked, nothing else. No account needed. */
export default function FormPartPublicPage() {
  const { token = '' } = useParams();
  const { t } = useTranslation();
  const [state, setState] = useState<State>('loading');
  const [part, setPart] = useState<PublicSmartFormPart | null>(null);
  const [answers, setAnswers] = useState<Record<string, SmartFormPartAnswer>>({});
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    smartFormPartApi
      .getPublic(token, controller.signal)
      .then((p) => {
        setPart(p);
        setState(p.answered ? 'already' : 'ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('gone');
      });
    return () => controller.abort();
  }, [token]);

  const set = (id: string, value: SmartFormPartAnswer | undefined) =>
    setAnswers((prev) => {
      const next = { ...prev };
      if (value === undefined || blank(value)) delete next[id];
      else next[id] = value;
      return next;
    });

  const send = async () => {
    if (Object.keys(answers).length === 0) return setProblem(t('formHelp.public.needOne'));
    setProblem(null);
    setSending(true);
    try {
      await smartFormPartApi.answerPublic(token, answers);
      setState('sent');
      window.scrollTo({ top: 0 });
    } catch {
      setProblem(t('formHelp.public.error'));
    } finally {
      setSending(false);
    }
  };

  const shell = (body: React.ReactNode, title?: string, subtitle?: string) => (
    <SharedPageFrame title={title} subtitle={subtitle} maxWidth={640}>
      <div className="sf-public">{body}</div>
    </SharedPageFrame>
  );

  if (state === 'loading') return shell(<LoadingSpinner />);
  if (state === 'gone' || !part) return shell(<p className="sf-public__message">{t('formHelp.public.gone')}</p>);
  if (state === 'already') return shell(<p className="sf-public__message">{t('formHelp.public.already')}</p>);
  if (state === 'sent') {
    return shell(
      <div className="sf-public__message">
        <p className="sf-public__thanks">
          <CheckIcon aria-hidden /> {t('formHelp.public.thanks')}
        </p>
        <p>{t('formHelp.public.thanksBody')}</p>
      </div>,
    );
  }

  return shell(
    <>
      <p className="sf-public__intro">{t('formHelp.public.intro', { form: part.formTitle })}</p>

      <ol className="sf-public__list">
        {part.questions.map((q) => (
          <li key={q.id} className="sf-public__q">
            <p className="sf-public__question" id={`q-${q.id}`}>{q.question}</p>
            {q.example && <p className="sf-public__example">{q.example}</p>}
            <QuestionInput q={q} value={answers[q.id]} onChange={(v) => set(q.id, v)} />
          </li>
        ))}
      </ol>

      {problem && (
        <p className="sf-share__problem" role="alert">
          {problem}
        </p>
      )}
      <GumroadButton variant="primary" loading={sending} onClick={() => void send()} style={{ width: '100%', minHeight: 52 }}>
        {sending ? t('formHelp.public.sending') : t('formHelp.public.send')}
      </GumroadButton>
      <p className="sf-public__privacy">{t('formHelp.public.privacy')}</p>
    </>,
    t('formHelp.public.title', { child: part.childFirstName }),
    `${t('formHelp.public.kicker')} · ${t('formHelp.public.for', { name: part.recipientLabel })}`,
  );
}

function QuestionInput({
  q,
  value,
  onChange,
}: {
  q: SmartFormPartQuestion;
  value: SmartFormPartAnswer | undefined;
  onChange: (v: SmartFormPartAnswer | undefined) => void;
}) {
  const { t } = useTranslation();
  const labelled = { 'aria-labelledby': `q-${q.id}` };
  switch (q.type) {
    case 'single_choice':
    case 'boolean': {
      const opts =
        q.type === 'boolean'
          ? [
              { value: true as SmartFormPartAnswer, label: t('formHelp.public.yes') },
              { value: false as SmartFormPartAnswer, label: t('formHelp.public.no') },
              { value: 'na' as SmartFormPartAnswer, label: t('formHelp.public.na') },
            ]
          : q.options.map((o) => ({ value: o.value as SmartFormPartAnswer, label: o.label }));
      return (
        <div role="radiogroup" {...labelled} className="sf-public__options">
          {opts.map((o) => (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={value === o.value}
              className="sf-public__option"
              onClick={() => onChange(value === o.value ? undefined : o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
      );
    }
    case 'multi_choice': {
      const list = Array.isArray(value) ? value : [];
      return (
        <div role="group" {...labelled} className="sf-public__options">
          {q.options.map((o) => {
            const on = list.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                role="checkbox"
                aria-checked={on}
                className="sf-public__option"
                onClick={() => onChange(on ? list.filter((v) => v !== o.value) : [...list, o.value])}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      );
    }
    case 'scale': {
      const min = q.scaleMin ?? 1;
      const max = q.scaleMax ?? 5;
      return (
        <div>
          <div role="radiogroup" {...labelled} className="sf-public__options sf-public__options--row">
            {Array.from({ length: Math.max(2, max - min + 1) }, (_, i) => min + i).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={value === n}
                className="sf-public__option"
                onClick={() => onChange(value === n ? undefined : n)}
              >
                {n}
              </button>
            ))}
          </div>
          {(q.scaleMinLabel || q.scaleMaxLabel) && (
            <p className="sf-public__scale">
              <span>{q.scaleMinLabel}</span>
              <span>{q.scaleMaxLabel}</span>
            </p>
          )}
        </div>
      );
    }
    case 'date':
      return (
        <input
          type="date"
          className="sf-share__input"
          {...labelled}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value || undefined)}
        />
      );
    case 'text':
      return (
        <input
          className="sf-share__input"
          {...labelled}
          maxLength={2000}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    default:
      return (
        <textarea
          className="sf-share__input"
          rows={4}
          {...labelled}
          maxLength={2000}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}
