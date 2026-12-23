import type { TFunction } from 'i18next';
import type { HandoffItem } from '../../types/handoff';

const MEALS = new Set(['cafe', 'almoco', 'jantar', 'lanche']);
const MAX_LEVEL = 5;

/** Texto de um item do resumo. O servidor manda chaves e parâmetros; o idioma é daqui. */
export function handoffItemText(item: HandoffItem, t: TFunction): string {
  const p = item.params;
  switch (item.key) {
    case 'handoff.item.meal': {
      const meal = MEALS.has(String(p.meal)) ? String(p.meal) : 'none';
      const accepted = p.accepted ? String(p.accepted) : '';
      const refused = p.refused ? String(p.refused) : '';
      const variant = accepted && refused ? 'both' : accepted ? 'accepted' : refused ? 'refused' : 'plain';
      const amount = Number(p.amount);
      if (variant === 'plain' && amount >= 1 && amount <= 3) return `${t(`handoff.meal.${meal}`)}: ${t(`tell.amount.${amount}`).toLocaleLowerCase()}.`;
      return t(`handoff.item.meal.${variant}`, { meal: t(`handoff.meal.${meal}`), accepted, refused });
    }
    case 'handoff.item.mood': {
      const level = Number(p.level);
      const label = level >= 1 && level <= MAX_LEVEL ? t(`handoff.moodLevel.${level}`) : String(p.level);
      return p.tags
        ? t('handoff.item.moodTags', { label, tags: String(p.tags) })
        : t('handoff.item.mood', { label });
    }
    case 'handoff.item.behavior':
      return p.intensity !== undefined
        ? t('handoff.item.behaviorIntensity', { behavior: String(p.behavior), intensity: Number(p.intensity) })
        : t('handoff.item.behavior', { behavior: String(p.behavior) });
    case 'handoff.item.medication':
      return p.dosage
        ? t('handoff.item.medicationDosage', { name: String(p.name), dosage: String(p.dosage) })
        : t('handoff.item.medication', { name: String(p.name) });
    case 'handoff.item.note':
      return t('handoff.item.note', { text: String(p.text) });
    default:
      // Chaves de sono já são as do locale (handoff.item.sleep.*).
      return t(item.key, p);
  }
}

/** "agora", "há 2 horas", "ontem": relativo ao agora, no idioma dado. */
export function relativeTime(iso: string, now: Date, lang: string): string {
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const minutes = Math.round((new Date(iso).getTime() - now.getTime()) / 60_000);
  const abs = Math.abs(minutes);
  if (abs < 2) return rtf.format(0, 'second');
  if (abs < 60) return rtf.format(minutes, 'minute');
  if (abs < 60 * 24) return rtf.format(Math.round(minutes / 60), 'hour');
  return rtf.format(Math.round(minutes / (60 * 24)), 'day');
}

/** Texto simples para copiar ou compartilhar: sem formatação, só o que cabe no turno. */
export function handoffPlainText(input: {
  t: TFunction;
  name: string;
  items: HandoffItem[];
  note: string | null;
  sinceText: string | null;
}): string {
  const { t, name, items, note, sinceText } = input;
  const lines = [t('handoff.text.title', { name })];
  if (sinceText) lines.push(t('handoff.text.since', { when: sinceText }));
  for (const item of items) lines.push(`- ${handoffItemText(item, t)}`);
  if (note) lines.push(t('handoff.text.note', { text: note }));
  return lines.join('\n');
}
