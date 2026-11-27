/**
 * Fake LinkedIn. Nothing here talks to LinkedIn.
 *
 * In real use a person sends each approved LinkedIn action by hand, then marks it
 * sent here. This simulator lets us show what the workflow does when LinkedIn
 * pushes back: the reviewer picks what the *next* LinkedIn action returns.
 */

export type LinkedInResult = "ok" | "warning" | "limit";

export const LINKEDIN_RULES = {
  /** A warning pauses every LinkedIn action for this many days. */
  warningPauseDays: 1,
  /** A limit blocks LinkedIn until the weekly reset. */
  limitBlockDays: 7,
} as const;

export const LINKEDIN_MESSAGES: Record<Exclude<LinkedInResult, "ok">, string> = {
  warning:
    "LinkedIn warning (simulated): \"We noticed unusual activity. Please slow down.\" All LinkedIn actions are paused for 24 hours.",
  limit:
    "LinkedIn limit (simulated): \"You've reached the weekly invitation limit.\" The LinkedIn queue is blocked until the weekly reset.",
};
