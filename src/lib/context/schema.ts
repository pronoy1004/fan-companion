import type { CompetitionCode } from "@/lib/football/types";

/**
 * The ContextObject is the single source of truth handed to the model. Every
 * atomic fact carries a stable `id` and a human-readable `summary`. The AI layer
 * may use ONLY these facts, and must cite their ids. The UI uses the same ids to
 * show "where did this come from" for any brief statement.
 *
 * Fact id conventions:
 *   result:<CODE>:<matchId>
 *   event:<CODE>:<matchId>:<n>
 *   standing:<CODE>:<teamId>
 *   fixture:<CODE>:<matchId>
 *   form:<CODE>:<teamId>
 */

export type FactKind = "result" | "event" | "standing" | "fixture" | "form";

interface BaseFact {
  id: string;
  kind: FactKind;
  competition: CompetitionCode;
  /** One-line, model- and human-readable statement of the fact. */
  summary: string;
}

export interface ResultFact extends BaseFact {
  kind: "result";
  date: string; // ISO
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  /** Followed team(s) involved, by display name. */
  involves: string[];
}

export interface EventFact extends BaseFact {
  kind: "event";
  matchId: number;
  type: "goal" | "yellow" | "red";
  minute: number | null;
  team: string;
  player: string;
  assist?: string;
}

export interface StandingFact extends BaseFact {
  kind: "standing";
  team: string;
  position: number;
  points: number;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalDifference: number;
}

export interface FixtureFact extends BaseFact {
  kind: "fixture";
  date: string; // ISO
  home: string;
  away: string;
  involves: string[];
}

export interface FormFact extends BaseFact {
  kind: "form";
  team: string;
  /** Most-recent-first, e.g. ["W","D","W","W","L"]. */
  last5: string[];
}

export type Fact = ResultFact | EventFact | StandingFact | FixtureFact | FormFact;

export interface CompetitionCoverage {
  code: CompetitionCode;
  name: string;
  hasStandings: boolean;
  finishedCount: number;
  upcomingCount: number;
  /** Plain-English note, e.g. "season over" or "tournament not started". */
  note: string;
}

export interface ContextObject {
  generatedAt: string;
  lastSeen: string | null;
  /** How far back results were gathered, ISO. */
  windowFrom: string;
  dataSource: "live" | "mock";
  follows: {
    teams: Array<{ name: string; competition: CompetitionCode }>;
    competitions: CompetitionCode[];
  };
  facts: Fact[];
  coverage: CompetitionCoverage[];
}

/** Quick lookup of a fact by id (used to validate AI citations). */
export function indexFacts(ctx: ContextObject): Map<string, Fact> {
  return new Map(ctx.facts.map((f) => [f.id, f]));
}
