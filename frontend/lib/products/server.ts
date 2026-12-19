import { done, fail, isAdminEmail, requirePortal, syncTeam, type PortalCtx } from "@/lib/comm/server";
import { getOverview } from "@/lib/admin-overview/queries";
import { portalInitials } from "@/lib/portal-access";
import type { Milestone, Product, ProductDetail, ProductLink, ProductMember, ProductMetrics, ProductPhase, ProductSummary, Release } from "./types";
import { slugify } from "./validate";

export { done, fail, requirePortal };
export type { PortalCtx };

export function canEditProducts(ctx: PortalCtx): boolean {
  return isAdminEmail(ctx.email);
}

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  phase: ProductPhase;
  version: string | null;
  metrics_source: "architect" | null;
  app_url: string | null;
  admin_url: string | null;
  website_url: string | null;
  sort: number;
};

export const PRODUCT_COLUMNS = "id, slug, name, tagline, description, phase, version, metrics_source, app_url, admin_url, website_url, sort";

export function toProduct(r: ProductRow): Product {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline ?? "",
    description: r.description ?? "",
    phase: r.phase,
    version: r.version ?? "",
    metricsSource: r.metrics_source,
    appUrl: r.app_url ?? "",
    adminUrl: r.admin_url ?? "",
    websiteUrl: r.website_url ?? "",
    sort: r.sort,
  };
}

type MilestoneRow = { id: string; title: string; description: string | null; status: Milestone["status"]; due_date: string | null; sort: number; done_at: string | null };
type ReleaseRow = { id: string; version: string; title: string | null; notes: string | null; released_at: string };
type LinkRow = { id: string; label: string; url: string; kind: ProductLink["kind"]; sort: number };
type MemberRow = { id: string; user_id: string; role: string };

const toMilestone = (r: MilestoneRow): Milestone => ({ id: r.id, title: r.title, description: r.description ?? "", status: r.status, dueDate: r.due_date, sort: r.sort, doneAt: r.done_at });
const toRelease = (r: ReleaseRow): Release => ({ id: r.id, version: r.version, title: r.title ?? "", notes: r.notes ?? "", releasedAt: r.released_at });
const toLink = (r: LinkRow): ProductLink => ({ id: r.id, label: r.label, url: r.url, kind: r.kind, sort: r.sort });

async function teamIndex(ctx: PortalCtx) {
  const team = await syncTeam(ctx);
  return new Map(team.map((m) => [m.id, m]));
}

export async function loadSummaries(ctx: PortalCtx): Promise<ProductSummary[]> {
  const { data: products } = await ctx.admin.from("hub_products").select(PRODUCT_COLUMNS).order("sort").order("created_at");
  const rows = (products ?? []) as ProductRow[];
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [ms, rs, mem, team] = await Promise.all([
    ctx.admin.from("hub_product_milestones").select("id, product_id, title, status, due_date, sort").in("product_id", ids),
    ctx.admin.from("hub_product_releases").select("product_id, version, released_at").in("product_id", ids).order("released_at", { ascending: false }),
    ctx.admin.from("hub_product_members").select("product_id, user_id, role").in("product_id", ids),
    teamIndex(ctx),
  ]);
  const milestones = (ms.data ?? []) as { id: string; product_id: string; title: string; status: Milestone["status"]; due_date: string | null; sort: number }[];
  const releases = (rs.data ?? []) as { product_id: string; version: string; released_at: string }[];
  const members = (mem.data ?? []) as { product_id: string; user_id: string; role: string }[];

  return rows.map((r) => {
    const own = milestones.filter((m) => m.product_id === r.id);
    const open = own
      .filter((m) => m.status !== "erledigt")
      .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.sort - b.sort);
    const last = releases.find((x) => x.product_id === r.id);
    return {
      ...toProduct(r),
      milestonesOpen: open.length,
      milestonesDone: own.length - open.length,
      nextMilestone: open[0] ? { title: open[0].title, dueDate: open[0].due_date } : null,
      upcoming: open.slice(0, 5).map((m) => ({ id: m.id, title: m.title, dueDate: m.due_date, status: m.status })),
      lastRelease: last ? { version: last.version, releasedAt: last.released_at } : null,
      team: members
        .filter((m) => m.product_id === r.id)
        .map((m) => {
          const t = team.get(m.user_id);
          return t ? { userId: m.user_id, name: t.name, color: t.color, initials: t.initials, role: m.role } : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x),
    };
  });
}

export async function loadDetail(ctx: PortalCtx, slug: string): Promise<ProductDetail | null> {
  const { data } = await ctx.admin.from("hub_products").select(PRODUCT_COLUMNS).eq("slug", slug).maybeSingle();
  if (!data) return null;
  const product = toProduct(data as ProductRow);
  const [ms, rs, ls, mem, team] = await Promise.all([
    ctx.admin.from("hub_product_milestones").select("id, title, description, status, due_date, sort, done_at").eq("product_id", product.id).order("sort").order("created_at"),
    ctx.admin.from("hub_product_releases").select("id, version, title, notes, released_at").eq("product_id", product.id).order("released_at", { ascending: false }).order("created_at", { ascending: false }),
    ctx.admin.from("hub_product_links").select("id, label, url, kind, sort").eq("product_id", product.id).order("sort").order("created_at"),
    ctx.admin.from("hub_product_members").select("id, user_id, role").eq("product_id", product.id).order("created_at"),
    teamIndex(ctx),
  ]);
  const members: ProductMember[] = ((mem.data ?? []) as MemberRow[])
    .map((m) => {
      const t = team.get(m.user_id);
      return t ? { id: m.id, userId: m.user_id, role: m.role, name: t.name, email: t.email, color: t.color, initials: t.initials || portalInitials(t.name, t.email) } : null;
    })
    .filter((x): x is ProductMember => !!x);
  const isAdmin = isAdminEmail(ctx.email);
  return {
    product,
    milestones: ((ms.data ?? []) as MilestoneRow[]).map(toMilestone),
    releases: ((rs.data ?? []) as ReleaseRow[]).map(toRelease),
    links: ((ls.data ?? []) as LinkRow[]).map(toLink),
    members,
    canEdit: isAdmin,
    isAdmin,
    team: Array.from(team.values()).map((t) => ({ id: t.id, name: t.name, email: t.email })),
  };
}

export async function loadArchitectMetrics(ctx: PortalCtx): Promise<ProductMetrics> {
  const admin = isAdminEmail(ctx.email);
  try {
    const o = await getOverview();
    const rate = o.currency.usdToChf;
    return {
      generatedAt: o.generatedAt,
      analyses30d: o.kpis.analyses30d,
      activeOrgs: o.kpis.activeOrgs,
      activeUsers: o.kpis.activeUsers.value,
      series: o.series,
      cost: admin
        ? { valueChf: rate ? o.kpis.cost.valueUsd * rate : null, valueUsd: o.kpis.cost.valueUsd, prevUsd: o.kpis.cost.prevUsd, changePct: o.kpis.cost.changePct, monthLabel: o.kpis.cost.monthLabel }
        : null,
      latest: admin ? o.latest : null,
      unavailable: false,
    };
  } catch {
    return {
      generatedAt: new Date().toISOString(),
      analyses30d: { value: 0, prev: 0, changePct: null },
      activeOrgs: { value: 0, prev: 0, changePct: null },
      activeUsers: 0,
      series: [],
      cost: null,
      latest: null,
      unavailable: true,
    };
  }
}

/** Produkt anlegen: freien Slug suchen, ans Ende sortieren. Gemeinsam für Produkte und Ideen-Radar. */
export async function insertProduct(ctx: PortalCtx, value: Record<string, unknown>): Promise<{ slug: string; id: string } | null> {
  const base = slugify(String(value.name));
  let slug = base;
  for (let i = 2; i < 20; i++) {
    const { data } = await ctx.admin.from("hub_products").select("id").eq("slug", slug).maybeSingle();
    if (!data) break;
    slug = `${base}-${i}`.slice(0, 49);
  }
  const { data: last } = await ctx.admin.from("hub_products").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await ctx.admin
    .from("hub_products")
    .insert({ ...value, slug, sort: ((last as { sort: number } | null)?.sort ?? 0) + 1 })
    .select("id, slug")
    .single();
  if (error || !data) return null;
  return data as { slug: string; id: string };
}
