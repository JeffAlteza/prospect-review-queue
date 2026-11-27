# Prospect workflow: Claude Code + local review queue

A repeatable workflow for one prospect. Claude Code researches the person and company and drafts a comment, DM, and email. A local Next.js app shows everything in a review queue in the browser, where a person approves, edits, or rejects each action.

**Nothing signs in to LinkedIn or sends anything.** LinkedIn and email actions are simulated. The app records that a person sent them by hand.

## Run it on a MacBook

Requirements: Node.js 20+ and [Claude Code](https://docs.claude.com/en/docs/claude-code/overview) (only needed to research new prospects).

```bash
brew install node            # if Node isn't installed
git clone https://github.com/JeffAlteza/prospect-review-queue.git && cd prospect-review-queue
npm install
npm run dev                  # review queue at http://localhost:3000
open http://localhost:3000
```

A finished example prospect is included (`data/prospects/ryan-grace-finquery.json`), so you can click through the whole flow right away.

**First time only:** run `claude` once in this folder and accept the "trust this folder" prompt. That lets Claude Code use the project's settings.

### Research a new prospect: two ways, same instructions

**A. In the terminal** (second terminal, same folder):

```bash
claude
> /prospect "Atlanta healthcare services"       # or a company name, or "Name, Company"
```

**B. In the browser:** on the main page, type the same text in **New prospect** and click **Run /prospect**. The app starts Claude Code in the background (`claude -p`) with the same instructions from `.claude/commands/prospect.md` and shows progress live: searches, pages read, files written. When it finishes, the new prospect appears in the list.

Either way, Claude follows the step instructions in `prompts/`, writes `data/prospects/<slug>.json`, and runs `npm run validate`. The browser run gets a short allow-list of tools only: web search and fetch, reading files, writing `data/prospects/`, and running the validator. One run at a time. A run usually takes a few minutes (the test run took about 3.5).

### Handle a real reply with Claude

```bash
> /handle-reply ryan-grace-finquery "Not now, maybe after Q1."
```

Claude classifies the reply using the research and the message history, writes a response, and posts it to the app. That stops every planned follow-up on both channels.

## How it works

```
Claude Code (AI)                         Local app (plain code)
-----------------                        ----------------------
prompts/00-icp.md        ICP check       data/prospects/<slug>.json  ->  review queue
prompts/01-person-signal person + post   lib/sim.ts      state machine: what can happen next
prompts/02-company.md    company facts   lib/linkedin-sim.ts  fake LinkedIn: ok / warning / limit
prompts/03-engage.md     comment / skip  data/sim/<slug>.json  outreach state + timeline
prompts/04-followup.md   DM, email, nurture, reply plays
        |
        v
data/prospects/<slug>.json  (checked by lib/schema.ts)
```

AI writes the content. Code decides what is allowed to happen. The AI can't send, schedule, or release a held message.

### The four steps

1. **Person first.** A Founder, CEO, COO, CRO, or VP Sales, plus a dated post that gives a reason to reach out now. Public sources only. If no post can be opened without signing in, it uses a mock post with a clear MOCK label.
2. **Company research.** Every fact has a source URL, a date, and a label: `verified` or `assumed` (with reasoning). The page shows both.
3. **Where to engage.** One post to comment on and one to skip, with reasons. A comment that adds to the conversation, with no pitch. A blank invite is queued, and the DM is held until the invite is accepted.
4. **Follow-up paths.**
   - **Reply:** all planned follow-ups are cancelled on both channels, and a suggested next step is queued for review.
   - **No reply:** nurture steps are released on schedule (simulated days), with at least 2 days between touches across channels.
   - **Email:** sent only to a verified work email. Without one, the step is held.
   - **Opt-out:** at any point, everything stops and the contact is suppressed.

### LinkedIn warnings and limits

In the simulator, choose what the next LinkedIn action returns:

- **warning:** nothing is sent, all LinkedIn actions pause for 1 day, and blocked items come back after the pause.
- **limit:** the LinkedIn queue is blocked for 7 days (weekly reset). Email is not used to work around the block.

### Tracking both channels

One timeline per contact covers LinkedIn and email. Each draft lists the research facts it uses (click a chip to highlight the fact), so the comment, DM, and email each use different points without repeating each other.

## Files

| Path | What it is |
|---|---|
| `CLAUDE.md` | Rules Claude follows (no sign-in, no sends, label every fact, verified email only) |
| `.claude/commands/prospect.md` | `/prospect`: runs the five steps |
| `.claude/commands/handle-reply.md` | `/handle-reply`: classifies a real reply |
| `.claude/settings.json` | Allows web search and writes to `data/prospects/` only |
| `prompts/` | One instruction file per step |
| `lib/schema.ts` | The prospect file format, plus cross-checks |
| `lib/sim.ts` | State machine for the queue |
| `lib/linkedin-sim.ts` | Simulated LinkedIn responses |
| `lib/runner.ts` | Runs `/prospect` from the browser (Claude Code print mode) and logs progress |
| `app/` | The review queue UI and API routes |

## Commands

```bash
npm run dev                    # review queue at http://localhost:3000
npm run validate               # check every prospect file
npm run validate -- <slug>     # check one
npm run build && npm start     # production build
```

## Why Claude Code and Sonnet

- Claude Code runs locally in the terminal, has web search and fetch built in for research that cites sources, and uses plain instruction files that anyone can read and edit. It asks for permission before acting, which suits a human-reviewed workflow.
- Sonnet is strong enough for research and judgment (is this the right person, which post to skip) and fast enough to run once per prospect.

## With more time

- **Enrichment:** connect Clay or Apollo through a webhook for firmographics and verified work emails. The `provider` field on each fact is already there for this.
- **Sourcing:** score a list of Atlanta ICP companies, and accept a Sales Navigator lead URL (pasted by hand) as input.
- **Scheduling and approvals:** real timers for nurture steps and Slack approvals (for example with n8n).
- **CRM:** log every touch and skip contacts already in the CRM.
- **Sharing:** deploy the review queue for the team (for example on Vercel) with a database in place of the JSON files.
- **Quality:** test the comment and DM prompts across several prospects to catch generic or pitchy drafts, and use a smaller model (Haiku) for reply classification.
