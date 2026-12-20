/**
 * Fails when user-facing files contain phrases that Polar's review (PRD §6.3) flags or that
 * would misdescribe the product. Run in CI: `npm run check:copy`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const FORBIDDEN: RegExp[] = [
  /scrap(e|es|ing)\s+(airbnb|booking|vrbo|listing)/i,
  /auto[- ]?import\s+(your\s+)?(airbnb|booking|vrbo|listing)/i,
  /\bbypass/i,
  /unlock\s+(the\s+)?paywall/i,
  /\bAI content generator/i,
  /unlimited AI generations?/i,
  /guaranteed\s+5[- ]star/i,
  /never answer a guest again/i,
  /#1\s+welcome book/i,
  /best in the world/i,
  /\bStayLabel\b/, // old working name
];

const ROOTS = ["src/app", "src/components", "src/lib/guest", "src/lib/site.ts"];
const EXT = /\.(tsx|ts)$/;

function* files(path: string): Generator<string> {
  const st = statSync(path);
  if (st.isFile()) {
    if (EXT.test(path) && !path.endsWith(".test.ts")) yield path;
    return;
  }
  for (const name of readdirSync(path)) yield* files(join(path, name));
}

export function findForbidden(text: string): string[] {
  return FORBIDDEN.flatMap((re) => {
    const m = text.match(re);
    return m ? [m[0]] : [];
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const hits: string[] = [];
  for (const root of ROOTS) {
    for (const f of files(root)) {
      for (const h of findForbidden(readFileSync(f, "utf8"))) hits.push(`${f}: "${h}"`);
    }
  }
  if (hits.length) {
    console.error("Forbidden copy found:\n" + hits.join("\n"));
    process.exit(1);
  }
  console.log("check-copy: ok");
}
