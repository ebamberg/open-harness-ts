export type TurnOutcome<Result> =
    | { done: true; value: Result }
    | { done: false };

export class MaxTurnsExceededError extends Error {
    constructor(public readonly maxTurns: number) {
        super(`Maximum turns reached: ${maxTurns}`);
        this.name = 'MaxTurnsExceededError';
    }
}

export function withMaxTurns<Args extends unknown[], Result>(
    maxTurns: number,
    runTurn: (turn: number, ...args: Args) => Promise<TurnOutcome<Result>>,
): (...args: Args) => Promise<Result> {
    if (!Number.isInteger(maxTurns) || maxTurns < 1) {
        throw new RangeError('maxTurns must be a positive integer');
    }

    return async (...args) => {
        for (let turn = 1; turn <= maxTurns; turn += 1) {
            const outcome = await runTurn(turn, ...args);
            if (outcome.done) return outcome.value;
        }

        throw new MaxTurnsExceededError(maxTurns);
    };
}