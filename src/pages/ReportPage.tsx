/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import PDFGenerator from '../components/sensory-profile/PDFGenerator';
import ReportContent from '../components/sensory-profile/ReportContent';
import { FormData } from '../components/sensory-profile/types';
import LoadingSpinner from '../components/LoadingSpinner';
import NotFound from '../components/NotFound';
import { useAuthContext } from '../context/AuthContext';
import { assessmentApi } from '../services/api';
import { assessmentToFormData } from '../components/sensory-profile/buildSections';
import UnavailableInstrumentNotice from '../components/sensory-profile/UnavailableInstrumentNotice';
import { isInstrumentSupported } from '../instruments';

import ReportSkyBand from '../components/consolidated-report/ReportSkyBand';
import GumroadButton from '../components/design-system/GumroadButton';
import { GumroadText } from '../components/design-system/GumroadHeading';

const ReportPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;

  const [formData, setFormData] = useState<FormData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const fetchAssessment = async () => {
      if (!id) return;

      try {
        setLoading(true);
        const token = await getToken();
        const { assessment, responses } = await assessmentApi.getAssessmentById(id, token);
        if (cancelled) return;
        if (!isInstrumentSupported(assessment.instrumentId)) {
          setUnavailable(true);
          return;
        }
        setFormData(assessmentToFormData(assessment, responses));
      } catch (err: any) {
        if (cancelled) return;
        console.error('Error fetching assessment:', err);
        if (err.response && err.response.status === 404) {
          setNotFound(true);
        } else {
          setError(tRef.current('assessmentReport.page.loadError'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchAssessment();
    return () => { cancelled = true; };
  }, [id, getToken]);

  return (
    <Box width="100%">
      {loading ? (
        <div className="vela-report-paper">
          <Flex align="center" justify="center" direction="column" gap="3" py="9">
            <LoadingSpinner size="large" text={t('assessmentForm.loading')} />
          </Flex>
        </div>
      ) : notFound ? (
        <NotFound
          title={t('assessmentForm.notFound.title')}
          message={t('assessmentForm.notFound.message')}
        />
      ) : unavailable ? (
        <div className="vela-report-paper">
          <UnavailableInstrumentNotice />
        </div>
      ) : error ? (
        <div role="alert" className="vela-report-paper">
          <Flex align="center" justify="center" direction="column" gap="3" py="9">
            <GumroadText level="body-md" as="p">{error}</GumroadText>
            <GumroadButton variant="secondary" size="md" onClick={() => navigate('/dashboard')}>
              {t('assessmentForm.buttons.back')}
            </GumroadButton>
          </Flex>
        </div>
      ) : formData ? (
        <Box>
          <ReportSkyBand
            title={t('assessmentReport.title')}
            actions={<Flex gap="3" wrap="wrap">
              <PDFGenerator formData={formData} />
              <GumroadButton variant="secondary" size="sm" onClick={() => navigate(`/assessment/${id}`)}>
                {t('assessmentReport.page.backToAssessment')}
              </GumroadButton>
              <GumroadButton variant="secondary" size="sm" onClick={() => navigate('/dashboard')}>
                {t('assessmentReport.page.backToHome')}
              </GumroadButton>
            </Flex>}
          />

          <div className="vela-report-paper">
            <ReportContent formData={formData} />
          </div>
        </Box>
      ) : null}
    </Box>
  );
};

export default ReportPage;
