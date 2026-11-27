import { readRun } from "@/lib/runner";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/runs/[id]">) {
  const { id } = await ctx.params;
  const r = readRun(id);
  if (!r) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(r);
}
