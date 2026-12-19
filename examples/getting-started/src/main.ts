import { initOpenTelemetry, withTrace, log, withRetryOnError } from 'open-harness-ts';

import dotenv from 'dotenv';
import { request } from 'https';
dotenv.config();
// async function simulate_llm_call<Type>(targetHistory: any[], prompt: string, output_typename: string, outputSchema: any, tools: Array<any> = []): Promise<Type> {
//    const my_schema = z.toJSONSchema(outputSchema);
//    const tools_schemas = tools.map(toOpenRouterTool);
//    add_to_history({ role: 'user', content: prompt }, targetHistory);
//}

async function do_deterministic(message :string) : Promise<string> {
    return "You said: " + message;
}


async function simulate_openrouter_call(request: any, options?: any): Promise<string> {
    // Simulate a network call that may fail randomly
    if (Math.random() < 0.5) {
        throw new Error("Simulated network error");
    }
    return "Simulated response for request: " + JSON.stringify(request);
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

    // Third example: retry on error. This is useful for LLM calls that may fail due to network issues or rate limiting. The withRetryOnError wrapper will retry the function call up to 3 times with exponential backoff.
    const request = { chatRequest: { model: "simulated-model", messages: [{ role: "user", content: "Hello" }] } };
    const options = { timeout: 5000 };
    const retried_response = await withRetryOnError(simulate_openrouter_call)(request, options)
                                        .catch((error:unknown  ) => {console.error("App", "Failed after max retries:", error); throw error;     });
    log.info("App", `Retried response: ${retried_response}`);

    // Fourth example: combined wrappers. You can combine tracing and retry on error to get both observability and resilience. The order of wrapping matters: you typically want to trace the entire operation, including retries.
    const combined_response = await withTrace("combined echo and retry", withRetryOnError(simulate_openrouter_call))(request, options)
                                        .catch((error:unknown  ) => {console.error("App", "Failed after max retries:", error); throw error;     });

    // or more cleaner reuse the wrapped functions:
    // first stored the wrapper function.
    const traced_and_retried_call = withTrace("combined echo and retry", withRetryOnError(simulate_openrouter_call));
    // now call the combined function
    const combined_response2 = await traced_and_retried_call(request, options)
                                        .catch((error:unknown  ) => {console.error("App", "Failed after max retries:", error); throw error;     });
    log.info("App", `Combined response: ${combined_response2}`);

    // Second example: a simulated LLM call (uncomment and implement if needed)
    // const llmResponse = await simulate_llm_call<any>([], "Hello, LLM!", "LLMResponse", someSchema, []);
    // log.info("App", `LLM response: ${JSON.stringify(llmResponse)}`);

}


main().catch((error: unknown) => {
  console.error("examples stopped unexpectedly.", error);
  process.exit(1);
});



