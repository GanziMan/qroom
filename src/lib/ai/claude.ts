import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { anthropic } from "./anthropic";
import { AiError } from "./errors";
import { MODELS, type ModelRole } from "./models";
import { makeUsage, type CallUsage } from "./usage";

type ContentBlock = Anthropic.Beta.Messages.BetaContentBlockParam;

export function imageBlock(jpeg: Buffer): ContentBlock {
  return { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpeg.toString("base64") } };
}

export function textBlock(text: string): ContentBlock {
  return { type: "text", text };
}

/**
 * One structured-output call to Claude for a pipeline role.
 * - Model and effort come from MODELS[role]; nothing else names a model.
 * - Server-side refusal fallback is on ("default" routing).
 * - refusal / max_tokens / unparsable output throw AiError, which callers treat as "refund and fail".
 */
export async function callClaude<S extends z.ZodType>(opts: {
  role: ModelRole;
  system: string;
  content: ContentBlock[];
  schema: S;
  maxTokens: number;
  timeoutMs?: number;
}): Promise<{ data: z.infer<S>; usage: CallUsage }> {
  const spec = MODELS[opts.role];
  if (spec.provider !== "anthropic") throw new Error(`role ${opts.role} is not an Anthropic role`);

  const started = Date.now();
  let res;
  try {
    res = await anthropic().beta.messages.parse(
      {
        model: spec.id,
        max_tokens: opts.maxTokens,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: opts.content }],
        output_config: { effort: spec.effort, format: betaZodOutputFormat(opts.schema) },
      },
      { timeout: opts.timeoutMs ?? 120_000 },
    );
  } catch (err) {
    throw new AiError("api", `Claude call failed (${opts.role})`, err);
  }

  const usage = makeUsage(
    opts.role,
    res.model,
    {
      inputTokens: res.usage.input_tokens,
      outputTokens: res.usage.output_tokens,
      cacheReadTokens: res.usage.cache_read_input_tokens ?? 0,
    },
    Date.now() - started,
  );

  if (res.stop_reason === "refusal") throw new AiError("refusal", `Claude refused (${opts.role})`, { usage });
  if (res.stop_reason === "max_tokens") throw new AiError("max_tokens", `Output cut off (${opts.role})`, { usage });
  if (res.parsed_output == null) throw new AiError("parse", `No parsable output (${opts.role})`, { usage });

  return { data: res.parsed_output as z.infer<S>, usage };
}
