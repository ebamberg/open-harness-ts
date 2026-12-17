import { ChatContentItems } from '@openrouter/sdk/models';
import { z } from 'zod';
import { log } from 'open-harness-ts';

export interface ToolDefinition<ArgumentsSchema extends z.ZodType = z.ZodType<any>> {
    name: string;
    description: string;
    parameters: ArgumentsSchema;
    callback: (args: z.output<ArgumentsSchema>) => string | ChatContentItems[];
}

export function defineTool<ArgumentsSchema extends z.ZodType>(
    definition: ToolDefinition<ArgumentsSchema>,
): ToolDefinition<ArgumentsSchema> {
    return definition;
}

export function toOpenRouterTool(tool: ToolDefinition) {
    return {
        type: 'function' as const,
        function: {
            name: tool.name,
            description: tool.description,
            parameters: z.toJSONSchema(tool.parameters),
        },
    };
}

export function executeTool(tool: ToolDefinition, argumentsJson: string): string | ChatContentItems[] {
    const args = tool.parameters.parse(JSON.parse(argumentsJson));
    log.step('Tool', `executing "${tool.name}" with args: ${JSON.stringify(args)}`);
    return tool.callback(args);
}