import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HomeIcon } from '@radix-ui/react-icons';
import { clinicApi } from '../services/api';
import { CLINIC_ROLE_LABEL_KEYS } from '../types/clinic';
import { resetClinicMembershipCache } from '../hooks/useClinicMembership';
import HarbourArrival from '../components/brand/HarbourArrival';
import { InvitationAcceptShell } from '../components/invites/InvitationAcceptShell';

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
        <HarbourArrival
          title={t('clinic.accept.title')}
          body={t('clinic.accept.success', { role })}
          note={t('clinic.accept.noAccessNote')}
          actionLabel={t('clinic.accept.goToClinics')}
          onAction={() => navigate('/clinics')}
        />
      )}
    />
  );
};

export default ClinicAcceptPage;
