import { initOpenTelemetry, withTrace, log } from 'open-harness-ts';
import { SimpleResponse, SimpleResponseSchema } from './model.js';
import { readFileSync } from 'node:fs';
import { createInterface } from 'readline/promises';
import { askForInput, displayAnswer } from './chatinterface/chatinterface.js';
import { history, initialize_history } from './chathistory/chathistory.js';
import { call_llm } from './openrouter.js';
import { ToolDefinition } from './tools/tools.js';
import { current_date_time } from './tools/standard_tools.js';

const systemPrompt = readFileSync(new URL('./prompts/system_prompt.md', import.meta.url), 'utf8');
const llm_execute = withTrace("chatbot llm", call_llm<SimpleResponse>);
const tools: ToolDefinition[] = [current_date_time];
let interrupted =false;

const handleUserInput = (message: string) => {
          const normalizedMessage = message.trim();
          if (["quit", "exit"].includes(normalizedMessage.toLowerCase())) {
            interrupted=true;
            return { answer: "bye bye" };
          } else {
            return llm_execute(history, normalizedMessage, "SimpleResponse", SimpleResponseSchema, tools);
          }
          
      };

async function main() {
    log.info("App", "starting typescript example.......");

  initOpenTelemetry("Open-harness-ts-example-bot","0.0.1");
  initialize_history(systemPrompt);


  const terminal = createInterface({ input: process.stdin, output: process.stdout });


  try {
    log.info("Chatbot", "Ask me anything. Type 'quit' or 'exit' to stop.");

 
    while (!interrupted) {
      let message: string;

      await askForInput(terminal)
        .then( handleUserInput )
        .then( displayAnswer)
        .catch( error=> log.error("Chatbot", "I couldn't get an answer. Please try again.", error) ) ;
    }
  } finally {
    terminal.close();
    log.info("Chatbot", "Goodbye.");
    process.exit(0);
  }
}

main().catch((error: unknown) => {
  log.error("App", "Chatbot stopped unexpectedly.", error);
  process.exit(1);
});