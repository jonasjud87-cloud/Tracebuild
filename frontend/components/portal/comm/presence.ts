import type { CommMember } from "@/lib/comm/types";

export type Presence = "online" | "busy" | "away" | "offline";

export function presenceOf(member: CommMember | undefined | null, online: Set<string>): Presence {
  if (!member || !online.has(member.id)) return "offline";
  if (member.availability === "busy") return "busy";
  if (member.availability === "away") return "away";
  return "online";
}

export const PRESENCE_LABEL: Record<Presence, string> = {
  online: "Verfügbar",
  busy: "Beschäftigt",
  away: "Abwesend",
  offline: "Offline",
};

export function lastSeenLabel(iso: string | null, now = Date.now()): string {
  if (!iso) return "Offline";
  const diff = now - Date.parse(iso);
  const min = Math.floor(diff / 60000);
  if (min < 2) return "Offline, gerade eben aktiv";
  if (min < 60) return `Offline, zuletzt vor ${min} Min. aktiv`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Offline, zuletzt vor ${h} Std. aktiv`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Offline, zuletzt gestern aktiv" : `Offline, zuletzt vor ${d} Tagen aktiv`;
}
