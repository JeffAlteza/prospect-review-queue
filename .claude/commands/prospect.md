---
description: Research one Atlanta prospect and draft outreach for human review
argument-hint: <company name, person + company, Sales Navigator lead URL, or a search like "Atlanta healthcare services">
---

Run the prospect workflow for: **$ARGUMENTS**

Follow `CLAUDE.md` hard rules at every step. Read `lib/schema.ts` first so you know the exact output shape.

Work through these steps in order. Each step's instructions are in its own file. Keep notes as you go; write the JSON once at the end.

1. `prompts/00-icp.md`: pick (or check) one Atlanta company that fits the ICP.
2. `prompts/01-person-signal.md`: find the buyer and a dated public post that gives a reason to reach out now.
3. `prompts/02-company.md`: research the company and whether the person owns or influences the offsite.
4. `prompts/03-engage.md`: choose one post to comment on and one to skip; draft the comment.
5. `prompts/04-followup.md`: draft the DM, the email, the nurture plan, and the reply plays.

Then:

6. Write `data/prospects/<slug>.json`. Use a slug made from the person and company, lowercase with hyphens (for example `jane-doe-acme`). Set `created_at` to the current ISO time, `input` to the text above, and `model` to the model you are running as.
7. Run `npm run validate -- <slug>`. Fix every error and run it again until it prints `OK`.
8. Finish with a short summary in the terminal:
   - who and why (one line each)
   - counts: verified facts, assumed facts, mock posts
   - anything the reviewer should check first
   - the review link: `http://localhost:3000/prospects/<slug>`

Time box: aim to finish in about 15 minutes. If a search path isn't working after a few tries, record what you tried in `open_questions` and move on.
