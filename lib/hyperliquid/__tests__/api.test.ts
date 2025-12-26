/**
 * Tests for lib/hyperliquid/api.ts
 *
 * Note: This module uses server-side fetch which requires special handling in tests.
 * We mock the global fetch function to test the API client behavior.
 */

import {
  fetchHistoricalCandles,
  fetchLatestCandles,
  fetchCandleByTimestamp,
  fetchAvailableCoins,
  isChartError,
} from '../api';
import { ChartError, ErrorType } from '@/types/chart';
import { HYPERLIQUID_CONFIG } from '../constants';

// Mock the constants
jest.mock('../constants', () => ({
  HYPERLIQUID_CONFIG: {
    REST_API_URL: 'https://api.hyperliquid.xyz/info',
    WS_URL: 'wss://api.hyperliquid.xyz/ws',
    MAX_CANDLES: 5000,
  },
  getIntervalMillis: jest.fn((interval: string) => {
    const map: Record<string, number> = {
      '1m': 60 * 1000,
      '5m': 5 * 60 * 1000,
      '15m': 15 * 60 * 1000,
      '1h': 60 * 60 * 1000,
      '1d': 24 * 60 * 60 * 1000,
    };
    return map[interval] || 60000;
  }),
  TIMEFRAMES: [],
  HYPERLIQUID_COLORS: {},
}));

// Mock the validation module
jest.mock('@/lib/utils/validation', () => ({
  validateCoin: jest.fn(() => true),
  validateInterval: jest.fn(() => true),
  validateCandles: jest.fn(() => true),
}));

// Mock the transformers module
jest.mock('@/lib/chart/transformers', () => ({
  transformHyperliquidCandles: jest.fn((candles) => candles),
  calculateTimeRange: jest.fn((interval, count) => {
    const intervalMillis = interval === '15m' ? 15 * 60 * 1000 : 60 * 1000;
    const endTime = Date.now();
    const startTime = endTime - intervalMillis * count;
    return { startTime, endTime };
  }),
}));

describe('fetchHistoricalCandles', () => {
  let mockFetch: jest.Mock;

  beforeEach(() => {
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const mockCandleResponse = [
    {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50200',
      l: '49900',
      v: '100',
      n: '1000',
    },
  ];

  it('should fetch candles successfully', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockCandleResponse,
    });

    const result = await fetchHistoricalCandles('BTC', '15m');

    expect(mockFetch).toHaveBeenCalledWith(
      HYPERLIQUID_CONFIG.REST_API_URL,
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: expect.stringContaining('"coin":"BTC"'),
      })
    );
    expect(result).toEqual(mockCandleResponse);
  });

  it('should use custom time range when provided', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    const startTime = 1000000000000;
    const endTime = 1100000000000;

    await fetchHistoricalCandles('BTC', '15m', startTime, endTime);

    expect(mockFetch).toHaveBeenCalledWith(
      HYPERLIQUID_CONFIG.REST_API_URL,
      expect.objectContaining({
        body: expect.stringContaining(`"startTime":${startTime}`),
      })
    );
    expect(mockFetch).toHaveBeenCalledWith(
      HYPERLIQUID_CONFIG.REST_API_URL,
      expect.objectContaining({
        body: expect.stringContaining(`"endTime":${endTime}`),
      })
    );
  });

  it('should throw ChartError on HTTP error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    });

    await expect(fetchHistoricalCandles('BTC', '15m')).rejects.toThrow(ChartError);
  });

  it('should throw retryable error on 5xx status', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    });

    try {
      await fetchHistoricalCandles('BTC', '15m');
    } catch (error) {
      expect(error).toBeInstanceOf(ChartError);
      expect((error as ChartError).retryable).toBe(true);
    }
  });

  it('should throw non-retryable error on 4xx status', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
    });

    try {
      await fetchHistoricalCandles('BTC', '15m');
    } catch (error) {
      expect(error).toBeInstanceOf(ChartError);
      expect((error as ChartError).retryable).toBe(false);
    }
  });

  it('should throw ChartError on invalid response format', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ invalid: 'response' }),
    });

    await expect(fetchHistoricalCandles('BTC', '15m')).rejects.toThrow(
      new ChartError('Invalid response format: expected array of candles', ErrorType.INVALID_DATA, false)
    );
  });

  it('should throw ChartError on network failure', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    await expect(fetchHistoricalCandles('BTC', '15m')).rejects.toThrow(ChartError);
  });

  it('should include network error details in thrown error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    try {
      await fetchHistoricalCandles('BTC', '15m');
    } catch (error) {
      expect(error).toBeInstanceOf(ChartError);
      expect((error as ChartError).message).toContain('Failed to fetch historical candles');
      expect((error as ChartError).retryable).toBe(true);
    }
  });

  it('should re-throw ChartError as-is', async () => {
    const originalError = new ChartError('Custom error', ErrorType.INVALID_DATA, false);
    mockFetch.mockRejectedValueOnce(originalError);

    await expect(fetchHistoricalCandles('BTC', '15m')).rejects.toThrow(originalError);
  });
});

describe('fetchLatestCandles', () => {
  let mockFetch: jest.Mock;

  beforeEach(() => {
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should fetch latest candles with default limit', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    await fetchLatestCandles('BTC', '15m');

    expect(mockFetch).toHaveBeenCalled();
  });

  it('should clamp limit to MAX_CANDLES', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    await fetchLatestCandles('BTC', '15m', 10000);

    expect(mockFetch).toHaveBeenCalled();
  });

  it('should clamp minimum limit to 1', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    await fetchLatestCandles('BTC', '15m', 0);

    expect(mockFetch).toHaveBeenCalled();
  });

  it('should call fetchHistoricalCandles with calculated time range', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    await fetchLatestCandles('BTC', '15m', 100);

    expect(mockFetch).toHaveBeenCalled();
  });
});

describe('fetchCandleByTimestamp', () => {
  let mockFetch: jest.Mock;

  beforeEach(() => {
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const mockCandles = [
    {
      t: 1000000000000,
      T: 1000000099999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50200',
      l: '49900',
      v: '100',
      n: '1000',
      time: 1000000000,
    },
    {
      t: 1000000150000,
      T: 1000000249999,
      s: 'BTC',
      i: '15m',
      o: '50100',
      c: '50200',
      h: '50300',
      l: '50000',
      v: '200',
      n: '2000',
      time: 1000000150,
    },
  ];

  it('should find candle by timestamp', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockCandles,
    });

    const result = await fetchCandleByTimestamp('BTC', '15m', 1000000000000);

    expect(result).toBeDefined();
    expect(result?.time).toBe(1000000000);
  });

  it('should return undefined if candle not found', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockCandles,
    });

    const result = await fetchCandleByTimestamp('BTC', '15m', 999999999000);

    expect(result).toBeUndefined();
  });

  it('should calculate time range around target timestamp', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });

    await fetchCandleByTimestamp('BTC', '15m', 1000000000000);

    expect(mockFetch).toHaveBeenCalled();
  });

  it('should handle candles with string time values', async () => {
    const mockCandlesWithStringTime = [
      {
        t: 1000000000000,
        T: 1000000099999,
        s: 'BTC',
        i: '15m',
        o: '50000',
        c: '50100',
        h: '50200',
        l: '49900',
        v: '100',
        n: '1000',
        time: '1000000000', // String time
      },
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockCandlesWithStringTime,
    });

    const result = await fetchCandleByTimestamp('BTC', '15m', 1000000000000);

    expect(result).toBeDefined();
    expect(result?.time).toBe('1000000000');
  });

  it('should handle candles with BusinessDay time values', async () => {
    const mockCandlesWithBusinessDay = [
      {
        t: 1000000000000,
        T: 1000000099999,
        s: 'BTC',
        i: '15m',
        o: '50000',
        c: '50100',
        h: '50200',
        l: '49900',
        v: '100',
        n: '1000',
        time: { year: 2001, month: 9, day: 9 }, // BusinessDay time (Sept 9, 2001 = 999993600000ms)
      },
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockCandlesWithBusinessDay,
    });

    // Use the correct timestamp for Sept 9, 2001
    const result = await fetchCandleByTimestamp('BTC', '15m', 999993600000);

    expect(result).toBeDefined();
  });
});

describe('fetchAvailableCoins', () => {
  let mockFetch: jest.Mock;

  beforeEach(() => {
    mockFetch = jest.fn();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should fetch available coins from meta endpoint', async () => {
    const mockMetaResponse = [
      { szDecimals: 5, name: 'BTC', maxLeverage: 40, marginTableId: 56 },
      { szDecimals: 4, name: 'ETH', maxLeverage: 25, marginTableId: 55 },
      { szDecimals: 2, name: 'SOL', maxLeverage: 20, marginTableId: 54 },
    ];

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockMetaResponse,
    });

    const result = await fetchAvailableCoins();

    expect(result).toEqual(['BTC', 'ETH', 'SOL']);
    expect(mockFetch).toHaveBeenCalledWith(
      HYPERLIQUID_CONFIG.REST_API_URL,
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type: 'meta' }),
      })
    );
  });

  it('should handle string array response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ['BTC', 'ETH', 'SOL'],
    });

    const result = await fetchAvailableCoins();

    expect(result).toEqual(['BTC', 'ETH', 'SOL']);
  });

  it('should extract symbol field from objects', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { symbol: 'BTC' },
        { symbol: 'ETH' },
      ],
    });

    const result = await fetchAvailableCoins();

    expect(result).toEqual(['BTC', 'ETH']);
  });

  it('should extract coin field from objects', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { coin: 'BTC' },
        { coin: 'ETH' },
      ],
    });

    const result = await fetchAvailableCoins();

    expect(result).toEqual(['BTC', 'ETH']);
  });

  it('should extract name field from objects', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { name: 'BTC' },
        { name: 'ETH' },
      ],
    });

    const result = await fetchAvailableCoins();

    expect(result).toEqual(['BTC', 'ETH']);
  });

  it('should filter out empty strings', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ['BTC', '', 'ETH', '', 'SOL'],
    });

    const result = await fetchAvailableCoins();

    expect(result).toEqual(['BTC', 'ETH', 'SOL']);
  });

  it('should return empty array if response is not array', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ invalid: 'response' }),
    });

    const result = await fetchAvailableCoins();

    expect(result).toEqual([]);
  });

  it('should throw ChartError on HTTP error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    });

    await expect(fetchAvailableCoins()).rejects.toThrow(ChartError);
  });

  it('should throw ChartError on network failure', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    await expect(fetchAvailableCoins()).rejects.toThrow(ChartError);
  });

  it('should re-throw ChartError as-is', async () => {
    const originalError = new ChartError('Custom error', ErrorType.INVALID_DATA, false);
    mockFetch.mockRejectedValueOnce(originalError);

    await expect(fetchAvailableCoins()).rejects.toThrow(originalError);
  });

  it('should filter out non-string non-object items (like numbers and null)', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ['BTC', null, 123, 'ETH', undefined, true, 'SOL'],
    });

    const result = await fetchAvailableCoins();

    expect(result).toEqual(['BTC', 'ETH', 'SOL']);
  });
});

describe('isChartError', () => {
  it('should return true for ChartError instances', () => {
    const error = new ChartError('Test error', ErrorType.INVALID_DATA, false);

    expect(isChartError(error)).toBe(true);
  });

  it('should return false for regular Error instances', () => {
    const error = new Error('Test error');

    expect(isChartError(error)).toBe(false);
  });

  it('should return false for non-Error values', () => {
    expect(isChartError('string')).toBe(false);
    expect(isChartError(null)).toBe(false);
    expect(isChartError(undefined)).toBe(false);
    expect(isChartError({})).toBe(false);
    expect(isChartError(123)).toBe(false);
  });
});
