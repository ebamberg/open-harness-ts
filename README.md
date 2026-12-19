# open-harness-ts

Reusable retry, execution-budget, and OpenTelemetry instrumentation for generative AI applications.
Currenty supporting openrouter sdk as this is a private project which I uses for experiments. Feel free to extend and contribute.

## Getting Started Coverage

The runnable getting-started example demonstrates:

- Deterministic calls, tracing, retries, and traced retry workflows
- OpenRouter chat completion requests
- Parameterized multi-turn workflows with typed outcomes and maximum-turn limits
- Operation-wide time budgets and composition with turn limits
- Grafana dashboards for LLM cost and tokens, performance bottlenecks, and retry stability

The Grafana dashboards are provisioned by the Docker Compose observability stack.

```sh
npm install open-harness-ts
```

Initialize telemetry once when the application starts, then wrap the OpenRouter SDK call:

```ts
import { OpenRouter } from '@openrouter/sdk';
import { initOpenTelemetry, Result, withMaxTurns, withRetryOnError, withTimeBudget, withTrace, withTraceRequest } from 'open-harness-ts';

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

## Getting Started Examples

The [`examples/getting-started`](examples/getting-started) folder contains runnable examples in [`src/main.ts`](examples/getting-started/src/main.ts). Trace and retry a simple function:

Run either example from the repository root:

```sh
npm run start --workspace open-harness-ts-getting-started-example
npm run start --workspace open-harness-ts-chatbot-example
```

```ts
async function echo(message: string): Promise<string> {
  return `You said: ${message}`;
}

const message = 'Hello, world!';
const retriedEcho = withRetryOnError(echo);
const response = await retriedEcho(message);

const tracedAndRetriedEcho = withTrace('combined echo and retry', retriedEcho);
const combinedResponse = await tracedAndRetriedEcho(message);
```

When `OPENROUTER_API_KEY` is set, the getting-started example also wraps the OpenRouter client's `chat.send` method:

```ts
const client = new OpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
const sendChatRequest = withTrace(
  'OpenRouter chat completion',
  withRetryOnError(withTraceRequest(client.chat.send.bind(client.chat))),
);

const response = await sendChatRequest({
  chatRequest: {
    model: 'your-model',
    messages: [{ role: 'user', content: 'Hello' }],
  },
});
```

The [`examples/chatbot`](examples/chatbot) folder demonstrates a complete chatbot using the same client wrapper pattern.

## Turn and Time Budgets

`withMaxTurns(maxTurns, runTurn)` runs a turn callback with 1-based turn numbers. Return `Result.continue()` to run another turn or `Result.ok(value)` to finish; returning `Result.error(error)` throws that error, and exhausting the limit throws `MaxTurnsExceededError`.

```ts
const runTask = withMaxTurns(3, async (turn, task: string) => {
  console.log(`Turn ${turn}: ${task}`);
  if (turn < 3) {
    return Result.continue();
  }

  return Result.ok(`Completed: ${task}`);
});

const result = await runTask('Prepare the report');
console.log(result);
```

`withTimeBudget(budgetMs, run)` applies one deadline to the entire wrapped async operation. The callback receives an `AbortSignal` and `remainingMs()` accessor. Pass the signal to each cancellable SDK request, for example `sendChatRequest(request, { signal })`. The wrapper rejects with `TimeBudgetExceededError` when the deadline expires; operations that ignore the signal cannot be forcibly stopped.

```ts
const runWithinBudget = withTimeBudget(1000, async ({ remainingMs }, task: string) => {
  console.log(`Starting with ${remainingMs()}ms: ${task}`);
  return `Completed: ${task}`;
});

const result = await runWithinBudget('Complete the task');
console.log(result);
```

To combine the wrappers, put `withTimeBudget` outside `withMaxTurns` for one shared deadline across all turns:

```ts
const runTaskWithLimit = withTimeBudget(5000, async ({ remainingMs }, task: string) =>
  withMaxTurns(3, async (turn) => {
    console.log(`Turn ${turn}, ${remainingMs()}ms remain: ${task}`);
    if (turn < 3) {
      return Result.continue();
    }

    return Result.ok(`Completed: ${task}`);
  })()
);

const result = await runTaskWithLimit('Prepare the report');
console.log(result);
```

If you reverse the nesting and put `withTimeBudget` inside the turn callback, each turn gets a new budget.