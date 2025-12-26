'use client';

import React, { useEffect, useRef } from 'react';
import { IChartApi } from 'lightweight-charts';

interface ChartContainerProps {
  children: React.ReactNode;
  chart: IChartApi | null;
  className?: string;
}

export const ChartContainer: React.FC<ChartContainerProps> = ({
  children,
  chart,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    if (!chart || !containerRef.current) return;

    // Create ResizeObserver for responsive resizing
    resizeObserverRef.current = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        chart.applyOptions({
          width: Math.round(width),
          height: Math.round(height),
        });
      }
    });

    resizeObserverRef.current.observe(containerRef.current);

    return () => {
      resizeObserverRef.current?.disconnect();
    };
  }, [chart]);

  return (
    <div
      ref={containerRef}
      className={`chart-container ${className}`}
      style={{ width: '100%', height: '100%' }}
    >
      {children}
    </div>
  );
};
