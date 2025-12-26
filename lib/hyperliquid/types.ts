/**
 * Hyperliquid API Response Types
 * Based on official Hyperliquid documentation:
 * https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint
 */

/**
 * Raw candle data from Hyperliquid REST API and WebSocket
 * Note: Hyperliquid returns price/volume/trades values as strings to preserve precision
 * t: open time in milliseconds
 * T: close time in milliseconds
 * s: coin symbol
 * i: interval
 * o: open price (string, e.g., "87364.0")
 * c: close price (string)
 * h: high price (string)
 * l: low price (string)
 * v: volume in base unit (string)
 * n: number of trades (string)
 */
export interface HyperliquidCandle {
  t: number;
  T: number;
  s: string;
  i: string;
  o: string;
  c: string;
  h: string;
  l: string;
  v: string;
  n: string;
}

/**
 * Request body for fetching candle snapshot from Hyperliquid Info API
 */
export interface CandleSnapshotRequest {
  type: 'candleSnapshot';
  req: {
    coin: string;
    interval: string;
    startTime: number;
    endTime: number;
  };
}

/**
 * Response from candle snapshot endpoint (array of candles)
 */
export type CandleSnapshotResponse = HyperliquidCandle[];

/**
 * WebSocket subscription message format
 */
export interface CandleSubscription {
  method: 'subscribe';
  subscription: {
    type: 'candle';
    coin: string;
    interval: string;
  };
}

/**
 * WebSocket unsubscribe message format
 */
export interface CandleUnsubscribe {
  method: 'unsubscribe';
  subscription: {
    type: 'candle';
    coin: string;
    interval: string;
  };
}

/**
 * WebSocket message format from Hyperliquid
 */
export interface WebSocketMessage {
  channel?: string;
  data?: HyperliquidCandle | HyperliquidCandle[];
}

/**
 * Supported Hyperliquid intervals
 */
export type HyperliquidInterval =
  | '1m'
  | '3m'
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | '2h'
  | '4h'
  | '8h'
  | '12h'
  | '1d'
  | '3d'
  | '1w'
  | '1M';

/**
 * Supported coin symbols
 */
export type HyperliquidCoin = string;

/**
 * WebSocket connection state
 */
export type ConnectionState = 'connecting' | 'connected' | 'disconnected';

/**
 * WebSocket event handlers
 */
export type MessageHandler = (data: HyperliquidCandle[]) => void;
export type ConnectionHandler = (connected: boolean) => void;
export type ErrorHandler = (error: Error) => void;
