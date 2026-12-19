import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PrintBrandHeader from '../components/brand/PrintBrandHeader';
import { Box } from '@radix-ui/themes';
import { ArrowLeftIcon, ExclamationTriangleIcon, FileTextIcon } from '@radix-ui/react-icons';
import { consolidatedReportApi } from '../services/api';
import type { ConsolidatedSummary } from '../types/consolidatedReport';
import { useAuthContext } from '../context/AuthContext';
import { colors, fonts, spacing, tapTargetStyle } from '../theme/tokens';
import LoadingSpinner from '../components/LoadingSpinner';
import GumroadButton from '../components/design-system/GumroadButton';
import ReportSkyBand from '../components/consolidated-report/ReportSkyBand';
import SectionCard from '../components/consolidated-report/SectionCard';
import AssessmentsSection from '../components/consolidated-report/AssessmentsSection';
import LogsSummary from '../components/consolidated-report/LogsSummary';
import TherapySection from '../components/consolidated-report/TherapySection';
import MedicalSection from '../components/consolidated-report/MedicalSection';
import DevelopmentSection from '../components/consolidated-report/DevelopmentSection';
import EducationSection from '../components/consolidated-report/EducationSection';
import SharePanel from '../components/consolidated-report/SharePanel';
import AISummaryHistoryPanel from '../components/consolidated-report/AISummaryHistoryPanel';
import AIQuestionChat from '../components/consolidated-report/AIQuestionChat';

const PERIOD_OPTIONS = [30, 60, 90, 180];

const ConsolidatedReportPage = () => {
  const { t, i18n } = useTranslation();
  const { childId } = useParams<{ childId: string }>();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [summary, setSummary] = useState<ConsolidatedSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [periodDays, setPeriodDays] = useState(90);

  const fetchSummary = useCallback((period: number, signal?: AbortSignal) => {
    if (!childId) return;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const token = await getTokenRef.current();
        const data = await consolidatedReportApi.getSummary(token, childId, period, signal);
        if (!signal?.aborted) setSummary(data);
      } catch {
        if (signal?.aborted) return;
        setError(t('p1Consolidated.errLoad'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    })();
  }, [childId, t]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchSummary(periodDays, ctrl.signal);
    return () => ctrl.abort();
  }, [fetchSummary, periodDays]);

  const handlePeriodChange = (period: number) => {
    setPeriodDays(period);
  };

  const handlePrint = () => {
    const styleId = 'consolidated-report-print-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.innerHTML = `
        @media print {
          @page { size: A4; margin: 14mm; }
          body * { visibility: hidden !important; }
          #consolidated-report-print, #consolidated-report-print * { visibility: visible !important; }
          #consolidated-report-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: white !important;
          }
          #consolidated-report-print .screen-only {
            display: none !important;
          }
        }
      `;
      document.head.appendChild(style);
    }
    window.print();
  };

  return (
    <Box id="consolidated-report-print" style={{ maxWidth: '720px', margin: '0 auto' }}>
      {summary && (
        <PrintBrandHeader
          title={t('printBrand.consolidated')}
          childName={summary.child?.name}
          period={`${new Date(summary.period.from).toLocaleDateString(i18n.language)} – ${new Date(summary.period.to).toLocaleDateString(i18n.language)}`}
          generatedAt={new Date(summary.generatedAt)}
        />
      )}
      {/* Na impressão o PrintBrandHeader já traz título, criança e período. */}
      <div className="screen-only">
        <ReportSkyBand
          title={<>{t('p1Consolidated.title')}{summary?.child?.name && ` — ${summary.child.name}`}</>}
          subtitle={summary ? t('p1Consolidated.period', {
            from: new Date(summary.period.from).toLocaleDateString(i18n.language),
            to: new Date(summary.period.to).toLocaleDateString(i18n.language),
            generated: new Date(summary.generatedAt).toLocaleString(i18n.language),
          }) : undefined}
          actions={<>
            <GumroadButton variant="secondary" size="sm" onClick={() => navigate(childId ? `/children/${childId}` : '/dashboard')}>
              <ArrowLeftIcon aria-hidden="true" /> {t('p1Consolidated.back')}
            </GumroadButton>
            {summary && (
              <GumroadButton variant="primary" size="sm" onClick={handlePrint}>
                <FileTextIcon aria-hidden="true" /> {t('p1Consolidated.print', { defaultValue: 'Print / Export PDF' })}
              </GumroadButton>
            )}
          </>}
        />
      </div>

      {/* Period selector */}
      <div className="screen-only vela-report-periods" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: spacing.lg }}>
        <span style={{ fontSize: '0.85rem', fontWeight: 600, fontFamily: fonts.display }}>{t('p1Consolidated.periodLabel')}</span>
        {PERIOD_OPTIONS.map((days) => (
          <button
            key={days}
            type="button"
            aria-pressed={periodDays === days}
            onClick={() => handlePeriodChange(days)}
            style={tapTargetStyle}
          >
            <span
              style={{
                background: periodDays === days ? colors.ink : colors.canvas,
                color: periodDays === days ? colors.canvas : colors.ink,
                border: `1px solid ${periodDays === days ? colors.border : colors['border-subtle']}`,
                borderRadius: '9999px',
                padding: '4px 14px',
                fontSize: '0.82rem',
                fontWeight: 700,
                fontFamily: fonts.display,
              }}
            >
              {t('p1Consolidated.days', { count: days })}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <LoadingSpinner size="large" text={t('p1Consolidated.loading')} />
        </div>
      ) : error ? (
        <div
          role="alert"
          style={{
            background: colors.surface,
            border: `1px solid ${colors['border-subtle']}`,
            borderRadius: '12px',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <ExclamationTriangleIcon aria-hidden="true" width={32} height={32} style={{ marginBottom: '8px', color: colors['ink-muted'] }} />
          <p style={{ fontSize: '0.95rem', marginBottom: '12px' }}>{error}</p>
          <GumroadButton variant="primary" size="sm" onClick={() => fetchSummary(periodDays)}>
            {t('p1Consolidated.retry')}
          </GumroadButton>
        </div>
      ) : summary ? (
        <>
          <div className="paper-surface">
            <SectionCard title={t('p1Common.sections.assessments')}>
              <AssessmentsSection data={summary.assessments} />
            </SectionCard>

            <SectionCard title={t('p1Common.sections.dailyLogs')}>
              <LogsSummary data={summary.logs} />
            </SectionCard>

            <SectionCard title={t('p1Common.sections.therapy')}>
              <TherapySection data={summary.therapy} />
            </SectionCard>

            <SectionCard title={t('p1Common.sections.health')}>
              <MedicalSection data={summary.medical} />
            </SectionCard>

            <SectionCard title={t('p1Common.sections.development')}>
              <DevelopmentSection data={summary.development} />
            </SectionCard>

            <SectionCard title={t('p1Common.sections.education')}>
              <EducationSection data={summary.education} />
            </SectionCard>

            {childId && <SharePanel childId={childId} periodDays={periodDays} />}
          </div>

          {childId && (
            <>
              <div className="vela-report-aside screen-only">
                <AISummaryHistoryPanel childId={childId} />
              </div>
              <div className="vela-report-aside screen-only">
                <AIQuestionChat childId={childId} periodDays={periodDays} />
              </div>
            </>
          )}
        </>
      ) : null}
    </Box>
  );
};

export default ConsolidatedReportPage;
