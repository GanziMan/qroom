/**
 * Appliance analysis eval (plan PR 4).
 *
 *   npm run eval -- [--dir eval/cases] [--only boiler-ko] [--skip-b] [--skip-c] [--bootstrap]
 *
 * Each case is a folder with photos and a case.json (see eval/README.md).
 * Prints a table (text recall/precision, box IoU, cost and time per appliance) and writes
 * the full results to eval/results/<timestamp>.json. Calls real APIs: it costs money.
 * --bootstrap writes the model's controls into case.json as a draft answer key to correct by hand.
 */
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { analyzeAppliance, type AnalysisResult } from "@/lib/ai/analyze";
import { AiError } from "@/lib/ai/errors";
import { scoreCase, type CaseScore, type ExpectedControl } from "@/lib/ai/evalScore";
import { MODELS, PRICES_CHECKED_AT } from "@/lib/ai/models";
import { toWorkingImage } from "@/lib/ai/preprocess";

type CaseFile = {
  host_name?: string | null;
  host_lang: string;
  photos: string[];
  expected?: { device_type?: string; controls: ExpectedControl[] };
};

const { values } = parseArgs({
  options: {
    dir: { type: "string", default: "eval/cases" },
    only: { type: "string" },
    "skip-b": { type: "boolean", default: false },
    "skip-c": { type: "boolean", default: false },
    bootstrap: { type: "boolean", default: false },
  },
});

const pct = (v: number) => `${Math.round(v * 100)}%`;

async function main() {
  const root = path.resolve(values.dir!);
  const names = (await readdir(root, { withFileTypes: true }))
    .filter((d) => d.isDirectory() && (!values.only || d.name === values.only))
    .map((d) => d.name)
    .sort();
  if (names.length === 0) throw new Error(`No cases in ${root}. See eval/README.md.`);

  console.log(`Models: ${JSON.stringify(MODELS.understand)} / ${MODELS.localize.id} / ${JSON.stringify(MODELS.verify)}  (prices checked ${PRICES_CHECKED_AT})`);
  console.log(`Pass B: ${values["skip-b"] ? "off" : "on"}, Pass C: ${values["skip-c"] ? "off" : "on"}\n`);

  const rows: { name: string; device: string; outcome: string; score: CaseScore | null; cost: number; secs: number; retried: boolean; error?: string }[] = [];
  const full: Record<string, unknown> = {};

  for (const name of names) {
    const dir = path.join(root, name);
    const spec = JSON.parse(await readFile(path.join(dir, "case.json"), "utf8")) as CaseFile;
    const photos = await Promise.all(spec.photos.map(async (p) => toWorkingImage(await readFile(path.join(dir, p)))));
    process.stdout.write(`… ${name}\r`);
    let res: AnalysisResult;
    try {
      res = await analyzeAppliance(photos, {
        hostName: spec.host_name ?? null,
        hostLang: spec.host_lang,
        skipPassB: values["skip-b"],
        skipPassC: values["skip-c"],
      });
    } catch (err) {
      const msg = err instanceof AiError ? `${err.kind}: ${err.message}` : String(err);
      rows.push({ name, device: "-", outcome: "error", score: null, cost: 0, secs: 0, retried: false, error: msg });
      full[name] = { error: msg };
      continue;
    }
    full[name] = res;

    const score = res.outcome === "ok" && spec.expected ? scoreCase(spec.expected.controls, res.labels) : null;
    const device =
      res.outcome === "ok"
        ? `${res.device.type}${spec.expected?.device_type && spec.expected.device_type !== res.device.type ? ` (want ${spec.expected.device_type})` : ""}`
        : "-";
    rows.push({ name, device, outcome: res.outcome, score, cost: res.totals.costUsd, secs: res.durationMs / 1000, retried: res.outcome === "ok" && res.retried });

    if (values.bootstrap && res.outcome === "ok") {
      spec.expected = {
        device_type: res.device.type,
        controls: res.labels.map((l) => ({ text: l.text_original, photo_index: l.photo_index, box: l.box, risk: l.risk })),
      };
      await writeFile(path.join(dir, "case.json"), JSON.stringify(spec, null, 2) + "\n");
    }
  }

  const header = ["case", "device", "outcome", "text recall", "text prec.", "mean IoU", "IoU≥.5", "risk misses", "verified", "cost $", "secs"];
  const lines = rows.map((r) => [
    r.name,
    r.device,
    r.outcome + (r.retried ? " (retried)" : "") + (r.error ? ` ${r.error}` : ""),
    r.score ? `${pct(r.score.textRecall)} (${r.score.textMatched}/${r.score.expected})` : "-",
    r.score ? pct(r.score.textPrecision) : "-",
    r.score ? r.score.meanIou.toFixed(2) : "-",
    r.score ? pct(r.score.iouAt50) : "-",
    r.score ? String(r.score.riskMisses) : "-",
    r.score ? pct(r.score.verifiedShare) : "-",
    r.cost.toFixed(4),
    r.secs.toFixed(1),
  ]);
  const scored = rows.filter((r) => r.score);
  const avg = (f: (s: CaseScore) => number) => (scored.length ? scored.reduce((a, r) => a + f(r.score!), 0) / scored.length : 0);
  const ran = rows.filter((r) => r.outcome !== "error");
  lines.push([
    "AVERAGE",
    "",
    `${ran.length}/${rows.length} ran`,
    pct(avg((s) => s.textRecall)),
    pct(avg((s) => s.textPrecision)),
    avg((s) => s.meanIou).toFixed(2),
    pct(avg((s) => s.iouAt50)),
    String(scored.reduce((a, r) => a + r.score!.riskMisses, 0)),
    pct(avg((s) => s.verifiedShare)),
    (ran.reduce((a, r) => a + r.cost, 0) / Math.max(1, ran.length)).toFixed(4),
    (ran.reduce((a, r) => a + r.secs, 0) / Math.max(1, ran.length)).toFixed(1),
  ]);
  console.log(`| ${header.join(" | ")} |\n|${header.map(() => "---").join("|")}|`);
  for (const l of lines) console.log(`| ${l.join(" | ")} |`);

  const outDir = path.resolve("eval/results");
  await mkdir(outDir, { recursive: true });
  const file = path.join(outDir, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  await writeFile(file, JSON.stringify({ models: MODELS, options: values, rows, full }, null, 2));
  console.log(`\nFull results: ${path.relative(process.cwd(), file)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
