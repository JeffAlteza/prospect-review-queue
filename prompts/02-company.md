# Step 2: Research the company

Goal: enough verified context to write messages that are specific and correct, with assumptions clearly marked.

Record in `company` and as facts:

- **What they do:** one or two sentences, from their website.
- **Size:** headcount (site, press, careers page volume) and revenue if public. Estimates are `assumed`, with reasoning.
- **Ownership:** founder-led, PE-backed, or VC-backed, with a source.
- **Does this person own or influence the event?** Look for evidence: they spoke about a kickoff or offsite, run the sales org, or lead planning. If there is no direct evidence, make it an `assumed` fact with reasoning based on the role.
- **What the team is working on:** hiring (especially sales or leadership roles), new offices or markets, acquisitions, funding, new products, leadership changes. Each is a fact with a source.

Fact rules (also checked by `npm run validate`):
- Each fact: `id` (f1, f2, ...), `category`, `claim`, `source_url`, `retrieved` (today), `status`, `provider: "public-web"`.
- `verified` facts need a `source_url`. `assumed` facts need `reasoning`.
- Keep claims short and specific. One fact per claim.

Contact email: only if the person's work email is published on a public page. Then `email_status: "verified"` with the page in `email_source`. Otherwise `work_email: null`, `email_status: "not_found"`, and explain in `open_questions` that an enrichment tool (Clay, Apollo) would verify it.
