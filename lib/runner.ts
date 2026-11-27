import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { listProspects } from "./store";

/**
 * Runs /prospect from the browser: starts Claude Code in print mode with the
 * same instructions as .claude/commands/prospect.md, and streams a readable
 * progress log to data/runs/<id>.log.
 *
 * Local only. Claude gets a short allow-list of tools: web research, reading,
 * writing prospect files, and running the validator. Nothing else.
 */

const ROOT = process.cwd();
const RUNS = path.join(ROOT, "data", "runs");
const PROSPECTS = path.join(ROOT, "data", "prospects");
const COMMAND = path.join(ROOT, ".claude", "commands", "prospect.md");

const ALLOWED_TOOLS = [
  "WebSearch",
  "WebFetch",
  "Read",
  "Glob",
  "Grep",
  "Write(./data/prospects/**)",
  "Edit(./data/prospects/**)",
  "Bash(npm run validate:*)",
  "PowerShell(npm run validate:*)", // Claude Code on Windows uses PowerShell
];

export interface RunStatus {
  id: string;
  input: string;
  status: "running" | "done" | "failed" | "cancelled";
  started_at: string;
  ended_at: string | null;
  pid: number | null;
  model: string | null;
  slug: string | null;
  validation_errors: string[];
  summary: string | null;
  error: string | null;
}

const statusFile = (id: string) => path.join(RUNS, `${id}.json`);
const logFile = (id: string) => path.join(RUNS, `${id}.log`);

function writeStatus(s: RunStatus) {
  fs.writeFileSync(statusFile(s.id), JSON.stringify(s, null, 2));
}

export function readRun(id: string): { run: RunStatus; log: string[] } | null {
  if (!/^[0-9a-z-]+$/.test(id) || !fs.existsSync(statusFile(id))) return null;
  const run = JSON.parse(fs.readFileSync(statusFile(id), "utf8")) as RunStatus;
  const log = fs.existsSync(logFile(id)) ? fs.readFileSync(logFile(id), "utf8").split("\n").filter(Boolean) : [];
  return { run, log: log.slice(-300) };
}

function isAlive(pid: number | null) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function latestRun(): RunStatus | null {
  if (!fs.existsSync(RUNS)) return null;
  const ids = fs
    .readdirSync(RUNS)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""))
    .sort();
  const last = ids.length ? readRun(ids[ids.length - 1]) : null;
  if (!last) return null;
  // A run left "running" by a server restart is really over.
  if (last.run.status === "running" && !isAlive(last.run.pid)) {
    last.run.status = "failed";
    last.run.error = "The run stopped unexpectedly (server restarted?).";
    last.run.ended_at = new Date().toISOString();
    writeStatus(last.run);
  }
  return last.run;
}

function buildPrompt(input: string): string {
  const raw = fs.readFileSync(COMMAND, "utf8");
  const body = raw.replace(/^---[\s\S]*?---\s*/, ""); // strip frontmatter
  return body.replaceAll("$ARGUMENTS", input);
}

/** Turn one stream-json event into readable log lines. */
function describe(ev: Record<string, unknown>, run: RunStatus): string[] {
  const out: string[] = [];
  const short = (s: unknown, n = 160) => String(s ?? "").replace(/\s+/g, " ").slice(0, n);
  if (ev.type === "system" && ev.subtype === "init") {
    run.model = (ev.model as string) ?? null;
    out.push(`Claude Code started (model: ${run.model ?? "default"})`);
  }
  if (ev.type === "assistant") {
    const content = ((ev.message as { content?: unknown[] })?.content ?? []) as Record<string, unknown>[];
    for (const c of content) {
      if (c.type === "text" && String(c.text).trim()) out.push(`💬 ${short(c.text, 400)}`);
      if (c.type === "tool_use") {
        const i = (c.input ?? {}) as Record<string, unknown>;
        const rel = (p: unknown) => path.relative(ROOT, String(p ?? "")) || String(p);
        switch (c.name) {
          case "WebSearch":
            out.push(`🔎 Searching: ${short(i.query)}`);
            break;
          case "WebFetch":
            out.push(`🌐 Reading page: ${short(i.url)}`);
            break;
          case "Write":
          case "Edit":
            out.push(`✍️  Writing: ${rel(i.file_path)}`);
            break;
          case "Read":
            out.push(`📄 Reading: ${rel(i.file_path)}`);
            break;
          case "Bash":
          case "PowerShell":
            out.push(`▶ Running: ${short(i.command)}`);
            break;
          default:
            out.push(`• ${c.name}`);
        }
      }
    }
  }
  if (ev.type === "user") {
    const content = ((ev.message as { content?: unknown[] })?.content ?? []) as Record<string, unknown>[];
    for (const c of content) {
      if (c.type === "tool_result" && c.is_error) out.push(`   ! ${short(JSON.stringify(c.content), 200)}`);
    }
  }
  if (ev.type === "result") {
    run.summary = (ev.result as string) ?? null;
    if (ev.is_error) run.error = `Claude reported an error: ${short(ev.result, 300)}`;
  }
  return out;
}

export function startRun(input: string): RunStatus {
  const current = latestRun();
  if (current?.status === "running") throw new Error("A run is already in progress. Wait for it or cancel it.");

  fs.mkdirSync(RUNS, { recursive: true });
  const id = new Date().toISOString().replace(/[:.]/g, "-").toLowerCase();
  const startedMs = Date.now();
  const run: RunStatus = {
    id,
    input,
    status: "running",
    started_at: new Date().toISOString(),
    ended_at: null,
    pid: null,
    model: null,
    slug: null,
    validation_errors: [],
    summary: null,
    error: null,
  };
  const log = (line: string) => fs.appendFileSync(logFile(id), `${line}\n`);
  log(`Starting /prospect "${input}"`);

  const args = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--model",
    process.env.PROSPECT_MODEL ?? "sonnet",
    "--allowedTools",
    ...ALLOWED_TOOLS,
  ];
  const child = spawn(/*turbopackIgnore: true*/ process.env.CLAUDE_BIN ?? "claude", args, { cwd: ROOT, stdio: ["pipe", "pipe", "pipe"] });
  run.pid = child.pid ?? null;
  writeStatus(run);

  child.on("error", (err) => {
    run.status = "failed";
    run.error =
      (err as NodeJS.ErrnoException).code === "ENOENT"
        ? "Claude Code CLI not found. Install it and make sure `claude` is on your PATH."
        : err.message;
    run.ended_at = new Date().toISOString();
    log(`✖ ${run.error}`);
    writeStatus(run);
  });

  // Prompt goes in on stdin, so the user's input never touches a shell.
  child.stdin.write(buildPrompt(input));
  child.stdin.end();

  let buf = "";
  child.stdout.on("data", (chunk: Buffer) => {
    buf += chunk.toString();
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        describe(JSON.parse(line), run).forEach(log);
      } catch {
        log(line.slice(0, 300));
      }
    }
    writeStatus(run);
  });
  child.stderr.on("data", (chunk: Buffer) => {
    const text = chunk.toString().trim();
    if (text) log(`(note) ${text.slice(0, 300)}`);
  });

  child.on("close", (code) => {
    if (run.status === "cancelled" || run.status === "failed") return writeStatus(run);
    // Find the prospect file this run wrote, and validate it ourselves too.
    const newest = fs
      .readdirSync(PROSPECTS)
      .filter((f) => f.endsWith(".json"))
      .map((f) => ({ f, t: fs.statSync(path.join(PROSPECTS, f)).mtimeMs }))
      .filter((x) => x.t >= startedMs)
      .sort((a, b) => b.t - a.t)[0];
    if (newest) {
      run.slug = newest.f.replace(/\.json$/, "");
      const result = listProspects().find((r) => r.slug === run.slug);
      run.validation_errors = result?.errors ?? [];
    }
    run.status = code === 0 && run.slug && !run.error ? "done" : "failed";
    if (!run.slug && !run.error) run.error = "Claude finished without writing a prospect file.";
    run.ended_at = new Date().toISOString();
    log(
      run.status === "done"
        ? `✔ Done: data/prospects/${run.slug}.json ${run.validation_errors.length ? `(${run.validation_errors.length} validation issue(s))` : "(valid)"}`
        : `✖ ${run.error ?? `Claude exited with code ${code}`}`,
    );
    writeStatus(run);
  });

  return run;
}

export function cancelRun(id: string): RunStatus | null {
  const r = readRun(id);
  if (!r || r.run.status !== "running") return r?.run ?? null;
  r.run.status = "cancelled";
  r.run.ended_at = new Date().toISOString();
  writeStatus(r.run);
  fs.appendFileSync(logFile(id), "✖ Cancelled by reviewer\n");
  if (r.run.pid) {
    try {
      process.kill(r.run.pid);
    } catch {
      /* already gone */
    }
  }
  return r.run;
}
