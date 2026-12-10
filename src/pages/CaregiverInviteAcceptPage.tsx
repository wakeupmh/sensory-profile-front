import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import { CheckIcon, GroupIcon } from '@radix-ui/react-icons';
import { useDelegation } from '../context/DelegationContext';
import { caregiverApi } from '../services/api';
import type { DelegateChild } from '../types/caregivers';
import { InvitationAcceptShell } from '../components/invites/InvitationAcceptShell';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';

const CaregiverInviteAcceptPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { addCaregiverChild, startDelegating } = useDelegation();

  return (
    <InvitationAcceptShell<{ caregiverName: string; child: DelegateChild | null }>
      icon={<GroupIcon width={22} height={22} />}
      title={t('p1CgInvite.title')}
      description={t('p1CgInvite.intro')}
      tokenLabel={t('p1CgInvite.codeLabel')}
      tokenPlaceholder={t('p1CgInvite.codePh')}
      submitLabel={t('p1CgInvite.accept')}
      submittingLabel={t('p1CgInvite.validating')}
      cancelLabel={t('p1CgInvite.cancel')}
      errors={{
        empty: t('p1CgInvite.pasteCode'),
        invalid: t('p1CgInvite.invalidCode'),
        generic: t('p1CgInvite.errAccept'),
      }}
      onAccept={async (cleaned, authToken) => {
        const result = await caregiverApi.acceptInvite(authToken, cleaned);
        const child = result.child ?? null;
        if (child) addCaregiverChild(child);
        return { caregiverName: result.caregiver.caregiverName, child };
      }}
      renderSuccess={(success) => (
        <Flex direction="column" gap="3" align="start">
          <Flex align="center" gap="2">
            <CheckIcon width={20} height={20} />
            <GumroadHeading level="title-md" as="h2">
              {t('p1CgInvite.accepted')}
            </GumroadHeading>
          </Flex>
          <GumroadText level="body-md" as="p">
            {t('p1CgInvite.acceptedBody', { of: success.child ? t('p1CgInvite.ofChild', { name: success.child.name }) : '' })}
          </GumroadText>
          {success.child && (
            <GumroadButton
              variant="primary"
              size="md"
              onClick={() => {
                if (success.child) startDelegating(success.child);
                navigate('/dashboard');
              }}
            >
              {t('p1CgInvite.startNow')}
            </GumroadButton>
          )}
          <GumroadButton variant="secondary" size="md" onClick={() => navigate('/dashboard')}>
            {t('p1CgInvite.goHome')}
          </GumroadButton>
        </Flex>
      )}
    />
  );
};

export default CaregiverInviteAcceptPage;
