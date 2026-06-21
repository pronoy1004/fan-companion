"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Brief as BriefData } from "@/lib/ai/brief";
import type { ContextObject, Fact } from "@/lib/context/schema";
import { EMPTY_FOLLOWS, type Follows } from "@/lib/follows/types";
import { loadFollows, saveFollows, markSeen } from "@/lib/follows/storage";
import { FollowsSetup } from "@/components/FollowsSetup";
import { Brief } from "@/components/Brief";
import { Chat } from "@/components/Chat";

type View = "loading" | "setup" | "brief";

export default function Home() {
  const [view, setView] = useState<View>("loading");
  const [follows, setFollows] = useState<Follows>(EMPTY_FOLLOWS);

  const [brief, setBrief] = useState<BriefData | null>(null);
  const [context, setContext] = useState<ContextObject | null>(null);
  const [briefBusy, setBriefBusy] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  // Monotonic request id so a stale/duplicate fetch can't overwrite a newer one
  // (and so React strict-mode's double-invoke doesn't double-apply results).
  const reqId = useRef(0);

  // Fetch the brief imperatively. Triggered on mount (if follows exist), on
  // "catch me up", and on "try again" — never from an effect that watches its
  // own loading state (which self-cancels).
  const fetchBrief = useCallback(async (f: Follows) => {
    const id = ++reqId.current;
    setBrief(null);
    setContext(null);
    setBriefError(null);
    setBriefBusy(true);
    try {
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ follows: f }),
      });
      const data = await res.json();
      if (id !== reqId.current) return; // a newer request superseded this one
      if (data.error) {
        setBriefError(data.error);
      } else {
        setBrief(data.brief as BriefData);
        setContext(data.context as ContextObject);
        const seen = markSeen(f);
        setFollows(seen);
        saveFollows(seen);
      }
    } catch (e) {
      if (id === reqId.current) setBriefError(String(e));
    } finally {
      if (id === reqId.current) setBriefBusy(false);
    }
  }, []);

  // Load persisted follows on mount; if any exist, go straight to the brief.
  useEffect(() => {
    const f = loadFollows();
    setFollows(f);
    if (f.teams.length > 0) {
      setView("brief");
      void fetchBrief(f);
    } else {
      setView("setup");
    }
  }, [fetchBrief]);

  const factsById = useMemo(() => {
    const m = new Map<string, Fact>();
    for (const f of context?.facts ?? []) m.set(f.id, f);
    return m;
  }, [context]);

  function handleSaveFollows(f: Follows) {
    setFollows(f);
    saveFollows(f);
  }

  function goToBrief() {
    setView("brief");
    void fetchBrief(follows);
  }

  function editFollows() {
    setView("setup");
  }

  if (view === "loading") {
    return (
      <main className="flex min-h-dvh items-center justify-center text-[var(--muted)]">
        Loading…
      </main>
    );
  }

  if (view === "setup") {
    return (
      <FollowsSetup follows={follows} onChange={handleSaveFollows} onDone={goToBrief} />
    );
  }

  return (
    <main className="mx-auto max-w-md p-5 pb-10">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Catch me up</h1>
          <p className="text-xs text-[var(--muted)]">
            {follows.teams.map((t) => t.shortName).join(" · ")}
          </p>
        </div>
        <button
          onClick={editFollows}
          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)] hover:border-[var(--muted)]"
        >
          Edit
        </button>
      </header>

      {briefBusy && (
        <p className="text-sm text-[var(--muted)]">Reading the data and writing your brief…</p>
      )}
      {briefError && (
        <div className="rounded-xl border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">
          <p className="font-medium">Couldn&apos;t build the brief.</p>
          <p className="mt-1 text-red-400">{briefError}</p>
          <button onClick={goToBrief} className="mt-3 text-xs underline">
            Try again
          </button>
        </div>
      )}

      {brief && context && (
        <>
          {context.dataSource === "mock" && (
            <p className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2 text-xs text-[var(--muted)]">
              Sample data — set FOOTBALL_DATA_API_KEY for live results.
            </p>
          )}
          <Brief brief={brief} factsById={factsById} />
          <Chat follows={follows} context={context} factsById={factsById} />
        </>
      )}
    </main>
  );
}
