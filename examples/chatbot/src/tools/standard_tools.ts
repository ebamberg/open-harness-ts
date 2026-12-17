import { ChatContentItems } from "@openrouter/sdk/models";
import { z } from "zod";
import { defineTool } from "./tools.js";


export const current_date_time = defineTool({
  name: "current_date_time",
  description: "Get the current date and time",
  parameters: z.strictObject({}),
  callback: (_args): string | ChatContentItems[] => {
      return JSON.stringify({ date: new Date().toISOString() });
      
  }
});
