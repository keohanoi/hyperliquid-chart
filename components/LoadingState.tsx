'use client';

import React from 'react';

interface LoadingStateProps {
  message?: string;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading chart data...',
  className = '',
}) => {
  return (
    <div className={`loading-state ${className}`}>
      <div className="spinner" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
};
