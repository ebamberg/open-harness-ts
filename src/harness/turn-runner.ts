

enum ResultKind {
    Ok,
    Continue,
    Error
}

export type Result<T> =
    | { Kind: ResultKind.Ok; value: T }
    | { Kind: ResultKind.Continue }
    | { Kind: ResultKind.Error; error: Error };

export const Result = {
    continue(): Result<never> {
        return { Kind: ResultKind.Continue };
    },
    ok<T>(value: T): Result<T> {
        return { Kind: ResultKind.Ok, value };
    },
    error(error: Error): Result<never> {
        return { Kind: ResultKind.Error, error };
    }
};

export class MaxTurnsExceededError extends Error {
    constructor(public readonly maxTurns: number) {
        super(`Maximum turns reached: ${maxTurns}`);
        this.name = 'MaxTurnsExceededError';
    }
}

export function withMaxTurns<Args extends unknown[], T>(
    maxTurns: number,
    runTurn: (turn: number, ...args: Args) => Promise<Result<T>>,
): (...args: Args) => Promise<Result<T>> {
    if (!Number.isInteger(maxTurns) || maxTurns < 1) {
        throw new RangeError('maxTurns must be a positive integer');
    }

    function assertNever(value: never): never {
        throw new Error(`Unexpected result: ${value}`); 
    }

    return async (...args) => {
        for (let turn = 1; turn <= maxTurns; turn += 1) {
            const result = await runTurn(turn, ...args);
            switch (result.Kind) {  
                case ResultKind.Ok: return result;
                case ResultKind.Error: throw result.error;
                case ResultKind.Continue: continue;
                default: assertNever(result);                
            }

        }

        throw new MaxTurnsExceededError(maxTurns);
    };
}