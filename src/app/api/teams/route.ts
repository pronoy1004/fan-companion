import { NextResponse } from "next/server";
import { getFootballClient, usingLiveData } from "@/lib/football/client";
import { COMPETITION_CODES, COMPETITIONS, isCompetitionCode } from "@/lib/football/types";

export const dynamic = "force-dynamic";

/**
 * GET /api/teams           -> teams for every supported competition
 * GET /api/teams?code=PL   -> teams for one competition
 *
 * Powers the follow picker. Cached upstream, so this is cheap to call.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const client = getFootballClient();

  const codes = code
    ? isCompetitionCode(code)
      ? [code]
      : null
    : COMPETITION_CODES;

  if (!codes) {
    return NextResponse.json({ error: `Unsupported competition code: ${code}` }, { status: 400 });
  }

  try {
    const competitions = await Promise.all(
      codes.map(async (c) => ({
        code: c,
        name: COMPETITIONS[c].name,
        emoji: COMPETITIONS[c].emoji,
        teams: (await client.getTeams(c)).map((t) => ({
          id: t.id,
          name: t.name,
          shortName: t.shortName ?? t.name,
          tla: t.tla ?? "",
        })),
      })),
    );
    return NextResponse.json({ live: usingLiveData(), competitions });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load teams";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
