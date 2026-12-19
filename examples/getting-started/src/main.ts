import { initOpenTelemetry, withTrace, withTraceRequest, log, withRetryOnError } from 'open-harness-ts';
import { OpenRouter } from '@openrouter/sdk';

import dotenv from 'dotenv';
dotenv.config();
// async function simulate_llm_call<Type>(targetHistory: any[], prompt: string, output_typename: string, outputSchema: any, tools: Array<any> = []): Promise<Type> {
//    const my_schema = z.toJSONSchema(outputSchema);
//    const tools_schemas = tools.map(toOpenRouterTool);
//    add_to_history({ role: 'user', content: prompt }, targetHistory);
//}

async function do_deterministic(message :string) : Promise<string> {
    return "You said: " + message;
}


async function main() {

    log.info("App", "starting typescript example.......");
    // init the open telemetry tracing for these examples
    initOpenTelemetry("Open-harness-ts-getting-started-example","0.0.1");

    // First example: a simple deterministic echo function
    const message = "Hello, world!";
    const response = await do_deterministic(message);
    log.info("App", `Deterministic response: ${response}`);

    // Second example: Lets wrap this function with tracing and log the response. The traces get send to otel export. the docker-compose.yaml file in this example has a premetheus and grafana Tempo container that you can use to view the traces and metrics.     
    const traced_response = await withTrace("deterministic echo", do_deterministic)(message);
    log.info("App", `Traced response: ${traced_response}`);

    // Third example: retry a simple function.
    const retried_response = await withRetryOnError(do_deterministic)(message);
    log.info("App", `Retried response: ${retried_response}`);

    // Fourth example: trace the full retry operation.
    const traced_and_retried_call = withTrace("combined echo and retry", withRetryOnError(do_deterministic));
    const combined_response = await traced_and_retried_call(message);
    log.info("App", `Combined response: ${combined_response}`);

    // Fifth example: wrap and call the OpenRouter client method when an API key is configured.
    if (process.env.OPENROUTER_API_KEY) {
        const client = new OpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
        const sendChatRequest = withTrace(
            "OpenRouter chat completion",
            withRetryOnError(withTraceRequest(client.chat.send.bind(client.chat))),
        );
        const llm_response = await sendChatRequest({
            chatRequest: {
                model: "openai/gpt-4o-mini",
                messages: [{ role: "user", content: message }],
            },
        });
        log.info("App", `OpenRouter response: ${JSON.stringify(llm_response)}`);
    } else {
        log.info("App", "Skipping OpenRouter example; set OPENROUTER_API_KEY to run it.");
    }

}


main().catch((error: unknown) => {
  console.error("examples stopped unexpectedly.", error);
  process.exit(1);
});



