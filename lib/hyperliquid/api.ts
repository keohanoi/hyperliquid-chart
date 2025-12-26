/**
 * Server-side REST API client for Hyperliquid
 * This file should only be imported and used in Server Components or API routes
 */

import { CandleSnapshotRequest, CandleSnapshotResponse } from './types';
import { HYPERLIQUID_CONFIG } from './constants';
import { ChartCandleData } from '@/types/chart';
import {
  transformHyperliquidCandles,
  calculateTimeRange,
} from '@/lib/chart/transformers';
import { validateCoin, validateInterval, validateCandles } from '@/lib/utils/validation';
import { ChartError, ErrorType } from '@/types/chart';

/**
 * Fetch historical candles from Hyperliquid REST API
 * @param coin - Coin symbol (e.g., 'BTC', 'ETH')
 * @param interval - Chart interval (e.g., '15m', '1h', '1d')
 * @param startTime - Start time in milliseconds (optional, defaults to 5000 candles ago)
 * @param endTime - End time in milliseconds (optional, defaults to now)
 * @returns Array of TradingView compatible candle data
 */
export async function fetchHistoricalCandles(
  coin: string,
  interval: string,
  startTime?: number,
  endTime?: number
): Promise<ChartCandleData[]> {
  // Validate inputs
  validateCoin(coin);
  validateInterval(interval);

  // Calculate time range if not provided
  const timeRange = calculateTimeRange(interval, HYPERLIQUID_CONFIG.MAX_CANDLES);
  const fetchStartTime = startTime ?? timeRange.startTime;
  const fetchEndTime = endTime ?? timeRange.endTime;

  // Build request payload
  const payload: CandleSnapshotRequest = {
    type: 'candleSnapshot',
    req: {
      coin: coin.toUpperCase(),
      interval,
      startTime: fetchStartTime,
      endTime: fetchEndTime,
    },
  };

  try {
    const response = await fetch(
      HYPERLIQUID_CONFIG.REST_API_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      } as RequestInit & { next?: { revalidate?: number } }
    );

    // Set Next.js cache headers manually (alternative to next: option)
    // In production, you might use unstable_cache or route handlers

    if (!response.ok) {
      throw new ChartError(
        `HTTP ${response.status}: ${response.statusText}`,
        ErrorType.NETWORK_ERROR,
        response.status >= 500 // Retry on server errors
      );
    }

    const data: unknown = await response.json();

    // Validate response format
    if (!Array.isArray(data)) {
      throw new ChartError(
        'Invalid response format: expected array of candles',
        ErrorType.INVALID_DATA,
        false
      );
    }

    // Validate candle data
    validateCandles(data);

    // Transform to TradingView format
    const candles = transformHyperliquidCandles(data as CandleSnapshotResponse);

    return candles;
  } catch (error) {
    // Re-throw ChartError as-is
    if (error instanceof ChartError) {
      throw error;
    }

    // Wrap other errors
    throw new ChartError(
      `Failed to fetch historical candles: ${error instanceof Error ? error.message : 'Unknown error'}`,
      ErrorType.NETWORK_ERROR,
      true
    );
  }
}

/**
 * Fetch the latest N candles for a given coin and interval
 * @param coin - Coin symbol
 * @param interval - Chart interval
 * @param limit - Number of candles to fetch (max 5000)
 * @returns Array of TradingView compatible candle data
 */
export async function fetchLatestCandles(
  coin: string,
  interval: string,
  limit: number = 500
): Promise<ChartCandleData[]> {
  const clampedLimit = Math.min(Math.max(limit, 1), HYPERLIQUID_CONFIG.MAX_CANDLES);
  const timeRange = calculateTimeRange(interval, clampedLimit);

  return fetchHistoricalCandles(
    coin,
    interval,
    timeRange.startTime,
    timeRange.endTime
  );
}

/**
 * Fetch a single candle by timestamp
 * @param coin - Coin symbol
 * @param interval - Chart interval
 * @param timestamp - Timestamp in milliseconds
 * @returns Single candle or undefined if not found
 */
export async function fetchCandleByTimestamp(
  coin: string,
  interval: string,
  timestamp: number
): Promise<ChartCandleData | undefined> {
  const intervalMillis = intervalToMillis(interval);
  const startTime = timestamp - intervalMillis;
  const endTime = timestamp + intervalMillis;

  const candles = await fetchHistoricalCandles(coin, interval, startTime, endTime);

  // Find the candle that matches the timestamp
  const targetTime = Math.floor(timestamp / 1000);

  return candles.find((candle) => {
    // Handle Time type (number | string | BusinessDay)
    let candleTime: number;
    if (typeof candle.time === 'number') {
      candleTime = candle.time;
    } else if (typeof candle.time === 'string') {
      candleTime = parseInt(candle.time, 10);
    } else {
      // BusinessDay object - convert to timestamp
      const bd = candle.time as { year: number; month: number; day: number };
      candleTime = Date.UTC(bd.year, bd.month - 1, bd.day) / 1000;
    }
    return candleTime === targetTime;
  });
}

/**
 * Convert interval string to milliseconds
 */
function intervalToMillis(interval: string): number {
  const match = interval.match(/^(\d+)([mhd])$/);

  if (!match) {
    throw new ChartError(
      `Invalid interval format: ${interval}`,
      ErrorType.INVALID_DATA,
      false
    );
  }

  const value = parseInt(match[1], 10);
  const unit = match[2];

  const multipliers: Record<string, number> = {
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * multipliers[unit];
}

/**
 * Get available coin symbols from Hyperliquid
 * @returns Array of coin symbols
 */
export async function fetchAvailableCoins(): Promise<string[]> {
  try {
    const response = await fetch(
      HYPERLIQUID_CONFIG.REST_API_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'meta',
        }),
      } as RequestInit
    );

    if (!response.ok) {
      throw new ChartError(
        `Failed to fetch available coins: HTTP ${response.status}`,
        ErrorType.NETWORK_ERROR,
        true
      );
    }

    const data = await response.json();

    // Extract coin symbols from metadata
    // The response format varies, so we handle multiple possibilities
    if (Array.isArray(data)) {
      return data.map((item: unknown) => {
        if (typeof item === 'string') return item;
        if (typeof item === 'object' && item !== null) {
          const obj = item as Record<string, unknown>;
          return String(obj.name || obj.symbol || obj.coin || '');
        }
        return '';
      }).filter(Boolean);
    }

    return [];
  } catch (error) {
    if (error instanceof ChartError) {
      throw error;
    }

    throw new ChartError(
      `Failed to fetch available coins: ${error instanceof Error ? error.message : 'Unknown error'}`,
      ErrorType.NETWORK_ERROR,
      true
    );
  }
}

/**
 * Type guard to check if an error is a ChartError
 */
export function isChartError(error: unknown): error is ChartError {
  return error instanceof ChartError;
}
