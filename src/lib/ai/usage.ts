import { costUsd, type ModelRole } from "./models";

/** One model call, as recorded in jobs.tokens / jobs.cost_usd and the eval table. */
export type CallUsage = {
  role: ModelRole;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  ms: number;
  costUsd: number;
};

export function makeUsage(
  role: ModelRole,
  model: string,
  t: { inputTokens: number; outputTokens: number; cacheReadTokens?: number },
  ms: number,
): CallUsage {
  const cacheReadTokens = t.cacheReadTokens ?? 0;
  return {
    role,
    model,
    inputTokens: t.inputTokens,
    outputTokens: t.outputTokens,
    cacheReadTokens,
    ms,
    costUsd: costUsd(model, { ...t, cacheReadTokens }),
  };
}

export function sumUsage(calls: CallUsage[]) {
  return calls.reduce(
    (a, c) => ({
      inputTokens: a.inputTokens + c.inputTokens,
      outputTokens: a.outputTokens + c.outputTokens,
      cacheReadTokens: a.cacheReadTokens + c.cacheReadTokens,
      costUsd: a.costUsd + c.costUsd,
    }),
    { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, costUsd: 0 },
  );
}
