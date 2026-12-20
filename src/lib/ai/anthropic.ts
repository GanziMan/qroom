import "server-only";
import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

/** Server-only Anthropic client. Reads ANTHROPIC_API_KEY. */
export function anthropic(): Anthropic {
  client ??= new Anthropic();
  return client;
}
