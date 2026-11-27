import { z } from "zod";
import { latestRun, startRun } from "@/lib/runner";

export const dynamic = "force-dynamic";

/** Latest run (so the page can resume showing a run in progress). */
export async function GET() {
  return Response.json({ run: latestRun() });
}

const Body = z.object({ input: z.string().trim().min(3).max(200) });

/** Start /prospect from the browser. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter 3-200 characters." }, { status: 400 });
  try {
    return Response.json({ run: startRun(parsed.data.input) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 409 });
  }
}
