import { describe, expect, it, vi } from 'vitest';
import { observeReadableStream } from './stream.js';

describe('observeReadableStream', () => {
  it('forwards chunks and reports completion after the stream is consumed', async () => {
    const observedChunks: number[] = [];
    const onComplete = vi.fn();
    const stream = new ReadableStream<number>({
      start(controller) {
        controller.enqueue(1);
        controller.enqueue(2);
        controller.close();
      },
    });
    const observed = observeReadableStream(stream, {
      onChunk: (chunk) => observedChunks.push(chunk),
      onComplete,
    });
    const receivedChunks: number[] = [];

    for await (const chunk of observed) {
      receivedChunks.push(chunk);
    }

    expect(receivedChunks).toEqual([1, 2]);
    expect(observedChunks).toEqual([1, 2]);
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it('forwards stream errors and reports them once', async () => {
    const error = new Error('stream failed');
    const onError = vi.fn();
    const stream = new ReadableStream<number>({
      start(controller) {
        controller.error(error);
      },
    });
    const observed = observeReadableStream(stream, { onError });

    await expect(async () => {
      for await (const _chunk of observed) {
        // Consume until the source errors.
      }
    }).rejects.toThrow('stream failed');
    expect(onError).toHaveBeenCalledOnce();
    expect(onError).toHaveBeenCalledWith(error);
  });

  it('reports cancellation without marking the stream complete', async () => {
    const onCancel = vi.fn();
    const onComplete = vi.fn();
    const stream = new ReadableStream<number>({
      start(controller) {
        controller.enqueue(1);
      },
    });
    const observed = observeReadableStream(stream, { onCancel, onComplete });
    const reader = observed.getReader();

    await expect(reader.read()).resolves.toEqual({ done: false, value: 1 });
    await reader.cancel('consumer stopped');

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledWith('consumer stopped');
    expect(onComplete).not.toHaveBeenCalled();
  });
});