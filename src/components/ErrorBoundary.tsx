import Lighthouse from './brand/Lighthouse';
import React from 'react';
import { Box, Flex } from '@radix-ui/themes';
import i18n from '../i18n';
import { reportError } from '../lib/errorTracking';

import GumroadCard from './design-system/GumroadCard';
import GumroadButton from './design-system/GumroadButton';
import GumroadHeading, { GumroadText } from './design-system/GumroadHeading';

export type ClientErrorReporter = (error: Error, errorInfo?: React.ErrorInfo) => void;

let customErrorReporter: ClientErrorReporter | null = null;

export function registerErrorReporter(reporter: ClientErrorReporter | null): void {
  customErrorReporter = reporter;
}

export function reportClientError(error: Error, errorInfo?: React.ErrorInfo): void {
  console.error('ErrorBoundary caught an error:', error, errorInfo);
  try {
    customErrorReporter?.(error, errorInfo);
  } catch (reporterErr) {
    console.error('Client error reporter failed:', reporterErr);
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    reportClientError(error, errorInfo);
    reportError(error, errorInfo.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <Box p="6" role="alert" style={{ maxWidth: 600, margin: "80px auto" }}>
          <GumroadCard color="cream" shadow="md" padding="xl">
            <Flex direction="column" align="center" gap="4" py="6">
              <Lighthouse size={96} />
              <GumroadHeading level="display-md" as="h1" style={{ textAlign: 'center' }}>
                {i18n.t('p2Boundary.title')}
              </GumroadHeading>
              <GumroadText level="body-md" as="p" style={{ textAlign: 'center', opacity: 0.8 }}>
                {i18n.t('p2Boundary.message')}
              </GumroadText>
              {this.state.error && (
                <GumroadText
                  level="caption"
                  as="p"
                  style={{ fontFamily: 'monospace', opacity: 0.6, textAlign: 'center' }}
                >
                  {this.state.error.message}
                </GumroadText>
              )}
              <Flex gap="3" mt="2" wrap="wrap" justify="center">
                <GumroadButton variant="primary" size="md" onClick={() => window.location.reload()}>
                  {i18n.t('p2Boundary.reload')}
                </GumroadButton>
                <GumroadButton variant="secondary" size="md" onClick={this.handleReset}>
                  {i18n.t('p2Boundary.home')}
                </GumroadButton>
              </Flex>
            </Flex>
          </GumroadCard>
        </Box>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
