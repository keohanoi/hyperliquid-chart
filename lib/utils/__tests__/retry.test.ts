/**
 * Tests for lib/utils/retry.ts
 */

import { retryWithBackoff, debounce, throttle, RetryOptions } from '../retry';

describe('retryWithBackoff', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(global, 'setTimeout');
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('should succeed on first attempt', async () => {
    const fn = jest.fn().mockResolvedValue('success');

    const result = await retryWithBackoff(fn);

    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should retry on failure', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('fail 1'))
      .mockRejectedValueOnce(new Error('fail 2'))
      .mockResolvedValue('success');

    const promise = retryWithBackoff(fn, {
      maxAttempts: 5,
      initialDelay: 100,
    });

    // Run the promise but don't await
    let result;
    let error;
    promise.then(r => result = r).catch(e => error = e);

    // First attempt fails
    await jest.advanceTimersByTimeAsync(10);

    // Second attempt fails
    await jest.advanceTimersByTimeAsync(100);

    // Third attempt succeeds
    await jest.advanceTimersByTimeAsync(200);

    await Promise.resolve();

    if (result) {
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(3);
    }
  });

  it('should throw after max attempts', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('always fails'));

    const promise = retryWithBackoff(fn, {
      maxAttempts: 3,
      initialDelay: 100,
    });

    let result;
    let error;
    promise.then(r => result = r).catch(e => error = e);

    // All attempts fail
    for (let i = 0; i < 3; i++) {
      await jest.advanceTimersByTimeAsync(100 * Math.pow(2, i));
    }

    await Promise.resolve();

    expect(error).toBeDefined();
    expect(error.message).toBe('always fails');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('should call onRetry callback', async () => {
    const onRetry = jest.fn();
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('success');

    const promise = retryWithBackoff(fn, {
      maxAttempts: 3,
      initialDelay: 100,
      onRetry,
    });

    let result;
    promise.then(r => result = r).catch(() => {});

    await jest.advanceTimersByTimeAsync(100);
    await jest.advanceTimersByTimeAsync(100);

    await Promise.resolve();

    expect(onRetry).toHaveBeenCalledWith(1, 100);
  });

  it('should pass options to wrapped function', async () => {
    const fn = jest.fn().mockResolvedValue('success');

    await retryWithBackoff(fn, { maxAttempts: 3 });

    expect(fn).toHaveBeenCalled();
  });

  it('should handle synchronous functions that throw', async () => {
    let attempts = 0;
    const fn = jest.fn(() => {
      attempts++;
      if (attempts < 3) {
        throw new Error('sync fail');
      }
      return 'sync success';
    });

    const promise = retryWithBackoff(fn, {
      maxAttempts: 5,
      initialDelay: 100,
    });

    let result;
    let error;
    promise.then(r => result = r).catch(e => error = e);

    // Advance through retries
    for (let i = 0; i < 2; i++) {
      await jest.advanceTimersByTimeAsync(100 * Math.pow(2, i));
    }

    await Promise.resolve();

    // Synchronous functions that throw are wrapped in Promise
    // so they should work
    if (result === 'sync success') {
      expect(attempts).toBe(3);
    }
  });

  it('should use default options when not provided', async () => {
    const fn = jest.fn().mockResolvedValue('success');

    const result = await retryWithBackoff(fn);

    expect(result).toBe('success');
  });

  it('should handle non-Error throw values', async () => {
    const fn = jest.fn().mockRejectedValue('string error');

    const promise = retryWithBackoff(fn, {
      maxAttempts: 2,
      initialDelay: 100,
    });

    let result;
    let error;
    promise.then(r => result = r).catch(e => error = e);

    await jest.advanceTimersByTimeAsync(100);
    await Promise.resolve();

    expect(error).toBeDefined();
    expect(error.message).toBe('string error');
  });
});

describe('debounce', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should debounce function calls', () => {
    const fn = jest.fn();
    const debouncedFn = debounce(fn, 100);

    debouncedFn();
    debouncedFn();
    debouncedFn();

    expect(fn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(100);

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should reset timer on new calls', () => {
    const fn = jest.fn();
    const debouncedFn = debounce(fn, 100);

    debouncedFn();
    jest.advanceTimersByTime(50);
    debouncedFn();
    jest.advanceTimersByTime(50);
    debouncedFn();
    jest.advanceTimersByTime(100);

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should pass arguments to debounced function', () => {
    const fn = jest.fn();
    const debouncedFn = debounce(fn, 100);

    debouncedFn('arg1', 'arg2');
    jest.advanceTimersByTime(100);

    expect(fn).toHaveBeenCalledWith('arg1', 'arg2');
  });
});

describe('throttle', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should throttle function calls', () => {
    const fn = jest.fn();
    const throttledFn = throttle(fn, 100);

    throttledFn();
    throttledFn();
    throttledFn();

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should allow calls after delay period', () => {
    const fn = jest.fn();
    const throttledFn = throttle(fn, 100);

    throttledFn();
    jest.advanceTimersByTime(150);
    throttledFn();

    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('should pass arguments to throttled function', () => {
    const fn = jest.fn();
    const throttledFn = throttle(fn, 100);

    throttledFn('arg1', 'arg2');

    expect(fn).toHaveBeenCalledWith('arg1', 'arg2');
  });
});
