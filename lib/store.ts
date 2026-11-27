import fs from "node:fs";
import path from "node:path";
import { Prospect, crossCheck } from "./schema";
import { initSim, type Sim } from "./sim";

const DATA = path.join(process.cwd(), "data");
const PROSPECTS = path.join(DATA, "prospects");
const SIMS = path.join(DATA, "sim");

const SLUG = /^[a-z0-9-]+$/;

export interface LoadResult {
  slug: string;
  prospect: Prospect | null;
  errors: string[];
}

export function loadProspect(slug: string): LoadResult {
  if (!SLUG.test(slug)) return { slug, prospect: null, errors: ["Invalid slug"] };
  const file = path.join(PROSPECTS, `${slug}.json`);
  if (!fs.existsSync(file)) return { slug, prospect: null, errors: ["Not found"] };
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return { slug, prospect: null, errors: [`Invalid JSON: ${(e as Error).message}`] };
  }
  const parsed = Prospect.safeParse(raw);
  if (!parsed.success) {
    return {
      slug,
      prospect: null,
      errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
    };
  }
  return { slug, prospect: parsed.data, errors: crossCheck(parsed.data) };
}

export function listProspects(): LoadResult[] {
  if (!fs.existsSync(PROSPECTS)) return [];
  return fs
    .readdirSync(PROSPECTS)
    .filter((f) => f.endsWith(".json"))
    .map((f) => loadProspect(f.replace(/\.json$/, "")));
}

export function loadSim(p: Prospect): Sim {
  const file = path.join(SIMS, `${p.slug}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8")) as Sim;
  const sim = initSim(p);
  saveSim(sim);
  return sim;
}

export function saveSim(sim: Sim) {
  fs.mkdirSync(SIMS, { recursive: true });
  fs.writeFileSync(path.join(SIMS, `${sim.slug}.json`), JSON.stringify(sim, null, 2));
}

export function resetSim(p: Prospect): Sim {
  const sim = initSim(p);
  saveSim(sim);
  return sim;
}
