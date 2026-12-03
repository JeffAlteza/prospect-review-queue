"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RunStatus } from "@/lib/runner";
import { Masthead } from "./components/Masthead";

interface Row {
  slug: string;
  ok: boolean;
  errors: string[];
  name: string | null;
  title: string | null;
  company: string | null;
  verdict: string | null;
  score: number | null;
}

const RUN_BADGE: Record<RunStatus["status"], string> = {
  running: "bg-cognac/10 text-cognac",
  done: "bg-moss text-white",
  failed: "bg-cognac text-white",
  cancelled: "bg-navy/10 text-copy",
};

export default function Home() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [input, setInput] = useState("Atlanta healthcare services");
  const [run, setRun] = useState<RunStatus | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLPreElement>(null);

  const refreshList = useCallback(() => {
    fetch("/api/prospects")
      .then((r) => r.json())
      .then(setRows);
  }, []);

  // Initial load: prospect list + any run already in progress.
  useEffect(() => {
    refreshList();
    fetch("/api/runs")
      .then((r) => r.json())
      .then((j) => {
        if (j.run?.status === "running") setRun(j.run);
      });
  }, [refreshList]);

  // Poll the active run.
  const runId = run?.id;
  const running = run?.status === "running";
  useEffect(() => {
    if (!runId) return;
    let stop = false;
    const tick = async () => {
      const r = await fetch(`/api/runs/${runId}`);
      if (!r.ok || stop) return;
      const j = await r.json();
      setRun(j.run);
      setLog(j.log);
      if (j.run.status !== "running") refreshList();
    };
    tick();
    const t = running ? setInterval(tick, 1500) : undefined;
    return () => {
      stop = true;
      if (t) clearInterval(t);
    };
  }, [runId, running, refreshList]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [log]);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const r = await fetch("/api/runs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input }),
    });
    const j = await r.json();
    if (!r.ok) return setError(j.error);
    setLog([]);
    setRun(j.run);
  }

  async function cancel() {
    if (!run) return;
    const r = await fetch(`/api/runs/${run.id}/cancel`, { method: "POST" });
    const j = await r.json();
    if (j.run) setRun(j.run);
  }

  return (
    <>
      <Masthead />

      {/* Hero */}
      <section className="on-navy relative overflow-hidden bg-navy text-cream">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(60% 80% at 85% 10%, #71743f33 0%, transparent 60%), radial-gradient(40% 60% at 10% 100%, #c1440e1f 0%, transparent 70%)",
          }}
          aria-hidden
        />
        <div className="relative mx-auto w-full max-w-6xl px-6 pt-14 pb-16">
          <p className="eyebrow rise rise-1">Kickoffs · offsites · leadership teams · Atlanta</p>
          <h1 className="rise rise-2 mt-5 max-w-3xl text-[clamp(40px,5.4vw,72px)]">
            Find the reason to reach out. <em>Then let a person decide.</em>
          </h1>
          <p className="rise rise-3 mt-6 max-w-2xl text-[17px] text-fog">
            Claude Code researches one prospect at a time and drafts the comment, DM and email. Every action waits
            here for review. Nothing signs in to LinkedIn and nothing is sent.
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          {/* New prospect */}
          <section className="rise rise-3">
            <p className="eyebrow">Step one</p>
            <h2 className="mt-3 text-[34px]">
              New <em>prospect</em>
            </h2>
            <p className="mt-3 max-w-md text-copy">
              Runs the same instructions as <code className="font-mono text-[13px] text-navy">/prospect</code> in
              Claude Code, in the background. Usually a few minutes. In a terminal it&apos;s{" "}
              <code className="font-mono text-[13px] text-navy">claude</code>, then{" "}
              <code className="font-mono text-[13px] text-navy">/prospect &quot;…&quot;</code>.
            </p>

            <form onSubmit={start} className="mt-6 space-y-3">
              <label className="block text-[13px] text-copy" htmlFor="input">
                Company, person, or a search
              </label>
              <input
                id="input"
                className="field"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='"Atlanta healthcare services", "FinQuery", or "Jane Doe, Acme"'
                disabled={running}
              />
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary min-w-[170px]" disabled={running || input.trim().length < 3}>
                  {running ? "Researching…" : "Run /prospect"}
                </button>
                {running && (
                  <button type="button" className="btn" onClick={cancel}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
            {error && <p className="mt-3 text-sm text-cognac">{error}</p>}

            {run && (
              <div className="on-navy mt-6 overflow-hidden rounded-[4px] bg-navy text-cream">
                <div className="flex flex-wrap items-center gap-2 border-b border-line-dark px-4 py-3 text-[13px]">
                  <span className={`rounded-[3px] px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider ${RUN_BADGE[run.status]}`}>
                    {run.status}
                  </span>
                  <span className="text-fog">
                    “{run.input}” · {new Date(run.started_at).toLocaleTimeString()}
                    {run.model ? ` · ${run.model}` : ""}
                  </span>
                </div>
                <pre
                  ref={logRef}
                  className="max-h-72 overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-[12px] leading-relaxed text-cream/90"
                >
                  {log.join("\n") || "Starting…"}
                </pre>
                {(run.status === "done" && run.slug) || run.error ? (
                  <div className="border-t border-line-dark px-4 py-3 text-[13px]">
                    {run.status === "done" && run.slug && (
                      <Link href={`/prospects/${run.slug}`} className="font-medium text-moss-light underline-offset-4 hover:underline">
                        Open {run.slug} →
                      </Link>
                    )}
                    {run.validation_errors.length > 0 && (
                      <span className="text-cognac"> ({run.validation_errors.length} validation issue(s))</span>
                    )}
                    {run.error && <p className="text-[#f08a5d]">{run.error}</p>}
                  </div>
                ) : null}
              </div>
            )}
          </section>

          {/* Prospect list */}
          <section className="rise rise-4">
            <p className="eyebrow">Step two</p>
            <h2 className="mt-3 text-[34px]">
              Review <em>queue</em>
            </h2>
            <p className="mt-3 text-copy">Open a prospect to check the research and approve each action.</p>

            <ul className="mt-6 border-t border-line">
              {rows === null && <li className="border-b border-line py-5 text-copy">Loading…</li>}
              {rows?.length === 0 && <li className="border-b border-line py-5 text-copy">No prospects yet.</li>}
              {rows?.map((r) => (
                <li key={r.slug} className="border-b border-line">
                  {r.ok ? (
                    <Link
                      href={`/prospects/${r.slug}`}
                      className="group flex items-center justify-between gap-6 py-5 transition-colors"
                    >
                      <span className="min-w-0">
                        <span className="serif block text-[26px] transition-colors group-hover:text-cognac">
                          {r.name}
                        </span>
                        <span className="mt-1 block truncate text-[13px] text-copy">
                          {r.title} · {r.company}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="serif block text-[30px] text-moss">{r.score}</span>
                        <span className="eyebrow block !text-[9px]">ICP {r.verdict}</span>
                      </span>
                    </Link>
                  ) : (
                    <div className="py-5">
                      <div className="font-mono text-sm">{r.slug}.json</div>
                      <ul className="mt-1 list-disc pl-5 text-sm text-cognac">
                        {r.errors.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </>
  );
}
