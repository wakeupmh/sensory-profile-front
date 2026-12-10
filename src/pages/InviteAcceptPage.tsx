import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import { CheckIcon, EnvelopeOpenIcon } from '@radix-ui/react-icons';
import { professionalApi } from '../services/api';
import { InvitationAcceptShell } from '../components/invites/InvitationAcceptShell';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';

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
        <Flex direction="column" gap="3" align="start">
          <Flex align="center" gap="2">
            <CheckIcon width={20} height={20} />
            <GumroadHeading level="title-md" as="h2">
              {t('p1Invite.accepted')}
            </GumroadHeading>
          </Flex>
          <GumroadText level="body-md" as="p">
            {t('p1Invite.acceptedBody', { as: success.professionalName ? t('p1Invite.asName', { name: success.professionalName }) : '' })}
          </GumroadText>
          <GumroadButton variant="primary" size="md" onClick={() => navigate('/shared')}>
            {t('p1Invite.viewShared')}
          </GumroadButton>
        </Flex>
      )}
    />
  );
};

export default InviteAcceptPage;
