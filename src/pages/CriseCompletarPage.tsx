import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import CrisisDebrief from '../components/crise/CrisisDebrief';
import { splitLines, type CrisisLogData } from '../components/papeis/crise';
import { useDomainResource } from '../hooks/useDomainResource';
import { childApi, logApi, type ChildData } from '../services/api';
import type { DailyLog } from '../types/logs';
import { formatDateTime } from '../utils/date';
import '../styles/crise.css';

interface CompletarData {
  log: DailyLog;
  child: ChildData | null;
}

/** Completa um registro de crise que foi salvo com um toque (sem antecedente nem "o que ajudou"). */
export default function CriseCompletarPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { logId = '' } = useParams();

  const resource = useDomainResource<CompletarData>(
    async (token, signal) => {
      const [log, children] = await Promise.all([
        logApi.getLog(token, logId, signal),
        childApi.list(token, signal),
      ]);
      const child = children.find((c) => c.id === log.childId) ?? null;
      return { log, child };
    },
    [logId],
    { errorMessage: t('pausa.complete.error') },
  );

  const back = (
    <header className="crise-top">
      <Link to="/diario" className="crise-link">{t('pausa.back')}</Link>
    </header>
  );

  const shell = (children: ReactNode) => (
    <div className="crise-page">
      {back}
      <main className="crise-main">{children}</main>
    </div>
  );

  if (resource.loading) {
    return shell(<p className="crise-body" role="status">{t('pausa.complete.loading')}</p>);
  }

  const found = resource.data;
  const isAbc = found?.log.logType === 'abc';

  if (resource.error || !found || !isAbc || !found.child) {
    return shell(
      <section className="crise-stack">
        <p className="crise-body" role="status">
          {resource.error || !found
            ? t('pausa.complete.error')
            : t('pausa.complete.notCrisis')}
        </p>
        <Link to="/diario" className="crise-btn">{t('pausa.complete.toDiary')}</Link>
      </section>,
    );
  }

  const { log, child } = found;
  const data = log.data as CrisisLogData;
  const duration = typeof data.durationMinutes === 'number' && data.durationMinutes > 0
    ? t('pausa.complete.duration', { count: Math.round(data.durationMinutes) })
    : null;

  return shell(
    <>
      <div className="crise-stack">
        <h1 className="crise-title">{t('pausa.complete.title')}</h1>
        <p className="crise-muted">
          {[formatDateTime(log.occurredAt, i18n.language), duration].filter(Boolean).join(' · ')}
        </p>
      </div>
      <CrisisDebrief
        child={child}
        logId={log.id}
        savedData={data}
        strategies={splitLines(child.calmingStrategies)}
        helpedInitial={data.helped ?? []}
        notInformed={t('oneTapLog.notInformed')}
        onDone={() => navigate('/diario')}
      />
    </>,
  );
}
