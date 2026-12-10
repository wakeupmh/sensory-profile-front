import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex, Separator } from '@radix-ui/themes';
import { ExclamationTriangleIcon, FileTextIcon } from '@radix-ui/react-icons';
import { anamneseApi } from '../services/api';
import { formatShortDate } from '../utils/date';
import { AnamneseReadOnlyContent, emptyAnamneseFormData } from '../components/anamnese/AnamneseReadOnlyContent';
import { emptyClinicalHistory, type AnamneseFormData } from '../components/anamnese/types';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import { colors, spacing } from '../theme/tokens';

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
      <Box style={{ maxWidth: 960, margin: '0 auto' }}>
        <GumroadCard color="cream" shadow="md" padding="xl">
          <Flex align="center" justify="center" direction="column" gap="3" py="9">
            <LoadingSpinner size="large" text={t('p1AnamneseShared.loading')} />
          </Flex>
        </GumroadCard>
      </Box>
    );
  }

  if (invalid) {
    return (
      <Box style={{ maxWidth: 540, margin: '0 auto' }}>
        <GumroadCard role="alert" color="salmon" shadow="md" padding="xl">
          <Flex direction="column" align="center" gap="3" py="6">
            <ExclamationTriangleIcon width={32} height={32} aria-hidden="true" />
            <GumroadHeading level="title-lg" as="h1">{t('p1AnamneseShared.invalidTitle')}</GumroadHeading>
            <GumroadText level="body-md" as="p" style={{ textAlign: 'center' }}>
              {t('p1AnamneseShared.invalidBody')}
            </GumroadText>
            <GumroadButton variant="secondary" size="sm" asChild>
              <Link to="/" style={{ textDecoration: 'none' }}>{t('p1AnamneseShared.goHome')}</Link>
            </GumroadButton>
          </Flex>
        </GumroadCard>
      </Box>
    );
  }

  return (
    <Box style={{ maxWidth: 960, margin: '0 auto' }}>
      <Flex align="center" gap="2" mb="2">
        <FileTextIcon width={24} height={24} aria-hidden="true" />
        <GumroadHeading level="display-sm" as="h1">{t('p1AnamneseShared.title')}</GumroadHeading>
      </Flex>
      <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7, marginBottom: spacing.md }}>
        {t('p1AnamneseShared.readOnly')} {createdAt && t('p1AnamneseShared.createdAt', { date: formatShortDate(createdAt, i18n.language) })}
      </GumroadText>
      <Separator size="4" mb="4" />

      <AnamneseReadOnlyContent data={data} />
    </Box>
  );
};

export default AnamneseSharedView;
