export { withRetryOnError } from './harness/harness.js';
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