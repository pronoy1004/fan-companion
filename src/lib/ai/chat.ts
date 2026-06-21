import { getOpenAI, OPENAI_MODEL } from "./openai";
import { GROUNDING_SYSTEM, buildChatUserContent } from "./prompts";
import { indexFacts, type ContextObject } from "@/lib/context/schema";

export interface ChatAnswer {
  answer: string;
  /** Whether the question could be answered from the facts. */
  answered: boolean;
  factIds: string[];
  droppedFactIds: string[];
}

const CHAT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    answer: {
      type: "string",
      description: "The grounded answer, or a plain statement that the data doesn't cover it.",
    },
    answered: {
      type: "boolean",
      description: "true if the facts supported an answer; false if the question is out of data.",
    },
    factIds: {
      type: "array",
      items: { type: "string" },
      description: "Ids of the facts used in the answer.",
    },
  },
  required: ["answer", "answered", "factIds"],
} as const;

/**
 * Answer a fan's question grounded strictly in the context. Out-of-data questions
 * (transfers, gossip, anything not in the facts) come back with answered=false
 * and no invented detail. Cited factIds are validated against the context.
 */
export async function answerChat(ctx: ContextObject, question: string): Promise<ChatAnswer> {
  const client = getOpenAI();
  const factIndex = indexFacts(ctx);

  const completion = await client.chat.completions.create({
    model: OPENAI_MODEL,
    max_tokens: 1500,
    messages: [
      { role: "system", content: GROUNDING_SYSTEM },
      { role: "user", content: buildChatUserContent(ctx, question) },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "chat_answer", schema: CHAT_SCHEMA, strict: true },
    },
  });

  const message = completion.choices[0]?.message;
  if (message?.refusal) {
    throw new Error(`Model refused to answer: ${message.refusal}`);
  }
  if (!message?.content) {
    throw new Error("Chat returned no output");
  }

  const parsed = JSON.parse(message.content) as {
    answer: string;
    answered: boolean;
    factIds: string[];
  };

  const valid: string[] = [];
  const dropped: string[] = [];
  for (const id of parsed.factIds ?? []) {
    if (factIndex.has(id)) valid.push(id);
    else dropped.push(id);
  }

  return { answer: parsed.answer, answered: parsed.answered, factIds: valid, droppedFactIds: dropped };
}
