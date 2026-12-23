import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { bottleApi, logApi, reminderApi, voiceNoteApi } from '../services/api';
import { LOG_KIND } from '../services/offlineLogQueue';
import { useDomainPage } from '../hooks/useDomainPage';
import { useToast } from '../context/ToastContext';
import { useOutbox } from '../hooks/useOfflineLogQueue';
import { useVoiceDictation } from '../hooks/useVoiceDictation';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import { ErrorState } from '../components/domain/ErrorState';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import SpeechCard from '../components/speech/SpeechCard';
import TapRow, { type Tap } from '../components/speech/TapRow';
import Told from '../components/speech/Told';
import { buildOneTapPayload } from '../components/logs/OneTapLogSheet';
import { useExistingLogs } from '../components/speech/useExistingLogs';
import { doseGivenAt, doseMedicine, giveDose, loadMedicines, matchDoses } from '../components/speech/doses';
import TalkButton from '../components/speech/TalkButton';
import { logPayload, reminderPayload, toDrafts, type Draft, type DraftStatus } from '../components/speech/speechDraft';
import { todayLocal } from '../utils/date';
import { announceHardDay } from '../utils/hardDay';
import { confirmTap } from '../utils/haptics';
import type { SaidLog } from '../utils/velaReply';
import '../components/speech/speech.css';

const MAX = 8000;
const BOTTLE_MAX = 500;
type Stage = 'talk' | 'sorting' | 'review' | 'done';

/**
 * /falar, a aba "Contar": a pessoa fala ou escreve do jeito que vier, a Vela
 * separa, e só o que ela confirmar é guardado. Sem palavras, um toque basta. O que não teve lugar volta com as palavras dela.
 */
export default function SpeechPage() {
  const { t } = useTranslation();
  const { children, childrenLoaded, childrenError, reloadChildren, selectedChildId, setSelectedChildId, effectiveChildId, getTokenRef } = useDomainPage();
  const { submit, discard } = useOutbox();
  const toast = useToast();

  const [stage, setStage] = useState<Stage>('talk');
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [rest, setRest] = useState<string[]>([]);
  const [keepRest, setKeepRest] = useState(true);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [writing, setWriting] = useState(false);
  // Um toque guarda na hora; `tapped` é o que "Desfazer" e "Adicionar detalhes" precisam.
  const [tapped, setTapped] = useState<{ log: SaidLog; id: string; queued: boolean } | null>(null);
  const { existingFor, reset: resetExisting } = useExistingLogs(drafts, getTokenRef);
  const headingRef = useRef<HTMLDivElement>(null);

  // Cada etapa troca a tela inteira: o foco e o topo vão junto.
  useEffect(() => {
    if (stage !== 'review' && stage !== 'done') return;
    window.scrollTo({ top: 0 });
    headingRef.current?.focus();
  }, [stage]);

  const sort = async (speech: string) => {
    if (!speech.trim()) return;
    setFailed(false);
    setStage('sorting');
    try {
      const sorted = await voiceNoteApi.sort(await getTokenRef.current(), speech.trim(), todayLocal());
      const found = toDrafts(speech, sorted, children, effectiveChildId);
      const medicines = found.some((d) => d.item.kind === 'dose')
        ? await loadMedicines(await getTokenRef.current(), children).catch(() => [])
        : [];
      const matched = matchDoses(found, medicines);
      resetExisting();
      setDrafts(matched.drafts);
      setRest([...sorted.rest, ...matched.rest]);
      setKeepRest(true);
      setChecked(false);
      setStage('review');
    } catch {
      // A fala continua no campo, inteira.
      setFailed(true);
      setStage('talk');
    }
  };

  const dictation = useVoiceDictation((said) => {
    const next = (text ? `${text.trimEnd()} ${said.trim()}` : said.trim()).slice(0, MAX);
    setText(next);
    void sort(next);
  });
  const talking = dictation.state !== 'idle';
  const showField = writing || !dictation.isSupported || Boolean(text.trim());

  const chosen = drafts.filter((d) => d.on);
  const waiting = chosen.filter((d) => d.status === 'idle' || d.status === 'error');
  const missingDate = (d: Draft) =>
    d.on && d.status !== 'saved' && ((d.item.kind === 'reminder' && reminderPayload(d) === null) || (d.item.kind === 'dose' && !d.givenAt && doseGivenAt(d, todayLocal(), new Date()) === null));
  // O que não teve lugar vai como observação do primeiro registro escolhido.
  const restHost = rest.length > 0 ? chosen.find((d) => d.item.kind === 'log') : undefined;

  const saveOne = async (d: Draft): Promise<DraftStatus> => {
    try {
      if (d.item.kind === 'log') {
        const extra = keepRest && restHost?.id === d.id ? rest.join('\n') : null;
        const payload = logPayload(d, extra, { today: todayLocal(), now: new Date(), notInformed: t('oneTapLog.notInformed') });
        const outcome = await submit(LOG_KIND, payload, (token) => logApi.createLog(token, payload, { idempotencyKey: d.id }), { idempotencyKey: d.id });
        return outcome.queued ? 'queued' : 'saved';
      }
      const token = await getTokenRef.current();
      if (d.item.kind === 'reminder') {
        const payload = reminderPayload(d);
        if (!payload) return 'error';
        await reminderApi.create(token, payload);
      } else if (d.item.kind === 'dose') {
        const medicine = doseMedicine(d);
        const givenAt = d.givenAt ?? doseGivenAt(d, todayLocal(), new Date());
        if (!medicine || !givenAt) return 'error';
        setDrafts((prev) => prev.map((x) => (x.id === d.id ? { ...x, givenAt } : x)));
        await giveDose(token, d.childId, medicine.medication.id, givenAt);
      } else {
        await bottleApi.create(token, d.item.quote.slice(0, BOTTLE_MAX));
      }
      return 'saved';
    } catch {
      return 'error';
    }
  };

  const tap = async ({ kind, level, quality, amount }: Tap) => {
    if (saving || !effectiveChildId) return;
    setSaving(true);
    const payload = buildOneTapPayload(kind, effectiveChildId, { crisis: t('oneTapLog.crisisBehavior'), notInformed: t('oneTapLog.notInformed') }, level);
    if (quality) payload.data = { quality };
    if (amount) payload.data = { amount };
    try {
      const outcome = await submit(LOG_KIND, payload, (token) => logApi.createLog(token, payload));
      confirmTap();
      setTapped({ log: payload, id: outcome.queued ? outcome.queued.id : outcome.result.id, queued: Boolean(outcome.queued) });
      if (kind === 'crisis') announceHardDay(outcome.queued ? { childId: effectiveChildId } : { logId: outcome.result.id, childId: effectiveChildId });
      setStage('done');
    } catch {
      toast.error(t('oneTapLog.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const undoTap = async () => {
    if (!tapped || saving) return;
    setSaving(true);
    try {
      if (tapped.queued) discard(tapped.id);
      else await logApi.deleteLog(await getTokenRef.current(), tapped.id);
      toast.info(t('oneTapLog.undone'));
      startOver();
    } catch {
      toast.error(t('oneTapLog.undoError'));
    } finally {
      setSaving(false);
    }
  };

  const saveAll = async () => {
    if (saving) return;
    setChecked(true);
    if (waiting.some(missingDate)) return;
    setSaving(true);
    let failures = 0;
    for (const d of waiting) {
      const status = await saveOne(d);
      if (status === 'error') failures += 1;
      setDrafts((prev) => prev.map((x) => (x.id === d.id ? { ...x, status } : x)));
    }
    setSaving(false);
    if (failures === 0) {
      confirmTap();
      setStage('done');
    }
  };

  const startOver = () => {
    setText('');
    setDrafts([]);
    setRest([]);
    setFailed(false);
    setTapped(null);
    setStage('talk');
  };

  // O que a Vela pode comentar: os registros guardados de uma criança só.
  const told = useMemo(() => {
    if (tapped) return { childId: effectiveChildId, said: [tapped.log] };
    const logs = drafts.flatMap((d) => {
      if (d.item.kind !== 'log' || (d.status !== 'saved' && d.status !== 'queued')) return [];
      return [logPayload(d, null, { today: todayLocal(), now: new Date(), notInformed: '' })];
    });
    const childId = logs[0]?.childId ?? '';
    return { childId, said: logs.filter((l) => l.childId === childId) };
  }, [tapped, drafts, effectiveChildId]);

  if (childrenLoaded && !childrenError && children.length === 0) return <NoChildrenPage title={t('speech.title')} subtitle={t('speech.lead')} />;
  if (childrenError) return <ErrorState message={childrenError} onRetry={reloadChildren} />;

  if (stage === 'sorting') {
    return (
      <div className="speech">
        <GumroadHeading level="display-sm" as="h1">{t('speech.sorting')}</GumroadHeading>
        <p className="speech__heard" style={{ marginTop: 20 }}>{text}</p>
        <div role="status" style={{ marginTop: 28 }}><LoadingSpinner text={t('speech.sortingHint')} /></div>
      </div>
    );
  }

  if (stage === 'done') {
    const queued = tapped?.queued || drafts.some((d) => d.status === 'queued');
    return (
      <div className="speech" ref={headingRef} tabIndex={-1} style={{ outline: 'none' }}>
        <Told childId={told.childId} said={told.said} hint={t(queued ? 'speech.doneQueued' : 'speech.doneHint')} getToken={() => getTokenRef.current()}>
          <GumroadButton variant="primary" size="lg" asChild>
            <Link to="/dashboard" style={{ textDecoration: 'none', justifyContent: 'center' }}>{t('speech.home')}</Link>
          </GumroadButton>
          <div className="tell-more" style={{ marginTop: 4, borderTop: 0 }}>
            <button type="button" className="vela-quiet-link" onClick={startOver}>{t('speech.again')}</button>
            {tapped && !tapped.queued && <Link to={`/logs?edit=${encodeURIComponent(tapped.id)}`} className="vela-quiet-link">{t('oneTapLog.details')}</Link>}
            {tapped && <button type="button" className="vela-quiet-link" disabled={saving} onClick={() => void undoTap()}>{t('oneTapLog.undo')}</button>}
          </div>
        </Told>
      </div>
    );
  }

  if (stage === 'review') {
    const anySaved = drafts.some((d) => d.status === 'saved' || d.status === 'queued');
    return (
      <div className="speech" ref={headingRef} tabIndex={-1} style={{ outline: 'none' }}>
        <GumroadHeading level="display-sm" as="h1">{t(drafts.length ? 'speech.reviewTitle' : 'speech.nothingTitle')}</GumroadHeading>
        <p className="speech__lead">{t(drafts.length ? 'speech.reviewLead' : 'speech.nothingLead')}</p>

        {drafts.length > 0 && (
          <ul className="speech__list">
            {drafts.map((d) => (
              <SpeechCard
                key={d.id}
                draft={d}
                childrenList={children}
                needsDate={checked && missingDate(d)}
                existing={existingFor(d)}
                onChange={(next) => setDrafts((prev) => prev.map((x) => (x.id === next.id ? next : x)))}
              />
            ))}
          </ul>
        )}

        {rest.length > 0 && (
          <section className="speech__rest" aria-label={t('speech.restTitle')}>
            <strong>{t('speech.restTitle')}</strong>
            <ul>{rest.map((piece, i) => <li key={i}>{piece}</li>)}</ul>
            {restHost ? (
              <label>
                <input type="checkbox" checked={keepRest} disabled={restHost.status !== 'idle' && restHost.status !== 'error'} onChange={(e) => setKeepRest(e.target.checked)} />
                <span>{t('speech.restKeep', { where: restHost.item.kind === 'log' ? t(`diario.recent.types.${restHost.item.logType}`) : '' })}</span>
              </label>
            ) : (
              <p className="speech__muted">{t('speech.restAlone')}</p>
            )}
          </section>
        )}

        <div className="speech__actions">
          {drafts.length > 0 && (
            <GumroadButton variant="primary" size="lg" loading={saving} disabled={waiting.length === 0} onClick={() => void saveAll()} style={{ width: '100%', minHeight: 54 }}>
              {t('speech.save', { count: waiting.length })}
            </GumroadButton>
          )}
          {/* Depois que algo foi guardado, separar a mesma fala de novo duplicaria. */}
          {anySaved ? (
            <Link to="/dashboard" className="vela-quiet-link" style={{ display: 'inline-flex', alignItems: 'center' }}>{t('speech.home')}</Link>
          ) : (
            <button type="button" className="vela-quiet-link" disabled={saving} onClick={() => setStage('talk')}>{t('speech.back')}</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="speech">
      <GumroadHeading level="display-sm" as="h1">{t('speech.title')}</GumroadHeading>
      <p className="speech__lead speech__intro">{t('speech.lead')}</p>
      {children.length > 1 && (
        <div style={{ marginTop: 16 }}>
          <ChildSelector children={children} selectedChildId={selectedChildId || effectiveChildId} onChange={setSelectedChildId} loading={!childrenLoaded} />
        </div>
      )}

      {dictation.isSupported && <TalkButton dictation={dictation} />}

      {talking ? (
        // Fora de uma região viva: anunciar cada palavra atropelaria a própria fala.
        <p className="speech__heard" data-testid="speech-live">{[text, dictation.liveText].filter(Boolean).join(' ')}</p>
      ) : (
        <>
          {failed && <p role="alert" style={{ margin: '0 0 12px' }}>{t('speech.sortError')}</p>}
          {showField ? (
            <>
              <label className="speech__label" htmlFor="speech-text">{t('speech.type')}</label>
              <textarea id="speech-text" className="speech__field" value={text} maxLength={MAX} placeholder={t('speech.placeholder')} autoFocus={writing} onChange={(e) => setText(e.target.value)} />
              <p className="speech__muted">{t('speech.privacy')}</p>
              {text.trim() && (
                <GumroadButton variant="primary" size="lg" disabled={!effectiveChildId} onClick={() => void sort(text)} style={{ width: '100%', minHeight: 54, marginTop: 16 }}>
                  {t('speech.sort')}
                </GumroadButton>
              )}
            </>
          ) : (
            <div className="tell-write">
              <p className="speech__muted">{t('speech.privacy')}</p>
              <button type="button" className="vela-quiet-link" onClick={() => setWriting(true)}>{t('tell.write')}</button>
            </div>
          )}
          {!text.trim() && <TapRow disabled={saving || !effectiveChildId} onTap={(what) => void tap(what)} />}
          <nav className="tell-more" aria-label={t('tell.more')}>
            <Link to="/diario" className="vela-quiet-link">{t('tell.diary')}</Link>
            <Link to="/diario?modo=turno" className="vela-quiet-link">{t('diario.modes.handoff.title')}</Link>
          </nav>
        </>
      )}
    </div>
  );
}
