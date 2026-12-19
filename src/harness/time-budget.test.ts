import { afterEach, describe, expect, it, vi } from 'vitest';
import { TimeBudgetExceededError, withTimeBudget } from './time-budget.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('withTimeBudget', () => {
  it('passes arguments and exposes the remaining time', async () => {
    const operation = withTimeBudget(1000, async ({ remainingMs }, value: number) => {
      expect(remainingMs()).toBeGreaterThan(0);
      return value * 2;
    });

    await expect(operation(21)).resolves.toBe(42);
  });

  it('aborts the operation and rejects when the budget expires', async () => {
    vi.useFakeTimers();
    let receivedSignal: AbortSignal | undefined;
    const operation = withTimeBudget(100, async ({ signal }) => {
      receivedSignal = signal;
      return new Promise<never>((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
    });
    const pending = operation();
    const rejection = expect(pending).rejects.toBeInstanceOf(TimeBudgetExceededError);

    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(100);

    await rejection;
    expect(receivedSignal?.aborted).toBe(true);
  });

  it('rejects invalid budgets', () => {
    expect(() => withTimeBudget(0, async () => undefined)).toThrow(RangeError);
    expect(() => withTimeBudget(Number.POSITIVE_INFINITY, async () => undefined)).toThrow(RangeError);
  });
});