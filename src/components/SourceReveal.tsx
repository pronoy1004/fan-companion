"use client";

import { useState } from "react";
import type { Fact } from "@/lib/context/schema";

/**
 * Tap-to-reveal "sources" view — the visible-grounding centerpiece. Given the
 * fact ids behind a statement, it shows the exact structured facts they map to.
 */
export function SourceReveal({
  factIds,
  factsById,
}: {
  factIds: string[];
  factsById: Map<string, Fact>;
}) {
  const [open, setOpen] = useState(false);
  const facts = factIds.map((id) => factsById.get(id)).filter((f): f is Fact => !!f);

  if (facts.length === 0) {
    return <span className="text-xs text-[var(--muted)]">no sources</span>;
  }

  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="text-xs font-medium text-[var(--accent)] hover:underline"
        aria-expanded={open}
      >
        {open ? "▾ hide sources" : `▸ ${facts.length} source${facts.length > 1 ? "s" : ""}`}
      </button>
      {open && (
        <ul className="mt-2 space-y-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
          {facts.map((f) => (
            <li key={f.id} className="text-xs leading-relaxed">
              <span className="mr-1 rounded bg-[var(--surface)] px-1 py-0.5 font-mono text-[10px] text-[var(--muted)]">
                {f.id}
              </span>
              <span className="text-[var(--foreground)]">{f.summary}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
