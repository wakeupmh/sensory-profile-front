import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { useDomainPage } from '../hooks/useDomainPage';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import { colors, spacing } from '../theme/tokens';
import { DomainListSkeleton } from '../components/skeletons/PageSkeletons';
import { RIGHTS_SECTIONS } from '../components/rights/rightsContent';
import RightsSectionCard from '../components/rights/RightsSectionCard';
import DenialsSection from '../components/rights/DenialsSection';
import { useRightsProgress } from '../components/rights/useRightsProgress';
import '../styles/rights.css';
import '../styles/messages.css'; // MessageCard, usado nos textos de reclamação

export default function RightsPage() {
  const { t } = useTranslation();
  const { children, childrenLoaded, childrenError, selectedChildId, setSelectedChildId, effectiveChildId } = useDomainPage();
  const { checked, toggle } = useRightsProgress(effectiveChildId);

  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('rights.page.title')} subtitle={t('rights.page.subtitle')} />;
  }

  const child = children.find((c) => c.id === effectiveChildId) ?? null;

  return (
    <Box>
      <Flex direction="column" mb="6" gap="2">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('rights.page.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('rights.page.subtitle')}
        </GumroadText>
      </Flex>

      <ChildSelector
        children={children}
        selectedChildId={selectedChildId}
        onChange={setSelectedChildId}
        loading={!childrenLoaded}
      />

      {!childrenLoaded ? (
        <DomainListSkeleton />
      ) : (
        <Flex direction="column" gap="5" className="rights-page">
          {RIGHTS_SECTIONS.map((section) => (
            <RightsSectionCard key={section.id} section={section} checked={checked} onToggle={toggle} />
          ))}
          {child && effectiveChildId && (
            <DenialsSection key={effectiveChildId} childId={effectiveChildId} childName={child.name} />
          )}
        </Flex>
      )}
    </Box>
  );
}
