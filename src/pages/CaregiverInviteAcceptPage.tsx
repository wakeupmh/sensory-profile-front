import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GroupIcon } from '@radix-ui/react-icons';
import { useDelegation } from '../context/DelegationContext';
import { caregiverApi } from '../services/api';
import type { DelegateChild } from '../types/caregivers';
import HarbourArrival from '../components/brand/HarbourArrival';
import { InvitationAcceptShell } from '../components/invites/InvitationAcceptShell';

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
      renderSuccess={(success) => {
        const child = success.child;
        return (
          <HarbourArrival
            title={t('p1CgInvite.accepted')}
            body={t('p1CgInvite.acceptedBody', { of: child ? t('p1CgInvite.ofChild', { name: child.name }) : '' })}
            actionLabel={child ? t('p1CgInvite.startNow') : t('p1CgInvite.goHome')}
            onAction={() => {
              if (child) startDelegating(child);
              navigate('/dashboard');
            }}
            quietAction={child ? { label: t('p1CgInvite.goHome'), onClick: () => navigate('/dashboard') } : undefined}
          />
        );
      }}
    />
  );
};

export default CaregiverInviteAcceptPage;
