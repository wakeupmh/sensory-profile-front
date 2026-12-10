import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Theme } from '@radix-ui/themes';
import ErrorBoundary, { registerErrorReporter, reportClientError } from './ErrorBoundary';

const reportError = vi.fn();
vi.mock('../lib/errorTracking', () => ({ reportError: (...args: unknown[]) => reportError(...args) }));

function ExplodingChild(): never {
  throw new Error('boom');
}

describe('ErrorBoundary & client error telemetry', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    registerErrorReporter(null);
    reportError.mockReset();
  });

  afterEach(() => {
    registerErrorReporter(null);
    consoleErrorSpy.mockRestore();
  });

  it('logs caught errors via console.error and forwards to registered reporter and error tracking', () => {
    const reporter = vi.fn();
    registerErrorReporter(reporter);

    render(
      <Theme>
        <ErrorBoundary>
          <ExplodingChild />
        </ErrorBoundary>
      </Theme>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('boom')).toBeInTheDocument();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'ErrorBoundary caught an error:',
      expect.objectContaining({ message: 'boom' }),
      expect.objectContaining({ componentStack: expect.any(String) }),
    );
    expect(reporter).toHaveBeenCalledTimes(1);
    expect(reporter).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'boom' }),
      expect.objectContaining({ componentStack: expect.any(String) }),
    );
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'boom' }),
      expect.any(String),
    );
  });

  it('does not throw if custom error reporter fails', () => {
    registerErrorReporter(() => {
      throw new Error('reporter down');
    });

    expect(() => reportClientError(new Error('original'))).not.toThrow();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Client error reporter failed:',
      expect.objectContaining({ message: 'reporter down' }),
    );
  });
});
