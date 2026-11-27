import { cancelRun } from "@/lib/runner";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: RouteContext<"/api/runs/[id]/cancel">) {
  const { id } = await ctx.params;
  const run = cancelRun(id);
  if (!run) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ run });
}
