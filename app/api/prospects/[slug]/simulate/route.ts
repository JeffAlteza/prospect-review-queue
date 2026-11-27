import { z } from "zod";
import { loadProspect, loadSim, resetSim, saveSim } from "@/lib/store";
import { acceptInvite, advance, optOut, receiveReply, setLinkedInNext, SimError, verifyEmail } from "@/lib/sim";

export const dynamic = "force-dynamic";

const Body = z.discriminatedUnion("event", [
  z.object({ event: z.literal("accept") }),
  z.object({
    event: z.literal("reply"),
    text: z.string().min(1),
    // Optional: /handle-reply in Claude Code sends its own classification and draft.
    type: z.enum(["interested", "not_now", "wrong_person", "question", "opt_out"]).optional(),
    next_step: z.string().optional(),
    draft: z.string().optional(),
  }),
  z.object({ event: z.literal("advance"), days: z.number().int() }),
  z.object({ event: z.literal("opt_out") }),
  z.object({ event: z.literal("linkedin_next"), result: z.enum(["ok", "warning", "limit"]) }),
  z.object({ event: z.literal("verify_email"), address: z.string(), source: z.string().default("manual (simulated)") }),
  z.object({ event: z.literal("reset") }),
]);

export async function POST(req: Request, ctx: RouteContext<"/api/prospects/[slug]/simulate">) {
  const { slug } = await ctx.params;
  const { prospect } = loadProspect(slug);
  if (!prospect) return Response.json({ error: "Prospect not found or invalid" }, { status: 404 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request", issues: parsed.error.issues }, { status: 400 });
  const e = parsed.data;

  if (e.event === "reset") return Response.json({ message: "Simulation reset.", sim: resetSim(prospect) });

  const sim = loadSim(prospect);
  try {
    let message: string;
    switch (e.event) {
      case "accept":
        message = acceptInvite(sim);
        break;
      case "reply": {
        const override =
          e.type && e.next_step && e.draft ? { type: e.type, next_step: e.next_step, draft: e.draft } : undefined;
        message = receiveReply(sim, prospect, e.text, override);
        break;
      }
      case "advance":
        message = advance(sim, e.days);
        break;
      case "opt_out":
        message = optOut(sim);
        break;
      case "linkedin_next":
        message = setLinkedInNext(sim, e.result);
        break;
      case "verify_email":
        message = verifyEmail(sim, e.address, e.source);
        break;
    }
    saveSim(sim);
    return Response.json({ message, sim });
  } catch (err) {
    if (err instanceof SimError) return Response.json({ error: err.message, sim }, { status: 409 });
    throw err;
  }
}
