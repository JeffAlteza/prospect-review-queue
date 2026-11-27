# Step 4: Follow-up paths

Goal: drafts for both paths (reply / no reply), plus the email, carried from the same research.

**DM** (`drafts.dm`), sent only after the invite is accepted:
- 3-5 sentences. Open with the post or a verified fact, not with us.
- Connect it to a likely kickoff/offsite goal for their team. One light question. No calendar link.

**Reply plays** (`drafts.reply_plays`): one for each type `interested`, `not_now`, `wrong_person`, `question`, `opt_out`.
- `next_step`: one sentence (for example "Offer two 20-minute slots next week" or "Ask for an intro to the VP People, then stop").
- `draft`: a short response. For `opt_out`: a one-line acknowledgement only.
- Any reply stops all planned follow-ups. The app enforces this.

**Nurture plan** (`drafts.nurture`), if there is no reply. Days are counted from the DM:
- 3 or 4 steps over about two weeks, mixing channels. Example: day 4 LinkedIn (engage with a new post or share one relevant idea), day 8 email, day 15 LinkedIn final short note.
- Exactly one step has `channel: "email"`. It sends `drafts.email`, so leave its `text` empty.
- Each step uses a different fact or angle. Don't repeat what an earlier message said.

**Email** (`drafts.email`):
- Different from the DM: a clear subject line, slightly more context (who Deacon James is, in one sentence), one specific idea tied to their situation, and a simple yes/no question. Under 120 words.
- It is only sent to a verified work email. If none is verified, the app holds it.

**`drafts.email_vs_dm`:** two or three sentences on what you say differently by email and why, and how the two channels are tracked together (one timeline, no repeated points, any reply or opt-out stops both).

List anything the reviewer should double-check in `open_questions`.
