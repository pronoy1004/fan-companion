import type { CompetitionCode } from "@/lib/football/types";

/** A team the user follows, scoped to the competition it was picked from. */
export interface FollowedTeam {
  id: number;
  name: string;
  shortName: string;
  tla?: string;
  competition: CompetitionCode;
}

/** The full set of follows + the last time the user caught up. */
export interface Follows {
  teams: FollowedTeam[];
  /** Competitions to surface even without a specific team (e.g. whole-table view). */
  competitions: CompetitionCode[];
  /** ISO timestamp of the last "catch me up", or null if never. */
  lastSeen: string | null;
}

export const EMPTY_FOLLOWS: Follows = {
  teams: [],
  competitions: [],
  lastSeen: null,
};
