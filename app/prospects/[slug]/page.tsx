"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Fact, Prospect } from "@/lib/schema";
import type { QueueItem, Sim } from "@/lib/sim";
import { Masthead } from "../../components/Masthead";

type Data = { prospect: Prospect; errors: string[]; sim: Sim };
type Tab = "overview" | "linkedin" | "email" | "research" | "activity";

const card = "rounded-[4px] border border-line bg-white";

const STATUS_STYLE: Record<string, string> = {
  pending_review: "bg-cognac/10 text-cognac",
  held: "bg-navy/[.06] text-copy",
  scheduled: "bg-moss-light/20 text-moss",
  blocked: "bg-cognac text-white",
  sent: "bg-moss text-white",
  rejected: "bg-navy/[.06] text-copy line-through",
  cancelled: "bg-navy/[.06] text-copy line-through",
};
const STATUS_LABEL: Record<string, string> = {
  pending_review: "Needs review",
  held: "Held",
  scheduled: "Scheduled",
  blocked: "Blocked",
  sent: "Sent",
  rejected: "Rejected",
  cancelled: "Cancelled",
};
const STAGE_HINT: Record<Sim["stage"], string> = {
  researched: "Review the comment and the blank invite.",
  invite_pending: "Waiting for the invite to be accepted. The DM is held.",
  connected: "Connected. Review the DM.",
  dm_sent: "DM sent. Follow-ups start only if there's no reply.",
  nurture: "No reply yet. Nurture steps release on schedule.",
  replied: "They replied. Follow-ups stopped. Review the response.",
  opted_out: "Opted out. All outreach stopped.",
  closed: "Sequence finished with no reply.",
};

/** First sentence only: the screen shows the point, not the paragraph. */
const brief = (s: string) => s.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0] ?? s;

function Badge({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-block rounded-[3px] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[1.2px] ${className}`}>
      {children}
    </span>
  );
}

function FactBadge({ status }: { status: Fact["status"] }) {
  const c =
    status === "verified" ? "bg-moss text-white" : status === "assumed" ? "bg-moss-light/25 text-[#5e5a1f]" : "bg-navy/[.06] text-copy";
  return <Badge className={c}>{status}</Badge>;
}

export default function ProspectPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [loadError, setLoadError] = useState<string[] | null>(null);
  const [flash, setFlash] = useState<{ text: string; error?: boolean; at: number } | null>(null);
  // ?tab=linkedin opens a tab directly. Safe: the page only renders after data loads on the client.
  const [tab, setTabState] = useState<Tab>(() => {
    if (typeof window === "undefined") return "overview";
    const t = new URLSearchParams(window.location.search).get("tab");
    return (["overview", "linkedin", "email", "research", "activity"] as const).find((x) => x === t) ?? "overview";
  });
  const setTab = (t: Tab) => {
    setTabState(t);
    window.history.replaceState(null, "", t === "overview" ? window.location.pathname : `?tab=${t}`);
  };
  const [hl, setHl] = useState<string[]>([]);

  useEffect(() => {
    fetch(`/api/prospects/${slug}`).then(async (r) => {
      const j = await r.json();
      if (!r.ok) setLoadError(j.errors ?? ["Failed to load"]);
      else setData(j);
    });
  }, [slug]);

  // Toasts fade after a few seconds.
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 4500);
    return () => clearTimeout(t);
  }, [flash]);

  async function post(path: "action" | "simulate", body: object) {
    const r = await fetch(`/api/prospects/${slug}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (j.sim) setData((d) => (d ? { ...d, sim: j.sim } : d));
    setFlash({ text: r.ok ? j.message : (j.error ?? "Error"), error: !r.ok, at: Date.now() });
  }

  function showFacts(ids: string[]) {
    setHl(ids);
    setTab("research");
    setTimeout(() => document.getElementById(`fact-${ids[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  if (loadError || !data)
    return (
      <>
        <Masthead />
        <main className="mx-auto w-full max-w-6xl px-6 py-10 text-copy">
          {loadError ? (
            <>
              <Link href="/" className="eyebrow">
                ← All prospects
              </Link>
              <ul className="mt-4 list-disc pl-5 text-sm text-cognac">
                {loadError.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </>
          ) : (
            "Loading…"
          )}
        </main>
      </>
    );

  const { prospect: p, sim } = data;
  const facts = new Map(p.facts.map((f) => [f.id, f]));
  const pausedUntil = Math.max(sim.linkedin.paused_until_day ?? -1, sim.linkedin.blocked_until_day ?? -1);
  const paused = pausedUntil > sim.day;
  const li = sim.queue.filter((q) => q.channel === "linkedin");
  const em = sim.queue.filter((q) => q.channel === "email");
  const reviewCount = (items: QueueItem[]) => items.filter((q) => q.status === "pending_review").length;

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "linkedin", label: "LinkedIn", count: reviewCount(li) },
    { id: "email", label: "Email", count: reviewCount(em) },
    { id: "research", label: "Research" },
    { id: "activity", label: "Activity" },
  ];

  return (
    <>
      <Masthead />

      {/* Compact header */}
      <section className="on-navy bg-navy text-cream">
        <div className="mx-auto w-full max-w-6xl px-6 pt-5 pb-0">
          <Link href="/" className="eyebrow transition-colors hover:!text-cream">
            ← All prospects
          </Link>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-[clamp(30px,3.6vw,44px)]">
                {p.person.name}, <em>{p.person.title.split(",")[0]}</em>
              </h1>
              <p className="mt-1.5 text-[14px] text-fog">
                {p.company.name.replace(/\s*\(.*\)/, "")} · {p.company.hq ?? "HQ unknown"} · ICP {p.icp.score}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11.5px]">
              <span className="rounded-[3px] border border-line-dark px-2 py-1">Day {sim.day}</span>
              <span className={`rounded-[3px] px-2 py-1 ${paused ? "bg-cognac text-white" : "border border-line-dark"}`}>
                LinkedIn {paused ? `paused → day ${pausedUntil}` : "ok"}
              </span>
              <span className={`rounded-[3px] px-2 py-1 ${sim.email.status === "verified" ? "bg-moss text-white" : "border border-line-dark"}`}>
                Email {sim.email.status === "verified" ? "verified" : "not verified"}
              </span>
              {sim.suppressed && <span className="rounded-[3px] bg-cognac px-2 py-1 text-white">Opted out</span>}
            </div>
          </div>

          {/* Tabs */}
          <nav className="mt-5 flex gap-1 overflow-x-auto" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`relative shrink-0 rounded-t-[4px] px-4 py-2.5 text-[13.5px] transition-colors ${
                  tab === t.id ? "bg-cream text-navy" : "text-fog hover:text-cream"
                }`}
              >
                {t.label}
                {!!t.count && (
                  <span className="ml-1.5 rounded-full bg-cognac px-1.5 py-px text-[10.5px] text-white">{t.count}</span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0 space-y-4">
            {paused && sim.linkedin.last_message && (
              <div className="rounded-[4px] border-l-4 border-cognac bg-white px-4 py-3 text-[13.5px]">
                <span className="font-medium text-cognac">LinkedIn pushback.</span> {brief(sim.linkedin.last_message.replace(/^.*?:\s*/, ""))}{" "}
                LinkedIn actions resume on day {pausedUntil}.
              </div>
            )}

            {tab === "overview" && <Overview p={p} sim={sim} goTo={setTab} />}
            {tab === "linkedin" && (
              <div className="space-y-4">
                <EngageSummary p={p} />
                <Queue items={li} facts={facts} onFact={showFacts} post={post} />
                <ReplyCard sim={sim} />
              </div>
            )}
            {tab === "email" && (
              <div className="space-y-4">
                <div className={`${card} p-5 text-[14px]`}>
                  <p className="eyebrow">How email differs</p>
                  <p className="mt-2">{brief(p.drafts.email_vs_dm)}</p>
                  <p className="mt-2 text-copy">
                    {sim.email.status === "verified"
                      ? `Sends to ${sim.email.address}.`
                      : "No verified work email, so the email step stays held. Use the simulator to mark one verified."}
                  </p>
                </div>
                <Queue items={em} facts={facts} onFact={showFacts} post={post} />
              </div>
            )}
            {tab === "research" && <Research p={p} highlight={hl} />}
            {tab === "activity" && <Activity sim={sim} />}
          </div>

          <aside className="lg:sticky lg:top-6 lg:self-start">
            <Simulator sim={sim} onEvent={(b) => post("simulate", b)} />
          </aside>
        </div>
      </main>

      {/* Toast */}
      {flash && (
        <div
          key={flash.at}
          role="status"
          className={`rise fixed right-6 bottom-6 z-20 max-w-sm rounded-[4px] border-l-4 bg-white px-4 py-3 text-[13.5px] shadow-[0_8px_30px_#050c2126] ${
            flash.error ? "border-cognac text-cognac" : "border-moss"
          }`}
        >
          {flash.text}
        </div>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- Overview */

function Overview({ p, sim, goTo }: { p: Prospect; sim: Sim; goTo: (t: Tab) => void }) {
  const signal = p.posts.find((x) => x.id === p.signal.post_id);
  const waiting = sim.queue.filter((q) => q.status === "pending_review");
  const verified = p.facts.filter((f) => f.status === "verified").length;
  const assumed = p.facts.filter((f) => f.status === "assumed").length;

  return (
    <div className="space-y-4">
      {/* Next up */}
      <div className={`${card} border-l-4 !border-l-cognac p-5`}>
        <p className="eyebrow">Next up</p>
        <p className="serif mt-1.5 text-[22px]">{STAGE_HINT[sim.stage]}</p>
        {waiting.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {waiting.map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-3 text-[14px]">
                <span>
                  <span className="eyebrow mr-2 !text-[9.5px] !text-copy">{q.channel}</span>
                  {q.label}
                </span>
                <button className="btn" onClick={() => goTo(q.channel === "email" ? "email" : "linkedin")}>
                  Review →
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Why now */}
      <div className={`${card} p-5`}>
        <p className="eyebrow">Why now</p>
        <p className="mt-2 text-[15px]">{brief(p.signal.why_now)}</p>
        {signal && (
          <p className="serif mt-3 line-clamp-2 border-l-2 border-moss pl-3 text-[16px] text-copy italic">
            {signal.is_mock && <Badge className="mr-2 bg-cognac align-middle text-white not-italic">Mock</Badge>}“{signal.excerpt}”
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* ICP */}
        <div className={`${card} p-5`}>
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">ICP fit</p>
            <span className="serif text-[34px] leading-none text-moss">{p.icp.score}</span>
          </div>
          <ul className="mt-2 space-y-1 text-[13.5px]">
            {p.icp.criteria.map((c) => (
              <li key={c.criterion} className="flex items-center justify-between gap-2">
                <span>
                  <span className={c.result === "pass" ? "text-moss" : c.result === "fail" ? "text-cognac" : "text-copy"}>
                    {c.result === "pass" ? "✓" : c.result === "fail" ? "✕" : "?"}
                  </span>{" "}
                  {c.criterion}
                </span>
                {c.status !== "verified" && <span className="text-[11.5px] text-copy">{c.status}</span>}
              </li>
            ))}
          </ul>
        </div>

        {/* Snapshot */}
        <div className={`${card} p-5`}>
          <p className="eyebrow">Snapshot</p>
          <dl className="mt-2 grid grid-cols-[84px_1fr] gap-y-1.5 text-[13.5px]">
            <dt className="text-copy">Company</dt>
            <dd>{brief(p.company.summary)}</dd>
            <dt className="text-copy">Size</dt>
            <dd>{p.company.size_estimate ?? "unknown"}</dd>
            <dt className="text-copy">Backing</dt>
            <dd>{p.company.ownership ? brief(p.company.ownership) : "unknown"}</dd>
            <dt className="text-copy">Research</dt>
            <dd>
              {verified} verified · {assumed} assumed{" "}
              <button className="text-moss underline underline-offset-2" onClick={() => goTo("research")}>
                see
              </button>
            </dd>
          </dl>
        </div>
      </div>

      {p.open_questions.length > 0 && (
        <div className={`${card} p-5`}>
          <p className="eyebrow">Check before sending</p>
          <ul className="mt-2 space-y-1 text-[13.5px]">
            {p.open_questions.slice(0, 3).map((q) => (
              <li key={q} className="flex gap-2">
                <span className="text-moss-light">●</span>
                {brief(q)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- LinkedIn */

function EngageSummary({ p }: { p: Prospect }) {
  const pick = p.posts.filter((x) => x.decision === "comment" || x.decision === "skip");
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {pick.map((x) => (
        <div key={x.id} className={`${card} p-4`}>
          <div className="flex items-center gap-2">
            <Badge className={x.decision === "comment" ? "bg-moss text-white" : "bg-navy text-cream"}>{x.decision}</Badge>
            {x.is_mock && <Badge className="bg-cognac text-white">Mock</Badge>}
            <span className="text-[11.5px] text-copy">{x.date}</span>
          </div>
          <p className="serif mt-2 line-clamp-2 text-[15.5px] italic">“{x.excerpt}”</p>
          <p className="mt-1.5 text-[13px] text-copy">{brief(x.reason)}</p>
        </div>
      ))}
    </div>
  );
}

function ReplyCard({ sim }: { sim: Sim }) {
  if (!sim.reply) return null;
  return (
    <div className={`${card} border-l-4 !border-l-moss p-5`}>
      <p className="eyebrow">Reply · {sim.reply.type.replace("_", " ")}</p>
      <p className="serif mt-1.5 text-[19px] italic">“{sim.reply.text}”</p>
      <p className="mt-2 text-[13.5px]">
        <span className="text-copy">Next step:</span> {sim.reply.next_step}
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- Queue */

function Queue({
  items,
  facts,
  onFact,
  post,
}: {
  items: QueueItem[];
  facts: Map<string, Fact>;
  onFact: (ids: string[]) => void;
  post: (path: "action", body: object) => void;
}) {
  if (!items.length) return <p className="text-copy">Nothing here yet.</p>;
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <QueueRow
          key={it.id}
          item={it}
          facts={facts}
          onFact={onFact}
          onAction={(op, extra) => post("action", { op, id: it.id, ...extra })}
        />
      ))}
    </ul>
  );
}

function QueueRow({
  item,
  facts,
  onFact,
  onAction,
}: {
  item: QueueItem;
  facts: Map<string, Fact>;
  onFact: (ids: string[]) => void;
  onAction: (op: "approve" | "reject" | "edit", extra?: object) => void;
}) {
  const done = ["sent", "rejected", "cancelled"].includes(item.status);
  const [open, setOpen] = useState(item.status === "pending_review");
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(item.body);
  const [subject, setSubject] = useState(item.subject ?? "");
  const actionable = !done;

  return (
    <li className={`${card} ${item.status === "pending_review" ? "border-l-4 !border-l-cognac" : ""} ${done ? "opacity-75" : ""}`}>
      {/* Row header: always one line */}
      <button className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Badge className={STATUS_STYLE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
        <span className="serif min-w-0 flex-1 truncate text-[18px]">{item.label}</span>
        <span className="text-[12px] text-copy">{open ? "−" : "+"}</span>
      </button>

      {open && (
        <div className="border-t border-line px-4 pt-3 pb-4">
          {editing ? (
            <div className="space-y-2">
              {item.channel === "email" && <input className="field" value={subject} onChange={(e) => setSubject(e.target.value)} />}
              <textarea className="field h-36" value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
          ) : (
            <div className="text-[14.5px]">
              {item.subject && (
                <p className="mb-1 font-medium">
                  <span className="font-normal text-copy">Subject:</span> {item.subject}
                </p>
              )}
              <p className="whitespace-pre-wrap">{item.body || <i className="text-copy">Blank invite, no note.</i>}</p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-copy">
            {item.note && <span>{brief(item.note)}</span>}
            {item.uses_facts.length > 0 && (
              <span className="flex items-center gap-1">
                Uses
                {item.uses_facts.map((id) => (
                  <button
                    key={id}
                    title={facts.get(id)?.claim}
                    onClick={() => onFact([id])}
                    className="rounded-[3px] border border-line bg-cream px-1 font-mono text-[11px] text-moss hover:border-moss"
                  >
                    {id}
                  </button>
                ))}
              </span>
            )}
          </div>

          {actionable && (
            <div className="mt-3 flex flex-wrap gap-2">
              {editing ? (
                <>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      onAction("edit", { body, subject: item.channel === "email" ? subject : undefined });
                      setEditing(false);
                    }}
                  >
                    Save
                  </button>
                  <button className="btn" onClick={() => setEditing(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  {item.status === "pending_review" && (
                    <button className="btn btn-primary" onClick={() => onAction("approve")}>
                      Approve · simulated send
                    </button>
                  )}
                  {item.type !== "invite" && (
                    <button className="btn" onClick={() => setEditing(true)}>
                      Edit
                    </button>
                  )}
                  <button className="btn" onClick={() => onAction("reject")}>
                    Reject
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/* ---------------------------------------------------------------- Research */

function Research({ p, highlight }: { p: Prospect; highlight: string[] }) {
  const [filter, setFilter] = useState<"all" | "verified" | "assumed">("all");
  const [why, setWhy] = useState<string | null>(null);
  const list = p.facts.filter((f) => filter === "all" || f.status === filter);

  return (
    <div className="space-y-4">
      <div className={`${card} p-5`}>
        <p className="eyebrow">Why this person</p>
        <p className="mt-2 text-[14.5px]">{brief(p.person.persona_fit)}</p>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <p className="eyebrow">Facts</p>
          <div className="flex gap-1">
            {(["all", "verified", "assumed"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-[3px] px-2 py-1 text-[12px] ${filter === f ? "bg-navy text-cream" : "text-copy hover:text-navy"}`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <ul>
          {list.map((f) => (
            <li
              key={f.id}
              id={`fact-${f.id}`}
              className={`border-b border-line px-5 py-2.5 text-[13.5px] last:border-0 ${highlight.includes(f.id) ? "bg-moss-light/15" : ""}`}
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 w-7 shrink-0 font-mono text-[11px] text-moss">{f.id}</span>
                <span className="min-w-0 flex-1">{f.claim}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <FactBadge status={f.status} />
                  {f.source_url ? (
                    <a href={f.source_url} target="_blank" rel="noreferrer" className="text-[12px] text-moss hover:text-cognac" title={f.source_url}>
                      source ↗
                    </a>
                  ) : f.reasoning ? (
                    <button className="text-[12px] text-moss hover:text-cognac" onClick={() => setWhy(why === f.id ? null : f.id)}>
                      why?
                    </button>
                  ) : null}
                </span>
              </div>
              {why === f.id && f.reasoning && <p className="mt-1.5 pl-10 text-[12.5px] text-copy">{f.reasoning}</p>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Activity */

function Activity({ sim }: { sim: Sim }) {
  return (
    <div className={`${card} p-5`}>
      <p className="eyebrow">LinkedIn + email, one history</p>
      <ol className="mt-3">
        {[...sim.timeline].reverse().map((t, i) => (
          <li key={i} className="grid grid-cols-[64px_72px_1fr] gap-2 border-b border-line py-2 text-[13.5px] last:border-0">
            <span className="text-copy">Day {t.day}</span>
            <span className="eyebrow !text-[9.5px] !leading-[1.9] !text-copy">{t.channel}</span>
            <span>{t.event}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------------------------------------------------------------- Simulator */

function Simulator({ sim, onEvent }: { sim: Sim; onEvent: (b: object) => void }) {
  const samples: Record<string, string> = {
    Interested: "Thanks for reaching out. Happy to chat next week about our sales kickoff.",
    "Not now": "Not now, we just planned our offsite. Maybe next quarter.",
    "Wrong person": "I'm not the right person. You'd want to talk to our VP of People.",
    "Opt-out": "Please remove me from your list.",
  };
  const [replyKey, setReplyKey] = useState("Interested");
  const [custom, setCustom] = useState("");
  const [email, setEmail] = useState("");
  const row = "border-t border-line-dark pt-3";
  const label = "eyebrow !text-[9.5px] mb-1.5";

  return (
    <section className="on-navy space-y-3 rounded-[4px] bg-navy p-4 text-cream">
      <div>
        <h3 className="text-[21px]">
          Simulator. <em>Nothing real.</em>
        </h3>
        <p className="mt-0.5 text-[12px] text-fog">Stands in for LinkedIn and the inbox.</p>
      </div>

      <div className={row}>
        <p className={label}>LinkedIn</p>
        <button className="btn w-full" onClick={() => onEvent({ event: "accept" })}>
          Invite accepted
        </button>
        <div className="mt-2 grid grid-cols-3 gap-1.5" title="What the next LinkedIn action returns">
          {(["ok", "warning", "limit"] as const).map((r) => (
            <button
              key={r}
              className={`btn !min-h-8 !px-2 ${sim.linkedin.next_result === r ? "is-on" : ""}`}
              onClick={() => onEvent({ event: "linkedin_next", result: r })}
            >
              {r}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-fog">Next LinkedIn action returns this.</p>
      </div>

      <div className={row}>
        <p className={label}>No reply for</p>
        <div className="grid grid-cols-3 gap-1.5">
          {[1, 3, 7].map((d) => (
            <button key={d} className="btn !min-h-8 !px-2" onClick={() => onEvent({ event: "advance", days: d })}>
              +{d}d
            </button>
          ))}
        </div>
      </div>

      <div className={row}>
        <p className={label}>They reply</p>
        <div className="flex gap-1.5">
          <select className="field !py-1.5" value={replyKey} onChange={(e) => setReplyKey(e.target.value)}>
            {Object.keys(samples).map((k) => (
              <option key={k}>{k}</option>
            ))}
            <option>Custom…</option>
          </select>
          <button
            className="btn !min-h-8 shrink-0"
            onClick={() => onEvent({ event: "reply", text: replyKey === "Custom…" ? custom : samples[replyKey] })}
          >
            Send
          </button>
        </div>
        {replyKey === "Custom…" && (
          <input className="field mt-1.5 !py-1.5" placeholder="Type their reply" value={custom} onChange={(e) => setCustom(e.target.value)} />
        )}
      </div>

      <div className={row}>
        <p className={label}>Verified work email</p>
        <div className="flex gap-1.5">
          <input className="field !py-1.5" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button
            className="btn !min-h-8 shrink-0"
            onClick={() => onEvent({ event: "verify_email", address: email, source: "verified by enrichment tool (simulated)" })}
          >
            Verify
          </button>
        </div>
      </div>

      <div className={`${row} grid grid-cols-2 gap-1.5`}>
        <button
          className="btn !min-h-8 !border-cognac !text-[#f08a5d] hover:!bg-cognac hover:!text-white"
          onClick={() => onEvent({ event: "opt_out" })}
        >
          Opt out
        </button>
        <button className="btn !min-h-8" onClick={() => onEvent({ event: "reset" })}>
          Reset
        </button>
      </div>
    </section>
  );
}
