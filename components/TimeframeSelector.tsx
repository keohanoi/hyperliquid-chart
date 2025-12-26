'use client';

import React from 'react';
import { TIMEFRAMES } from '@/lib/hyperliquid/constants';
import { TimeframeSelectorProps } from '@/types/chart';

export const TimeframeSelector: React.FC<TimeframeSelectorProps> = ({
  value,
  onChange,
  disabled = false,
  className = '',
}) => {
  return (
    <div className={`timeframe-selector ${className}`}>
      {TIMEFRAMES.map((timeframe) => (
        <button
          key={timeframe.value}
          onClick={() => onChange(timeframe.value)}
          disabled={disabled}
          className={`timeframe-button ${value === timeframe.value ? 'active' : ''}`}
          aria-label={`Select ${timeframe.label} timeframe`}
          aria-pressed={value === timeframe.value}
        >
          {timeframe.label}
        </button>
      ))}
    </div>
  );
};
