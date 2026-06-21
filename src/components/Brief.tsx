"use client";

import type { Brief as BriefData } from "@/lib/ai/brief";
import type { Fact } from "@/lib/context/schema";
import { SourceReveal } from "./SourceReveal";

export function Brief({
  brief,
  factsById,
}: {
  brief: BriefData;
  factsById: Map<string, Fact>;
}) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold leading-snug">{brief.headline}</h2>
      {brief.points.length === 0 && (
        <p className="text-sm text-[var(--muted)]">
          Nothing notable in the window for your follows right now.
        </p>
      )}
      <ul className="space-y-3">
        {brief.points.map((p, i) => (
          <li
            key={i}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-[15px] leading-relaxed">{p.text}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              <span className="font-medium text-[var(--foreground)]">Why it matters: </span>
              {p.whyItMatters}
            </p>
            <SourceReveal factIds={p.factIds} factsById={factsById} />
          </li>
        ))}
      </ul>
    </div>
  );
}
