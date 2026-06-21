/**
 * Build-step-2 verify: print latest results, current standings, and upcoming
 * fixtures for a chosen team across the supported competitions.
 *
 *   npx tsx scripts/verify-data.ts Arsenal
 *
 * Runs against football-data.org if FOOTBALL_DATA_API_KEY is set, otherwise the
 * built-in mock dataset.
 */
import { getFootballClient, usingLiveData } from "../src/lib/football/client";
import { COMPETITION_CODES, COMPETITIONS } from "../src/lib/football/types";

function matchName(t: { shortName?: string; name: string }) {
  return t.shortName ?? t.name;
}

async function main() {
  const query = (process.argv[2] ?? "Arsenal").toLowerCase();
  const client = getFootballClient();

  console.log(`\nData source: ${usingLiveData() ? "football-data.org (LIVE)" : "MOCK dataset"}`);
  console.log(`Searching for team matching: "${process.argv[2] ?? "Arsenal"}"\n`);

  for (const code of COMPETITION_CODES) {
    const comp = COMPETITIONS[code];
    const teams = await client.getTeams(code);
    const team = teams.find(
      (t) =>
        t.name.toLowerCase().includes(query) ||
        (t.shortName ?? "").toLowerCase().includes(query) ||
        (t.tla ?? "").toLowerCase() === query,
    );
    if (!team) continue;

    console.log(`\n=== ${comp.emoji} ${comp.name} — ${matchName(team)} ===`);

    const standings = await client.getStandings(code);
    const rowEntry = standings.find((r) => r.team.id === team.id);
    if (rowEntry) {
      console.log(
        `  Standing: #${rowEntry.position}, ${rowEntry.points} pts ` +
          `(${rowEntry.won}W-${rowEntry.draw}D-${rowEntry.lost}L, GD ${rowEntry.goalDifference}), form ${rowEntry.form ?? "n/a"}`,
      );
    } else {
      console.log(`  Standing: not available (competition may not have started)`);
    }

    const finished = await client.getFinishedMatches(code, 30);
    const teamResults = finished.filter(
      (m) => m.homeTeam.id === team.id || m.awayTeam.id === team.id,
    );
    console.log(`  Recent results (last 30d): ${teamResults.length}`);
    for (const m of teamResults) {
      console.log(
        `    ${m.utcDate.slice(0, 10)}  ${matchName(m.homeTeam)} ${m.score.fullTime.home}-${m.score.fullTime.away} ${matchName(m.awayTeam)}`,
      );
    }

    const upcoming = await client.getUpcomingMatches(code, 30);
    const teamFixtures = upcoming.filter(
      (m) => m.homeTeam.id === team.id || m.awayTeam.id === team.id,
    );
    console.log(`  Upcoming fixtures (next 30d): ${teamFixtures.length}`);
    for (const m of teamFixtures) {
      console.log(
        `    ${m.utcDate.slice(0, 10)}  ${matchName(m.homeTeam)} vs ${matchName(m.awayTeam)}`,
      );
    }
  }
  console.log("");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
