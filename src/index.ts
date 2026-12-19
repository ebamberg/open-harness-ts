export { withRetryOnError } from './harness/harness.js';
export { MaxTurnsExceededError, withMaxTurns } from './harness/turn-runner.js';
export type { TurnOutcome } from './harness/turn-runner.js';
export { TimeBudgetExceededError, withTimeBudget } from './harness/time-budget.js';
export type { TimeBudgetContext } from './harness/time-budget.js';
export type { ChatCompletionFn, ChatCompletionRequest, NonStreamingChatCompletionRequest } from './harness/types.js';
export {
  initOpenTelemetry,
  root_meter,
  root_tracer,
  shutdownOpenTelemetry,
  withTrace,
  withTraceRequest,
} from './observability/otel.js';
export { log } from './logger.js';