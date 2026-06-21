"use client";

import { EMPTY_FOLLOWS, type Follows, type FollowedTeam } from "./types";
import { isCompetitionCode, type CompetitionCode } from "@/lib/football/types";

// No DB in v1: follows + last-seen live entirely in localStorage.
const STORAGE_KEY = "fan-companion:follows:v1";

export function loadFollows(): Follows {
  if (typeof window === "undefined") return EMPTY_FOLLOWS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_FOLLOWS;
    const parsed = JSON.parse(raw) as Partial<Follows>;
    return normalize(parsed);
  } catch {
    return EMPTY_FOLLOWS;
  }
}

export function saveFollows(follows: Follows): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(follows));
  } catch {
    // Quota / private mode — non-fatal.
  }
}

/** Defensive normalization so stale/garbled storage can't crash the app. */
function normalize(parsed: Partial<Follows>): Follows {
  const teams: FollowedTeam[] = Array.isArray(parsed.teams)
    ? parsed.teams.filter(
        (t): t is FollowedTeam =>
          !!t &&
          typeof t.id === "number" &&
          typeof t.name === "string" &&
          typeof t.competition === "string" &&
          isCompetitionCode(t.competition),
      )
    : [];
  const competitions: CompetitionCode[] = Array.isArray(parsed.competitions)
    ? parsed.competitions.filter((c): c is CompetitionCode => typeof c === "string" && isCompetitionCode(c))
    : [];
  const lastSeen = typeof parsed.lastSeen === "string" ? parsed.lastSeen : null;
  return { teams, competitions, lastSeen };
}

export function toggleTeam(follows: Follows, team: FollowedTeam): Follows {
  const exists = follows.teams.some((t) => t.id === team.id && t.competition === team.competition);
  const teams = exists
    ? follows.teams.filter((t) => !(t.id === team.id && t.competition === team.competition))
    : [...follows.teams, team];
  // Auto-track the competition of any followed team.
  const competitions = Array.from(new Set([...follows.competitions, team.competition]));
  return { ...follows, teams, competitions };
}

export function isTeamFollowed(follows: Follows, id: number, competition: CompetitionCode): boolean {
  return follows.teams.some((t) => t.id === id && t.competition === competition);
}

export function markSeen(follows: Follows): Follows {
  return { ...follows, lastSeen: new Date().toISOString() };
}
