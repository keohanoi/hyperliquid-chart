import { ChartError, ErrorType } from '@/types/chart';
import {
  sanitizeCoin,
  validateCoin,
  validateInterval,
  validateCandle,
  validateCandles,
  dedupeCandles,
} from '../validation';

describe('sanitizeCoin', () => {
  it('should convert coin to uppercase', () => {
    expect(sanitizeCoin('btc')).toBe('BTC');
    expect(sanitizeCoin('BtC')).toBe('BTC');
    expect(sanitizeCoin('BTC')).toBe('BTC');
  });

  it('should trim whitespace', () => {
    expect(sanitizeCoin('  BTC  ')).toBe('BTC');
    expect(sanitizeCoin(' btc ')).toBe('BTC');
  });

  it('should handle combined operations', () => {
    expect(sanitizeCoin('  btc  ')).toBe('BTC');
    expect(sanitizeCoin('  Eth  ')).toBe('ETH');
  });
});

describe('validateCoin', () => {
  it('should accept valid coin symbols', () => {
    expect(validateCoin('BTC')).toBe(true);
    expect(validateCoin('ETH')).toBe(true);
    expect(validateCoin('SOL')).toBe(true);
    expect(validateCoin('btc')).toBe(true);
    expect(validateCoin('  BTC  ')).toBe(true);
  });

  it('should reject non-string values', () => {
    expect(() => validateCoin(null as unknown as string)).toThrow(
      new ChartError('Coin must be a string', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCoin(undefined as unknown as string)).toThrow(
      new ChartError('Coin must be a string', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCoin(123 as unknown as string)).toThrow(
      new ChartError('Coin must be a string', ErrorType.INVALID_DATA, false)
    );
  });

  it('should reject empty strings', () => {
    expect(() => validateCoin('')).toThrow(
      new ChartError('Coin symbol must be between 1 and 10 characters', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCoin('   ')).toThrow(
      new ChartError('Coin symbol must be between 1 and 10 characters', ErrorType.INVALID_DATA, false)
    );
  });

  it('should reject strings that are too long', () => {
    expect(() => validateCoin('VERYLONGCOIN')).toThrow(
      new ChartError('Coin symbol must be between 1 and 10 characters', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCoin('ABCDEFGHIJK')).toThrow(
      new ChartError('Coin symbol must be between 1 and 10 characters', ErrorType.INVALID_DATA, false)
    );
  });

  it('should accept exactly 10 character coins', () => {
    expect(validateCoin('ABCDEFGHIJ')).toBe(true);
  });
});

describe('validateInterval', () => {
  const validIntervals = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '8h', '12h', '1d', '3d', '1w', '1M'];

  it('should accept all valid intervals', () => {
    validIntervals.forEach((interval) => {
      expect(validateInterval(interval)).toBe(true);
    });
  });

  it('should reject invalid intervals', () => {
    expect(() => validateInterval('10m')).toThrow(
      new ChartError("Invalid interval: 10m. Must be one of " + validIntervals.join(', '), ErrorType.INVALID_DATA, false)
    );
    expect(() => validateInterval('invalid')).toThrow(
      new ChartError("Invalid interval: invalid. Must be one of " + validIntervals.join(', '), ErrorType.INVALID_DATA, false)
    );
    expect(() => validateInterval('')).toThrow(
      new ChartError("Invalid interval: . Must be one of " + validIntervals.join(', '), ErrorType.INVALID_DATA, false)
    );
  });
});

describe('validateCandle', () => {
  const validCandle = {
    t: 1234567890000,
    T: 1234567899999,
    s: 'BTC',
    i: '15m',
    o: '50000.0',
    c: '50100.0',
    h: '50200.0',
    l: '49900.0',
    v: '123.45',
    n: '1000',
  };

  it('should accept valid candles with string prices', () => {
    expect(validateCandle(validCandle)).toBe(true);
  });

  it('should accept valid candles with number prices', () => {
    const candleWithNumbers = {
      ...validCandle,
      o: 50000.0,
      c: 50100.0,
      h: 50200.0,
      l: 49900.0,
    };
    expect(validateCandle(candleWithNumbers)).toBe(true);
  });

  it('should reject non-object candles', () => {
    expect(() => validateCandle(null)).toThrow(
      new ChartError('Candle must be an object', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle(undefined)).toThrow(
      new ChartError('Candle must be an object', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle('string' as unknown as never)).toThrow(
      new ChartError('Candle must be an object', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle(123 as unknown as never)).toThrow(
      new ChartError('Candle must be an object', ErrorType.INVALID_DATA, false)
    );
  });

  it('should reject candles missing required fields', () => {
    const requiredFields = ['t', 'T', 's', 'i', 'o', 'c', 'h', 'l', 'v', 'n'];

    requiredFields.forEach((field) => {
      const incompleteCandle = { ...validCandle };
      delete incompleteCandle[field as keyof typeof incompleteCandle];

      expect(() => validateCandle(incompleteCandle)).toThrow(
        new ChartError(`Candle missing required field: ${field}`, ErrorType.INVALID_DATA, false)
      );
    });
  });

  it('should reject invalid timestamp', () => {
    expect(() => validateCandle({ ...validCandle, t: -1 })).toThrow(
      new ChartError('Candle.t must be a positive number', ErrorType.INVALID_DATA, false)
    );
    // Note: 0 is actually valid for timestamp (Unix epoch)
    expect(() => validateCandle({ ...validCandle, t: 'invalid' as unknown as number })).toThrow(
      new ChartError('Candle.t must be a positive number', ErrorType.INVALID_DATA, false)
    );
  });

  it('should reject negative prices (string)', () => {
    expect(() => validateCandle({ ...validCandle, o: '-100' })).toThrow(
      new ChartError('Candle.o must be a positive number', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle({ ...validCandle, h: '-100' })).toThrow(
      new ChartError('Candle.h must be a positive number', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle({ ...validCandle, l: '-100' })).toThrow(
      new ChartError('Candle.l must be a positive number', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle({ ...validCandle, c: '-100' })).toThrow(
      new ChartError('Candle.c must be a positive number', ErrorType.INVALID_DATA, false)
    );
  });

  it('should reject negative prices (number)', () => {
    expect(() => validateCandle({ ...validCandle, o: -100 })).toThrow(
      new ChartError('Candle.o must be a positive number', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle({ ...validCandle, h: -100 })).toThrow(
      new ChartError('Candle.h must be a positive number', ErrorType.INVALID_DATA, false)
    );
  });

  it('should reject non-numeric strings', () => {
    expect(() => validateCandle({ ...validCandle, o: 'invalid' })).toThrow(
      new ChartError('Candle.o must be a positive number', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle({ ...validCandle, c: 'NaN' as unknown as string })).toThrow(
      new ChartError('Candle.c must be a positive number', ErrorType.INVALID_DATA, false)
    );
  });

  it('should reject invalid types for prices', () => {
    expect(() => validateCandle({ ...validCandle, o: null as unknown as string })).toThrow(
      new ChartError('Candle.o must be a number or numeric string', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandle({ ...validCandle, o: {} as unknown as string })).toThrow(
      new ChartError('Candle.o must be a number or numeric string', ErrorType.INVALID_DATA, false)
    );
  });

  it('should accept zero as valid price', () => {
    expect(validateCandle({ ...validCandle, o: '0' })).toBe(true);
    expect(validateCandle({ ...validCandle, o: 0 })).toBe(true);
  });

  it('should accept decimal prices', () => {
    expect(validateCandle({ ...validCandle, o: '50000.123456' })).toBe(true);
    expect(validateCandle({ ...validCandle, o: 50000.123456 })).toBe(true);
  });
});

describe('validateCandles', () => {
  const validCandles = [
    {
      t: 1234567890000,
      T: 1234567899999,
      s: 'BTC',
      i: '15m',
      o: '50000.0',
      c: '50100.0',
      h: '50200.0',
      l: '49900.0',
      v: '123.45',
      n: '1000',
    },
    {
      t: 1234567900000,
      T: 1234567909999,
      s: 'BTC',
      i: '15m',
      o: '50100.0',
      c: '50200.0',
      h: '50300.0',
      l: '50000.0',
      v: '200.0',
      n: '1500',
    },
  ];

  it('should accept valid array of candles', () => {
    expect(validateCandles(validCandles)).toBe(true);
  });

  it('should reject non-array input', () => {
    expect(() => validateCandles(null as unknown as never)).toThrow(
      new ChartError('Candles must be an array', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandles('string' as unknown as never)).toThrow(
      new ChartError('Candles must be an array', ErrorType.INVALID_DATA, false)
    );
    expect(() => validateCandles({} as unknown as never)).toThrow(
      new ChartError('Candles must be an array', ErrorType.INVALID_DATA, false)
    );
  });

  it('should reject empty array (retryable)', () => {
    expect(() => validateCandles([])).toThrow(
      new ChartError('Candles array is empty', ErrorType.INVALID_DATA, true)
    );
  });

  it('should validate all candles in array', () => {
    const invalidCandles = [...validCandles, { invalid: 'data' } as unknown as typeof validCandles[0]];

    expect(() => validateCandles(invalidCandles)).toThrow(
      new ChartError('Candle missing required field: t', ErrorType.INVALID_DATA, false)
    );
  });
});

describe('dedupeCandles', () => {
  it('should remove duplicate candles by time', () => {
    const candles = [
      { time: 1000 },
      { time: 2000 },
      { time: 1000 },
      { time: 3000 },
      { time: 2000 },
    ] as Array<{ time: number | string }>;

    const result = dedupeCandles(candles);

    expect(result).toHaveLength(3);
    expect(result.map((c) => c.time)).toEqual([1000, 2000, 3000]);
  });

  it('should preserve first occurrence of each time', () => {
    const candles = [
      { time: 1000, value: 'first' },
      { time: 1000, value: 'second' },
      { time: 1000, value: 'third' },
    ] as Array<{ time: number; value: string }>;

    const result = dedupeCandles(candles);

    expect(result).toHaveLength(1);
    expect(result[0].value).toBe('first');
  });

  it('should handle string times', () => {
    const candles = [
      { time: '1000' },
      { time: '2000' },
      { time: '1000' },
    ] as Array<{ time: string }>;

    const result = dedupeCandles(candles);

    expect(result).toHaveLength(2);
  });

  it('should handle empty array', () => {
    expect(dedupeCandles([])).toEqual([]);
  });

  it('should handle array with no duplicates', () => {
    const candles = [
      { time: 1000 },
      { time: 2000 },
      { time: 3000 },
    ] as Array<{ time: number }>;

    const result = dedupeCandles(candles);

    expect(result).toHaveLength(3);
    expect(result).toEqual(candles);
  });
});
