import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { aboutApi } from '../services/api';
import type { AboutPage } from '../types/about';
import { colors, fonts } from '../theme/tokens';
import SharedPageFrame, { SharedState } from '../components/brand/SharedPageFrame';
import VelaLoader from '../components/brand/VelaLoader';
import AboutView from '../components/about/AboutView';

/** /about/:token — sem login; link revogado, vencido ou inválido mostra a mesma mensagem. */
export default function AboutSharedView() {
  const { t } = useTranslation();
  const { token } = useParams<{ token: string }>();
  const [page, setPage] = useState<AboutPage | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'invalid'>('loading');

  useEffect(() => {
    if (!token) { setState('invalid'); return; }
    const ctrl = new AbortController();
    (async () => {
      try {
        const p = await aboutApi.getPublic(token, ctrl.signal);
        if (!ctrl.signal.aborted) { setPage(p); setState('ok'); }
      } catch {
        if (!ctrl.signal.aborted) setState('invalid');
      }
    })();
    return () => ctrl.abort();
  }, [token]);

  if (state === 'loading') {
    return <SharedPageFrame maxWidth={720}><SharedState><VelaLoader /></SharedState></SharedPageFrame>;
  }
  if (state === 'invalid' || !page) {
    return (
      <SharedPageFrame maxWidth={640}>
        <SharedState role="alert">
          <ExclamationTriangleIcon aria-hidden="true" width={28} height={28} color={colors['ink-muted']} />
          <h2 style={{ fontFamily: fonts.display, fontWeight: 700, margin: 0 }}>{t('about.public.notFound')}</h2>
          <p style={{ fontSize: '0.9rem', color: colors['ink-muted'], margin: 0 }}>{t('about.public.notFoundHint')}</p>
        </SharedState>
      </SharedPageFrame>
    );
  }
  return (
    <SharedPageFrame maxWidth={720}>
      <div className="paper-surface" style={{ padding: 'clamp(12px, 4vw, 28px)' }}>
        <AboutView page={page} />
      </div>
    </SharedPageFrame>
  );
}
