"use client";

import { useState } from "react";
import type { ChatAnswer } from "@/lib/ai/chat";
import type { ContextObject, Fact } from "@/lib/context/schema";
import type { Follows } from "@/lib/follows/types";
import { SourceReveal } from "./SourceReveal";

interface Turn {
  question: string;
  answer?: ChatAnswer;
  error?: string;
}

const SUGGESTIONS = [
  "How did we do recently?",
  "Who scored?",
  "When do we play next?",
  "Are we in form?",
];

export function Chat({
  follows,
  context,
  factsById,
}: {
  follows: Follows;
  context: ContextObject;
  factsById: Map<string, Fact>;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true);
    setInput("");
    const idx = turns.length;
    setTurns((t) => [...t, { question: q }]);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ follows, message: q, context }),
      });
      const data = await res.json();
      setTurns((t) =>
        t.map((turn, i) =>
          i === idx
            ? data.error
              ? { ...turn, error: data.error }
              : { ...turn, answer: data.answer as ChatAnswer }
            : turn,
        ),
      );
    } catch (e) {
      setTurns((t) =>
        t.map((turn, i) => (i === idx ? { ...turn, error: String(e) } : turn)),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
        Ask about your teams
      </h3>

      {turns.length === 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => ask(s)}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm hover:border-[var(--muted)]"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 space-y-4">
        {turns.map((turn, i) => (
          <div key={i}>
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--surface-2)] px-4 py-2 text-sm">
              {turn.question}
            </p>
            <div className="mt-2 max-w-[90%]">
              {turn.error ? (
                <p className="text-sm text-red-400">{turn.error}</p>
              ) : turn.answer ? (
                <div className="rounded-2xl rounded-bl-sm border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                  <p className="text-sm leading-relaxed">{turn.answer.answer}</p>
                  {!turn.answer.answered && (
                    <p className="mt-1 text-xs italic text-[var(--muted)]">
                      Not covered by the data we have.
                    </p>
                  )}
                  {turn.answer.factIds.length > 0 && (
                    <SourceReveal factIds={turn.answer.factIds} factsById={factsById} />
                  )}
                </div>
              ) : (
                <p className="text-sm text-[var(--muted)]">Thinking…</p>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="sticky bottom-0 mt-4 flex gap-2 bg-[var(--background)] py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about your teams…"
          className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm outline-none focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="rounded-xl bg-[var(--accent)] px-4 font-semibold text-black disabled:opacity-40"
        >
          Ask
        </button>
      </form>
    </div>
  );
}
