import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { logApi } from '../../services/api';
import { REPLY_WINDOW_DAYS, velaReply, type SaidLog, type VelaReply } from '../../utils/velaReply';
import GumroadHeading from '../design-system/GumroadHeading';
import BottleSea from '../bottles/BottleSea';
import ReplyLine from './ReplyLine';

interface ToldProps {
  childId: string;
  /** O que acabou de ser guardado sobre esta criança. */
  said: SaidLog[];
  hint: string;
  getToken: () => Promise<string | null>;
  children: ReactNode;
}

/** Depois de contar: guardou, o barco segue, e a Vela responde se tiver um fato a dizer. */
export default function Told({ childId, said, hint, getToken, children }: ToldProps) {
  const { t } = useTranslation();
  const [reply, setReply] = useState<VelaReply | null>(null);

  useEffect(() => {
    if (!childId || said.length === 0) return;
    const ctrl = new AbortController();
    void (async () => {
      try {
        const from = new Date(Date.now() - REPLY_WINDOW_DAYS * 86_400_000).toISOString();
        const page = await logApi.getLogs(await getToken(), { childId, from, limit: 200 }, ctrl.signal);
        if (!ctrl.signal.aborted) setReply(velaReply(said, page.data ?? []));
      } catch {
        /* sem rede: guardou do mesmo jeito, só não há resposta */
      }
    })();
    return () => ctrl.abort();
    // Montada uma vez por conversa: `said` não muda depois de guardado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <BottleSea mode="boat" height={168} />
      <GumroadHeading level="display-sm" as="h1" style={{ marginTop: 24 }}>{t('speech.done')}</GumroadHeading>
      <div aria-live="polite">{reply ? <ReplyLine reply={reply} /> : null}</div>
      <p className="speech__lead">{hint}</p>
      <div className="speech__actions" style={{ alignItems: 'stretch' }}>{children}</div>
    </>
  );
}
