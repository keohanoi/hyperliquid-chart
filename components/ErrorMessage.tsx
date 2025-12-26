'use client';

import React from 'react';
import { ChartError } from '@/types/chart';

interface ErrorMessageProps {
  error: ChartError | string | null;
  onRetry?: () => void;
  isRetrying?: boolean;
  className?: string;
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({
  error,
  onRetry,
  isRetrying = false,
  className = '',
}) => {
  if (!error) return null;

  const errorMessage = typeof error === 'string' ? error : error.message;
  const isRetryable = typeof error === 'string' ? true : error.retryable;

  return (
    <div className={`error-message ${className}`}>
      <div className="error-icon" aria-hidden="true">
        ⚠️
      </div>
      <div className="error-content">
        <p className="error-text">{errorMessage}</p>
        {isRetryable && onRetry && (
          <button
            onClick={onRetry}
            disabled={isRetrying}
            className="retry-button"
            aria-label="Retry loading chart data"
          >
            {isRetrying ? 'Retrying...' : 'Retry'}
          </button>
        )}
      </div>
    </div>
  );
};
