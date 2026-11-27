import { z } from "zod";
import { loadProspect, loadSim, saveSim } from "@/lib/store";
import { approve, edit, reject, SimError } from "@/lib/sim";

export const dynamic = "force-dynamic";

const Body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("approve"), id: z.string() }),
  z.object({ op: z.literal("reject"), id: z.string() }),
  z.object({ op: z.literal("edit"), id: z.string(), body: z.string(), subject: z.string().optional() }),
]);

export async function POST(req: Request, ctx: RouteContext<"/api/prospects/[slug]/action">) {
  const { slug } = await ctx.params;
  const { prospect } = loadProspect(slug);
  if (!prospect) return Response.json({ error: "Prospect not found or invalid" }, { status: 404 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });

  const sim = loadSim(prospect);
  try {
    const a = parsed.data;
    const message =
      a.op === "approve" ? approve(sim, a.id) : a.op === "reject" ? reject(sim, a.id) : edit(sim, a.id, a.body, a.subject);
    saveSim(sim);
    return Response.json({ message, sim });
  } catch (e) {
    if (e instanceof SimError) return Response.json({ error: e.message, sim }, { status: 409 });
    throw e;
  }
}
