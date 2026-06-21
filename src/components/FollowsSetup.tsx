"use client";

import { useEffect, useState } from "react";
import type { CompetitionCode } from "@/lib/football/types";
import type { Follows, FollowedTeam } from "@/lib/follows/types";
import { isTeamFollowed, toggleTeam } from "@/lib/follows/storage";

interface ApiTeam {
  id: number;
  name: string;
  shortName: string;
  tla: string;
}
interface ApiComp {
  code: CompetitionCode;
  name: string;
  emoji: string;
  teams: ApiTeam[];
}

export function FollowsSetup({
  follows,
  onChange,
  onDone,
}: {
  follows: Follows;
  onChange: (f: Follows) => void;
  onDone: () => void;
}) {
  const [comps, setComps] = useState<ApiComp[] | null>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/teams")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.error) setError(data.error);
        else {
          setComps(data.competitions);
          setLive(!!data.live);
        }
      })
      .catch((e) => !cancelled && setError(String(e)));
    return () => {
      cancelled = true;
    };
  }, []);

  function handleToggle(comp: ApiComp, team: ApiTeam) {
    const ft: FollowedTeam = {
      id: team.id,
      name: team.name,
      shortName: team.shortName,
      tla: team.tla,
      competition: comp.code,
    };
    onChange(toggleTeam(follows, ft));
  }

  const count = follows.teams.length;

  return (
    <div className="mx-auto max-w-md p-5 pb-28">
      <h1 className="text-2xl font-semibold">Who do you follow?</h1>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Pick teams across competitions. Your picks stay on this device.
      </p>
      {!live && (
        <p className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2 text-xs text-[var(--muted)]">
          Running on sample data (no football-data.org key set). Picks and the brief still work.
        </p>
      )}

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {!comps && !error && <p className="mt-6 text-sm text-[var(--muted)]">Loading teams…</p>}

      {comps?.map((comp) => (
        <section key={comp.code} className="mt-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
            {comp.emoji} {comp.name}
          </h2>
          <div className="flex flex-wrap gap-2">
            {comp.teams.map((team) => {
              const on = isTeamFollowed(follows, team.id, comp.code);
              return (
                <button
                  key={`${comp.code}-${team.id}`}
                  onClick={() => handleToggle(comp, team)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition ${
                    on
                      ? "border-[var(--accent)] bg-[var(--accent)] font-medium text-black"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--muted)]"
                  }`}
                >
                  {team.shortName}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <div className="fixed inset-x-0 bottom-0 border-t border-[var(--border)] bg-[var(--background)]/95 p-4 backdrop-blur">
        <button
          onClick={onDone}
          disabled={count === 0}
          className="mx-auto block w-full max-w-md rounded-xl bg-[var(--accent)] py-3 font-semibold text-black disabled:opacity-40"
        >
          {count === 0 ? "Pick at least one team" : `Catch me up on ${count} team${count > 1 ? "s" : ""}`}
        </button>
      </div>
    </div>
  );
}
