import { describe, expect, it } from 'vitest';
import { MaxTurnsExceededError, Result, withMaxTurns, type Result as ResultType } from './turn-runner.js';

describe('Result', () => {
  it('creates continue, successful, and error results', () => {
    const error = new Error('failed');

    expect(Result.continue()).toEqual({ Kind: 1 });
    expect(Result.ok('complete')).toEqual({ Kind: 0, value: 'complete' });
    expect(Result.error(error)).toEqual({ Kind: 2, error });
  });
});

describe('withMaxTurns', () => {
  it('passes 1-based turn numbers and returns the successful result', async () => {
    const turns: number[] = [];
    const runTurn = withMaxTurns(4, async (turn): Promise<ResultType<string>> => {
      turns.push(turn);
      return turn === 3 ? Result.ok('complete') : Result.continue();
    });

    await expect(runTurn()).resolves.toEqual(Result.ok('complete'));
    expect(turns).toEqual([1, 2, 3]);
  });

  it('throws the error from an error result', async () => {
    const error = new Error('turn failed');
    const runTurn = withMaxTurns(2, async (): Promise<ResultType<never>> => Result.error(error));

    await expect(runTurn()).rejects.toBe(error);
  });

  it('throws a typed error after the configured number of turns', async () => {
    const runTurn = withMaxTurns(2, async (): Promise<ResultType<never>> => Result.continue());

    await expect(runTurn()).rejects.toBeInstanceOf(MaxTurnsExceededError);
  });

  it('rejects invalid turn limits', () => {
    expect(() => withMaxTurns(0, async (): Promise<ResultType<never>> => Result.continue())).toThrow(RangeError);
    expect(() => withMaxTurns(1.5, async (): Promise<ResultType<never>> => Result.continue())).toThrow(RangeError);
  });
});