import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { defineTool, executeTool, toOpenRouterTool } from './tools.js';

describe('Zod-backed tools', () => {
  const parameters = z.strictObject({ query: z.string() });

  it('generates the OpenRouter parameters schema from the argument validator', () => {
    const tool = defineTool({
      name: 'search',
      description: 'Search for a query',
      parameters,
      callback: ({ query }) => query,
    });

    expect(toOpenRouterTool(tool)).toMatchObject({
      type: 'function',
      function: {
        name: 'search',
        description: 'Search for a query',
        parameters: {
          type: 'object',
          properties: { query: { type: 'string' } },
          required: ['query'],
          additionalProperties: false,
        },
      },
    });
  });

  it('validates arguments before invoking a tool callback', () => {
    const callback = vi.fn(({ query }: { query: string }) => query);
    const tool = defineTool({
      name: 'search',
      description: 'Search for a query',
      parameters,
      callback,
    });

    expect(executeTool(tool, '{"query":"cats"}')).toBe('cats');
    expect(callback).toHaveBeenCalledWith({ query: 'cats' });

    callback.mockClear();
    expect(() => executeTool(tool, '{"query":42}')).toThrow();
    expect(() => executeTool(tool, '{"query":"cats","extra":true}')).toThrow();
    expect(() => executeTool(tool, 'not json')).toThrow();
    expect(callback).not.toHaveBeenCalled();
  });
});