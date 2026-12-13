import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { consolidatedReportApi } from '../services/api';
import type { ConsolidatedSummary } from '../types/consolidatedReport';
import { colors, fonts } from '../theme/tokens';
import SharedPageFrame, { SharedState } from '../components/brand/SharedPageFrame';
import VelaLoader from '../components/brand/VelaLoader';
import SectionCard from '../components/consolidated-report/SectionCard';
import AssessmentsSection from '../components/consolidated-report/AssessmentsSection';
import LogsSummary from '../components/consolidated-report/LogsSummary';
import TherapySection from '../components/consolidated-report/TherapySection';
import MedicalSection from '../components/consolidated-report/MedicalSection';
import DevelopmentSection from '../components/consolidated-report/DevelopmentSection';
import EducationSection from '../components/consolidated-report/EducationSection';

const ConsolidatedReportSharedView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { token } = useParams<{ token: string }>();
  const [summary, setSummary] = useState<ConsolidatedSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    if (!token) {
      setInvalid(true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setInvalid(false);

    const run = async () => {
      try {
        const data = await consolidatedReportApi.getShared(token);
        if (!cancelled) setSummary(data);
      } catch {
        if (!cancelled) setInvalid(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => { cancelled = true; };
  }, [token]);

  if (loading) {
    return (
      <SharedPageFrame>
        <SharedState>
          <VelaLoader text={t('p1ConsolidatedShared.loading')} />
        </SharedState>
      </SharedPageFrame>
    );
  }

  if (invalid || !summary) {
    return (
      <SharedPageFrame maxWidth={640}>
        <SharedState role="alert">
          <ExclamationTriangleIcon aria-hidden="true" width={28} height={28} color={colors['ink-muted']} />
          <h2 style={{ fontFamily: fonts.display, fontWeight: 700, margin: 0 }}>
            {t('p1ConsolidatedShared.invalidTitle')}
          </h2>
          <p style={{ fontSize: '0.9rem', color: colors['ink-muted'], margin: 0 }}>
            {t('p1ConsolidatedShared.invalidBody')}
          </p>
          <p style={{ fontSize: '0.9rem', margin: 0 }}>
            <Link to="/" style={{ color: colors.ink }}>{t('p1ConsolidatedShared.goHome')}</Link>
          </p>
        </SharedState>
      </SharedPageFrame>
    );
  }

  return (
    <SharedPageFrame
      title={t('p1ConsolidatedShared.title', { name: summary.child.name })}
      subtitle={<>
        {t('p1ConsolidatedShared.sharedBy')} · {t('p1ConsolidatedShared.period', {
          from: new Date(summary.period.from).toLocaleDateString(i18n.language),
          to: new Date(summary.period.to).toLocaleDateString(i18n.language),
        })}
      </>}
    >
      <div className="paper-surface" style={{ maxWidth: '720px', margin: '0 auto' }}>
        <SectionCard title={t('p1Common.sections.assessments')} icon="🧠" accentColor={colors['brand-cyan']}>
          <AssessmentsSection data={summary.assessments} isPublicView />
        </SectionCard>

        <SectionCard title={t('p1Common.sections.dailyLogs')} icon="📋" accentColor={colors['brand-yellow']}>
          <LogsSummary data={summary.logs} />
        </SectionCard>

        <SectionCard title={t('p1Common.sections.therapy')} icon="🏥" accentColor={colors['brand-mint']}>
          <TherapySection data={summary.therapy} />
        </SectionCard>

        <SectionCard title={t('p1Common.sections.health')} icon="💊" accentColor={colors['brand-salmon']}>
          <MedicalSection data={summary.medical} />
        </SectionCard>

        <SectionCard title={t('p1Common.sections.development')} icon="🌱" accentColor="#22c55e">
          <DevelopmentSection data={summary.development} />
        </SectionCard>

        <SectionCard title={t('p1Common.sections.education')} icon="🎒" accentColor={colors['brand-lavender']}>
          <EducationSection data={summary.education} />
        </SectionCard>
      </div>
    </SharedPageFrame>
  );
};

export default ConsolidatedReportSharedView;
