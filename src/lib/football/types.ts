// Subset of the football-data.org v4 API shapes we actually consume.
// Docs: https://www.football-data.org/documentation/api

/** Competition codes available on the free tier that we support in v1. */
export const COMPETITIONS = {
  PL: { code: "PL", name: "Premier League", emoji: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  CL: { code: "CL", name: "UEFA Champions League", emoji: "⭐" },
  WC: { code: "WC", name: "FIFA World Cup", emoji: "🌍" },
} as const;

export type CompetitionCode = keyof typeof COMPETITIONS;

export const COMPETITION_CODES = Object.keys(COMPETITIONS) as CompetitionCode[];

export function isCompetitionCode(value: string): value is CompetitionCode {
  return value in COMPETITIONS;
}

export interface ApiTeamRef {
  id: number;
  name: string;
  shortName?: string;
  tla?: string;
  crest?: string;
}

export interface ApiScore {
  winner: "HOME_TEAM" | "AWAY_TEAM" | "DRAW" | null;
  duration?: string;
  fullTime: { home: number | null; away: number | null };
  halfTime?: { home: number | null; away: number | null };
}

export type MatchStatus =
  | "SCHEDULED"
  | "TIMED"
  | "IN_PLAY"
  | "PAUSED"
  | "FINISHED"
  | "SUSPENDED"
  | "POSTPONED"
  | "CANCELLED"
  | "AWARDED";

export interface ApiMatch {
  id: number;
  utcDate: string;
  status: MatchStatus;
  matchday: number | null;
  stage?: string;
  group?: string | null;
  competition?: { id: number; name: string; code: string; emblem?: string };
  homeTeam: ApiTeamRef;
  awayTeam: ApiTeamRef;
  score: ApiScore;
}

export interface ApiGoal {
  minute: number | null;
  injuryTime?: number | null;
  type?: string;
  team: { id: number; name: string };
  scorer: { id: number; name: string };
  assist?: { id: number; name: string } | null;
}

export interface ApiBooking {
  minute: number | null;
  team: { id: number; name: string };
  player: { id: number; name: string };
  card: "YELLOW_CARD" | "RED_CARD" | "YELLOW_RED_CARD" | string;
}

/** /matches/{id} returns a match enriched with goals + bookings. */
export interface ApiMatchDetail extends ApiMatch {
  goals?: ApiGoal[];
  bookings?: ApiBooking[];
}

export interface ApiStandingRow {
  position: number;
  team: ApiTeamRef;
  playedGames: number;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  /** e.g. "W,W,D,L,W" — last games, most recent first per the API. */
  form?: string | null;
}

export interface ApiStandingsResponse {
  competition: { id: number; name: string; code: string; emblem?: string };
  season?: { startDate?: string; endDate?: string; currentMatchday?: number | null };
  standings: Array<{
    stage?: string;
    type: "TOTAL" | "HOME" | "AWAY" | string;
    group?: string | null;
    table: ApiStandingRow[];
  }>;
}

export interface ApiMatchesResponse {
  competition?: { id: number; name: string; code: string };
  matches: ApiMatch[];
}

export interface ApiTeamsResponse {
  competition?: { id: number; name: string; code: string };
  season?: { startDate?: string; endDate?: string };
  teams: ApiTeamRef[];
}
