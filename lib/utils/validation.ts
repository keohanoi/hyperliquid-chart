import { ChartError, ErrorType } from '@/types/chart';

/**
 * Validate and sanitize coin symbol
 */
export function sanitizeCoin(coin: string): string {
  return coin.toUpperCase().trim();
}

/**
 * Validate coin symbol
 */
export function validateCoin(coin: string): coin is string {
  if (typeof coin !== 'string') {
    throw new ChartError('Coin must be a string', ErrorType.INVALID_DATA, false);
  }

  const sanitized = sanitizeCoin(coin);

  if (sanitized.length === 0 || sanitized.length > 10) {
    throw new ChartError(
      'Coin symbol must be between 1 and 10 characters',
      ErrorType.INVALID_DATA,
      false
    );
  }

  return true;
}

/**
 * Validate interval
 */
export function validateInterval(interval: string): boolean {
  const validIntervals = [
    '1m',
    '3m',
    '5m',
    '15m',
    '30m',
    '1h',
    '2h',
    '4h',
    '8h',
    '12h',
    '1d',
    '3d',
    '1w',
    '1M',
  ];

  if (!validIntervals.includes(interval)) {
    throw new ChartError(
      `Invalid interval: ${interval}. Must be one of ${validIntervals.join(', ')}`,
      ErrorType.INVALID_DATA,
      false
    );
  }

  return true;
}

/**
 * Validate candle data from API
 * Note: Hyperliquid returns price/volume values as strings (e.g., "87364.0")
 */
export function validateCandle(candle: unknown): boolean {
  if (!candle || typeof candle !== 'object') {
    throw new ChartError('Candle must be an object', ErrorType.INVALID_DATA, false);
  }

  const c = candle as Record<string, unknown>;

  // Check required fields
  const requiredFields = ['t', 'T', 's', 'i', 'o', 'c', 'h', 'l', 'v', 'n'];

  for (const field of requiredFields) {
    if (!(field in c)) {
      throw new ChartError(
        `Candle missing required field: ${field}`,
        ErrorType.INVALID_DATA,
        false
      );
    }
  }

  // Validate types
  if (typeof c.t !== 'number' || c.t < 0) {
    throw new ChartError('Candle.t must be a positive number', ErrorType.INVALID_DATA, false);
  }

  // Helper function to validate and parse numeric string values
  const parsePositiveNumber = (value: unknown, fieldName: string): number => {
    if (typeof value === 'number') {
      if (value < 0) {
        throw new ChartError(
          `Candle.${fieldName} must be a positive number`,
          ErrorType.INVALID_DATA,
          false
        );
      }
      return value;
    }
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      if (isNaN(parsed) || parsed < 0) {
        throw new ChartError(
          `Candle.${fieldName} must be a positive number`,
          ErrorType.INVALID_DATA,
          false
        );
      }
      return parsed;
    }
    throw new ChartError(
      `Candle.${fieldName} must be a number or numeric string`,
      ErrorType.INVALID_DATA,
      false
    );
  };

  // Validate price fields (can be strings or numbers)
  parsePositiveNumber(c.o, 'o');
  parsePositiveNumber(c.c, 'c');
  parsePositiveNumber(c.h, 'h');
  parsePositiveNumber(c.l, 'l');

  return true;
}

/**
 * Validate array of candles
 */
export function validateCandles(candles: unknown[]): boolean {
  if (!Array.isArray(candles)) {
    throw new ChartError('Candles must be an array', ErrorType.INVALID_DATA, false);
  }

  if (candles.length === 0) {
    throw new ChartError('Candles array is empty', ErrorType.INVALID_DATA, true);
  }

  for (let i = 0; i < candles.length; i++) {
    validateCandle(candles[i]);
  }

  return true;
}

/**
 * Dedupe candles by timestamp
 */
export function dedupeCandles<T extends { time: number | string }>(
  candles: T[]
): T[] {
  const seen = new Set<string | number>();
  const result: T[] = [];

  for (const candle of candles) {
    const key = candle.time;

    if (!seen.has(key)) {
      seen.add(key);
      result.push(candle);
    }
  }

  return result;
}
