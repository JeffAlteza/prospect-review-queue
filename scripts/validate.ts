/**
 * Check a prospect file against the schema.
 *   npm run validate -- <slug>      (one prospect)
 *   npm run validate                (all prospects)
 * Claude Code runs this at the end of /prospect and fixes any errors it reports.
 */
import { listProspects, loadProspect } from "../lib/store";

const slug = process.argv[2];
const results = slug ? [loadProspect(slug)] : listProspects();

if (results.length === 0) {
  console.log("No prospects found in data/prospects/.");
  process.exit(1);
}

let failed = false;
for (const r of results) {
  if (r.prospect && r.errors.length === 0) {
    console.log(`OK    ${r.slug}`);
  } else {
    failed = true;
    console.log(`FAIL  ${r.slug}`);
    r.errors.forEach((e) => console.log(`      - ${e}`));
  }
}
process.exit(failed ? 1 : 0);
