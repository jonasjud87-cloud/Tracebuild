import { NextRequest, NextResponse } from "next/server";
import { fail, getParticipant, requirePortal } from "@/lib/comm/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requirePortal();
  if (!auth.ok) return auth.res;
  const { ctx } = auth;

  const { data } = await ctx.admin.from("comm_attachments").select("path, name, conversation_id").eq("id", params.id).maybeSingle();
  const att = data as { path: string; name: string; conversation_id: string } | null;
  if (!att || !(await getParticipant(ctx, att.conversation_id))) return fail("Datei nicht gefunden.", 404);

  const download = request.nextUrl.searchParams.get("download") === "1";
  const { data: signed, error } = await ctx.admin.storage.from("comm-files").createSignedUrl(att.path, 120, download ? { download: att.name } : undefined);
  if (error || !signed) return fail("Datei konnte nicht geladen werden.", 500);
  return NextResponse.redirect(signed.signedUrl, 302);
}
