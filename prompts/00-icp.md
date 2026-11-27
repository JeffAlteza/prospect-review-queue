# Step 0: ICP check

Goal: one company that fits, with evidence. Keep this step short.

If the input names a company or person, check that company. If the input is a search (for example "Atlanta healthcare services"), find two or three candidates and pick the best fit.

Check each criterion and record it in `icp.criteria`:

| Criterion | Pass when |
|---|---|
| Atlanta, Georgia | HQ or a major office in the Atlanta metro area |
| Revenue $20M-$100M | A source states revenue in range, or strong proxies do (headcount roughly 75-500, Inc. 5000 revenue band, press). Proxies are `assumed`. |
| Founder-led or investor-backed | Founder still runs it, or PE/VC backing is public |
| Industry | Commercial services, healthcare services, or B2B software |
| Has a kickoff/offsite owner | A Founder, CEO, COO, CRO, or VP Sales is findable |

Good public sources: the company website (about, leadership, careers, news), press releases, local business press, Inc. 5000 listings, investor portfolio pages, conference speaker pages.

Scoring: start at 100 and subtract for each fail (-30) or unclear (-10). `fit` = 70+, `partial` = 40-69, `no_fit` = below 40. If the company is `no_fit`, pick another one.

Every criterion lists the fact ids that support it (`fact_ids`).
