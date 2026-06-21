/**
 * Build-step-4 verify: build a ContextObject for a sample set of follows and
 * print it, confirming every fact carries an id + summary and coverage is sane.
 *
 *   npx tsx scripts/verify-context.ts
 */
import { buildContext } from "../src/lib/context/builder";
import type { Follows } from "../src/lib/follows/types";

const follows: Follows = {
  teams: [
    { id: 57, name: "Arsenal FC", shortName: "Arsenal", tla: "ARS", competition: "PL" },
    { id: 57, name: "Arsenal FC", shortName: "Arsenal", tla: "ARS", competition: "CL" },
    { id: 764, name: "Brazil", shortName: "Brazil", tla: "BRA", competition: "WC" },
  ],
  competitions: ["PL", "CL", "WC"],
  lastSeen: null,
};

async function main() {
  const ctx = await buildContext(follows);
  console.log(`\nData source: ${ctx.dataSource}`);
  console.log(`Window from: ${ctx.windowFrom.slice(0, 10)}  generatedAt: ${ctx.generatedAt.slice(0, 10)}`);
  console.log(`\nCoverage:`);
  for (const c of ctx.coverage) {
    console.log(`  ${c.code} (${c.name}): standings=${c.hasStandings} finished=${c.finishedCount} upcoming=${c.upcomingCount} — ${c.note}`);
  }
  console.log(`\nFacts (${ctx.facts.length}):`);
  for (const f of ctx.facts) {
    console.log(`  [${f.id}] ${f.summary}`);
  }

  // Sanity checks
  const missingId = ctx.facts.find((f) => !f.id);
  const missingSummary = ctx.facts.find((f) => !f.summary);
  const dupes = ctx.facts.length !== new Set(ctx.facts.map((f) => f.id)).size;
  console.log(`\nChecks: every fact has id=${!missingId}, summary=${!missingSummary}, unique ids=${!dupes}`);
  if (missingId || missingSummary || dupes) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
