---
description: Classify a prospect's reply, stop planned follow-ups, and suggest a next step
argument-hint: <slug> "<reply text>"
---

Handle this reply: **$ARGUMENTS**

The first word is the prospect slug. The rest is the reply text.

1. Read `data/prospects/<slug>.json` (research and drafts) and `data/sim/<slug>.json` (what has been sent so far; read only).
2. Classify the reply as one of: `interested`, `not_now`, `wrong_person`, `question`, `opt_out`.
   - Anything that asks to stop, unsubscribe, or not be contacted is `opt_out`. When in doubt between `opt_out` and something else, choose `opt_out`.
3. Write a suggested next step (one sentence) and a short response draft that answers what they actually said. Use the research. Don't repeat points already made in messages that were sent (check the sim timeline). For `opt_out`, the draft is a one-line acknowledgement and nothing else.
4. Send it to the local app, which cancels all planned follow-ups on both channels:

```bash
curl -s -X POST http://localhost:3000/api/prospects/<slug>/simulate \
  -H "content-type: application/json" \
  -d '{"event":"reply","text":"<reply text>","type":"<type>","next_step":"<next step>","draft":"<draft>"}'
```

Escape quotes in the JSON correctly. If the app isn't running, tell the user to run `npm run dev` and print the JSON so they can retry.

5. Print the classification, the next step, and the draft. Remind the user the draft is waiting for review in the queue.

Never send anything yourself. The app only records a simulated send after a person approves it.
