import "server-only";
import { z } from "zod";
import { ThinkingLevel } from "@google/genai";
import { callClaude, imageBlock, textBlock } from "./claude";
import { buildContactSheet, type SheetItem } from "./contactSheet";
import { AiError } from "./errors";
import { gemini } from "./gemini";
import type { NormBox } from "./imageSize";
import { MODELS } from "./models";
import { PASS_A_SYSTEM, PASS_B_SYSTEM, PASS_C_SYSTEM } from "./prompts";
import { PassAOutput, PassBOutput, PassCOutput } from "./schemas";
import { toYxyx } from "./boxes";
import type { WorkingImage } from "./preprocess";
import { makeUsage, type CallUsage } from "./usage";

/** Pass A (S2): understand the appliance from 1-3 Claude-sized photos. */
export async function passA(input: {
  photos: WorkingImage[]; // already sized with toClaudeImage
  hostName: string | null;
  hostLang: string;
}): Promise<{ data: PassAOutput; usage: CallUsage }> {
  const content = [
    textBlock(
      `Host's name for the appliance: ${input.hostName?.trim() || "(empty)"}\nHost language: ${input.hostLang}\nNumber of photos: ${input.photos.length}`,
    ),
    ...input.photos.flatMap((p, i) => [
      textBlock(`photo_index=${i}, size ${p.width}x${p.height} px`),
      imageBlock(p.jpeg),
    ]),
  ];
  return callClaude({ role: "understand", system: PASS_A_SYSTEM, content, schema: PassAOutput, maxTokens: 16_000 });
}

export type PassBClaim = { id: string; text_original: string | null; kind: string; function_en: string; approx: NormBox };

/**
 * Pass B (S3): Gemini refines boxes for the controls on one photo.
 * Never throws for model problems: returns null so the pipeline keeps Pass A boxes.
 */
export async function passB(
  photo: WorkingImage,
  claims: PassBClaim[],
): Promise<{ data: PassBOutput | null; usage: CallUsage | null; error?: string }> {
  const spec = MODELS.localize;
  const started = Date.now();
  try {
    const controls = claims.map((c) => ({
      id: c.id,
      text_original: c.text_original,
      kind: c.kind,
      function_en: c.function_en,
      approx_box: toYxyx(c.approx),
    }));
    const res = await gemini().models.generateContent({
      model: spec.id,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType: "image/jpeg", data: photo.jpeg.toString("base64") } },
            { text: `Controls on this photo:\n${JSON.stringify(controls)}` },
          ],
        },
      ],
      config: {
        systemInstruction: PASS_B_SYSTEM,
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(PassBOutput),
        thinkingConfig: { thinkingLevel: ThinkingLevel[spec.thinkingLevel] },
        abortSignal: AbortSignal.timeout(60_000),
      },
    });
    const um = res.usageMetadata;
    const usage = makeUsage(
      "localize",
      spec.id,
      {
        inputTokens: um?.promptTokenCount ?? 0,
        outputTokens: (um?.candidatesTokenCount ?? 0) + (um?.thoughtsTokenCount ?? 0),
      },
      Date.now() - started,
    );
    const parsed = PassBOutput.safeParse(JSON.parse(res.text ?? "null"));
    if (!parsed.success) return { data: null, usage, error: "parse" };
    return { data: parsed.data, usage };
  } catch (err) {
    return { data: null, usage: null, error: err instanceof Error ? err.message : String(err) };
  }
}

export type PassCClaim = { id: string; text_original: string | null; kind: string; function_en: string };

/** Pass C (S4): verify crops against claims. Throws AiError like any Claude call. */
export async function passC(
  photo: WorkingImage,
  items: (SheetItem & PassCClaim)[],
): Promise<{ data: PassCOutput; usage: CallUsage }> {
  if (items.length === 0) throw new AiError("parse", "Nothing to verify");
  const sheet = await buildContactSheet(photo, items);
  const claims = items.map(({ id, text_original, kind, function_en }) => ({ id, text_original, kind, function_en }));
  return callClaude({
    role: "verify",
    system: PASS_C_SYSTEM,
    content: [imageBlock(sheet), textBlock(`Claims:\n${JSON.stringify(claims)}`)],
    schema: PassCOutput,
    maxTokens: 8_000,
  });
}
