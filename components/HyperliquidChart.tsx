'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { createChart, IChartApi, ISeriesApi, CandlestickData, Time } from 'lightweight-charts';
import { HyperliquidChartProps, ChartCandleData, ChartError, ErrorType } from '@/types/chart';
import { HyperliquidWebSocket } from '@/lib/hyperliquid/ws-client';
import { TIMEFRAMES } from '@/lib/hyperliquid/constants';
import {
  mergeCandleWithUpdate,
  isSameCandle,
  createCandleFromUpdate,
  getLastCandle,
} from '@/lib/chart/transformers';
import { DARK_CHART_OPTIONS, CANDLESTICK_SERIES_OPTIONS } from '@/lib/chart/config';
import { TimeframeSelector } from './TimeframeSelector';
import { LoadingState } from './LoadingState';
import { ErrorMessage } from './ErrorMessage';
import { ReconnectingIndicator } from './ReconnectingIndicator';
import { ErrorBoundary } from './ErrorBoundary';
import { HyperliquidCandle } from '@/lib/hyperliquid/types';

/**
 * HyperliquidChart - Main chart component
 *
 * This component:
 * 1. Receives initial historical data from server (via props)
 * 2. Initializes TradingView Lightweight Charts
 * 3. Connects to WebSocket for real-time updates
 * 4. Handles smooth candle updates without flicker
 * 5. Supports timeframe switching
 */
export function HyperliquidChart({
  symbol,
  interval,
  initialData,
  height = 500,
  width = '100%',
  showTimeframeSelector = true,
  onError,
  onCandleUpdate,
  className = '',
}: HyperliquidChartProps) {
  // Refs for chart and WebSocket instances
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<HyperliquidWebSocket | null>(null);

  // Local state
  const [currentInterval, setCurrentInterval] = useState(interval);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<ChartError | null>(null);
  const [chartData, setChartData] = useState<ChartCandleData[]>(initialData);
  const lastCandleTimeRef = useRef<Time | null>(null);
  const chartDataRef = useRef<ChartCandleData[]>(initialData);

  // Keep chartDataRef in sync with chartData state
  useEffect(() => {
    chartDataRef.current = chartData;
  }, [chartData]);

  // Memoize the timeframe option for switching
  const timeframeOption = useMemo(
    () => TIMEFRAMES.find((tf) => tf.value === currentInterval),
    [currentInterval]
  );

  /**
   * Initialize the chart
   */
  const initChart = useCallback(() => {
    if (!containerRef.current || chartRef.current) return;

    const container = containerRef.current;
    const chart = createChart(container, {
      ...DARK_CHART_OPTIONS,
      width: typeof width === 'number' ? width : container.clientWidth,
      height: typeof height === 'number' ? height : 500,
    });

    const candlestickSeries = chart.addCandlestickSeries(CANDLESTICK_SERIES_OPTIONS);

    chartRef.current = chart;
    seriesRef.current = candlestickSeries;

    // Set initial data from server
    if (initialData.length > 0) {
      candlestickSeries.setData(initialData);
      const lastCandle = getLastCandle(initialData);
      if (lastCandle) {
        lastCandleTimeRef.current = lastCandle.time;
      }
    }
  }, [height, width, initialData]);

  /**
   * Handle WebSocket candle updates
   * This is the key to smooth, flicker-free updates
   */
  const handleWsData = useCallback(
    (candles: HyperliquidCandle[]) => {
      console.log('[handleWsData] Received candles:', candles.length);
      if (!seriesRef.current || candles.length === 0) return;

      const latestCandle = candles[0];
      const lastCandle = getLastCandle(chartDataRef.current);

      console.log('[handleWsData] Last candle from chart:', lastCandle);
      console.log('[handleWsData] Latest candle from WS:', latestCandle);

      const isSame = lastCandle && isSameCandle(lastCandle, latestCandle);
      console.log('[handleWsData] Is same candle?', isSame);

      if (isSame) {
        // Update existing candle (merge high/low, update close)
        const updatedCandle = mergeCandleWithUpdate(lastCandle, latestCandle);
        console.log('[handleWsData] Updating candle:', updatedCandle);
        seriesRef.current.update(updatedCandle);

        setChartData((prev) => {
          const newData = [...prev];
          newData[newData.length - 1] = updatedCandle;
          return newData;
        });

        onCandleUpdate?.(updatedCandle);
      } else {
        // New candle - add to chart
        const newCandle = createCandleFromUpdate(latestCandle);
        console.log('[handleWsData] Adding new candle:', newCandle);
        seriesRef.current.update(newCandle);
        lastCandleTimeRef.current = newCandle.time;

        setChartData((prev) => [...prev, newCandle]);
        onCandleUpdate?.(newCandle);
      }
    },
    [onCandleUpdate]
  );

  /**
   * Initialize WebSocket connection
   */
  const initWebSocket = useCallback(() => {
    // If we have a WebSocket and it's connected, don't recreate
    if (wsRef.current && wsRef.current.isConnected()) {
      return;
    }

    // Clean up existing WebSocket if it's not connected
    if (wsRef.current) {
      try {
        wsRef.current.disconnect();
      } catch {
        // Ignore errors during disconnect
      }
      wsRef.current = null;
    }

    // Create new WebSocket instance
    const ws = new HyperliquidWebSocket();

    // Register event handlers
    ws.onMessage(handleWsData);
    ws.onConnectionChange((connected) => {
      setIsConnected(connected);
      setIsReconnecting(!connected);
    });
    ws.onError((err) => {
      setError(err instanceof ChartError ? err : new ChartError(err.message, ErrorType.WS_CONNECTION_ERROR, true));
      onError?.(err instanceof ChartError ? err : new ChartError(err.message, ErrorType.WS_CONNECTION_ERROR, true));
    });

    wsRef.current = ws;

    // Connect and subscribe
    ws.connect();
    ws.subscribe(symbol, currentInterval);
  }, [symbol, currentInterval, handleWsData, onError]);

  /**
   * Handle timeframe change
   */
  const handleIntervalChange = useCallback(
    (newInterval: string) => {
      if (newInterval === currentInterval) return;

      // Unsubscribe from current interval
      if (wsRef.current) {
        wsRef.current.unsubscribe();
      }

      setCurrentInterval(newInterval);

      // Navigate to new URL with new interval
      const url = new URL(window.location.href);
      url.searchParams.set('interval', newInterval);
      window.history.pushState({}, '', url.toString());

      // Trigger page refresh to fetch new data from server
      window.location.reload();
    },
    [currentInterval]
  );

  /**
   * Retry on error
   */
  const handleRetry = useCallback(() => {
    setError(null);

    // Reconnect WebSocket
    if (wsRef.current) {
      wsRef.current.disconnect();
      wsRef.current.connect();
      wsRef.current.subscribe(symbol, currentInterval);
    }
  }, [symbol, currentInterval]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    initChart();
    initWebSocket();

    return () => {
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.disconnect();
        wsRef.current = null;
      }
    };
    // Only run on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Update chart when container size changes
   */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !chartRef.current) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: newWidth, height: newHeight } = entry.contentRect;
        chartRef.current?.applyOptions({
          width: Math.round(newWidth),
          height: Math.round(newHeight),
        });
      }
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <ErrorBoundary
      onError={(error) => {
        console.error('Chart error:', error);
        const chartError = new ChartError(error.message, ErrorType.UNKNOWN, false);
        setError(chartError);
        onError?.(chartError);
      }}
    >
      <div
        data-testid="hyperliquid-chart"
        className={`hyperliquid-chart ${className}`}
        style={{ width, height }}
      >
        {showTimeframeSelector && (
          <TimeframeSelector
            value={currentInterval}
            onChange={handleIntervalChange}
            disabled={!isConnected}
          />
        )}

        {/* Reconnecting indicator */}
        {isReconnecting && <ReconnectingIndicator />}

        {/* Error message */}
        {error && (
          <ErrorMessage
            error={error}
            onRetry={handleRetry}
            isRetrying={false}
          />
        )}

        {/* Chart container */}
        <div
          ref={containerRef}
          className="chart-wrapper"
          style={{ width: '100%', height: '100%' }}
        />
      </div>
    </ErrorBoundary>
  );
}
