# Prospect workflow: rules for Claude Code

This project researches one B2B prospect and drafts outreach for human review. Claude writes research and drafts. The local app (`npm run dev`, http://localhost:3000) decides what can happen next and shows every action for review.

## Hard rules (never break these)

1. **No LinkedIn sign-in, no hosted browser, no live actions.** Never log in anywhere. Never post, comment, invite, DM, or email. Claude only writes files.
2. **Public sources only.** Use pages you can open without signing in. If a page needs a login, skip it.
3. **Label every fact.** Each fact has a `source_url` and a `retrieved` date. `verified` means a primary or reputable source states it directly. Anything inferred is `assumed`, with `reasoning`. Unknown is `unknown`.
4. **Never invent.** No made-up quotes, numbers, posts, or emails. If you can't find a real dated post, write a mock post with `is_mock: true` and say why in `open_questions`.
5. **Email only to a verified work email.** Never guess an address pattern and call it verified. If no address is published, set `email_status: "not_found"`. The app will hold the email step.
6. **Respect opt-outs.** If the prospect has said they don't want contact, stop and say so.
7. **No pitch in public comments.** Comments add to the conversation. No links, no offers, no mention of our services.

## Who we're looking for (Deacon James Growth Partners)

Deacon James helps leadership and sales teams get more out of offsites and kickoffs: hands-on workshops around real business problems, plus follow-through.

- **Company:** founder-led or investor-backed, based in or around **Atlanta, Georgia**, roughly **$20M to $100M revenue**. Industries: commercial services, healthcare services, or B2B software.
- **Person:** someone who could own or influence a kickoff or offsite: Founder, CEO, COO, CRO, or VP of Sales.

## Files

- `data/prospects/<slug>.json` is written by Claude. Its shape is defined in `lib/schema.ts`. Read that file before writing.
- `data/sim/<slug>.json` is owned by the app. Never edit it by hand.
- Step instructions are in `prompts/`. The `/prospect` command runs them in order.
- After writing a prospect file, run `npm run validate -- <slug>` and fix every error.

## Writing style for drafts

Plain, short, specific. Reference one real detail from the research. No hype words, no flattery, no "I hope this finds you well". One question at most per message.

@AGENTS.md
