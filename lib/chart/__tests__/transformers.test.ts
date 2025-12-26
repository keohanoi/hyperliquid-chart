import { Time } from 'lightweight-charts';
import {
  transformHyperliquidCandle,
  transformHyperliquidCandles,
  mergeCandleWithUpdate,
  isSameCandle,
  createCandleFromUpdate,
  sortCandlesByTime,
  filterCandlesByTimeRange,
  getLastCandle,
  calculateTimeRange,
} from '../transformers';
import { HyperliquidCandle } from '@/lib/hyperliquid/types';
import { ChartCandleData } from '@/types/chart';
import { getIntervalMillis } from '@/lib/hyperliquid/constants';

// Mock the constants module
jest.mock('@/lib/hyperliquid/constants', () => ({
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
  HYPERLIQUID_CONFIG: {
    REST_API_URL: 'https://api.hyperliquid.xyz/info',
    WS_URL: 'wss://api.hyperliquid.xyz/ws',
    MAX_CANDLES: 5000,
  },
  TIMEFRAMES: [],
  HYPERLIQUID_COLORS: {
    bgPrimary: '#131722',
    bgSecondary: '#1e222d',
    bgTertiary: '#2a2e39',
    textPrimary: '#d1d4dc',
    textSecondary: '#787b86',
    accent: '#2962ff',
    upColor: '#26a69a',
    downColor: '#ef5350',
    gridLine: 'rgba(42, 46, 57, 0.5)',
    borderLight: 'rgba(197, 203, 206, 0.3)',
  },
}));

describe('transformHyperliquidCandle', () => {
  const mockHyperliquidCandle: HyperliquidCandle = {
    t: 1234567890000,
    T: 1234567899999,
    s: 'BTC',
    i: '15m',
    o: '50000.5',
    c: '50100.25',
    h: '50200.0',
    l: '49900.0',
    v: '123.45',
    n: '1000',
  };

  it('should transform Hyperliquid candle to TradingView format', () => {
    const result = transformHyperliquidCandle(mockHyperliquidCandle);

    expect(result.time).toBe(1234567890 as Time);
    expect(result.open).toBe(50000.5);
    expect(result.close).toBe(50100.25);
    expect(result.high).toBe(50200.0);
    expect(result.low).toBe(49900.0);
  });

  it('should convert timestamp from milliseconds to seconds', () => {
    const result = transformHyperliquidCandle(mockHyperliquidCandle);

    expect(result.time).toBe(Math.floor(mockHyperliquidCandle.t / 1000));
  });

  it('should parse string prices to numbers', () => {
    const result = transformHyperliquidCandle(mockHyperliquidCandle);

    expect(typeof result.open).toBe('number');
    expect(typeof result.close).toBe('number');
    expect(typeof result.high).toBe('number');
    expect(typeof result.low).toBe('number');
  });

  it('should handle decimal precision correctly', () => {
    const result = transformHyperliquidCandle(mockHyperliquidCandle);

    expect(result.open).toBe(50000.5);
    expect(result.close).toBe(50100.25);
  });

  it('should handle zero values', () => {
    const zeroCandle: HyperliquidCandle = {
      ...mockHyperliquidCandle,
      o: '0',
      c: '0',
      h: '0',
      l: '0',
    };

    const result = transformHyperliquidCandle(zeroCandle);

    expect(result.open).toBe(0);
    expect(result.close).toBe(0);
    expect(result.high).toBe(0);
    expect(result.low).toBe(0);
  });

  it('should handle very large numbers', () => {
    const largeCandle: HyperliquidCandle = {
      ...mockHyperliquidCandle,
      o: '999999999.99',
      c: '1000000000.00',
    };

    const result = transformHyperliquidCandle(largeCandle);

    expect(result.open).toBe(999999999.99);
    expect(result.close).toBe(1000000000.00);
  });
});

describe('transformHyperliquidCandles', () => {
  const mockCandles: HyperliquidCandle[] = [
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
    },
    {
      t: 1000000100000,
      T: 1000000199999,
      s: 'BTC',
      i: '15m',
      o: '50100',
      c: '50200',
      h: '50300',
      l: '50000',
      v: '200',
      n: '2000',
    },
    {
      t: 1000000200000,
      T: 1000000299999,
      s: 'BTC',
      i: '15m',
      o: '50200',
      c: '50300',
      h: '50400',
      l: '50100',
      v: '300',
      n: '3000',
    },
  ];

  it('should transform array of candles', () => {
    const result = transformHyperliquidCandles(mockCandles);

    expect(result).toHaveLength(3);
    expect(result[0].time).toBe(1000000000 as Time);
    expect(result[1].time).toBe(1000000100 as Time);
    expect(result[2].time).toBe(1000000200 as Time);
  });

  it('should handle empty array', () => {
    const result = transformHyperliquidCandles([]);

    expect(result).toEqual([]);
  });

  it('should handle single candle array', () => {
    const result = transformHyperliquidCandles([mockCandles[0]]);

    expect(result).toHaveLength(1);
    expect(result[0].open).toBe(50000);
  });

  it('should preserve order of candles', () => {
    const result = transformHyperliquidCandles(mockCandles);

    expect(result[0].open).toBe(50000);
    expect(result[1].open).toBe(50100);
    expect(result[2].open).toBe(50200);
  });
});

describe('mergeCandleWithUpdate', () => {
  const existingCandle: ChartCandleData = {
    time: 1234567890 as Time,
    open: 50000,
    high: 50200,
    low: 49900,
    close: 50100,
  };

  it('should update close price', () => {
    const update: HyperliquidCandle = {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50150',
      h: '50200',
      l: '49900',
      v: '100',
      n: '1000',
    };

    const result = mergeCandleWithUpdate(existingCandle, update);

    expect(result.close).toBe(50150);
  });

  it('should update high if new high is higher', () => {
    const update: HyperliquidCandle = {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50300',
      l: '49900',
      v: '100',
      n: '1000',
    };

    const result = mergeCandleWithUpdate(existingCandle, update);

    expect(result.high).toBe(50300);
  });

  it('should not update high if new high is lower', () => {
    const update: HyperliquidCandle = {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50150',
      l: '49900',
      v: '100',
      n: '1000',
    };

    const result = mergeCandleWithUpdate(existingCandle, update);

    expect(result.high).toBe(50200);
  });

  it('should update low if new low is lower', () => {
    const update: HyperliquidCandle = {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50200',
      l: '49800',
      v: '100',
      n: '1000',
    };

    const result = mergeCandleWithUpdate(existingCandle, update);

    expect(result.low).toBe(49800);
  });

  it('should not update low if new low is higher', () => {
    const update: HyperliquidCandle = {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50200',
      l: '49950',
      v: '100',
      n: '1000',
    };

    const result = mergeCandleWithUpdate(existingCandle, update);

    expect(result.low).toBe(49900);
  });

  it('should preserve open price', () => {
    const update: HyperliquidCandle = {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50500',
      c: '50100',
      h: '50200',
      l: '49900',
      v: '100',
      n: '1000',
    };

    const result = mergeCandleWithUpdate(existingCandle, update);

    expect(result.open).toBe(50000);
  });

  it('should preserve time', () => {
    const update: HyperliquidCandle = {
      t: 9999999990000,
      T: 9999999999999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50200',
      l: '49900',
      v: '100',
      n: '1000',
    };

    const result = mergeCandleWithUpdate(existingCandle, update);

    expect(result.time).toBe(1234567890 as Time);
  });

  it('should parse string prices to numbers', () => {
    const update: HyperliquidCandle = {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000.50',
      c: '50100.75',
      h: '50200.25',
      l: '49850.15', // Lower than existing 49900
      v: '100.123',
      n: '1000',
    };

    const result = mergeCandleWithUpdate(existingCandle, update);

    expect(result.close).toBe(50100.75);
    expect(result.high).toBe(50200.25);
    expect(result.low).toBe(49850.15); // New low is lower
  });
});

describe('isSameCandle', () => {
  const existingCandle: ChartCandleData = {
    time: 1234567890 as Time,
    open: 50000,
    high: 50200,
    low: 49900,
    close: 50100,
  };

  it('should return true for same timestamp', () => {
    const update: HyperliquidCandle = {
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
    };

    expect(isSameCandle(existingCandle, update)).toBe(true);
  });

  it('should return false for different timestamp', () => {
    const update: HyperliquidCandle = {
      t: 1234567990000,
      T: 1234567999999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50200',
      l: '49900',
      v: '100',
      n: '1000',
    };

    expect(isSameCandle(existingCandle, update)).toBe(false);
  });

  it('should handle millisecond to second conversion', () => {
    const update: HyperliquidCandle = {
      t: 1234567895000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50200',
      l: '49900',
      v: '100',
      n: '1000',
    };

    // 1234567895000ms / 1000 = 1234567895s != 1234567890s
    expect(isSameCandle(existingCandle, update)).toBe(false);
  });

  it('should handle edge case of exact second boundary', () => {
    const update: HyperliquidCandle = {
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
    };

    expect(isSameCandle(existingCandle, update)).toBe(true);
  });
});

describe('createCandleFromUpdate', () => {
  it('should create new candle from update', () => {
    const update: HyperliquidCandle = {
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
    };

    const result = createCandleFromUpdate(update);

    expect(result.time).toBe(1234567890 as Time);
    expect(result.open).toBe(50000);
    expect(result.close).toBe(50100);
    expect(result.high).toBe(50200);
    expect(result.low).toBe(49900);
  });

  it('should parse string prices to numbers', () => {
    const update: HyperliquidCandle = {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000.5',
      c: '50100.25',
      h: '50200.75',
      l: '49900.10',
      v: '100.123',
      n: '1000',
    };

    const result = createCandleFromUpdate(update);

    expect(result.open).toBe(50000.5);
    expect(result.close).toBe(50100.25);
    expect(result.high).toBe(50200.75);
    expect(result.low).toBe(49900.10);
  });

  it('should convert timestamp from milliseconds to seconds', () => {
    const update: HyperliquidCandle = {
      t: 1234567895000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000',
      c: '50100',
      h: '50200',
      l: '49900',
      v: '100',
      n: '1000',
    };

    const result = createCandleFromUpdate(update);

    expect(result.time).toBe(1234567895 as Time);
  });
});

describe('sortCandlesByTime', () => {
  const candles: ChartCandleData[] = [
    { time: 3000 as Time, open: 3, high: 3, low: 3, close: 3 },
    { time: 1000 as Time, open: 1, high: 1, low: 1, close: 1 },
    { time: 2000 as Time, open: 2, high: 2, low: 2, close: 2 },
  ];

  it('should sort candles in ascending order by default', () => {
    const result = sortCandlesByTime(candles);

    expect(result[0].time).toBe(1000 as Time);
    expect(result[1].time).toBe(2000 as Time);
    expect(result[2].time).toBe(3000 as Time);
  });

  it('should sort candles in ascending order when specified', () => {
    const result = sortCandlesByTime(candles, 'asc');

    expect(result[0].time).toBe(1000 as Time);
    expect(result[1].time).toBe(2000 as Time);
    expect(result[2].time).toBe(3000 as Time);
  });

  it('should sort candles in descending order when specified', () => {
    const result = sortCandlesByTime(candles, 'desc');

    expect(result[0].time).toBe(3000 as Time);
    expect(result[1].time).toBe(2000 as Time);
    expect(result[2].time).toBe(1000 as Time);
  });

  it('should not mutate original array', () => {
    const originalOrder = candles.map((c) => c.time);
    sortCandlesByTime(candles);

    expect(candles.map((c) => c.time)).toEqual(originalOrder);
  });

  it('should handle empty array', () => {
    const result = sortCandlesByTime([]);

    expect(result).toEqual([]);
  });

  it('should handle single candle', () => {
    const single = [candles[0]];
    const result = sortCandlesByTime(single);

    expect(result).toEqual(single);
  });

  it('should handle string time values', () => {
    const stringTimeCandles = [
      { time: '3000' as Time, open: 3, high: 3, low: 3, close: 3 },
      { time: '1000' as Time, open: 1, high: 1, low: 1, close: 1 },
      { time: '2000' as Time, open: 2, high: 2, low: 2, close: 2 },
    ];

    const result = sortCandlesByTime(stringTimeCandles);

    expect(result[0].time).toBe('1000' as Time);
    expect(result[1].time).toBe('2000' as Time);
    expect(result[2].time).toBe('3000' as Time);
  });

  it('should handle BusinessDay time values', () => {
    const businessDayCandles = [
      { time: { year: 2025, month: 1, day: 3 } as Time, open: 3, high: 3, low: 3, close: 3 },
      { time: { year: 2025, month: 1, day: 1 } as Time, open: 1, high: 1, low: 1, close: 1 },
      { time: { year: 2025, month: 1, day: 2 } as Time, open: 2, high: 2, low: 2, close: 2 },
    ];

    const result = sortCandlesByTime(businessDayCandles);

    expect((result[0].time as any).day).toBe(1);
    expect((result[1].time as any).day).toBe(2);
    expect((result[2].time as any).day).toBe(3);
  });
});

describe('filterCandlesByTimeRange', () => {
  const candles: ChartCandleData[] = [
    { time: 1000 as Time, open: 1, high: 1, low: 1, close: 1 },
    { time: 2000 as Time, open: 2, high: 2, low: 2, close: 2 },
    { time: 3000 as Time, open: 3, high: 3, low: 3, close: 3 },
    { time: 4000 as Time, open: 4, high: 4, low: 4, close: 4 },
    { time: 5000 as Time, open: 5, high: 5, low: 5, close: 5 },
  ];

  it('should filter candles within time range (inclusive)', () => {
    const result = filterCandlesByTimeRange(candles, 2000, 4000);

    expect(result).toHaveLength(3);
    expect(result[0].time).toBe(2000 as Time);
    expect(result[1].time).toBe(3000 as Time);
    expect(result[2].time).toBe(4000 as Time);
  });

  it('should include candles at exact boundaries', () => {
    const result = filterCandlesByTimeRange(candles, 2000, 4000);

    expect(result.some((c) => c.time === 2000)).toBe(true);
    expect(result.some((c) => c.time === 4000)).toBe(true);
  });

  it('should return empty array if no candles in range', () => {
    const result = filterCandlesByTimeRange(candles, 10000, 20000);

    expect(result).toEqual([]);
  });

  it('should return all candles if range covers all', () => {
    const result = filterCandlesByTimeRange(candles, 0, 10000);

    expect(result).toHaveLength(5);
  });

  it('should not mutate original array', () => {
    const originalLength = candles.length;
    filterCandlesByTimeRange(candles, 2000, 4000);

    expect(candles).toHaveLength(originalLength);
  });

  it('should handle string time values', () => {
    const stringTimeCandles: ChartCandleData[] = [
      { time: '1000' as Time, open: 1, high: 1, low: 1, close: 1 },
      { time: '2000' as Time, open: 2, high: 2, low: 2, close: 2 },
      { time: '3000' as Time, open: 3, high: 3, low: 3, close: 3 },
    ];

    const result = filterCandlesByTimeRange(stringTimeCandles, 1500, 2500);

    expect(result).toHaveLength(1);
    expect(result[0].time).toBe('2000' as Time);
  });

  it('should handle BusinessDay time values', () => {
    const businessDayCandles: ChartCandleData[] = [
      { time: { year: 2025, month: 1, day: 1 } as Time, open: 1, high: 1, low: 1, close: 1 },
      { time: { year: 2025, month: 1, day: 2 } as Time, open: 2, high: 2, low: 2, close: 2 },
      { time: { year: 2025, month: 1, day: 3 } as Time, open: 3, high: 3, low: 3, close: 3 },
    ];

    // Convert BusinessDay to timestamp for comparison
    const startTimestamp = Date.UTC(2025, 0, 1) / 1000; // Jan 1, 2025
    const endTimestamp = Date.UTC(2025, 0, 2) / 1000; // Jan 2, 2025

    const result = filterCandlesByTimeRange(businessDayCandles, startTimestamp, endTimestamp);

    expect(result).toHaveLength(2);
  });
});

describe('getLastCandle', () => {
  const candles: ChartCandleData[] = [
    { time: 1000 as Time, open: 1, high: 1, low: 1, close: 1 },
    { time: 2000 as Time, open: 2, high: 2, low: 2, close: 2 },
    { time: 3000 as Time, open: 3, high: 3, low: 3, close: 3 },
  ];

  it('should return the last candle', () => {
    const result = getLastCandle(candles);

    expect(result).toEqual(candles[2]);
    expect(result?.time).toBe(3000 as Time);
  });

  it('should return undefined for empty array', () => {
    const result = getLastCandle([]);

    expect(result).toBeUndefined();
  });

  it('should return the only candle for single candle array', () => {
    const singleCandle = [candles[0]];
    const result = getLastCandle(singleCandle);

    expect(result).toEqual(candles[0]);
  });
});

describe('calculateTimeRange', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2025-01-01T09:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should calculate time range for default count', () => {
    const result = calculateTimeRange('15m');

    // Use Date.now() which returns our mocked time
    expect(result.endTime).toBe(Date.now());
    expect(result.startTime).toBe(result.endTime - 15 * 60 * 1000 * 5000);
  });

  it('should calculate time range for custom count', () => {
    const result = calculateTimeRange('15m', 100);

    expect(result.endTime).toBe(Date.now());
    expect(result.startTime).toBe(result.endTime - 15 * 60 * 1000 * 100);
  });

  it('should calculate different ranges for different intervals', () => {
    const range1m = calculateTimeRange('1m', 60);
    const range1h = calculateTimeRange('1h', 24);
    const range1d = calculateTimeRange('1d', 7);

    expect(range1m.startTime).toBe(range1m.endTime - 60 * 1000 * 60);
    expect(range1h.startTime).toBe(range1h.endTime - 60 * 60 * 1000 * 24);
    expect(range1d.startTime).toBe(range1d.endTime - 24 * 60 * 60 * 1000 * 7);
  });

  it('should use current time as endTime', () => {
    const result = calculateTimeRange('15m');

    expect(result.endTime).toBe(Date.now());
  });
});
