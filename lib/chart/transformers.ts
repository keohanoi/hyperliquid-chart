import { HyperliquidCandle } from '@/lib/hyperliquid/types';
import { ChartCandleData } from '@/types/chart';
import { getIntervalMillis } from '@/lib/hyperliquid/constants';
import { Time } from 'lightweight-charts';

/**
 * Transform a single Hyperliquid candle to TradingView format
 * Note: Hyperliquid returns prices as strings (e.g., "87364.0"), we parse them to numbers
 * @param candle - Raw candle from Hyperliquid API
 * @returns TradingView compatible candle data
 */
export function transformHyperliquidCandle(
  candle: HyperliquidCandle
): ChartCandleData {
  return {
    time: Math.floor(candle.t / 1000) as Time,
    open: parseFloat(candle.o),
    high: parseFloat(candle.h),
    low: parseFloat(candle.l),
    close: parseFloat(candle.c),
  };
}

/**
 * Transform an array of Hyperliquid candles to TradingView format
 * @param candles - Array of raw candles from Hyperliquid API
 * @returns Array of TradingView compatible candle data
 */
export function transformHyperliquidCandles(
  candles: HyperliquidCandle[]
): ChartCandleData[] {
  return candles.map(transformHyperliquidCandle);
}

/**
 * Merge a real-time candle update into an existing candle
 * This prevents flicker by updating the last candle in place
 * @param existingCandle - The current candle on the chart
 * @param update - The new candle data from WebSocket (prices are strings)
 * @returns Merged candle with updated high/low/close
 */
export function mergeCandleWithUpdate(
  existingCandle: ChartCandleData,
  update: HyperliquidCandle
): ChartCandleData {
  const updateHigh = parseFloat(update.h);
  const updateLow = parseFloat(update.l);
  const updateClose = parseFloat(update.c);

  return {
    time: existingCandle.time,
    open: existingCandle.open, // Open never changes
    high: Math.max(existingCandle.high, updateHigh), // Update high if new high
    low: Math.min(existingCandle.low, updateLow), // Update low if new low
    close: updateClose, // Update to latest close
  };
}

/**
 * Check if a candle update is for the same timestamp as the existing candle
 * @param existingCandle - The current candle
 * @param update - The new candle data
 * @returns True if the update is for the same candle
 */
export function isSameCandle(
  existingCandle: ChartCandleData,
  update: HyperliquidCandle
): boolean {
  const updateTime = Math.floor(update.t / 1000);
  return existingCandle.time === updateTime;
}

/**
 * Create a new candle from WebSocket data
 * @param update - The new candle data from WebSocket (prices are strings)
 * @returns New TradingView compatible candle
 */
export function createCandleFromUpdate(update: HyperliquidCandle): ChartCandleData {
  return {
    time: Math.floor(update.t / 1000) as Time,
    open: parseFloat(update.o),
    high: parseFloat(update.h),
    low: parseFloat(update.l),
    close: parseFloat(update.c),
  };
}

/**
 * Sort candles by time
 * @param candles - Array of candles to sort
 * @param order - 'asc' or 'desc'
 * @returns Sorted array of candles
 */
export function sortCandlesByTime(
  candles: ChartCandleData[],
  order: 'asc' | 'desc' = 'asc'
): ChartCandleData[] {
  return [...candles].sort((a, b) => {
    // Handle Time type (number | string | BusinessDay)
    const timeA = typeof a.time === 'number'
      ? a.time
      : typeof a.time === 'string'
        ? parseInt(a.time, 10)
        : Date.UTC((a.time as any).year, (a.time as any).month - 1, (a.time as any).day) / 1000;
    const timeB = typeof b.time === 'number'
      ? b.time
      : typeof b.time === 'string'
        ? parseInt(b.time, 10)
        : Date.UTC((b.time as any).year, (b.time as any).month - 1, (b.time as any).day) / 1000;
    return order === 'asc' ? timeA - timeB : timeB - timeA;
  });
}

/**
 * Filter candles within a time range
 * @param candles - Array of candles to filter
 * @param startTime - Start time in seconds
 * @param endTime - End time in seconds
 * @returns Filtered array of candles
 */
export function filterCandlesByTimeRange(
  candles: ChartCandleData[],
  startTime: number,
  endTime: number
): ChartCandleData[] {
  return candles.filter((candle) => {
    // Handle Time type (number | string | BusinessDay)
    const time = typeof candle.time === 'number'
      ? candle.time
      : typeof candle.time === 'string'
        ? parseInt(candle.time, 10)
        : Date.UTC((candle.time as any).year, (candle.time as any).month - 1, (candle.time as any).day) / 1000;
    return time >= startTime && time <= endTime;
  });
}

/**
 * Get the last candle from an array
 * @param candles - Array of candles
 * @returns The last candle or undefined
 */
export function getLastCandle(
  candles: ChartCandleData[]
): ChartCandleData | undefined {
  return candles[candles.length - 1];
}

/**
 * Calculate time range for fetching historical candles
 * @param interval - Chart interval
 * @param count - Number of candles to fetch
 * @returns Object with startTime and endTime in milliseconds
 */
export function calculateTimeRange(
  interval: string,
  count: number = 5000
): { startTime: number; endTime: number } {
  const endTime = Date.now();
  const intervalMillis = getIntervalMillis(interval);
  const startTime = endTime - (intervalMillis * count);

  return { startTime, endTime };
}
