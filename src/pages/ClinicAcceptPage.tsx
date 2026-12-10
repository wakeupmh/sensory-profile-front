import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import { CheckIcon, HomeIcon } from '@radix-ui/react-icons';
import { clinicApi } from '../services/api';
import { CLINIC_ROLE_LABEL_KEYS } from '../types/clinic';
import { resetClinicMembershipCache } from '../hooks/useClinicMembership';
import { InvitationAcceptShell } from '../components/invites/InvitationAcceptShell';
import GumroadButton from '../components/design-system/GumroadButton';
import { GumroadText } from '../components/design-system/GumroadHeading';

const ClinicAcceptPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <InvitationAcceptShell<string>
      icon={<HomeIcon width={22} height={22} />}
      title={t('clinic.accept.title')}
      tokenLabel={t('clinic.accept.tokenLabel')}
      tokenPlaceholder={t('clinic.accept.tokenPlaceholder')}
      submitLabel={t('clinic.accept.submit')}
      submittingLabel={t('clinic.accept.submitting')}
      errors={{
        empty: t('clinic.accept.errors.empty'),
        invalid: t('clinic.accept.errors.invalid'),
        generic: t('clinic.accept.errors.generic'),
      }}
      onAccept={async (cleaned, authToken) => {
        const accepted = await clinicApi.acceptInvite(authToken, cleaned);
        resetClinicMembershipCache();
        return t(CLINIC_ROLE_LABEL_KEYS[accepted.role]);
      }}
      renderSuccess={(role) => (
        <Flex direction="column" gap="3" align="start">
          <Flex align="center" gap="2">
            <CheckIcon aria-hidden="true" />
            <GumroadText level="body-md" as="p">
              {t('clinic.accept.success', { role })}
            </GumroadText>
          </Flex>
          <GumroadText level="caption" as="p" style={{ opacity: 0.8 }}>
            {t('clinic.accept.noAccessNote')}
          </GumroadText>
          <GumroadButton variant="primary" size="sm" onClick={() => navigate('/clinics')}>
            {t('clinic.accept.goToClinics')}
          </GumroadButton>
        </Flex>
      )}
    />
  );
};

export default ClinicAcceptPage;
