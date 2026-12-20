import { iou } from "./boxes";
import type { LabelDraft } from "./finalize";
import type { NormBox } from "./imageSize";

/** Scoring for scripts/eval-appliances.ts. Pure, unit tested. */

export type ExpectedControl = { text: string | null; photo_index?: number; box: NormBox; risk?: "safe" | "caution" | "danger" };

export type CaseScore = {
  expected: number; // expected controls with text
  predicted: number;
  textMatched: number;
  textRecall: number; // matched / expected
  textPrecision: number; // matched / predicted
  meanIou: number; // over matched pairs
  iouAt50: number; // share of matched pairs with IoU >= 0.5
  riskMisses: number; // expected danger/caution predicted lower
  verifiedShare: number;
};

/** NFKC, no whitespace, lower case: "실내 온도" == "실내온도", "ＯＮ" == "on". */
export function normText(s: string | null | undefined): string {
  return (s ?? "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
}

const RANK = { safe: 0, caution: 1, danger: 2 } as const;

export function scoreCase(expected: ExpectedControl[], predicted: LabelDraft[]): CaseScore {
  const exp = expected.filter((e) => normText(e.text) !== "");
  const used = new Set<number>();
  const pairs: { e: ExpectedControl; p: LabelDraft; iou: number }[] = [];

  for (const e of exp) {
    let best = -1;
    let bestIou = -1;
    predicted.forEach((p, i) => {
      if (used.has(i) || normText(p.text_original) !== normText(e.text)) return;
      if ((e.photo_index ?? 0) !== p.photo_index) return;
      const v = iou(e.box, p.box);
      if (v > bestIou) {
        best = i;
        bestIou = v;
      }
    });
    if (best >= 0) {
      used.add(best);
      pairs.push({ e, p: predicted[best], iou: bestIou });
    }
  }

  const n = pairs.length;
  return {
    expected: exp.length,
    predicted: predicted.length,
    textMatched: n,
    textRecall: exp.length ? n / exp.length : 1,
    textPrecision: predicted.length ? n / predicted.length : 1,
    meanIou: n ? pairs.reduce((s, x) => s + x.iou, 0) / n : 0,
    iouAt50: n ? pairs.filter((x) => x.iou >= 0.5).length / n : 0,
    riskMisses: pairs.filter((x) => x.e.risk && RANK[x.p.risk] < RANK[x.e.risk]).length,
    verifiedShare: predicted.length ? predicted.filter((p) => p.is_verified).length / predicted.length : 0,
  };
}
