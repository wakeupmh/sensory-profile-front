import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import { BadgeIcon, CheckIcon } from '@radix-ui/react-icons';
import { careTeamApi } from '../services/api';
import { resetCareTeamCaseloadCache } from '../hooks/useCareTeamCaseload';
import { CARE_TEAM_ROLE_LABEL_KEYS } from '../types/careTeam';
import { InvitationAcceptShell } from '../components/invites/InvitationAcceptShell';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';

interface AcceptSuccess {
  role: string;
  childName: string | null;
}

const CareTeamAcceptPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <InvitationAcceptShell<AcceptSuccess>
      icon={<BadgeIcon width={22} height={22} />}
      title={t('careTeam.accept.title')}
      description={t('careTeam.accept.description')}
      tokenLabel={t('careTeam.accept.tokenLabel')}
      tokenPlaceholder={t('careTeam.accept.tokenPlaceholder')}
      submitLabel={t('careTeam.accept.submit')}
      submittingLabel={t('careTeam.accept.submitting')}
      cancelLabel={t('careTeam.accept.cancel')}
      errors={{
        empty: t('careTeam.accept.errors.empty'),
        invalid: t('careTeam.accept.errors.invalid'),
        generic: t('careTeam.accept.errors.generic'),
      }}
      onAccept={async (cleaned, authToken) => {
        const accepted = await careTeamApi.acceptInvite(authToken, cleaned);

        // A resposta do aceite é mínima de propósito; busca o caseload em seguida
        // só para enriquecer a mensagem de sucesso com o nome da criança.
        let childName: string | null = null;
        try {
          const caseload = await careTeamApi.myChildren(authToken);
          childName = caseload.find((c) => c.childId === accepted.childId)?.childName ?? null;
        } catch {
          // Segue sem o nome — o aceite já está confirmado de qualquer forma.
        }

        resetCareTeamCaseloadCache();
        return { role: t(CARE_TEAM_ROLE_LABEL_KEYS[accepted.role]), childName };
      }}
      renderSuccess={(success) => (
        <Flex direction="column" gap="3" align="start">
          <Flex align="center" gap="2">
            <CheckIcon width={20} height={20} />
            <GumroadHeading level="title-md" as="h2">
              {t('careTeam.accept.success.title')}
            </GumroadHeading>
          </Flex>
          <GumroadText level="body-md" as="p">
            {success.childName
              ? t('careTeam.accept.success.bodyWithChild', { name: success.childName, role: success.role })
              : t('careTeam.accept.success.bodyGeneric', { role: success.role })}
          </GumroadText>
          <Flex gap="2" wrap="wrap">
            <GumroadButton variant="primary" size="md" onClick={() => navigate('/care-team/children')}>
              {t('careTeam.accept.success.cta')}
            </GumroadButton>
            <GumroadButton variant="secondary" size="md" onClick={() => navigate('/dashboard')}>
              {t('careTeam.accept.success.secondaryCta')}
            </GumroadButton>
          </Flex>
        </Flex>
      )}
    />
  );
};

export default CareTeamAcceptPage;
