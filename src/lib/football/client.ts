import { cached, CACHE_TTL } from "./cache";
import {
  type ApiMatch,
  type ApiMatchDetail,
  type ApiMatchesResponse,
  type ApiStandingsResponse,
  type ApiStandingRow,
  type ApiTeamRef,
  type ApiTeamsResponse,
  type CompetitionCode,
} from "./types";
import { mockClient, isMockEnabled } from "./mock";

const BASE_URL = "https://api.football-data.org/v4";

/** Whether we're running against the real API or the built-in mock dataset. */
export function usingLiveData(): boolean {
  return !isMockEnabled();
}

/**
 * Rate-limit-friendly fetch. The free tier allows ~10 req/min, so we serialize
 * outbound calls behind a single promise chain with a small spacing delay. Almost
 * everything is served from cache anyway; this only paces genuine cache misses.
 */
const MIN_SPACING_MS = 6500;
let chain: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;

function schedule<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = lastRequestAt + MIN_SPACING_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastRequestAt = Date.now();
    return task();
  });
  // Keep the chain alive regardless of individual task outcome.
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function apiGet<T>(path: string): Promise<T> {
  const key = process.env.FOOTBALL_DATA_API_KEY;
  if (!key) throw new Error("FOOTBALL_DATA_API_KEY is not set");

  return schedule(async () => {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { "X-Auth-Token": key },
    });
    if (res.status === 429) {
      throw new Error(
        "football-data.org rate limit hit (free tier ~10 req/min). Try again shortly; results are cached.",
      );
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`football-data.org ${res.status} for ${path}: ${body.slice(0, 200)}`);
    }
    return (await res.json()) as T;
  });
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export interface FootballClient {
  getTeams(code: CompetitionCode): Promise<ApiTeamRef[]>;
  getStandings(code: CompetitionCode): Promise<ApiStandingRow[]>;
  getFinishedMatches(code: CompetitionCode, daysBack: number): Promise<ApiMatch[]>;
  getUpcomingMatches(code: CompetitionCode, daysAhead: number): Promise<ApiMatch[]>;
  getMatchDetail(matchId: number): Promise<ApiMatchDetail>;
}

const liveClient: FootballClient = {
  async getTeams(code) {
    return cached(`teams:${code}`, CACHE_TTL.teams, async () => {
      const data = await apiGet<ApiTeamsResponse>(`/competitions/${code}/teams`);
      return data.teams ?? [];
    });
  },

  async getStandings(code) {
    return cached(`standings:${code}`, CACHE_TTL.standings, async () => {
      const data = await apiGet<ApiStandingsResponse>(`/competitions/${code}/standings`);
      const total = data.standings?.find((s) => s.type === "TOTAL") ?? data.standings?.[0];
      return total?.table ?? [];
    });
  },

  async getFinishedMatches(code, daysBack) {
    const to = new Date();
    const from = new Date(Date.now() - daysBack * 86400000);
    const range = `dateFrom=${isoDate(from)}&dateTo=${isoDate(to)}`;
    return cached(`finished:${code}:${isoDate(from)}:${isoDate(to)}`, CACHE_TTL.matches, async () => {
      const data = await apiGet<ApiMatchesResponse>(
        `/competitions/${code}/matches?status=FINISHED&${range}`,
      );
      return data.matches ?? [];
    });
  },

  async getUpcomingMatches(code, daysAhead) {
    const from = new Date();
    const to = new Date(Date.now() + daysAhead * 86400000);
    const range = `dateFrom=${isoDate(from)}&dateTo=${isoDate(to)}`;
    return cached(`upcoming:${code}:${isoDate(from)}:${isoDate(to)}`, CACHE_TTL.matches, async () => {
      const data = await apiGet<ApiMatchesResponse>(
        `/competitions/${code}/matches?status=SCHEDULED&${range}`,
      );
      return data.matches ?? [];
    });
  },

  async getMatchDetail(matchId) {
    return cached(`match:${matchId}`, CACHE_TTL.matchDetail, async () => {
      return apiGet<ApiMatchDetail>(`/matches/${matchId}`);
    });
  },
};

/** The active client: live when a key is present, otherwise the offline mock. */
export function getFootballClient(): FootballClient {
  return isMockEnabled() ? mockClient : liveClient;
}
