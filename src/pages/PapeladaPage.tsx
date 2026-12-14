import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import { useAuthContext } from '../context/AuthContext';
import { childApi, documentApi, medicationApi } from '../services/api';
import { colors, spacing } from '../theme/tokens';
import { childFirstName } from '../components/documents/requestedDocument';
import { formatLocalDate } from '../utils/date';
import {
  buildPaperworkTimeline,
  civilDate,
  nextStep,
  sourceHref,
  type PaperworkGroup,
  type PaperworkItem,
  type TimelineEntry,
} from '../components/papeis/papelada';
import { DomainListSkeleton } from '../components/skeletons/PageSkeletons';

const GROUPS: PaperworkGroup[] = ['overdue', 'soon', 'later'];

/** Documentos com validade e remédios com data de fim, de todas as crianças. */
async function loadPaperwork(token: string | null): Promise<PaperworkItem[]> {
  const children = await childApi.list(token);
  const perChild = await Promise.all(
    children.map(async (child) => {
      const [docs, meds] = await Promise.all([
        documentApi.list(token, { childId: child.id }),
        medicationApi.list(token, { childId: child.id }),
      ]);
      const childName = childFirstName(child.name);
      const items: PaperworkItem[] = [];
      for (const doc of docs) {
        if (doc.expiresAt) {
          items.push({ id: `doc-${doc.id}`, source: 'document', title: doc.title, childId: child.id, childName, date: civilDate(doc.expiresAt) });
        }
      }
      for (const med of meds) {
        if (med.active && med.endDate) {
          items.push({ id: `med-${med.id}`, source: 'medication', title: med.name, childId: child.id, childName, date: civilDate(med.endDate) });
        }
      }
      return items;
    }),
  );
  return perChild.flat();
}

export default function PapeladaPage() {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [items, setItems] = useState<PaperworkItem[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(false);
    void (async () => {
      try {
        const list = await loadPaperwork(await getTokenRef.current());
        if (!cancelled) setItems(list);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // "Hoje" é recalculado quando os itens chegam ou mudam.
  const timeline = useMemo(() => buildPaperworkTimeline(items ?? [], new Date()), [items]);
  const total = GROUPS.reduce((sum, g) => sum + timeline[g].length, 0);

  const daysText = (entry: TimelineEntry): string => {
    if (entry.daysLeft < 0) return t('papeis.papelada.days.overdue', { count: -entry.daysLeft });
    if (entry.daysLeft === 0) return t('papeis.papelada.days.today');
    if (entry.daysLeft === 1) return t('papeis.papelada.days.tomorrow');
    return t('papeis.papelada.days.inDays', { count: entry.daysLeft });
  };

  return (
    <Box>
      <Flex direction="column" mb="6" gap="2">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('papeis.papelada.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('papeis.papelada.subtitle')}
        </GumroadText>
      </Flex>

      {error && (
        <Flex direction="column" gap="2" align="start">
          <GumroadText level="body-sm" as="p" color={colors.ink}>{t('papeis.papelada.loadError')}</GumroadText>
          <GumroadButton variant="secondary" size="md" onClick={retry}>{t('papeis.papelada.retry')}</GumroadButton>
        </Flex>
      )}

      {!error && items === null && <DomainListSkeleton />}

      {!error && items !== null && total === 0 && (
        <GumroadText level="body-sm" as="p" color={colors.ink}>{t('papeis.papelada.empty')}</GumroadText>
      )}

      {!error && items !== null && total > 0 && (
        <Flex direction="column" gap="5">
          {GROUPS.map((group) => {
            const entries = timeline[group];
            if (entries.length === 0) return null;
            const headingId = `papelada-${group}`;
            return (
              <section key={group} aria-labelledby={headingId}>
                <h2 id={headingId} style={{ fontSize: 17, fontWeight: 700, margin: '0 0 8px' }}>
                  {t(`papeis.papelada.groups.${group}`)}
                </h2>
                <Flex direction="column" gap="3">
                  {entries.map((entry) => {
                    const date = formatLocalDate(entry.date, i18n.language, { day: '2-digit', month: 'long', year: 'numeric' });
                    const href = sourceHref(entry);
                    return (
                      <article
                        key={entry.id}
                        style={{ border: `2px solid ${colors.ink}`, borderRadius: 12, padding: spacing.md, background: colors.surface }}
                      >
                        <GumroadText level="body-md" as="p" color={colors.ink} style={{ fontWeight: 700 }}>
                          {entry.title}
                        </GumroadText>
                        <GumroadText level="body-sm" as="p" color={colors.ink}>
                          {t(`papeis.papelada.kind.${entry.source}`)} · {entry.childName}
                        </GumroadText>
                        <GumroadText level="body-sm" as="p" color={colors.ink}>
                          {date} · {daysText(entry)}
                        </GumroadText>
                        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ marginTop: 6 }}>
                          <strong>{t('papeis.papelada.nextLabel')}:</strong> {t(`papeis.papelada.next.${nextStep(entry)}`)}
                        </GumroadText>
                        <div style={{ marginTop: 8 }}>
                          <GumroadButton variant="secondary" size="md" asChild>
                            <Link to={href} style={{ textDecoration: 'none' }}>
                              {entry.source === 'medication' ? t('papeis.papelada.openMedication') : t('papeis.papelada.openDocument')}
                            </Link>
                          </GumroadButton>
                        </div>
                      </article>
                    );
                  })}
                </Flex>
              </section>
            );
          })}
        </Flex>
      )}
    </Box>
  );
}
