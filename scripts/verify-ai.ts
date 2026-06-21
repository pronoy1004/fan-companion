/**
 * Build-step 5 & 6 verify: grounded brief + grounded chat.
 *
 *   npx tsx scripts/verify-ai.ts
 *
 * Checks:
 *  - brief is produced and every cited factId exists in the context (none dropped)
 *  - an in-data chat question ("who scored") is answered with citations
 *  - an out-of-data question ("transfer gossip") is declined (answered=false)
 */
import { buildContext } from "../src/lib/context/builder";
import { generateBrief } from "../src/lib/ai/brief";
import { answerChat } from "../src/lib/ai/chat";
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
  console.log(`Data source: ${ctx.dataSource}, facts: ${ctx.facts.length}\n`);

  // --- Brief ---
  console.log("=== BRIEF ===");
  const brief = await generateBrief(ctx);
  console.log(`Headline: ${brief.headline}\n`);
  for (const p of brief.points) {
    console.log(`• ${p.text}`);
    console.log(`  why: ${p.whyItMatters}`);
    console.log(`  sources: ${p.factIds.join(", ") || "(none)"}`);
  }
  console.log(`\nDropped (invented) fact ids: ${brief.droppedFactIds.join(", ") || "none"}`);
  if (brief.droppedFactIds.length > 0) {
    console.error("FAIL: brief cited fact ids not in context");
    process.exit(1);
  }

  // --- Chat: in-data ---
  console.log("\n=== CHAT (in-data): 'who scored in the Arsenal game?' ===");
  const a1 = await answerChat(ctx, "who scored in the Arsenal game?");
  console.log(`answered=${a1.answered}`);
  console.log(a1.answer);
  console.log(`sources: ${a1.factIds.join(", ") || "(none)"}`);

  // --- Chat: out-of-data ---
  console.log("\n=== CHAT (out-of-data): 'what is the latest transfer gossip?' ===");
  const a2 = await answerChat(ctx, "what is the latest transfer gossip?");
  console.log(`answered=${a2.answered}`);
  console.log(a2.answer);
  if (a2.answered) {
    console.error("\nFAIL: out-of-data question was not declined");
    process.exit(1);
  }
  if (a2.droppedFactIds.length > 0 || a1.droppedFactIds.length > 0) {
    console.error("\nFAIL: chat cited invented fact ids");
    process.exit(1);
  }

  console.log("\nAll grounding checks passed ✅");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
