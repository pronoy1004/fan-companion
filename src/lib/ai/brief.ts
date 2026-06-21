import { getOpenAI, OPENAI_MODEL } from "./openai";
import { GROUNDING_SYSTEM, buildBriefUserContent } from "./prompts";
import { indexFacts, type ContextObject } from "@/lib/context/schema";

export interface BriefPoint {
  text: string;
  whyItMatters: string;
  factIds: string[];
}

export interface Brief {
  headline: string;
  points: BriefPoint[];
  /** factIds the model cited that don't exist in the context (should be empty). */
  droppedFactIds: string[];
}

// OpenAI strict structured outputs: every object needs additionalProperties:false
// and must list all of its properties in `required`.
const BRIEF_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    headline: {
      type: "string",
      description: "One-line summary of the overall state of the fan's teams right now.",
    },
    points: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          text: { type: "string", description: "What happened, in plain English." },
          whyItMatters: {
            type: "string",
            description: "Why it matters, grounded only in the facts.",
          },
          factIds: {
            type: "array",
            items: { type: "string" },
            description: "Ids of the facts that back this point.",
          },
        },
        required: ["text", "whyItMatters", "factIds"],
      },
    },
  },
  required: ["headline", "points"],
} as const;

/**
 * Generate the grounded "catch me up" brief. The model is constrained to JSON via
 * OpenAI structured outputs; we then validate every cited factId against the
 * context and drop any that don't exist — the model cannot smuggle in an invented fact.
 */
export async function generateBrief(ctx: ContextObject): Promise<Brief> {
  const client = getOpenAI();
  const factIndex = indexFacts(ctx);

  const completion = await client.chat.completions.create({
    model: OPENAI_MODEL,
    max_tokens: 4000,
    messages: [
      { role: "system", content: GROUNDING_SYSTEM },
      { role: "user", content: buildBriefUserContent(ctx) },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "brief", schema: BRIEF_SCHEMA, strict: true },
    },
  });

  const message = completion.choices[0]?.message;
  if (message?.refusal) {
    throw new Error(`Model refused to generate the brief: ${message.refusal}`);
  }
  if (!message?.content) {
    throw new Error("Brief generation returned no output");
  }

  const parsed = JSON.parse(message.content) as { headline: string; points: BriefPoint[] };

  // Validate citations: keep only ids that actually exist in the context.
  const dropped: string[] = [];
  const points: BriefPoint[] = (parsed.points ?? []).map((p) => {
    const valid: string[] = [];
    for (const id of p.factIds ?? []) {
      if (factIndex.has(id)) valid.push(id);
      else dropped.push(id);
    }
    return { text: p.text, whyItMatters: p.whyItMatters, factIds: valid };
  });

  return { headline: parsed.headline, points, droppedFactIds: dropped };
}
