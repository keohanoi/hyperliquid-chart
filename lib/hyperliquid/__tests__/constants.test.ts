/**
 * Tests for lib/hyperliquid/constants.ts utility functions
 */

import { getIntervalMillis, isValidInterval, isValidCoin } from '../constants';

describe('getIntervalMillis', () => {
  it('should return milliseconds for 1m', () => {
    expect(getIntervalMillis('1m')).toBe(60 * 1000);
  });

  it('should return milliseconds for 5m', () => {
    expect(getIntervalMillis('5m')).toBe(5 * 60 * 1000);
  });

  it('should return milliseconds for 15m', () => {
    expect(getIntervalMillis('15m')).toBe(15 * 60 * 1000);
  });

  it('should return milliseconds for 1h', () => {
    expect(getIntervalMillis('1h')).toBe(60 * 60 * 1000);
  });

  it('should return milliseconds for 4h', () => {
    expect(getIntervalMillis('4h')).toBe(4 * 60 * 60 * 1000);
  });

  it('should return milliseconds for 1d', () => {
    expect(getIntervalMillis('1d')).toBe(24 * 60 * 60 * 1000);
  });

  it('should return default 15m for unknown interval', () => {
    expect(getIntervalMillis('unknown')).toBe(15 * 60 * 1000);
  });
});

describe('isValidInterval', () => {
  it('should return true for valid intervals in INTERVAL_MILLIS', () => {
    expect(isValidInterval('1m')).toBe(true);
    expect(isValidInterval('3m')).toBe(true);
    expect(isValidInterval('5m')).toBe(true);
    expect(isValidInterval('15m')).toBe(true);
    expect(isValidInterval('30m')).toBe(true);
    expect(isValidInterval('1h')).toBe(true);
    expect(isValidInterval('2h')).toBe(true);
    expect(isValidInterval('4h')).toBe(true);
    expect(isValidInterval('1d')).toBe(true);
    expect(isValidInterval('3d')).toBe(true);
    expect(isValidInterval('1w')).toBe(true);
    expect(isValidInterval('1M')).toBe(true);
  });

  it('should return false for invalid intervals', () => {
    expect(isValidInterval('2m')).toBe(false);
    expect(isValidInterval('10m')).toBe(false);
    expect(isValidInterval('invalid')).toBe(false);
    expect(isValidInterval('')).toBe(false);
  });
});

describe('isValidCoin', () => {
  it('should return true for valid coin symbols', () => {
    expect(isValidCoin('BTC')).toBe(true);
    expect(isValidCoin('ETH')).toBe(true);
    expect(isValidCoin('SOL')).toBe(true);
    expect(isValidCoin('a')).toBe(true); // Single character
    expect(isValidCoin('1234567890')).toBe(true); // Exactly 10 chars
  });

  it('should return false for invalid coin symbols', () => {
    expect(isValidCoin('')).toBe(false); // Empty string
    expect(isValidCoin('12345678901')).toBe(false); // More than 10 chars
    expect(isValidCoin('A'.repeat(20))).toBe(false); // Way too long
  });

  it('should return false for non-string values', () => {
    expect(isValidCoin(null as any)).toBe(false);
    expect(isValidCoin(undefined as any)).toBe(false);
    expect(isValidCoin(123 as any)).toBe(false);
    expect(isValidCoin({} as any)).toBe(false);
  });
});
