'use client';

import React from 'react';

interface ReconnectingIndicatorProps {
  className?: string;
}

export const ReconnectingIndicator: React.FC<ReconnectingIndicatorProps> = ({
  className = '',
}) => {
  return (
    <div className={`reconnecting-indicator ${className}`}>
      Reconnecting...
    </div>
  );
};
