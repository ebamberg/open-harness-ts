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

For streaming requests, iterate the returned stream normally:

```ts
const stream = await sendChatRequest({
  chatRequest: {
    model: 'your-model',
    messages: [{ role: 'user', content: 'Hello' }],
    stream: true,
  },
});

for await (const chunk of stream) {
  process.stdout.write(JSON.stringify(chunk));
}
```

Streaming telemetry follows consumption through completion, errors, or cancellation. Retries apply only before the stream is returned; the wrapper does not restart a stream after it has begun yielding chunks.

Call `shutdownOpenTelemetry()` during application shutdown when the process lifecycle is managed by the host. The chatbot in [`examples/chatbot`](examples/chatbot) demonstrates the library in a runnable application.