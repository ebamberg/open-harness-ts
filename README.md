# open-harness-ts

Reusable retry and OpenTelemetry instrumentation for generative AI applications.

```sh
npm install open-harness-ts
```

Initialize telemetry once when the application starts, then wrap the OpenRouter SDK call:

```ts
import { OpenRouter } from '@openrouter/sdk';
import { initOpenTelemetry, withRetryOnError, withTrace, withTraceRequest } from 'open-harness-ts';

initOpenTelemetry('my-service', '1.0.0');

const client = new OpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
const sendChatRequest = withTrace(
  'chat completion',
  withRetryOnError(withTraceRequest(client.chat.send.bind(client.chat))),
);
```

Call `shutdownOpenTelemetry()` during application shutdown when the process lifecycle is managed by the host. The chatbot in [`examples/chatbot`](examples/chatbot) demonstrates the library in a runnable application.