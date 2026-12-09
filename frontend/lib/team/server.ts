import { done, fail, isAdminEmail, requirePortal, syncTeam, type PortalCtx } from "@/lib/comm/server";
import type { TeamData, TeamPerson } from "./types";

export { done, fail, requirePortal };
export type { PortalCtx };

export function isTeamAdmin(ctx: PortalCtx): boolean {
  return isAdminEmail(ctx.email);
}

export async function loadTeam(ctx: PortalCtx): Promise<TeamData> {
  const members = await syncTeam(ctx);
  const ids = members.map((m) => m.id);
  const [org, prods, links] = await Promise.all([
    ctx.admin.from("comm_members").select("user_id, department, reports_to").in("user_id", ids),
    ctx.admin.from("hub_products").select("id, slug, name").order("sort").order("created_at"),
    ctx.admin.from("hub_product_members").select("user_id, product_id, role").in("user_id", ids),
  ]);
  const orgRows = (org.data ?? []) as { user_id: string; department: string | null; reports_to: string | null }[];
  const products = (prods.data ?? []) as { id: string; slug: string; name: string }[];
  const linkRows = (links.data ?? []) as { user_id: string; product_id: string; role: string }[];
  const orgBy = new Map(orgRows.map((r) => [r.user_id, r]));
  const productBy = new Map(products.map((p) => [p.id, p]));

  const people: TeamPerson[] = members.map((m) => ({
    id: m.id,
    name: m.name,
    email: m.email,
    color: m.color,
    initials: m.initials,
    position: m.position,
    bio: m.bio,
    availability: m.availability,
    isAdmin: m.isAdmin,
    lastSeenAt: m.lastSeenAt,
    department: orgBy.get(m.id)?.department ?? "",
    reportsTo: orgBy.get(m.id)?.reports_to ?? null,
    products: linkRows
      .filter((l) => l.user_id === m.id && productBy.has(l.product_id))
      .map((l) => ({ productId: l.product_id, slug: productBy.get(l.product_id)!.slug, name: productBy.get(l.product_id)!.name, role: l.role })),
  }));
  return { people, products, canEdit: isTeamAdmin(ctx), meId: ctx.id };
}
