import { SpanStatusCode, trace, Tracer, metrics, Meter } from '@opentelemetry/api';
import { root_meter } from '../observability/otel.js';
import { log } from '../logger.js';

const MAX_RETRIES = 3;
const INITIAL_BACKOFF_MS = 250;
const BACKOFF_MULTIPLIER = 2;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function withRetryOnError<F extends (...args: any[]) => any>(fn: F, maxRetries: number = MAX_RETRIES, initialBackoffMs: number = INITIAL_BACKOFF_MS, backoffMultiplier: number = BACKOFF_MULTIPLIER) {
    return (...args: Parameters<F>): Promise<Awaited<ReturnType<F>>> => {
        const request = args[0];
        const chatRequest = typeof request === 'object' && request !== null && 'chatRequest' in request
            ? request.chatRequest
            : undefined;
        const model = typeof chatRequest === 'object' && chatRequest !== null && 'model' in chatRequest && typeof chatRequest.model === 'string'
            ? chatRequest.model
            : 'unknown';

        // Counters for stability monitoring: how often a call needs to be retried, and how
        // often it still fails after every retry has been exhausted (a give-up).
        const retryCounter = root_meter.createCounter("gen_ai.request.retries.count", {
            description: "Number of retry attempts made after a failed chat completion call",
        });
        const retryExhaustedCounter = root_meter.createCounter("gen_ai.request.retries_exhausted.count", {
            description: "Number of requests that still failed after exhausting all retries",
        });

        const attemptCall = async (attempt: number, backoffMs: number): Promise<Awaited<ReturnType<F>>> => {
            trace.getActiveSpan()?.setAttribute("retry.attempt", attempt);

            try {
                return await fn(...args);
            } catch (error) {
                const errorType = (error as Error)?.name ?? "unknown";
                if (attempt >= maxRetries) {
                    retryExhaustedCounter.add(1, { "gen_ai.request.model": model, "error.type": errorType });
                    log.error("Retry", `giving up after ${attempt + 1} attempts:`, error);
                    trace.getActiveSpan()?.setStatus({ code: SpanStatusCode.ERROR, message: (error as Error).message });
                    throw error;
                }
                retryCounter.add(1, { "gen_ai.request.model": model, "error.type": errorType, "retry.attempt": attempt });
                trace.getActiveSpan()?.addEvent("retry.error", { "error.message": (error as Error).message, "retry.attempt": attempt });
                log.warn("Retry", `attempt ${attempt + 1}/${maxRetries + 1} failed, retrying in ${backoffMs}ms...`, error);
                await sleep(backoffMs);
                return attemptCall(attempt + 1, backoffMs * backoffMultiplier);
            }
        };

        return attemptCall(0, initialBackoffMs);
    };
}
