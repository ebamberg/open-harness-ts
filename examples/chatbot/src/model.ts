
import { z } from 'zod';

export const SimpleResponseSchema = z.strictObject({
    answer: z.string(),
});

export type SimpleResponse = z.infer<typeof SimpleResponseSchema>;