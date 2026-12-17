import { SendChatCompletionRequestRequest } from '@openrouter/sdk/models/operations/sendchatcompletionrequest.js';
import { RequestOptions } from '@openrouter/sdk/lib/sdks.js';

export type ChatCompletionRequest = SendChatCompletionRequestRequest;

export type NonStreamingChatCompletionRequest = SendChatCompletionRequestRequest & {
    chatRequest: {
        stream?: false | undefined;
    };
};

/**
 * Signature of a chat completion call, including streaming and non-streaming
 * requests. Used as a generic bound so wrappers preserve the wrapped return type.
 */
export type ChatCompletionFn<F extends (...args: any) => any> = (
    request: ChatCompletionRequest,
    options?: RequestOptions,
) => ReturnType<F>;
