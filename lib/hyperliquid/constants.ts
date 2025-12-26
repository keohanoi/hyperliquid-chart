/**
 * Hyperliquid API Constants
 */

/**
 * API endpoints
 */
export const HYPERLIQUID_CONFIG = {
  REST_API_URL: 'https://api.hyperliquid.xyz/info',
  WS_API_URL: 'wss://api.hyperliquid.xyz/ws',
  MAX_CANDLES: 5000,
  DEFAULT_COIN: 'BTC',
  DEFAULT_INTERVAL: '15m',
} as const;

/**
 * Supported timeframes with labels
 */
export const TIMEFRAMES: Array<{
  value: string;
  label: string;
  interval: string;
}> = [
  { value: '1m', label: '1m', interval: '1m' },
  { value: '5m', label: '5m', interval: '5m' },
  { value: '15m', label: '15m', interval: '15m' },
  { value: '1h', label: '1H', interval: '1h' },
  { value: '4h', label: '4H', interval: '4h' },
  { value: '1d', label: '1D', interval: '1d' },
] as const;

/**
 * Interval to milliseconds conversion
 */
export const INTERVAL_MILLIS: Record<string, number> = {
  '1m': 60 * 1000,
  '3m': 3 * 60 * 1000,
  '5m': 5 * 60 * 1000,
  '15m': 15 * 60 * 1000,
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '2h': 2 * 60 * 60 * 1000,
  '4h': 4 * 60 * 60 * 1000,
  '8h': 8 * 60 * 60 * 1000,
  '12h': 12 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '3d': 3 * 24 * 60 * 60 * 1000,
  '1w': 7 * 24 * 60 * 60 * 1000,
  '1M': 30 * 24 * 60 * 60 * 1000,
} as const;

/**
 * Retry configuration for REST API
 */
export const RETRY_CONFIG = {
  MAX_ATTEMPTS: 3,
  INITIAL_DELAY: 1000,
  MAX_DELAY: 10000,
  BACKOFF_MULTIPLIER: 2,
} as const;

/**
 * WebSocket reconnection configuration
 */
export const WS_RECONNECT_CONFIG = {
  MAX_RECONNECT_ATTEMPTS: 10,
  RECONNECT_DELAY: 1000,
  RECONNECT_DELAY_MAX: 30000,
  HEARTBEAT_INTERVAL: 30000,
} as const;

/**
 * Hyperliquid-style color palette
 * Matches the official Hyperliquid interface with teal accents
 */
export const HYPERLIQUID_COLORS = {
  // Background colors
  bgPrimary: '#000000',      // Pure black for chart
  bgSecondary: '#0a0a0a',    // Deep dark gray for interface
  bgTertiary: '#1a1a1a',     // Slightly lighter for panels

  // Text colors
  textPrimary: '#ffffff',    // Pure white
  textSecondary: '#a0a0a0',  // Light gray

  // Accent colors (TEAL - signature Hyperliquid color)
  accent: '#00d4aa',         // Teal for buttons, active states
  accentHover: '#00c299',    // Slightly darker teal for hover

  // Candle colors
  upColor: '#00ff85',        // Bright green for bullish
  downColor: '#ff4d4d',      // Red for bearish

  // Border colors
  border: 'rgba(255, 255, 255, 0.1)',        // Subtle white border
  borderLight: 'rgba(255, 255, 255, 0.15)',  // Slightly more visible

  // Grid colors
  gridLine: 'rgba(26, 26, 26, 0.8)',         // Subtle gray grid

  // Status colors
  error: '#ff4d4d',          // Red for errors
  warning: '#ffa600',        // Orange for warnings
  success: '#00ff85',        // Green for success
} as const;

/**
 * Get interval in milliseconds
 */
export function getIntervalMillis(interval: string): number {
  return INTERVAL_MILLIS[interval] || 15 * 60 * 1000;
}

/**
 * Check if interval is valid
 */
export function isValidInterval(interval: string): boolean {
  return Object.keys(INTERVAL_MILLIS).includes(interval);
}

/**
 * Check if coin is valid (basic validation)
 */
export function isValidCoin(coin: string): boolean {
  return typeof coin === 'string' && coin.length > 0 && coin.length <= 10;
}
