import { CandlestickData, Time } from 'lightweight-charts';

/**
 * TradingView Lightweight Charts compatible candle data format
 * This is the format our chart component consumes
 */
export interface ChartCandleData extends CandlestickData {
  time: Time;
  open: number;
  high: number;
  low: number;
  close: number;
}

/**
 * Supported timeframes for the chart
 */
export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

/**
 * Timeframe configuration option
 */
export interface TimeframeOption {
  value: Timeframe;
  label: string;
  interval: string;
}

/**
 * Chart state for UI management
 */
export interface ChartState {
  data: ChartCandleData[];
  isLoading: boolean;
  error: string | null;
  isReconnecting: boolean;
  isConnected: boolean;
  lastUpdate: number | null;
}

/**
 * Custom error class for chart-related errors
 */
export class ChartError extends Error {
  constructor(
    message: string,
    public code: string,
    public retryable: boolean = true
  ) {
    super(message);
    this.name = 'ChartError';
  }
}

/**
 * Error types for categorizing failures
 */
export enum ErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  WS_CONNECTION_ERROR = 'WS_CONNECTION_ERROR',
  INVALID_DATA = 'INVALID_DATA',
  RATE_LIMIT = 'RATE_LIMIT',
  UNKNOWN = 'UNKNOWN',
}

/**
 * Props for the main HyperliquidChart component
 */
export interface HyperliquidChartProps {
  symbol: string;
  interval: string;
  initialData: ChartCandleData[];
  height?: number | string;
  width?: number | string;
  showTimeframeSelector?: boolean;
  onError?: (error: ChartError) => void;
  onCandleUpdate?: (candle: ChartCandleData) => void;
  className?: string;
}

/**
 * Props for TimeframeSelector component
 */
export interface TimeframeSelectorProps {
  value: string;
  onChange: (interval: string) => void;
  disabled?: boolean;
  className?: string;
}
