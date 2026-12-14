import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { aboutApi } from '../../services/api';
import type { AboutPage } from '../../types/about';
import GumroadCard from '../design-system/GumroadCard';
import AboutView from './AboutView';
import { hasContent } from './aboutModel';
import { colors, radii, spacing } from '../../theme/tokens';

/** "Quem eu sou" na visão do profissional; some quando a família ainda não escreveu nada. */
export default function SharedAboutCard({ childId }: { childId: string }) {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const [page, setPage] = useState<AboutPage | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const p = await aboutApi.getShared(await getToken(), childId, ctrl.signal);
        if (!ctrl.signal.aborted) setPage(p);
      } catch { /* sem página: nada a mostrar */ }
    })();
    return () => ctrl.abort();
  }, [childId, getToken]);

  if (!page || !hasContent(page.content)) return null;
  return (
    <GumroadCard color="white" shadow="none" padding="md" style={{ marginBottom: spacing.lg, border: `1px solid ${colors['border-subtle']}`, borderRadius: radii.xl }}>
      <details>
        <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', cursor: 'pointer', fontWeight: 700 }}>
          {t('about.sharedTitle')}
        </summary>
        <div style={{ marginTop: spacing.sm }}>
          <AboutView page={page} />
        </div>
      </details>
    </GumroadCard>
  );
}
