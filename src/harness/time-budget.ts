export interface TimeBudgetContext {
    signal: AbortSignal;
    remainingMs: () => number;
}

export class TimeBudgetExceededError extends Error {
    constructor(public readonly budgetMs: number) {
        super(`Time budget exceeded after ${budgetMs}ms`);
        this.name = 'TimeBudgetExceededError';
    }
}

export function withTimeBudget<Args extends unknown[], Result>(
    budgetMs: number,
    fn: (context: TimeBudgetContext, ...args: Args) => Promise<Result>,
): (...args: Args) => Promise<Result> {
    if (!Number.isFinite(budgetMs) || budgetMs <= 0 || budgetMs > 2_147_483_647) {
        throw new RangeError('budgetMs must be greater than 0 and no more than 2147483647');
    }

    return async (...args) => {
        const controller = new AbortController();
        const deadline = performance.now() + budgetMs;
        const timeoutError = new TimeBudgetExceededError(budgetMs);
        let rejectOnAbort!: (reason: unknown) => void;
        const aborted = new Promise<never>((_, reject) => {
            rejectOnAbort = reject;
        });
        const handleAbort = () => rejectOnAbort(controller.signal.reason ?? timeoutError);
        const timeout = setTimeout(() => controller.abort(timeoutError), budgetMs);
        controller.signal.addEventListener('abort', handleAbort, { once: true });

        try {
            return await Promise.race([
                Promise.resolve().then(() => fn({
                    signal: controller.signal,
                    remainingMs: () => Math.max(0, deadline - performance.now()),
                }, ...args)),
                aborted,
            ]);
        } finally {
            clearTimeout(timeout);
            controller.signal.removeEventListener('abort', handleAbort);
        }
    };
}