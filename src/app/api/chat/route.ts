import { NextResponse } from "next/server";
import { buildContext } from "@/lib/context/builder";
import { answerChat } from "@/lib/ai/chat";
import { EMPTY_FOLLOWS, type Follows } from "@/lib/follows/types";
import type { ContextObject } from "@/lib/context/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/chat
 * Body: { follows: Follows, message: string, context?: ContextObject }
 * If the client passes back the context it already has (from the brief), we reuse
 * it to avoid re-fetching; otherwise we rebuild it. Returns: { answer, context }.
 */
export async function POST(request: Request) {
  let follows: Follows = EMPTY_FOLLOWS;
  let message = "";
  let providedContext: ContextObject | undefined;
  try {
    const body = (await request.json()) as {
      follows?: Follows;
      message?: string;
      context?: ContextObject;
    };
    if (body.follows) follows = body.follows;
    message = (body.message ?? "").trim();
    providedContext = body.context;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!message) {
    return NextResponse.json({ error: "Empty question" }, { status: 400 });
  }

  try {
    const context = providedContext ?? (await buildContext(follows));
    const answer = await answerChat(context, message);
    return NextResponse.json({ answer, context });
  } catch (e) {
    const errMessage = e instanceof Error ? e.message : "Failed to answer";
    return NextResponse.json({ error: errMessage }, { status: 502 });
  }
}
