# Fan Companion — an independent, cross-team AI football companion

Most football apps hand you a firehose of scores and leave the meaning to you.
The serious AI companions that exist are single-league silos built for one
rights-holder. This is the gap in between: an **independent** companion that
**briefs you on the teams you follow — across competitions — and explains what's
happening**, grounded strictly in real data.

Two features carry it:

- **Catch me up** — a plain-English brief of what happened with your teams since
  your last visit (results, key events, standings, form, upcoming fixtures), each
  point with a short "why it matters".
- **Grounded chat** — ask anything about your teams. Answers come *only* from the
  data we fetched. When the data doesn't cover a question, it says so instead of
  guessing.

You follow teams across the **Premier League**, **Champions League**, and the
**World Cup** — a single fan whose loyalties cross leagues, which the rights-holder
silos structurally can't serve.

---

## The grounding approach (the interesting part)

The whole product is judged on whether the brief says the right things and whether
the chat never invents a fact. Hallucination is prevented structurally, not by
asking the model nicely. Three layers:

1. **Data layer** (`src/lib/football/`) — fetches structured facts from
   [football-data.org](https://www.football-data.org) (free tier) with an
   aggressive two-tier cache (`cache.ts`: in-memory + on-disk, ~30 min TTL) to
   respect the ~10 req/min limit. With no API key it falls back to a built-in
   mock dataset so the app runs end to end offline.

2. **Context builder** (`src/lib/context/`) — assembles the relevant facts into a
   single `ContextObject`, the **one source of truth** handed to the model. Every
   atomic fact carries a **stable id** (`result:PL:12345`, `standing:CL:57`,
   `fixture:WC:...`, `form:PL:57`) and a human-readable summary. It also records
   `coverage` notes so off-season / pre-tournament states are handled honestly.

3. **AI layer** (`src/lib/ai/`) — OpenAI (`gpt-4o` by default, override via
   `OPENAI_MODEL`) generates the brief and answers chat. The grounding rules live
   in **one isolated module**, [`prompts.ts`](src/lib/ai/prompts.ts), so they're
   easy to review:
   - use only the facts in the context;
   - never invent a score, scorer, card, fixture, or standing;
   - cite the fact ids behind every claim;
   - decline plainly when the data doesn't cover the question.

   Output is constrained to JSON via **structured outputs**
   (`response_format: json_schema`, `strict: true`). The model returns each brief point as
   `{ text, whyItMatters, factIds[] }` and each chat answer as
   `{ answer, answered, factIds[] }`.

The contract is then **enforced in code, not trusted**: every `factId` the model
returns is validated against the context (`indexFacts` in
[`schema.ts`](src/lib/context/schema.ts)); any id that isn't a real fact is
dropped. The model literally cannot smuggle in an invented fact and have it
surface as a citation.

Finally, the grounding is made **visible in the UI**: every brief point and every
answer has a tap-to-reveal "sources" view ([`SourceReveal.tsx`](src/components/SourceReveal.tsx))
that shows the exact structured facts behind it. If a statement has no real
sources, you can see that.

---

## Run it locally

```bash
npm install
cp .env.local.example .env.local   # then fill in the keys (optional for a first run)
npm run dev                        # http://localhost:3000
```

Environment variables (`.env.local`):

| Var | Needed for | Without it |
| --- | --- | --- |
| `FOOTBALL_DATA_API_KEY` | live scores/standings/fixtures | falls back to built-in **mock** data |
| `OPENAI_API_KEY` | the brief + chat | setup and data work; brief/chat show a clear error |
| `OPENAI_MODEL` _(optional)_ | overriding the model | defaults to `gpt-4o` |

Get a free football key at <https://www.football-data.org/client/register>.

## Verify

Each build step has a check:

```bash
npm run verify-data Arsenal   # latest results, standings, upcoming fixtures for a team
npm run verify-context        # a clean ContextObject with id'd facts + coverage
npm run verify-ai             # grounded brief + chat; grounding assertions (needs OPENAI_API_KEY)
```

`verify-ai` asserts the centerpiece: every cited fact id exists in the context,
an in-data question ("who scored") is answered with citations, and an out-of-data
question ("transfer gossip") is declined rather than fabricated.

---

## Tech & scope

Next.js (App Router) + TypeScript, Tailwind, OpenAI SDK. Follows and the
last-seen timestamp live in `localStorage` — no database, no accounts. v1 is
on-pitch structured data only: no transfers/news, no predictions, no
notifications. Deployable to Vercel as-is (set the two env vars).

**Fast-follow:** an MCP server wrapping the same data + synthesis as tools
(`get_team_update`, `get_standings`, `brief_my_teams`).
