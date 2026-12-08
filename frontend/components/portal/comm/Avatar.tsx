import type { CommMember } from "@/lib/comm/types";
import c from "./comm.module.css";

type Props = { member?: CommMember | null; label?: string; color?: string; size?: number; online?: boolean; group?: boolean };

export default function Avatar({ member, label, color, size = 40, online, group }: Props) {
  const text = member?.initials ?? (label ? label.trim().slice(0, 2).toUpperCase() : "?");
  const bg = member?.color ?? color ?? "#5b9cf0";
  return (
    <span className={c.avatar} data-group={group ? "true" : "false"} style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: bg }} aria-hidden="true">
      {text}
      {online !== undefined && <span className={c.presence} data-online={online ? "true" : "false"} />}
    </span>
  );
}
