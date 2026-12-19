import { describe, expect, it } from 'vitest';
import { MaxTurnsExceededError, withMaxTurns, type TurnOutcome } from './turn-runner.js';

describe('withMaxTurns', () => {
  it('passes 1-based turn numbers and returns the completed value', async () => {
    const turns: number[] = [];
    const runTurn = withMaxTurns(4, async (turn): Promise<TurnOutcome<string>> => {
      turns.push(turn);
      return turn === 3 ? { done: true, value: 'complete' } : { done: false };
    });

    await expect(runTurn()).resolves.toBe('complete');
    expect(turns).toEqual([1, 2, 3]);
  });

  it('throws a typed error after the configured number of turns', async () => {
    const runTurn = withMaxTurns(2, async (): Promise<TurnOutcome<never>> => ({ done: false }));

    await expect(runTurn()).rejects.toBeInstanceOf(MaxTurnsExceededError);
  });

  it('rejects invalid turn limits', () => {
    expect(() => withMaxTurns(0, async (): Promise<TurnOutcome<never>> => ({ done: false }))).toThrow(RangeError);
    expect(() => withMaxTurns(1.5, async (): Promise<TurnOutcome<never>> => ({ done: false }))).toThrow(RangeError);
  });
});