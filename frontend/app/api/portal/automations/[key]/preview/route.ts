import { z } from "zod";
import { previewRun } from "@/lib/automations/runner";
import { depsFor, done, errorResponse, readBody, requireAutomationAdmin } from "@/lib/automations/server";

export const dynamic = "force-dynamic";

const BODY = z.strictObject({ input: z.record(z.string(), z.unknown()) });

/** Prüft die Eingaben und zeigt, was passieren wird. Schreibt nichts. */
export async function POST(request: Request, { params }: { params: { key: string } }) {
  const auth = await requireAutomationAdmin();
  if (!auth.ok) return auth.res;
  try {
    const { input } = await readBody(request, BODY, "Ungültige Anfrage.");
    return done(await previewRun(depsFor(auth.ctx), params.key, input));
  } catch (e) {
    return errorResponse(e);
  }
}
