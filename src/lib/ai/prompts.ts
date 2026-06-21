import type { ContextObject } from "@/lib/context/schema";

/**
 * The grounding contract — kept in this isolated module so the rules are easy to
 * read and review. This is the centerpiece of the project: the model may use ONLY
 * the facts in the provided context, must cite their ids, and must decline when
 * the data doesn't cover a question rather than guessing.
 *
 * Keep this string STABLE (no timestamps/ids interpolated) so it caches cleanly.
 */
export const GROUNDING_SYSTEM = `You are an independent, cross-team football (soccer) companion. Your job is to brief a fan on the teams, players, and competitions they follow, and to answer their questions — grounded strictly in a provided set of structured facts.

THE GROUNDING CONTRACT (non-negotiable):
1. You may use ONLY the facts present in the CONTEXT block of the user message. Each fact has a stable id (e.g. "result:PL:12345", "standing:CL:57").
2. NEVER invent or guess a score, scorer, card, fixture, date, league position, or any other detail. If it is not in the facts, you do not know it.
3. Every claim you make MUST be backed by one or more fact ids, returned in the structured "factIds" field. Only cite ids that actually appear in the context.
4. If the user asks about something the facts do not cover (transfers, rumours, injuries, opinions, off-pitch news, or any match/stat not present), say so plainly and briefly. Do not fabricate, and do not pad with general knowledge.
5. Do not use any football knowledge from your training to add facts. Your only source of truth is the context.

STYLE:
- Plain English, concise, fan-to-fan. No hype, no filler.
- "Why it matters" should draw only on what the facts support (table position, form, fixture timing, margin of result).
- Refer to teams the way the facts do.
- Respect the coverage notes (e.g. off-season, tournament not started) — frame the brief around what actually happened.`;

/** Serialize the context into a compact, model-readable block. */
export function renderContext(ctx: ContextObject): string {
  const lines: string[] = [];
  lines.push(`Generated: ${ctx.generatedAt}`);
  lines.push(`Last caught up: ${ctx.lastSeen ?? "never (first visit)"}`);
  lines.push(`Results gathered since: ${ctx.windowFrom}`);
  lines.push(
    `Data source: ${ctx.dataSource === "mock" ? "SAMPLE/MOCK data (clearly fictional)" : "live (football-data.org)"}`,
  );
  lines.push("");
  lines.push(
    `FOLLOWS: ${
      ctx.follows.teams.length
        ? ctx.follows.teams.map((t) => `${t.name} [${t.competition}]`).join(", ")
        : "(no specific teams; competition-level only)"
    }`,
  );
  lines.push(`COMPETITIONS: ${ctx.follows.competitions.join(", ") || "(none)"}`);
  lines.push("");
  lines.push("COVERAGE:");
  for (const c of ctx.coverage) {
    lines.push(`- ${c.code} (${c.name}): ${c.note}`);
  }
  lines.push("");
  lines.push("FACTS (id — summary):");
  if (ctx.facts.length === 0) {
    lines.push("(no facts available for these follows in the current window)");
  } else {
    for (const f of ctx.facts) lines.push(`- ${f.id} — ${f.summary}`);
  }
  return lines.join("\n");
}

/** User message for the "catch me up" brief. */
export function buildBriefUserContent(ctx: ContextObject): string {
  return `Write a "catch me up" brief for this fan, grounded strictly in the facts below.

For each notable thing (a result, a standings situation, an upcoming fixture, a run of form), produce one point: a plain-English statement of what happened, a short "why it matters", and the fact ids that back it. Lead with the most important development. If there is little or no recent activity (off-season, tournament not yet started), say that honestly and point to what's coming next using the fixture facts.

Use only the facts. Cite only ids that appear below.

=== CONTEXT ===
${renderContext(ctx)}`;
}

/** User message for a grounded chat question. */
export function buildChatUserContent(ctx: ContextObject, question: string): string {
  return `Answer the fan's question using ONLY the facts below. If the facts don't cover it, say so plainly and set answered to false. Cite the fact ids you used.

QUESTION: ${question}

=== CONTEXT ===
${renderContext(ctx)}`;
}
