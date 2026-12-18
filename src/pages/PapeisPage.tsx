import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import { colors, spacing, typography } from '../theme/tokens';
import '../components/documents/reports.css';

interface PapeisCard {
  key: 'pack' | 'expiring' | 'documents' | 'forms' | 'messages' | 'rights';
  to: string;
}

// Ordem fixa: os dois primeiros são o que mais se usa.
const CARDS: PapeisCard[] = [
  { key: 'pack', to: '/papeis/pacote' },
  { key: 'expiring', to: '/papeis/papelada' },
  { key: 'documents', to: '/documents' },
  { key: 'forms', to: '/forms' },
  { key: 'messages', to: '/mensagens' },
  { key: 'rights', to: '/direitos' },
];


export default function PapeisPage() {
  const { t } = useTranslation();

  return (
    <Box>
      <Flex direction="column" mb="6" gap="2">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('situations.papers.page.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('situations.papers.page.subtitle')}
        </GumroadText>
      </Flex>

      <Link to="/documents" className="reports-papeis-entry" style={{ fontFamily: typography.caption.font }}>
        <span className="reports-papeis-entry__badge">{t('situations.papers.reports.badge')}</span>
        <span className="reports-papeis-entry__title">{t('situations.papers.reports.title')}</span>
        <span className="reports-papeis-entry__hint">{t('situations.papers.reports.hint')}</span>
      </Link>

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
        {CARDS.map((card) => (
          <li key={card.key}>
            <Link to={card.to} className="vela-row-link" style={{ fontFamily: typography.caption.font }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700 }}>{t(`situations.papers.${card.key}.title`)}</span>
              <span style={{ fontSize: '0.9rem', color: colors['ink-muted'] }}>{t(`situations.papers.${card.key}.hint`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Box>
  );
}
