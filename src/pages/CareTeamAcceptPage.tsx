import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BadgeIcon } from '@radix-ui/react-icons';
import { careTeamApi } from '../services/api';
import { resetCareTeamCaseloadCache } from '../hooks/useCareTeamCaseload';
import { CARE_TEAM_ROLE_LABEL_KEYS } from '../types/careTeam';
import HarbourArrival from '../components/brand/HarbourArrival';
import { InvitationAcceptShell } from '../components/invites/InvitationAcceptShell';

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
        <HarbourArrival
          title={t('careTeam.accept.success.title')}
          body={
            success.childName
              ? t('careTeam.accept.success.bodyWithChild', { name: success.childName, role: success.role })
              : t('careTeam.accept.success.bodyGeneric', { role: success.role })
          }
          actionLabel={t('careTeam.accept.success.cta')}
          onAction={() => navigate('/care-team/children')}
          quietAction={{ label: t('careTeam.accept.success.secondaryCta'), onClick: () => navigate('/dashboard') }}
        />
      )}
    />
  );
};

export default CareTeamAcceptPage;
