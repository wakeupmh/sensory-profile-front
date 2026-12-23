import { useTranslation } from 'react-i18next';
import type { VelaReply } from '../../utils/velaReply';
import { formatDateTime } from '../../utils/date';
import './speech.css';

/** A frase da Vela, na voz serifada dela. */
export default function ReplyLine({ reply }: { reply: VelaReply }) {
  const { t, i18n } = useTranslation();
  const day = reply.params?.day && formatDateTime(reply.params.day, i18n.language, { day: 'numeric', month: 'long' });
  return <p className="vela-reply">{t(`tell.reply.${reply.key}`, { ...reply.params, day })}</p>;
}
