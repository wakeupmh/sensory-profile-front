import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { EnvelopeOpenIcon } from '@radix-ui/react-icons';
import { professionalApi } from '../services/api';
import HarbourArrival from '../components/brand/HarbourArrival';
import { InvitationAcceptShell } from '../components/invites/InvitationAcceptShell';

const InviteAcceptPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <InvitationAcceptShell<{ professionalName?: string }>
      icon={<EnvelopeOpenIcon width={22} height={22} />}
      title={t('p1Invite.title')}
      description={t('p1Invite.intro')}
      tokenLabel={t('p1Invite.codeLabel')}
      tokenPlaceholder={t('p1Invite.codePh')}
      submitLabel={t('p1Invite.accept')}
      submittingLabel={t('p1Invite.validating')}
      cancelLabel={t('p1Invite.cancel')}
      errors={{
        empty: t('p1Invite.pasteCode'),
        invalid: t('p1Invite.invalidCode'),
        generic: t('p1Invite.errAccept'),
      }}
      onAccept={async (cleaned, authToken) => {
        const professional = await professionalApi.acceptInvite(cleaned, authToken);
        return { professionalName: professional.name };
      }}
      renderSuccess={(success) => (
        <HarbourArrival
          title={t('p1Invite.accepted')}
          body={t('p1Invite.acceptedBody', { as: success.professionalName ? t('p1Invite.asName', { name: success.professionalName }) : '' })}
          actionLabel={t('p1Invite.viewShared')}
          onAction={() => navigate('/shared')}
        />
      )}
    />
  );
};

export default InviteAcceptPage;
