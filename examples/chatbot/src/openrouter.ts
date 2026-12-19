
import {OpenRouter} from '@openrouter/sdk';
import { SendChatCompletionRequestResponse } from '@openrouter/sdk/models/operations';
import { z } from 'zod';
import { ChatMessages, ChatToolCall, ChatToolMessage } from '@openrouter/sdk/models';
import { executeTool, ToolDefinition, toOpenRouterTool } from './tools/tools.js';
import { withMaxTurns, withRetryOnError, withTimeBudget, withTrace, withTraceRequest, log } from 'open-harness-ts';
import { Result } from 'open-harness-ts';
import { add_to_history, with_history_lock } from './chathistory/chathistory.js';


const model = "google/gemini-3.5-flash"
const TEMPERATURE = 0.1;
const MAX_TURNS = 20;
const REQUEST_TIME_BUDGET_MS = 60_000;


export const client = new OpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY
});


export const send_chat_request = withTrace("ChatRequest "+model, 
                                withRetryOnError(
                                    withTraceRequest(client.chat.send.bind(client.chat))
                                )
                            );

export function stream_chat_request(messages: ChatMessages[]) {
    return send_chat_request({
        chatRequest: {
            model,
            messages,
            temperature: TEMPERATURE,
            stream: true,
        },
    });
}

export class LLMError extends Error {
}

export class ToolCallError extends LLMError {  
}

export async function call_llm<Type>(targetHistory: ChatMessages[], prompt: string, output_typename: string, outputSchema: z.ZodType<Type>, tools: Array<ToolDefinition> = []): Promise<Type> {
    return with_history_lock(targetHistory, async () => {
        const my_schema = z.toJSONSchema(outputSchema);
        const tools_schemas = tools.map(toOpenRouterTool);
        add_to_history({ role: 'user', content: prompt }, targetHistory);

        const runTurn = withMaxTurns(MAX_TURNS, async (_turn): Promise<Result<Type>> => {
            const response: SendChatCompletionRequestResponse = await withTimeBudget(
                REQUEST_TIME_BUDGET_MS,
                async ({ signal }) => send_chat_request({
                    chatRequest: {
                        model: model,
                        messages: targetHistory,
                        temperature: TEMPERATURE,
                        responseFormat: {
                            type: 'json_schema',
                            jsonSchema: {
                                name: output_typename,
                                strict: true,
                                schema: my_schema,
                            },
                        },
                        tools: tools_schemas,
                        toolChoice: 'auto',
                    },
                }, { signal }),
            )();

            if (!('choices' in response)) {
                throw new LLMError('Expected a non-streaming chat completion response');
            }

            const responseMessage = response.choices[0].message;
            add_to_history(responseMessage, targetHistory);

            const finishReason = response.choices[0].finishReason;
            log.step('LLM', `response received — finish_reason: "${finishReason}"`);
            if (finishReason === 'tool_calls') {
                for (const tool of responseMessage.toolCalls ?? []) {
                    try {
                        const toolExecutor = withTrace(`execute tool call: ${tool.function.name}`, execute_tool_call);
                        add_to_history(toolExecutor(tools, tool), targetHistory);
                    } catch (error) {
                        log.error('LLM', `tool call "${tool.function.name}" failed:`, error);
                        add_to_history({
                            role: 'tool',
                            content: `Error while trying to call tool: ${error instanceof Error ? error.message : String(error)}`,
                            toolCallId: tool.id,
                        }, targetHistory);
                    }
                }
                return Result.continue();
            } else if (finishReason === 'stop') {
                if (typeof responseMessage.content !== 'string') {
                    throw new LLMError('Expected the LLM response content to be a JSON string');
                }
                const parsedResponse = outputSchema.parse(JSON.parse(responseMessage.content));
                log.success('LLM', 'final answer:');
                log.json(parsedResponse);
                return Result.ok(parsedResponse);
            } else {
                throw new LLMError(`unhandled finishReason: ${finishReason}`);
            }
        });

        const result = await runTurn();
        if ('value' in result) return result.value;
        throw new LLMError('LLM turn loop ended without a final result');
    });
}

export function execute_tool_call(available_tools: Array<ToolDefinition>, tool: ChatToolCall): ChatToolMessage {
    if (tool.type == "function") {
        const tool_def = available_tools.find(t => tool.function.name == t.name);
        if (tool_def) {
            const result = executeTool(tool_def, tool.function.arguments);
            return {
                role: "tool",
                content: JSON.stringify(result),
                toolCallId: tool.id,
            } as ChatToolMessage;
        } else {
            throw new ToolCallError(`Error, there is no tool with the name: ${tool.function.name}`);
        }
    } else {
        throw new LLMError(`tool type ${tool.type} not supported`);
    }
}

