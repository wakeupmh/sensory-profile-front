import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadCard from './design-system/GumroadCard';
import Lighthouse from './brand/Lighthouse';
import GumroadButton from './design-system/GumroadButton';
import GumroadHeading, { GumroadText } from './design-system/GumroadHeading';

interface NotFoundProps {
  title?: string;
  message?: string;
  buttonText?: string;
  redirectTo?: string;
}

const NotFound: React.FC<NotFoundProps> = ({
  title,
  message,
  buttonText,
  redirectTo = '/dashboard',
}) => {
  const { t } = useTranslation();

  return (
    <GumroadCard color="cream" shadow="md" padding="xl">
      <Flex
        direction="column"
        align="center"
        justify="center"
        gap="5"
        py="9"
        px="6"
      >
        <Lighthouse size={110} />
        <span style={{ fontFamily: 'monospace', fontSize: '13px', letterSpacing: '0.2em', opacity: 0.5 }}>404</span>
        <GumroadHeading level="display-md" as="h1" style={{ textAlign: 'center' }}>
          {title ?? t('notFound.title')}
        </GumroadHeading>
        <GumroadText level="body-md" as="p" style={{ textAlign: 'center', maxWidth: '400px', opacity: 0.8 }}>
          {message ?? t('notFound.message')}
        </GumroadText>
        <GumroadButton variant="primary" size="md" asChild>
          <Link to={redirectTo} style={{ textDecoration: 'none' }}>
            {buttonText ?? t('notFound.back')}
          </Link>
        </GumroadButton>
      </Flex>
    </GumroadCard>
  );
};

export default NotFound;
