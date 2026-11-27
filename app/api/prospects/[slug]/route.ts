import { loadProspect, loadSim } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/prospects/[slug]">) {
  const { slug } = await ctx.params;
  const { prospect, errors } = loadProspect(slug);
  if (!prospect) return Response.json({ errors }, { status: 404 });
  return Response.json({ prospect, errors, sim: loadSim(prospect) });
}
