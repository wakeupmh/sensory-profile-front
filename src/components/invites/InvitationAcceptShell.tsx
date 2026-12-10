import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Flex } from '@radix-ui/themes';
import { ExclamationTriangleIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../../context/AuthContext';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadInput from '../design-system/GumroadInput';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { colors, spacing } from '../../theme/tokens';

export interface InvitationAcceptShellProps<TSuccess> {
  icon: ReactNode;
  title: string;
  description?: string;
  tokenLabel: string;
  tokenPlaceholder: string;
  submitLabel: string;
  submittingLabel: string;
  cancelLabel?: string;
  errors: {
    empty: string;
    invalid: string;
    generic: string;
  };
  onAccept: (cleanedToken: string, authToken: string | null) => Promise<TSuccess>;
  renderSuccess: (data: TSuccess) => ReactNode;
}

export function InvitationAcceptShell<TSuccess>({
  icon,
  title,
  description,
  tokenLabel,
  tokenPlaceholder,
  submitLabel,
  submittingLabel,
  cancelLabel,
  errors,
  onAccept,
  renderSuccess,
}: InvitationAcceptShellProps<TSuccess>) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();

  const [tokenInput, setTokenInput] = useState(searchParams.get('token') ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<TSuccess | null>(null);
  const [autoSubmitted, setAutoSubmitted] = useState(false);

  const submit = async (rawToken: string) => {
    const cleaned = rawToken.trim();
    if (!cleaned) {
      setError(errors.empty);
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const authToken = await getToken();
      const result = await onAccept(cleaned, authToken);
      setSuccess(result);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 400) setError(errors.invalid);
      else setError(errors.generic);
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const urlToken = searchParams.get('token');
    if (urlToken && !autoSubmitted && !success && !error) {
      setAutoSubmitted(true);
      submit(urlToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(tokenInput);
  };

  return (
    <Box style={{ maxWidth: 540, margin: '0 auto' }}>
      <Flex align="center" gap="2" mb="4">
        {icon}
        <GumroadHeading level="display-sm" as="h1">
          {title}
        </GumroadHeading>
      </Flex>
      {description && (
        <GumroadText level="body-md" as="p" color={colors.ink} style={{ opacity: 0.75, marginBottom: spacing.lg }}>
          {description}
        </GumroadText>
      )}

      {success ? (
        <GumroadCard color="mint" shadow="md" padding="md">
          {renderSuccess(success)}
        </GumroadCard>
      ) : (
        <form onSubmit={handleSubmit}>
          <GumroadCard color="white" shadow="md" padding="md">
            <Flex direction="column" gap="3">
              {error && (
                <Flex role="alert" align="center" gap="2" style={{ color: colors['brand-salmon'] }}>
                  <ExclamationTriangleIcon aria-hidden="true" />
                  <GumroadText level="body-sm" as="span">
                    {error}
                  </GumroadText>
                </Flex>
              )}
              <GumroadInput
                label={tokenLabel}
                placeholder={tokenPlaceholder}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                required
              />
            </Flex>
          </GumroadCard>

          <Flex gap="2" justify="end" mt="4">
            {cancelLabel && (
              <GumroadButton variant="secondary" size="md" onClick={() => navigate('/dashboard')}>
                {cancelLabel}
              </GumroadButton>
            )}
            <GumroadButton variant="primary" size="md" type="submit" disabled={submitting}>
              {submitting ? submittingLabel : submitLabel}
            </GumroadButton>
          </Flex>
        </form>
      )}
    </Box>
  );
}
