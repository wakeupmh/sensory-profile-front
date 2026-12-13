import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { anamneseApi } from '../services/api';
import { formatShortDate } from '../utils/date';
import { AnamneseReadOnlyContent, emptyAnamneseFormData } from '../components/anamnese/AnamneseReadOnlyContent';
import { emptyClinicalHistory, type AnamneseFormData } from '../components/anamnese/types';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import SharedPageFrame, { SharedState } from '../components/brand/SharedPageFrame';
import VelaLoader from '../components/brand/VelaLoader';
import { colors } from '../theme/tokens';

const AnamneseSharedView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [data, setData] = useState<AnamneseFormData>(emptyAnamneseFormData);
  const [createdAt, setCreatedAt] = useState<string | null>(null);

  useEffect(() => {
    setInvalid(false);
    setLoading(true);

    if (!token) {
      setInvalid(true);
      setLoading(false);
      return;
    }

    const run = async () => {
      try {
        const response = await anamneseApi.getBySharedToken(token);
        const payload = response.data ?? response;
        const empty = emptyAnamneseFormData();
        setData({
          child: payload.child ?? empty.child,
          caregiver: payload.caregiver ?? empty.caregiver,
          clinicalHistory: payload.clinicalHistory ?? emptyClinicalHistory(),
        });
        setCreatedAt(payload.createdAt ?? null);
      } catch (err) {
        console.error(err);
        setInvalid(true);
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [token]);

  if (loading) {
    return (
      <SharedPageFrame>
        <SharedState>
          <VelaLoader text={t('p1AnamneseShared.loading')} />
        </SharedState>
      </SharedPageFrame>
    );
  }

  if (invalid) {
    return (
      <SharedPageFrame maxWidth={640}>
        <SharedState role="alert">
          <ExclamationTriangleIcon width={28} height={28} aria-hidden="true" color={colors['ink-muted']} />
          <GumroadHeading level="title-lg" as="h1">{t('p1AnamneseShared.invalidTitle')}</GumroadHeading>
          <GumroadText level="body-md" as="p" color={colors['ink-muted']} style={{ textAlign: 'center' }}>
            {t('p1AnamneseShared.invalidBody')}
          </GumroadText>
          <Link to="/" style={{ color: colors.ink, fontSize: 14 }}>{t('p1AnamneseShared.goHome')}</Link>
        </SharedState>
      </SharedPageFrame>
    );
  }

  return (
    <SharedPageFrame
      title={t('p1AnamneseShared.title')}
      subtitle={<>{t('p1AnamneseShared.readOnly')} {createdAt && t('p1AnamneseShared.createdAt', { date: formatShortDate(createdAt, i18n.language) })}</>}
    >
      <AnamneseReadOnlyContent data={data} />
    </SharedPageFrame>
  );
};

export default AnamneseSharedView;
