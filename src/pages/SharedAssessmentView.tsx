/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeftIcon, ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../context/AuthContext';
import { sharedApi } from '../services/api';
import ReportContent from '../components/sensory-profile/ReportContent';
import type { FormData } from '../components/sensory-profile/types';
import { assessmentToFormData } from '../components/sensory-profile/buildSections';
import UnavailableInstrumentNotice from '../components/sensory-profile/UnavailableInstrumentNotice';
import { isInstrumentSupported } from '../instruments';
import GumroadButton from '../components/design-system/GumroadButton';
import { GumroadText } from '../components/design-system/GumroadHeading';
import SharedPageFrame, { SharedState } from '../components/brand/SharedPageFrame';
import VelaLoader from '../components/brand/VelaLoader';
import { colors } from '../theme/tokens';

const SharedAssessmentView: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const fetchedRef = useRef(false);

  const [formData, setFormData] = useState<FormData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!id) return;
    if (fetchedRef.current) return;

    const run = async () => {
      try {
        setLoading(true);
        setError(null);
        const token = await getToken();
        const { assessment, responses } = await sharedApi.getAssessment(id, token);
        if (!isInstrumentSupported(assessment.instrumentId)) {
          setUnavailable(true);
          return;
        }
        setFormData(assessmentToFormData(assessment, responses));
        fetchedRef.current = true;
      } catch (err: any) {
        console.error(err);
        const status = err?.response?.status;
        setError(
          status === 404
            ? tRef.current('assessmentReport.shared.noAccess')
            : tRef.current('assessmentReport.shared.loadError'),
        );
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [id, getToken]);

  return (
    <SharedPageFrame
      maxWidth={1080}
      title={t('assessmentReport.shared.title')}
      subtitle={<>{t('assessmentReport.shared.badge')} · {t('assessmentReport.shared.readOnly')}</>}
      actions={
        <GumroadButton variant="ghost" size="sm" onClick={() => navigate('/shared')}>
          <ChevronLeftIcon aria-hidden="true" /> {t('assessmentForm.buttons.back')}
        </GumroadButton>
      }
    >
      {loading ? (
        <SharedState>
          <VelaLoader text={t('assessmentForm.childPicker.loading')} />
        </SharedState>
      ) : unavailable ? (
        <SharedState>
          <UnavailableInstrumentNotice />
        </SharedState>
      ) : error ? (
        <SharedState role="alert">
          <ExclamationTriangleIcon width={24} height={24} aria-hidden="true" color={colors['ink-muted']} />
          <GumroadText level="body-md" as="p">
            {error}
          </GumroadText>
        </SharedState>
      ) : formData ? (
        <ReportContent formData={formData} />
      ) : null}
    </SharedPageFrame>
  );
};

export default SharedAssessmentView;
