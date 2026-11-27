import { listProspects } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const list = listProspects().map((r) => ({
    slug: r.slug,
    ok: !!r.prospect && r.errors.length === 0,
    errors: r.errors,
    name: r.prospect?.person.name ?? null,
    title: r.prospect?.person.title ?? null,
    company: r.prospect?.company.name ?? null,
    verdict: r.prospect?.icp.verdict ?? null,
    score: r.prospect?.icp.score ?? null,
  }));
  return Response.json(list);
}
