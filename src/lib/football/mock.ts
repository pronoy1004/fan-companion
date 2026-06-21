import {
  type ApiMatch,
  type ApiMatchDetail,
  type ApiStandingRow,
  type ApiTeamRef,
  type CompetitionCode,
} from "./types";
import type { FootballClient } from "./client";

/**
 * Offline dataset used when FOOTBALL_DATA_API_KEY is unset, so the app runs end
 * to end with zero signup. Match dates are generated relative to "now" so the
 * brief always has recent results and near fixtures to talk about, whenever it runs.
 *
 * This is fictional sample data, clearly labeled as such in the UI/coverage.
 */

export function isMockEnabled(): boolean {
  return !process.env.FOOTBALL_DATA_API_KEY;
}

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString();
}
function daysFromNow(n: number): string {
  return new Date(Date.now() + n * 86400000).toISOString();
}

const T = (id: number, name: string, tla: string, shortName?: string): ApiTeamRef => ({
  id,
  name,
  tla,
  shortName: shortName ?? name,
});

// --- Teams -----------------------------------------------------------------
const PL_TEAMS: ApiTeamRef[] = [
  T(57, "Arsenal FC", "ARS", "Arsenal"),
  T(64, "Liverpool FC", "LIV", "Liverpool"),
  T(65, "Manchester City FC", "MCI", "Man City"),
  T(61, "Chelsea FC", "CHE", "Chelsea"),
  T(73, "Tottenham Hotspur FC", "TOT", "Tottenham"),
  T(66, "Manchester United FC", "MUN", "Man United"),
  T(67, "Newcastle United FC", "NEW", "Newcastle"),
  T(58, "Aston Villa FC", "AVL", "Aston Villa"),
];

const CL_TEAMS: ApiTeamRef[] = [
  T(86, "Real Madrid CF", "RMA", "Real Madrid"),
  T(5, "FC Bayern München", "BAY", "Bayern"),
  T(524, "Paris Saint-Germain FC", "PSG", "PSG"),
  T(81, "FC Barcelona", "BAR", "Barcelona"),
  T(108, "FC Internazionale Milano", "INT", "Inter"),
  T(57, "Arsenal FC", "ARS", "Arsenal"),
  T(65, "Manchester City FC", "MCI", "Man City"),
  T(64, "Liverpool FC", "LIV", "Liverpool"),
];

const WC_TEAMS: ApiTeamRef[] = [
  T(764, "Brazil", "BRA"),
  T(762, "Argentina", "ARG"),
  T(773, "France", "FRA"),
  T(770, "England", "ENG"),
  T(760, "Spain", "ESP"),
  T(759, "Germany", "GER"),
  T(765, "Portugal", "POR"),
  T(8601, "Netherlands", "NED"),
];

const TEAMS: Record<CompetitionCode, ApiTeamRef[]> = {
  PL: PL_TEAMS,
  CL: CL_TEAMS,
  WC: WC_TEAMS,
};

function ref(code: CompetitionCode, tla: string): ApiTeamRef {
  const t = TEAMS[code].find((x) => x.tla === tla);
  if (!t) throw new Error(`mock: unknown team ${tla} in ${code}`);
  return t;
}

// --- Standings -------------------------------------------------------------
function row(
  position: number,
  team: ApiTeamRef,
  played: number,
  won: number,
  draw: number,
  lost: number,
  gf: number,
  ga: number,
  form: string,
): ApiStandingRow {
  return {
    position,
    team,
    playedGames: played,
    won,
    draw,
    lost,
    points: won * 3 + draw,
    goalsFor: gf,
    goalsAgainst: ga,
    goalDifference: gf - ga,
    form,
  };
}

const STANDINGS: Record<CompetitionCode, ApiStandingRow[]> = {
  PL: [
    row(1, ref("PL", "LIV"), 38, 27, 7, 4, 84, 38, "W,W,W,D,W"),
    row(2, ref("PL", "ARS"), 38, 26, 8, 4, 79, 35, "W,D,W,W,L"),
    row(3, ref("PL", "MCI"), 38, 24, 7, 7, 77, 44, "W,L,W,W,D"),
    row(4, ref("PL", "CHE"), 38, 20, 9, 9, 66, 47, "D,W,W,L,W"),
    row(5, ref("PL", "NEW"), 38, 20, 6, 12, 68, 52, "W,W,L,W,W"),
    row(6, ref("PL", "AVL"), 38, 19, 8, 11, 61, 51, "L,D,W,W,D"),
    row(7, ref("PL", "TOT"), 38, 17, 7, 14, 64, 58, "L,W,D,L,W"),
    row(8, ref("PL", "MUN"), 38, 15, 9, 14, 54, 55, "D,L,W,D,L"),
  ],
  CL: [
    // Single league-phase style table (subset).
    row(1, ref("CL", "RMA"), 8, 7, 0, 1, 21, 8, "W,W,W,L,W"),
    row(2, ref("CL", "BAY"), 8, 6, 1, 1, 20, 9, "W,D,W,W,W"),
    row(3, ref("CL", "ARS"), 8, 6, 1, 1, 16, 6, "W,W,D,W,W"),
    row(4, ref("CL", "PSG"), 8, 5, 2, 1, 17, 10, "D,W,W,D,W"),
    row(5, ref("CL", "LIV"), 8, 5, 1, 2, 14, 9, "W,L,W,W,D"),
    row(6, ref("CL", "BAR"), 8, 5, 0, 3, 19, 13, "W,L,W,L,W"),
    row(7, ref("CL", "INT"), 8, 4, 2, 2, 12, 8, "D,W,D,W,L"),
    row(8, ref("CL", "MCI"), 8, 4, 1, 3, 15, 11, "L,W,W,L,W"),
  ],
  // World Cup not started: no standings yet (group stage pending).
  WC: [],
};

// --- Matches ---------------------------------------------------------------
let MID = 700000;
function mkMatch(
  code: CompetitionCode,
  home: ApiTeamRef,
  away: ApiTeamRef,
  hg: number | null,
  ag: number | null,
  utcDate: string,
  finished: boolean,
  matchday: number | null,
  stage?: string,
): ApiMatch {
  const winner =
    hg == null || ag == null
      ? null
      : hg > ag
        ? "HOME_TEAM"
        : ag > hg
          ? "AWAY_TEAM"
          : "DRAW";
  return {
    id: ++MID,
    utcDate,
    status: finished ? "FINISHED" : "SCHEDULED",
    matchday,
    stage,
    competition: { id: 0, name: code, code },
    homeTeam: home,
    awayTeam: away,
    score: { winner, fullTime: { home: hg, away: ag } },
  };
}

const FINISHED: ApiMatch[] = [
  // Premier League — final matchday results (season just ended).
  mkMatch("PL", ref("PL", "ARS"), ref("PL", "NEW"), 2, 1, daysAgo(4), true, 38),
  mkMatch("PL", ref("PL", "LIV"), ref("PL", "CHE"), 3, 1, daysAgo(4), true, 38),
  mkMatch("PL", ref("PL", "TOT"), ref("PL", "MCI"), 0, 2, daysAgo(5), true, 38),
  mkMatch("PL", ref("PL", "MUN"), ref("PL", "AVL"), 1, 1, daysAgo(5), true, 38),
  // Champions League — final.
  mkMatch("CL", ref("CL", "ARS"), ref("CL", "RMA"), 2, 0, daysAgo(9), true, null, "FINAL"),
];

const UPCOMING: ApiMatch[] = [
  // World Cup opening fixtures (tournament starts soon).
  mkMatch("WC", ref("WC", "BRA"), ref("WC", "ENG"), null, null, daysFromNow(7), false, null, "GROUP_STAGE"),
  mkMatch("WC", ref("WC", "ARG"), ref("WC", "GER"), null, null, daysFromNow(8), false, null, "GROUP_STAGE"),
  mkMatch("WC", ref("WC", "FRA"), ref("WC", "NED"), null, null, daysFromNow(9), false, null, "GROUP_STAGE"),
  mkMatch("WC", ref("WC", "ESP"), ref("WC", "POR"), null, null, daysFromNow(10), false, null, "GROUP_STAGE"),
];

// --- Match details (goals + cards) -----------------------------------------
const MATCH_DETAILS: Record<number, Partial<ApiMatchDetail>> = {};
function detailFor(m: ApiMatch): ApiMatchDetail {
  const extra = MATCH_DETAILS[m.id] ?? {};
  return { ...m, goals: extra.goals ?? [], bookings: extra.bookings ?? [] };
}

// Attach goals/cards to the two headline finished games.
{
  const arsNew = FINISHED[0];
  MATCH_DETAILS[arsNew.id] = {
    goals: [
      { minute: 23, team: { id: 57, name: "Arsenal FC" }, scorer: { id: 1, name: "Bukayo Saka" } },
      { minute: 58, team: { id: 67, name: "Newcastle United FC" }, scorer: { id: 2, name: "Alexander Isak" } },
      { minute: 81, team: { id: 57, name: "Arsenal FC" }, scorer: { id: 3, name: "Kai Havertz" } },
    ],
    bookings: [
      { minute: 64, team: { id: 67, name: "Newcastle United FC" }, player: { id: 4, name: "Bruno Guimarães" }, card: "YELLOW_CARD" },
    ],
  };
  const clFinal = FINISHED[4];
  MATCH_DETAILS[clFinal.id] = {
    goals: [
      { minute: 36, team: { id: 57, name: "Arsenal FC" }, scorer: { id: 5, name: "Martin Ødegaard" } },
      { minute: 72, team: { id: 57, name: "Arsenal FC" }, scorer: { id: 1, name: "Bukayo Saka" }, assist: { id: 6, name: "Declan Rice" } },
    ],
    bookings: [
      { minute: 88, team: { id: 86, name: "Real Madrid CF" }, player: { id: 7, name: "Jude Bellingham" }, card: "YELLOW_CARD" },
    ],
  };
}

function withinDaysBack(utcDate: string, daysBack: number): boolean {
  const t = new Date(utcDate).getTime();
  return t >= Date.now() - daysBack * 86400000 && t <= Date.now();
}
function withinDaysAhead(utcDate: string, daysAhead: number): boolean {
  const t = new Date(utcDate).getTime();
  return t > Date.now() && t <= Date.now() + daysAhead * 86400000;
}

export const mockClient: FootballClient = {
  async getTeams(code) {
    return TEAMS[code] ?? [];
  },
  async getStandings(code) {
    return STANDINGS[code] ?? [];
  },
  async getFinishedMatches(code, daysBack) {
    return FINISHED.filter(
      (m) => m.competition?.code === code && withinDaysBack(m.utcDate, daysBack),
    );
  },
  async getUpcomingMatches(code, daysAhead) {
    return UPCOMING.filter(
      (m) => m.competition?.code === code && withinDaysAhead(m.utcDate, daysAhead),
    );
  },
  async getMatchDetail(matchId) {
    const m = [...FINISHED, ...UPCOMING].find((x) => x.id === matchId);
    if (!m) throw new Error(`mock: unknown match ${matchId}`);
    return detailFor(m);
  },
};
