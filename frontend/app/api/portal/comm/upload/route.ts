import { NextRequest } from "next/server";
import { done, fail, getParticipant, requirePortal } from "@/lib/comm/server";
import { safeFileName, validateFile } from "@/lib/comm/util";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Ungültiger JSON-Body.");
  }
  const conversationId = typeof raw.conversationId === "string" ? raw.conversationId : "";
  if (!conversationId || !(await getParticipant(ctx, conversationId))) return fail("Chat nicht gefunden.", 404);
  const file = validateFile(raw.name, raw.size);
  if (!file.ok) return fail(file.error);

  const path = `${conversationId}/${ctx.id}/${crypto.randomUUID()}-${safeFileName(file.value.name)}`;
  const { data, error } = await ctx.admin.storage.from("comm-files").createSignedUploadUrl(path);
  if (error || !data) return fail("Upload konnte nicht vorbereitet werden.", 500);
  return done({ path, token: data.token, name: file.value.name, size: file.value.size });
}
