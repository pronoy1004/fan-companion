import OpenAI from "openai";

let client: OpenAI | null = null;

/** Lazily-constructed OpenAI client (reads OPENAI_API_KEY from env). */
export function getOpenAI(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set — add it to .env.local for the brief and chat.");
  }
  client ??= new OpenAI();
  return client;
}

/** Model used for brief + chat. Override with OPENAI_MODEL; structured outputs required. */
export const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o";
