import { z } from "zod";

/**
 * The research file Claude Code writes for each prospect:
 * data/prospects/<slug>.json
 *
 * Claude owns this file (research + drafts). The app never edits it.
 * Simulation state lives separately in data/sim/<slug>.json (see sim.ts).
 */

export const FactStatus = z.enum(["verified", "assumed", "unknown"]);
export const Provider = z.enum(["public-web", "mock", "manual", "clay", "apollo"]);

export const Fact = z.object({
  id: z.string(), // e.g. "f1"
  category: z.enum(["company", "person", "signal", "event_ownership", "growth", "icp", "contact"]),
  claim: z.string(),
  source_url: z.string().nullable(),
  retrieved: z.string().nullable(), // YYYY-MM-DD
  status: FactStatus,
  reasoning: z.string().optional(), // required in practice when status is "assumed"
  provider: Provider,
});

export const IcpCriterion = z.object({
  criterion: z.string(),
  result: z.enum(["pass", "fail", "unclear"]),
  evidence: z.string(),
  status: FactStatus,
  fact_ids: z.array(z.string()).default([]),
});

export const Post = z.object({
  id: z.string(), // e.g. "p1"
  url: z.string().nullable(),
  date: z.string(), // YYYY-MM-DD
  excerpt: z.string(),
  is_mock: z.boolean(),
  decision: z.enum(["comment", "skip", "none"]),
  reason: z.string(),
});

export const Draft = z.object({
  text: z.string(),
  uses_facts: z.array(z.string()).default([]), // fact ids the draft relies on
});

export const NurtureStep = z.object({
  day: z.number().int().min(1), // days after the DM is sent
  channel: z.enum(["linkedin", "email"]),
  action: z.string(), // what the step is, e.g. "Comment on a new post" or "Short email"
  // LinkedIn steps carry their own text. The email step uses drafts.email, so text is optional there.
  text: z.string().optional(),
  uses_facts: z.array(z.string()).default([]),
});

export const ReplyPlay = z.object({
  type: z.enum(["interested", "not_now", "wrong_person", "question", "opt_out"]),
  next_step: z.string(),
  draft: z.string(),
});

export const Prospect = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  created_at: z.string(),
  input: z.string(), // what /prospect was run with
  model: z.string().optional(),

  person: z.object({
    name: z.string(),
    title: z.string(),
    location: z.string().nullable(),
    linkedin_url: z.string().nullable(),
    persona_fit: z.string(), // why this person could own or influence a kickoff/offsite
  }),

  company: z.object({
    name: z.string(),
    website: z.string().nullable(),
    hq: z.string().nullable(),
    industry: z.string(),
    summary: z.string(),
    size_estimate: z.string().nullable(),
    revenue_estimate: z.string().nullable(),
    ownership: z.string().nullable(), // founder-led / investor-backed / ...
  }),

  icp: z.object({
    verdict: z.enum(["fit", "partial", "no_fit"]),
    score: z.number().min(0).max(100),
    criteria: z.array(IcpCriterion),
  }),

  signal: z.object({
    post_id: z.string(), // the post in `posts` that triggers outreach
    why_now: z.string(),
  }),

  posts: z.array(Post).min(2),
  facts: z.array(Fact).min(1),

  contact: z.object({
    work_email: z.string().nullable(),
    email_status: z.enum(["verified", "unverified", "not_found"]),
    email_source: z.string().nullable(),
  }),

  drafts: z.object({
    comment: Draft.extend({ post_id: z.string() }),
    dm: Draft,
    email: Draft.extend({ subject: z.string() }),
    email_vs_dm: z.string(), // what changes by email and why
    nurture: z.array(NurtureStep).min(1),
    reply_plays: z.array(ReplyPlay).min(1),
  }),

  open_questions: z.array(z.string()).default([]),
});

export type Prospect = z.infer<typeof Prospect>;
export type Fact = z.infer<typeof Fact>;
export type NurtureStep = z.infer<typeof NurtureStep>;
export type ReplyPlay = z.infer<typeof ReplyPlay>;

/** Extra checks zod can't express: references between ids. */
export function crossCheck(p: Prospect): string[] {
  const errors: string[] = [];
  const factIds = new Set(p.facts.map((f) => f.id));
  const postIds = new Set(p.posts.map((x) => x.id));
  const checkFacts = (where: string, ids: string[]) =>
    ids.forEach((id) => !factIds.has(id) && errors.push(`${where}: unknown fact id "${id}"`));

  if (!postIds.has(p.signal.post_id)) errors.push(`signal.post_id "${p.signal.post_id}" is not in posts`);
  if (!postIds.has(p.drafts.comment.post_id)) errors.push(`drafts.comment.post_id is not in posts`);
  if (!p.posts.some((x) => x.decision === "comment")) errors.push("posts: no post marked 'comment'");
  if (!p.posts.some((x) => x.decision === "skip")) errors.push("posts: no post marked 'skip'");
  p.icp.criteria.forEach((c, i) => checkFacts(`icp.criteria[${i}]`, c.fact_ids));
  checkFacts("drafts.comment", p.drafts.comment.uses_facts);
  checkFacts("drafts.dm", p.drafts.dm.uses_facts);
  checkFacts("drafts.email", p.drafts.email.uses_facts);
  p.drafts.nurture.forEach((n, i) => {
    checkFacts(`drafts.nurture[${i}]`, n.uses_facts);
    if (n.channel === "linkedin" && !n.text) errors.push(`drafts.nurture[${i}]: LinkedIn steps need text`);
  });
  if (p.drafts.nurture.filter((n) => n.channel === "email").length !== 1)
    errors.push("drafts.nurture: include exactly one email step (it sends drafts.email)");
  p.facts.forEach((f) => {
    if (f.status === "verified" && !f.source_url) errors.push(`fact ${f.id}: verified facts need a source_url`);
    if (f.status === "assumed" && !f.reasoning) errors.push(`fact ${f.id}: assumed facts need reasoning`);
  });
  p.posts.forEach((x) => {
    if (!x.is_mock && !x.url) errors.push(`post ${x.id}: real posts need a url (or set is_mock: true)`);
  });
  if (p.contact.email_status === "verified" && !p.contact.work_email)
    errors.push("contact: email_status is verified but work_email is empty");
  return errors;
}
