import type { Prospect, ReplyPlay } from "./schema";
import { LINKEDIN_MESSAGES, LINKEDIN_RULES, type LinkedInResult } from "./linkedin-sim";

/**
 * Outreach state for one prospect: data/sim/<slug>.json
 *
 * Split of responsibilities:
 * - Claude (AI) writes the research and the drafts (data/prospects/<slug>.json).
 * - This file (plain code) decides what may happen next. The AI never sends,
 *   schedules, or un-holds anything on its own.
 */

export type Channel = "linkedin" | "email";
export type ItemType = "comment" | "invite" | "dm" | "nurture" | "email" | "reply_response";
export type ItemStatus =
  | "pending_review" // waiting for a person: approve / edit / reject
  | "held" // waiting on an event (invite acceptance, DM sent)
  | "scheduled" // waiting on a day
  | "blocked" // LinkedIn warning/limit, or no verified email
  | "sent" // approved and (simulated) sent
  | "rejected"
  | "cancelled";

export type Stage =
  | "researched"
  | "invite_pending"
  | "connected"
  | "dm_sent"
  | "nurture"
  | "replied"
  | "opted_out"
  | "closed";

export interface QueueItem {
  id: string;
  type: ItemType;
  channel: Channel;
  label: string;
  subject?: string;
  body: string;
  status: ItemStatus;
  note?: string;
  due_day?: number;
  blocked_reason?: "linkedin" | "no_verified_email";
  uses_facts: string[];
  edited: boolean;
  nurture_day?: number;
}

export interface TimelineEntry {
  day: number;
  channel: Channel | "system";
  event: string;
}

export interface Sim {
  slug: string;
  day: number;
  stage: Stage;
  dm_sent_day: number | null;
  suppressed: boolean;
  email: { address: string | null; status: "verified" | "unverified" | "not_found"; source: string | null };
  linkedin: {
    next_result: LinkedInResult;
    paused_until_day: number | null;
    blocked_until_day: number | null;
    last_message: string | null;
  };
  reply: (ReplyPlay & { text: string; classified_by: "keywords" | "claude" }) | null;
  queue: QueueItem[];
  timeline: TimelineEntry[];
}

/** Minimum days between any two touches, across both channels. */
export const MIN_GAP_DAYS = 2;

export function initSim(p: Prospect): Sim {
  const d = p.drafts;
  const commentPost = p.posts.find((x) => x.id === d.comment.post_id);
  const queue: QueueItem[] = [
    {
      id: "comment",
      type: "comment",
      channel: "linkedin",
      label: `Comment on post ${commentPost?.date ?? ""}${commentPost?.is_mock ? " (MOCK post)" : ""}`,
      body: d.comment.text,
      status: "pending_review",
      uses_facts: d.comment.uses_facts,
      edited: false,
    },
    {
      id: "invite",
      type: "invite",
      channel: "linkedin",
      label: "Connection invite (blank, no note)",
      body: "",
      status: "pending_review",
      note: "Blank invite on purpose. Send manually on LinkedIn, then approve here.",
      uses_facts: [],
      edited: false,
    },
    {
      id: "dm",
      type: "dm",
      channel: "linkedin",
      label: "LinkedIn DM",
      body: d.dm.text,
      status: "held",
      note: "Held until the invite is accepted.",
      uses_facts: d.dm.uses_facts,
      edited: false,
    },
    ...d.nurture.map<QueueItem>((n, i) => ({
      id: `nurture-${i + 1}`,
      type: n.channel === "email" ? "email" : "nurture",
      channel: n.channel,
      label: `Day +${n.day}: ${n.action}`,
      subject: n.channel === "email" ? d.email.subject : undefined,
      body: n.channel === "email" ? d.email.text : (n.text ?? ""),
      status: "held",
      note: "Starts only if the DM gets no reply.",
      uses_facts: n.channel === "email" ? d.email.uses_facts : n.uses_facts,
      edited: false,
      nurture_day: n.day,
    })),
  ];

  return {
    slug: p.slug,
    day: 0,
    stage: "researched",
    dm_sent_day: null,
    suppressed: false,
    email: { address: p.contact.work_email, status: p.contact.email_status, source: p.contact.email_source },
    linkedin: { next_result: "ok", paused_until_day: null, blocked_until_day: null, last_message: null },
    reply: null,
    queue,
    timeline: [{ day: 0, channel: "system", event: "Research loaded. Comment and blank invite queued for review. DM held." }],
  };
}

export class SimError extends Error {}

const OPEN: ItemStatus[] = ["pending_review", "held", "scheduled", "blocked"];

function log(s: Sim, channel: TimelineEntry["channel"], event: string) {
  s.timeline.push({ day: s.day, channel, event });
}

function item(s: Sim, id: string): QueueItem {
  const it = s.queue.find((q) => q.id === id);
  if (!it) throw new SimError(`No queue item "${id}"`);
  return it;
}

function lastTouchDay(s: Sim): number | null {
  const sent = s.timeline.filter((t) => t.channel !== "system" && t.event.startsWith("Sent"));
  return sent.length ? sent[sent.length - 1].day : null;
}

function linkedInBlockedUntil(s: Sim): number | null {
  const { paused_until_day, blocked_until_day } = s.linkedin;
  const until = Math.max(paused_until_day ?? -1, blocked_until_day ?? -1);
  return until > s.day ? until : null;
}

// ---------------------------------------------------------------------------
// Reviewer actions on queue items
// ---------------------------------------------------------------------------

export function approve(s: Sim, id: string): string {
  if (s.suppressed) throw new SimError("Contact opted out. All outreach is stopped.");
  const it = item(s, id);
  if (it.status !== "pending_review") throw new SimError(`"${it.label}" is ${it.status}, not waiting for review.`);

  if (it.channel === "linkedin") {
    const until = linkedInBlockedUntil(s);
    if (until !== null) {
      it.status = "blocked";
      it.blocked_reason = "linkedin";
      it.note = `LinkedIn is paused until day ${until}. Kept in the queue.`;
      return it.note;
    }
    const result = s.linkedin.next_result;
    s.linkedin.next_result = "ok"; // one-shot
    if (result !== "ok") return applyLinkedInPushback(s, result);
  }

  if (it.channel === "email") {
    if (s.email.status !== "verified" || !s.email.address) {
      it.status = "blocked";
      it.blocked_reason = "no_verified_email";
      it.note = "No verified work email. Email is never sent to a guessed address.";
      return it.note;
    }
  }

  it.status = "sent";
  it.note = it.channel === "linkedin" ? "Approved. Sent manually on LinkedIn (simulated)." : `Approved. Sent to ${s.email.address} (simulated).`;
  log(s, it.channel, `Sent: ${it.label}`);
  onSent(s, it);
  return it.note;
}

function applyLinkedInPushback(s: Sim, result: Exclude<LinkedInResult, "ok">): string {
  const msg = LINKEDIN_MESSAGES[result];
  s.linkedin.last_message = msg;
  if (result === "warning") s.linkedin.paused_until_day = s.day + LINKEDIN_RULES.warningPauseDays;
  else s.linkedin.blocked_until_day = s.day + LINKEDIN_RULES.limitBlockDays;
  const until = linkedInBlockedUntil(s)!;
  for (const q of s.queue) {
    if (q.channel === "linkedin" && q.status === "pending_review") {
      q.status = "blocked";
      q.blocked_reason = "linkedin";
      q.note = `LinkedIn ${result}: rescheduled to day ${until}.`;
    }
  }
  log(s, "linkedin", `${msg} Nothing was sent. LinkedIn items resume on day ${until}.`);
  log(s, "system", "Email is not used to work around a LinkedIn block. Email keeps its own schedule.");
  return msg;
}

function onSent(s: Sim, it: QueueItem) {
  if (it.type === "invite") {
    s.stage = "invite_pending";
    log(s, "system", "Invite pending. DM stays held until acceptance.");
  }
  if (it.type === "dm") {
    s.stage = "dm_sent";
    s.dm_sent_day = s.day;
    for (const q of s.queue) {
      if ((q.type === "nurture" || q.type === "email") && q.status === "held") {
        q.status = "scheduled";
        q.due_day = s.day + (q.nurture_day ?? 1);
        q.note = `Scheduled for day ${q.due_day} if there is no reply.`;
      }
    }
    log(s, "system", "Nurture steps scheduled. Any reply cancels them.");
  }
  if (it.type === "nurture" || it.type === "email") {
    const left = s.queue.some((q) => (q.type === "nurture" || q.type === "email") && OPEN.includes(q.status));
    if (!left) {
      s.stage = "closed";
      log(s, "system", "Nurture finished with no reply. Sequence closed.");
    }
  }
}

export function reject(s: Sim, id: string): string {
  const it = item(s, id);
  if (!OPEN.includes(it.status)) throw new SimError(`"${it.label}" is already ${it.status}.`);
  it.status = "rejected";
  it.note = "Rejected by reviewer.";
  log(s, "system", `Rejected: ${it.label}`);
  return it.note;
}

export function edit(s: Sim, id: string, body: string, subject?: string): string {
  const it = item(s, id);
  if (!OPEN.includes(it.status)) throw new SimError(`"${it.label}" is ${it.status} and can't be edited.`);
  if (it.type === "invite" && body.trim()) throw new SimError("The invite stays blank by design.");
  it.body = body;
  if (subject !== undefined && it.channel === "email") it.subject = subject;
  it.edited = true;
  return "Saved.";
}

// ---------------------------------------------------------------------------
// Simulated events (things that happen on LinkedIn / in the inbox)
// ---------------------------------------------------------------------------

export function acceptInvite(s: Sim): string {
  if (s.stage !== "invite_pending") throw new SimError("Approve (send) the invite first.");
  s.stage = "connected";
  const dm = item(s, "dm");
  if (dm.status === "held") {
    dm.status = "pending_review";
    dm.note = "Invite accepted. DM ready for review.";
  }
  log(s, "linkedin", "Invite accepted (simulated). DM released for review.");
  return "Invite accepted.";
}

const OPT_OUT = /\b(unsubscribe|remove me|stop (messaging|contacting|emailing)|not interested|opt[- ]?out|do not contact|don't contact)\b/i;

export function classifyReply(text: string): ReplyPlay["type"] {
  if (OPT_OUT.test(text)) return "opt_out";
  if (/\b(not the right person|wrong person|reach out to|talk to|you'd want|handles (that|this))\b/i.test(text)) return "wrong_person";
  if (/\b(not now|later|next (quarter|year|month)|circle back|bad timing|too busy|after)\b/i.test(text)) return "not_now";
  if (/\b(yes|interested|sounds good|let'?s|happy to|open to|tell me more|set up|chat|call)\b/i.test(text)) return "interested";
  return "question";
}

export function receiveReply(
  s: Sim,
  p: Prospect,
  text: string,
  override?: { type: ReplyPlay["type"]; next_step: string; draft: string },
): string {
  if (s.suppressed) throw new SimError("Contact opted out.");
  if (!["connected", "dm_sent", "nurture"].includes(s.stage)) throw new SimError("A reply needs an accepted invite or a sent message first.");
  const type = override?.type ?? classifyReply(text);
  log(s, "linkedin", `Reply received: "${text}"`);
  if (type === "opt_out") return optOut(s, `Reply asked to stop: "${text}"`);

  const play = override ?? p.drafts.reply_plays.find((r) => r.type === type) ?? p.drafts.reply_plays[0];
  s.reply = { type, next_step: play.next_step, draft: play.draft, text, classified_by: override ? "claude" : "keywords" };
  let cancelled = 0;
  for (const q of s.queue) {
    if (OPEN.includes(q.status)) {
      q.status = "cancelled";
      q.note = "Reply received. Planned follow-ups stopped.";
      cancelled++;
    }
  }
  s.queue.push({
    id: `reply-response-${Date.now()}`,
    type: "reply_response",
    channel: "linkedin",
    label: `Response to reply (${type.replace("_", " ")})`,
    body: play.draft,
    status: "pending_review",
    note: `Next step: ${play.next_step}`,
    uses_facts: [],
    edited: false,
  });
  s.stage = "replied";
  log(s, "system", `Classified as "${type}". ${cancelled} planned follow-up(s) cancelled on both channels. Suggested next step queued.`);
  return `Reply classified as ${type}.`;
}

export function optOut(s: Sim, reason = "Contact opted out."): string {
  s.suppressed = true;
  s.stage = "opted_out";
  for (const q of s.queue) {
    if (OPEN.includes(q.status)) {
      q.status = "cancelled";
      q.note = "Opt-out. Cancelled.";
    }
  }
  log(s, "system", `${reason} All outreach stopped on LinkedIn and email. Contact suppressed.`);
  return "Opted out. Everything stopped.";
}

export function setLinkedInNext(s: Sim, result: LinkedInResult): string {
  s.linkedin.next_result = result;
  return `The next LinkedIn action will return: ${result}.`;
}

export function verifyEmail(s: Sim, address: string, source: string): string {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) throw new SimError("That doesn't look like an email address.");
  s.email = { address, status: "verified", source };
  for (const q of s.queue) {
    if (q.channel === "email" && q.status === "blocked" && q.blocked_reason === "no_verified_email") {
      q.status = "pending_review";
      q.blocked_reason = undefined;
      q.note = `Verified email added (${source}). Ready for review.`;
    }
  }
  log(s, "email", `Work email verified (${source}): ${address}`);
  return "Email verified.";
}

/** Move the simulated clock forward and release whatever is due. */
export function advance(s: Sim, days: number): string {
  if (days < 1 || days > 30) throw new SimError("Advance between 1 and 30 days.");
  s.day += days;
  log(s, "system", `${days} day(s) pass with no reply.`);

  // LinkedIn pause/limit expired?
  if (linkedInBlockedUntil(s) === null && (s.linkedin.paused_until_day !== null || s.linkedin.blocked_until_day !== null)) {
    s.linkedin.paused_until_day = null;
    s.linkedin.blocked_until_day = null;
    s.linkedin.last_message = null;
    for (const q of s.queue) {
      if (q.status === "blocked" && q.blocked_reason === "linkedin") {
        q.status = "pending_review";
        q.blocked_reason = undefined;
        q.note = "LinkedIn pause over. Back in review.";
      }
    }
    log(s, "linkedin", "LinkedIn pause/limit ended. Blocked LinkedIn items back in review.");
  }

  if (s.suppressed || s.stage === "replied") return `Day ${s.day}.`;

  // Release due nurture steps, keeping a gap between touches across channels.
  const due = s.queue
    .filter((q) => q.status === "scheduled" && (q.due_day ?? Infinity) <= s.day)
    .sort((a, b) => (a.due_day ?? 0) - (b.due_day ?? 0));
  for (const q of due) {
    const last = lastTouchDay(s);
    if (last !== null && s.day - last < MIN_GAP_DAYS) {
      q.due_day = last + MIN_GAP_DAYS;
      q.note = `Moved to day ${q.due_day}: keeps ${MIN_GAP_DAYS} days between touches across channels.`;
      continue;
    }
    if (q.channel === "linkedin" && linkedInBlockedUntil(s) !== null) {
      q.status = "blocked";
      q.blocked_reason = "linkedin";
      q.note = `Due, but LinkedIn is paused until day ${linkedInBlockedUntil(s)}.`;
    } else if (q.channel === "email" && s.email.status !== "verified") {
      q.status = "blocked";
      q.blocked_reason = "no_verified_email";
      q.note = "Due, but there is no verified work email. Skipped until one is verified.";
      log(s, "email", "Email step due but held: no verified work email.");
    } else {
      q.status = "pending_review";
      q.note = "Due today. Ready for review.";
    }
    if (s.stage === "dm_sent") s.stage = "nurture";
    log(s, q.channel, `Due: ${q.label}`);
    break; // one touch per release, so channels never double up
  }
  return `Day ${s.day}.`;
}
