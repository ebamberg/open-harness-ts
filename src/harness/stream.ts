export interface ReadableStreamObserver<T> {
    onChunk?: (chunk: T) => void;
    onComplete?: () => void;
    onError?: (error: unknown) => void;
    onCancel?: (reason: unknown) => void;
}

export function observeReadableStream<T>(
    stream: ReadableStream<T>,
    observer: ReadableStreamObserver<T>,
): ReadableStream<T> {
    const reader = stream.getReader();
    let finished = false;
    let wasCancelled = false;
    let cancelReason: unknown;

    const finish = (callback: () => void) => {
        if (!finished) {
            finished = true;
            callback();
        }
    };

    return new ReadableStream<T>({
        async pull(controller) {
            try {
                const { done, value } = await reader.read();
                if (done) {
                    if (wasCancelled) {
                        finish(() => observer.onCancel?.(cancelReason));
                    } else {
                        finish(() => observer.onComplete?.());
                    }
                    controller.close();
                    return;
                }

                observer.onChunk?.(value);
                controller.enqueue(value);
            } catch (error) {
                finish(() => observer.onError?.(error));
                controller.error(error);
            }
        },
        async cancel(reason) {
            wasCancelled = true;
            cancelReason = reason;
            try {
                await reader.cancel(reason);
            } finally {
                finish(() => observer.onCancel?.(reason));
            }
        },
    });
}

export function isReadableStream<T = unknown>(value: unknown): value is ReadableStream<T> {
    return typeof value === 'object' && value !== null && 'getReader' in value
        && typeof value.getReader === 'function';
}