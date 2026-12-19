import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ChatResult, ChatStreamChunk } from '@openrouter/sdk/models';
import { withRetryOnError } from '../harness/harness.js';
import { ChatCompletionRequest } from '../harness/types.js';
import { initOpenTelemetry, shutdownOpenTelemetry, withTrace, withTraceRequest } from './otel.js';

vi.mock('@opentelemetry/exporter-trace-otlp-grpc', () => ({
  OTLPTraceExporter: class {
    export(_spans: unknown[], callback: (result: { code: number }) => void) {
      callback({ code: 0 });
    }
    shutdown() {
      return Promise.resolve();
    }
  },
}));

vi.mock('@opentelemetry/exporter-metrics-otlp-grpc', () => ({
  OTLPMetricExporter: class {
    export(_metrics: unknown, callback: (result: { code: number }) => void) {
      callback({ code: 0 });
    }
    forceFlush() {
      return Promise.resolve();
    }
    shutdown() {
      return Promise.resolve();
    }
  },
}));

describe('chat completion wrappers', () => {
  beforeAll(() => {
    const processOn = process.on.bind(process);
    vi.spyOn(process, 'on').mockImplementation(((event: string | symbol, ...args: unknown[]) => {
      if (event === 'SIGTERM' || event === 'SIGINT') {
        return process;
      }
      return processOn(event as never, ...(args as never[]));
    }) as typeof process.on);

    initOpenTelemetry('wrapper-tests', '1.0.0');
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await shutdownOpenTelemetry();
  });

  it('passes through a completed non-streaming response', async () => {
    const response = {
      id: 'response-1',
      model: 'test-model',
      object: 'chat.completion',
      created: 1,
      systemFingerprint: null,
      choices: [{ index: 0, finishReason: 'stop', message: { role: 'assistant', content: 'hello' } }],
      usage: { promptTokens: 2, completionTokens: 1, totalTokens: 3, cost: 0.001 },
    } as ChatResult;
    const send = vi.fn(async (_request: ChatCompletionRequest) => response);
    const wrapped = withTrace('non-streaming test', withRetryOnError(withTraceRequest(send), 0));

    const result = await wrapped({
      chatRequest: { model: 'test-model', messages: [], stream: false },
    });

    expect(result).toBe(response);
    expect(send).toHaveBeenCalledOnce();
  });

  it('retries callbacks with arbitrary arguments', async () => {
    const format = vi.fn((message: string, count: number) => `${message}:${count}`);
    const wrapped = withRetryOnError(format, 0);

    await expect(wrapped('hello', 3)).resolves.toBe('hello:3');
    expect(format).toHaveBeenCalledWith('hello', 3);
  });

  it('forwards streamed chunks until completion', async () => {
    const chunk = {
      id: 'response-2',
      model: 'test-model',
      object: 'chat.completion.chunk',
      created: 2,
      choices: [{ index: 0, finishReason: null, delta: { content: 'hello' } }],
      usage: { promptTokens: 2, completionTokens: 1, totalTokens: 3, cost: 0.001 },
    } as ChatStreamChunk;
    const stream = new ReadableStream<ChatStreamChunk>({
      start(controller) {
        controller.enqueue(chunk);
        controller.close();
      },
    });
    const send = vi.fn(async (_request: ChatCompletionRequest) => stream);
    const wrapped = withTrace('streaming test', withRetryOnError(withTraceRequest(send), 0));

    const result = await wrapped({
      chatRequest: { model: 'test-model', messages: [], stream: true },
    });
    const received: ChatStreamChunk[] = [];
    for await (const receivedChunk of result as ReadableStream<ChatStreamChunk>) {
      received.push(receivedChunk);
    }

    expect(received).toEqual([chunk]);
    expect(send).toHaveBeenCalledOnce();
  });
});