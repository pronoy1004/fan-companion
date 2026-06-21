import { getFootballClient, usingLiveData } from "@/lib/football/client";
import { COMPETITIONS, type CompetitionCode } from "@/lib/football/types";
import type { ApiMatch } from "@/lib/football/types";
import type { Follows } from "@/lib/follows/types";
import {
  type ContextObject,
  type Fact,
  type CompetitionCoverage,
  type ResultFact,
  type FixtureFact,
  type StandingFact,
  type FormFact,
  type EventFact,
} from "./schema";

const RESULTS_WINDOW_DAYS = 14; // how far back we look for finished matches
const FIXTURES_WINDOW_DAYS = 14; // how far ahead we look for upcoming matches
const MAX_DETAIL_FETCHES = 4; // cap match-detail calls to respect rate limits

function teamName(t: { shortName?: string; name: string }) {
  return t.shortName ?? t.name;
}

function involvesFollowed(m: ApiMatch, followedIds: Set<number>): string[] {
  const out: string[] = [];
  if (followedIds.has(m.homeTeam.id)) out.push(teamName(m.homeTeam));
  if (followedIds.has(m.awayTeam.id)) out.push(teamName(m.awayTeam));
  return out;
}

/**
 * Build the grounded ContextObject for a user's follows since `lastSeen`.
 * Only structured, fetched facts go in — nothing inferred or invented.
 */
export async function buildContext(follows: Follows): Promise<ContextObject> {
  const client = getFootballClient();
  const now = Date.now();

  // Results window: since last visit, but bounded so it stays compact and we
  // still say something useful on a first visit.
  const sinceLast = follows.lastSeen ? now - new Date(follows.lastSeen).getTime() : Infinity;
  const daysBack = Math.min(RESULTS_WINDOW_DAYS, Math.max(3, Math.ceil(sinceLast / 86400000)));
  const windowFrom = new Date(now - daysBack * 86400000).toISOString();

  // Which competitions to cover: explicitly followed + any followed team's comp.
  const comps = new Set<CompetitionCode>(follows.competitions);
  for (const t of follows.teams) comps.add(t.competition);

  // Followed team ids per competition (for filtering matches).
  const followedByComp = new Map<CompetitionCode, Set<number>>();
  for (const t of follows.teams) {
    if (!followedByComp.has(t.competition)) followedByComp.set(t.competition, new Set());
    followedByComp.get(t.competition)!.add(t.id);
  }

  const facts: Fact[] = [];
  const coverage: CompetitionCoverage[] = [];
  let detailBudget = MAX_DETAIL_FETCHES;

  for (const code of comps) {
    const followedIds = followedByComp.get(code) ?? new Set<number>();
    const hasTeamFilter = followedIds.size > 0;

    const [standings, finishedAll, upcomingAll] = await Promise.all([
      client.getStandings(code),
      client.getFinishedMatches(code, daysBack),
      client.getUpcomingMatches(code, FIXTURES_WINDOW_DAYS),
    ]);

    const finished = hasTeamFilter
      ? finishedAll.filter((m) => followedIds.has(m.homeTeam.id) || followedIds.has(m.awayTeam.id))
      : finishedAll.slice(0, 6);
    const upcoming = hasTeamFilter
      ? upcomingAll.filter((m) => followedIds.has(m.homeTeam.id) || followedIds.has(m.awayTeam.id))
      : upcomingAll.slice(0, 6);

    // --- Result facts (+ key events from match detail) ---
    for (const m of finished) {
      const involves = hasTeamFilter ? involvesFollowed(m, followedIds) : [];
      const hs = m.score.fullTime.home ?? 0;
      const as = m.score.fullTime.away ?? 0;
      const rf: ResultFact = {
        id: `result:${code}:${m.id}`,
        kind: "result",
        competition: code,
        date: m.utcDate,
        home: teamName(m.homeTeam),
        away: teamName(m.awayTeam),
        homeScore: hs,
        awayScore: as,
        involves,
        summary: `${COMPETITIONS[code].name}: ${teamName(m.homeTeam)} ${hs}-${as} ${teamName(m.awayTeam)} (${m.utcDate.slice(0, 10)})`,
      };
      facts.push(rf);

      // Pull goals/cards for followed-team results, within budget.
      if (detailBudget > 0 && (involves.length > 0 || !hasTeamFilter)) {
        detailBudget--;
        try {
          const detail = await client.getMatchDetail(m.id);
          let n = 0;
          for (const g of detail.goals ?? []) {
            const ef: EventFact = {
              id: `event:${code}:${m.id}:${n++}`,
              kind: "event",
              competition: code,
              matchId: m.id,
              type: "goal",
              minute: g.minute ?? null,
              team: g.team.name,
              player: g.scorer.name,
              assist: g.assist?.name,
              summary:
                `Goal ${g.minute ?? "?"}' — ${g.scorer.name} (${g.team.name})` +
                (g.assist ? `, assist ${g.assist.name}` : ""),
            };
            facts.push(ef);
          }
          for (const b of detail.bookings ?? []) {
            const isRed = b.card.includes("RED");
            const ef: EventFact = {
              id: `event:${code}:${m.id}:${n++}`,
              kind: "event",
              competition: code,
              matchId: m.id,
              type: isRed ? "red" : "yellow",
              minute: b.minute ?? null,
              team: b.team.name,
              player: b.player.name,
              summary: `${isRed ? "Red" : "Yellow"} card ${b.minute ?? "?"}' — ${b.player.name} (${b.team.name})`,
            };
            facts.push(ef);
          }
        } catch {
          // Detail fetch failed (rate limit / missing) — skip events, keep result.
        }
      }
    }

    // --- Fixture facts ---
    for (const m of upcoming) {
      const ff: FixtureFact = {
        id: `fixture:${code}:${m.id}`,
        kind: "fixture",
        competition: code,
        date: m.utcDate,
        home: teamName(m.homeTeam),
        away: teamName(m.awayTeam),
        involves: hasTeamFilter ? involvesFollowed(m, followedIds) : [],
        summary: `${COMPETITIONS[code].name} fixture: ${teamName(m.homeTeam)} vs ${teamName(m.awayTeam)} on ${m.utcDate.slice(0, 10)}`,
      };
      facts.push(ff);
    }

    // --- Standing + form facts (for followed teams; top rows otherwise) ---
    const rows = hasTeamFilter
      ? standings.filter((r) => followedIds.has(r.team.id))
      : standings.slice(0, 4);
    for (const r of rows) {
      const sf: StandingFact = {
        id: `standing:${code}:${r.team.id}`,
        kind: "standing",
        competition: code,
        team: teamName(r.team),
        position: r.position,
        points: r.points,
        played: r.playedGames,
        won: r.won,
        draw: r.draw,
        lost: r.lost,
        goalDifference: r.goalDifference,
        summary: `${COMPETITIONS[code].name} table: ${teamName(r.team)} #${r.position}, ${r.points} pts from ${r.playedGames} (${r.won}W-${r.draw}D-${r.lost}L, GD ${r.goalDifference})`,
      };
      facts.push(sf);

      if (r.form) {
        const last5 = r.form.split(",").map((s) => s.trim()).filter(Boolean);
        const formFact: FormFact = {
          id: `form:${code}:${r.team.id}`,
          kind: "form",
          competition: code,
          team: teamName(r.team),
          last5,
          summary: `${teamName(r.team)} recent form (most recent first): ${last5.join(" ")}`,
        };
        facts.push(formFact);
      }
    }

    // --- Coverage note ---
    const hasStandings = standings.length > 0;
    let note: string;
    if (!hasStandings && upcomingAll.length > 0 && finishedAll.length === 0) {
      note = "tournament not started — no results or table yet, only upcoming fixtures";
    } else if (finished.length === 0 && upcoming.length === 0) {
      note = "no recent matches or near fixtures for your follows (likely off-season or a break)";
    } else if (finished.length === 0) {
      note = "no recent results in window; upcoming fixtures only";
    } else {
      note = "results, table, and fixtures available";
    }
    coverage.push({
      code,
      name: COMPETITIONS[code].name,
      hasStandings,
      finishedCount: finished.length,
      upcomingCount: upcoming.length,
      note,
    });
  }

  return {
    generatedAt: new Date(now).toISOString(),
    lastSeen: follows.lastSeen,
    windowFrom,
    dataSource: usingLiveData() ? "live" : "mock",
    follows: {
      teams: follows.teams.map((t) => ({ name: t.shortName, competition: t.competition })),
      competitions: Array.from(comps),
    },
    facts,
    coverage,
  };
}
