import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { ChevronLeftIcon, ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../context/AuthContext';
import { sharedApi } from '../services/api';
import { formatShortDate } from '../utils/date';
import { AnamneseReadOnlyContent, emptyAnamneseFormData } from '../components/anamnese/AnamneseReadOnlyContent';
import { emptyClinicalHistory, type AnamneseFormData } from '../components/anamnese/types';
import GumroadButton from '../components/design-system/GumroadButton';
import { GumroadText } from '../components/design-system/GumroadHeading';
import SharedPageFrame, { SharedState } from '../components/brand/SharedPageFrame';
import VelaLoader from '../components/brand/VelaLoader';
import { colors } from '../theme/tokens';

const SharedAnamneseView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();
  const [data, setData] = useState<AnamneseFormData>(emptyAnamneseFormData);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    const run = async () => {
      try {
        setLoading(true);
        setError(null);
        const token = await getToken();
        const payload = await sharedApi.getAnamnese(id, token);
        const responses = payload.responses ?? {};
        const empty = emptyAnamneseFormData();
        setData({
          child: responses.child ?? payload.child ?? empty.child,
          caregiver: responses.caregiver ?? payload.caregiver ?? empty.caregiver,
          clinicalHistory: responses.clinicalHistory ?? payload.clinicalHistory ?? emptyClinicalHistory(),
        });
        setCreatedAt(payload.createdAt ?? null);
      } catch (err) {
        console.error(err);
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        setError(
          status === 404
            ? t('p2Share.anamnese.noAccess')
            : t('p2Share.anamnese.loadError'),
        );
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [id, getToken, reloadKey, t]);

  return (
    <SharedPageFrame
      title={t('p2Share.anamnese.title')}
      subtitle={<>{t('p2Share.anamnese.sharedBadge')} · {t('p2Share.anamnese.readOnly')} {createdAt && t('p2Share.anamnese.created', { date: formatShortDate(createdAt, i18n.language) })}</>}
      actions={
        <GumroadButton variant="ghost" size="sm" onClick={() => navigate('/shared')}>
          <ChevronLeftIcon aria-hidden="true" /> {t('p2Share.back')}
        </GumroadButton>
      }
    >
      {loading ? (
        <SharedState>
          <VelaLoader text={t('p2Share.loading')} />
        </SharedState>
      ) : error ? (
        <SharedState role="alert">
          <ExclamationTriangleIcon width={24} height={24} aria-hidden="true" color={colors['ink-muted']} />
          <GumroadText level="body-md" as="p">
            {error}
          </GumroadText>
          <GumroadButton variant="secondary" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
            {t('p2Share.retry')}
          </GumroadButton>
        </SharedState>
      ) : (
        <AnamneseReadOnlyContent data={data} />
      )}
    </SharedPageFrame>
  );
};

export default SharedAnamneseView;
