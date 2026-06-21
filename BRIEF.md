# AI Sports Fan Companion: Project Brief

Drop this into the repo (as the project's `CLAUDE.md` or `BRIEF.md`) before starting. Build the v1 scope and nothing more. Each build step has a verify check.

## Goal

An independent, cross-team AI companion that briefs a fan on the teams they follow and explains what is happening, instead of just displaying scores like the existing apps. Two features carry v1: a "catch me up" brief, and a grounded chat. The whole product is judged on whether the brief says the right things and whether the chat never invents a fact.

## Positioning (why this exists)

The daily-driver apps (FotMob, Sofascore, OneFootball) are reference tools: they hand you a firehose of scores and stats and leave the meaning to you. The serious AI companions that exist are single-league silos built for one rights-holder (Premier League with Microsoft, the 49ers with PwC, LIV Golf with Salesforce), so none can serve a fan whose loyalties cross leagues, and the flagship soccer one is widely considered weak. The wedge: synthesis over raw data, across every competition the fan follows, done well.

This is not a monetization play. It is a portfolio and credibility piece. The build should visibly demonstrate grounded, production-grade AI engineering.

## v1 scope (build this, nothing more)

In:
- The user selects the teams, players, and competitions they follow ("follows").
- "Catch me up" brief: for the follows, a plain-English summary of what happened since the last visit (recent results, key events like goals and cards, standings movement, upcoming fixtures, simple form), each point with a short "why it matters."
- Grounded chat: the user can ask anything about their follows ("how did we do last weekend", "who scored", "are we in form", "when do we play next"). Answers come only from the data we fetched.

Out (do not build in v1):
- No transfer rumors or off-pitch news. On-pitch structured data only. (News needs paid or messy sources.)
- No user accounts or database. Follows and the last-seen timestamp live client-side (localStorage).
- No predictions, no betting, no prediction game.
- No notifications infrastructure.
- No payments, no premium tier.
- No multi-sport in v1. Pick one sport (football) and one or two major leagues to start.

## Data source

Use legitimate free-tier APIs only. Never scrape FotMob or Sofascore. Cache aggressively and respect rate limits; this data changes slowly.

- Primary recommendation: **football-data.org** free tier. Reliable, gives results, fixtures, standings, and scorers for the major European leagues. Simplest path for v1.
- Richer alternative: **API-Football** free tier (more depth including events and lineups, but a low daily call cap), or **TheSportsDB** (free, community-maintained).

For v1, one primary source is enough. The brief is built from structured facts: scores, scorers, cards, standings position and movement, and upcoming fixtures. All of "why it matters" is derivable from table context and fixture difficulty. No news API required.

## Architecture (this is the showcase)

1. **Data layer**: fetch and cache structured data for the user's follows. Cache per day or per matchday.
2. **Context builder**: assemble the relevant structured facts (recent results, events, standings movement, upcoming fixtures, form) into a compact, structured context object. This is the single source of truth handed to the model.
3. **AI layer** (Anthropic API / Claude): generate the brief and answer chat, grounded strictly in the context object.

Hard grounding rule, and the centerpiece of the project:
- The model uses only facts present in the provided context. It must never invent a score, stat, scorer, or fixture.
- If asked something the data does not cover, it says so plainly rather than guessing.
- Make the grounding visible in the UI: each brief statement should be traceable to the structured facts behind it (for example, a tap-to-reveal "sources" view showing the data points). This is the detail that signals engineering maturity to a reviewer.

## Tech stack

- Next.js (App Router) + TypeScript. Single app, API routes for fetch, context building, and the AI calls. No second backend service for v1.
- Caching: a lightweight KV store (Vercel KV or Upstash Redis), or in-memory with revalidation.
- Anthropic SDK for the AI layer.
- Follows + last-seen timestamp in localStorage. No DB.
- Deploy: Vercel.

## Build order (each step has a verify check)

1. Data client + caching for one league. Verify: a script prints the latest results, current standings, and upcoming fixtures for a chosen team.
2. Follows model (select teams and competitions), client-side. Verify: select teams, and the selection persists across a page reload.
3. Context builder. Verify: for a set of follows, it returns a clean structured object of recent results, events, standings movement, and upcoming fixtures since a given timestamp.
4. Brief generation, grounded. Verify: the brief is factually correct against the context, and a fact injected into the prompt that is not in the context does not appear in the output.
5. Grounded chat. Verify: "how did we do last weekend" and "who scored" answer only from context; an out-of-data question ("what's the transfer gossip") is declined gracefully rather than fabricated.
6. UI: follows setup, then the catch-me-up brief, then chat. Mobile-first and clean. Verify: the full flow works end to end on a phone-sized viewport with real teams.
7. Deploy to Vercel. Verify: works from a fresh browser.
8. Architecture note. Write a short README section explaining the grounding approach. Verify: a reader understands how hallucination is prevented.

## Guardrails

- Read-only, legitimate APIs only. No scraping.
- Cache to respect free-tier limits. Handle the off-season and weeks with no recent matches gracefully.
- The grounding rule is non-negotiable: no invented facts, decline when data is missing.
- Keep the AI prompt and the context schema in clear, separate modules so the grounding logic is easy to read and review.

## Fast follows (after v1 ships, not now)

- An MCP server wrapping the same data and synthesis as tools (`get_team_update`, `get_standings`, `get_fixtures`, `brief_my_teams`). This is the second portfolio artifact and the one that shows the MCP skill directly. Submit it to the official MCP Registry and PulseMCP or Glama.
- Multi-sport and more leagues.
- Persistence and accounts (sync follows across devices), which then enables real notifications.
- A transfer and news layer, once a sustainable news source is sorted.

## Launch and showcase plan

- Deploy live and keep the UI sharp on mobile; this is a portfolio centerpiece.
- Publish the architecture note (the grounding approach is the interesting part) as the basis for one written piece.
- Use it as the live demo for a GDG Indore talk on building grounded AI products.
- Add the live product, the MCP server, and the writeup to the resume and LinkedIn, and reference them directly in senior product engineering applications.