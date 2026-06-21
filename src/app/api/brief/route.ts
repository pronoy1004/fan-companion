import { NextResponse } from "next/server";
import { buildContext } from "@/lib/context/builder";
import { generateBrief } from "@/lib/ai/brief";
import { EMPTY_FOLLOWS, type Follows } from "@/lib/follows/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/brief
 * Body: { follows: Follows }
 * Returns: { brief, context } — the brief plus the full context so the UI can
 * resolve fact ids for the tap-to-reveal "sources" view.
 */
export async function POST(request: Request) {
  let follows: Follows = EMPTY_FOLLOWS;
  try {
    const body = (await request.json()) as { follows?: Follows };
    if (body.follows) follows = body.follows;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (follows.teams.length === 0 && follows.competitions.length === 0) {
    return NextResponse.json({ error: "No follows selected" }, { status: 400 });
  }

  try {
    const context = await buildContext(follows);
    const brief = await generateBrief(context);
    return NextResponse.json({ brief, context });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to generate brief";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
