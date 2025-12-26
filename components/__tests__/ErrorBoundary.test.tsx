/**
 * Tests for ErrorBoundary component
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from '../ErrorBoundary';

// Mock component that throws an error
const ThrowError: React.FC<{ shouldThrow?: boolean }> = ({ shouldThrow = true }) => {
  if (shouldThrow) {
    throw new Error('Test error');
  }
  return <div>No error</div>;
};

describe('ErrorBoundary', () => {
  // Suppress console.error for these tests
  const originalError = console.error;
  beforeEach(() => {
    console.error = jest.fn();
  });

  afterEach(() => {
    console.error = originalError;
  });

  it('should render children when there is no error', () => {
    render(
      <ErrorBoundary onError={jest.fn()}>
        <div>Normal content</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('Normal content')).toBeInTheDocument();
  });

  it('should catch errors and render fallback UI', () => {
    render(
      <ErrorBoundary onError={jest.fn()}>
        <ThrowError />
      </ErrorBoundary>
    );

    // Should show error fallback
    const errorMessage = screen.queryByText(/something went wrong/i);
    const errorContent = screen.queryByText(/error/i);

    // Either should be present
    expect(errorMessage || errorContent).toBeInTheDocument();
  });

  it('should call onError when an error is caught', () => {
    const onError = jest.fn();

    render(
      <ErrorBoundary onError={onError}>
        <ThrowError />
      </ErrorBoundary>
    );

    expect(onError).toHaveBeenCalled();
  });

  it('should handle multiple error boundaries independently', () => {
    const onError1 = jest.fn();
    const onError2 = jest.fn();

    render(
      <>
        <ErrorBoundary onError={onError1}>
          <ThrowError />
        </ErrorBoundary>
        <ErrorBoundary onError={onError2}>
          <div>Healthy content</div>
        </ErrorBoundary>
      </>
    );

    expect(screen.getByText('Healthy content')).toBeInTheDocument();
    expect(onError1).toHaveBeenCalled();
    expect(onError2).not.toHaveBeenCalled();
  });

  it('should render without error', () => {
    const { container } = render(
      <ErrorBoundary onError={jest.fn()}>
        <div>No error</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('No error')).toBeInTheDocument();
  });
});
