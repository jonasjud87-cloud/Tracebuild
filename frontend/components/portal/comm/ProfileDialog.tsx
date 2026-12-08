"use client";

import { useState } from "react";
import type { CommAvailability } from "@/lib/comm/types";
import Avatar from "./Avatar";
import CommIcon from "./CommIcons";
import { PRESENCE_LABEL, lastSeenLabel, presenceOf } from "./presence";
import type { Comm } from "./useComm";
import c from "./comm.module.css";

type Props = { comm: Comm; userId: string; onClose: () => void; onMessage?: (userId: string) => void };

const OPTIONS: { value: CommAvailability; label: string }[] = [
  { value: "available", label: "Verfügbar" },
  { value: "busy", label: "Beschäftigt" },
  { value: "away", label: "Abwesend" },
];

export default function ProfileDialog({ comm, userId, onClose, onMessage }: Props) {
  const me = comm.me!;
  const m = comm.teamMap.get(userId);
  const self = userId === me.id;
  const [bio, setBio] = useState(m?.bio ?? "");
  const [position, setPosition] = useState(m?.position ?? "");
  const [avail, setAvail] = useState<CommAvailability>(m?.availability ?? "available");
  const [busy, setBusy] = useState(false);

  if (!m) return null;
  const presence = presenceOf(m, comm.online);
  const canEditPosition = me.isAdmin;
  const dirty = (self && (bio !== m.bio || avail !== m.availability)) || (canEditPosition && position !== m.position);

  const save = async () => {
    setBusy(true);
    const body: { userId: string; bio?: string; position?: string; availability?: string } = { userId };
    if (self) {
      body.bio = bio;
      body.availability = avail;
    }
    if (canEditPosition && position !== m.position) body.position = position;
    const ok = await comm.saveProfile(body);
    setBusy(false);
    if (ok) {
      comm.flash("Profil gespeichert.");
      onClose();
    }
  };

  return (
    <div className={c.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={c.dialog} role="dialog" aria-modal="true" aria-label={`Profil von ${m.name}`}>
        <div className={c.dialogHead}>
          <h2>{self ? "Mein Profil" : "Profil"}</h2>
          <button type="button" className={c.iconBtn} onClick={onClose} aria-label="Schliessen">
            <CommIcon name="x" />
          </button>
        </div>
        <div className={c.profileHero}>
          <Avatar member={m} size={84} presence={presence} />
          <h3>{m.name}</h3>
          <span className={c.roleBadge} data-admin={m.isAdmin ? "true" : "false"}>{m.position}</span>
          <span className={c.statusLine} data-presence={presence}>
            <i />
            {presence === "offline" ? lastSeenLabel(m.lastSeenAt) : PRESENCE_LABEL[presence]}
          </span>
        </div>

        <dl className={c.profileList}>
          <div>
            <dt>E-Mail</dt>
            <dd>{m.email}</dd>
          </div>
          {!self && (
            <div>
              <dt>Über mich</dt>
              <dd>{m.bio || "Noch keine Beschreibung."}</dd>
            </div>
          )}
        </dl>

        {self && (
          <>
            <label className={c.field}>
              <span>Über mich (Aufgabe, Fachgebiet, Erreichbarkeit)</span>
              <textarea rows={3} maxLength={300} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Zum Beispiel: Verantwortlich für Plattform und Normen. Montag bis Donnerstag erreichbar." />
            </label>
            <div className={c.field}>
              <span>Status</span>
              <div className={c.segment}>
                {OPTIONS.map((o) => (
                  <button key={o.value} type="button" data-active={avail === o.value ? "true" : "false"} onClick={() => setAvail(o.value)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {canEditPosition && (
          <label className={c.field}>
            <span>Funktion / Rang (nur Admins)</span>
            <input value={position} maxLength={60} onChange={(e) => setPosition(e.target.value)} placeholder="z. B. Geschäftsführer, Entwicklung, Bauleitung" />
          </label>
        )}

        <div className={c.dialogFoot}>
          {!self && onMessage ? (
            <button type="button" className={c.primaryBtn} onClick={() => { onMessage(userId); onClose(); }}>
              Nachricht schreiben
            </button>
          ) : (
            <span />
          )}
          {(self || canEditPosition) && (
            <button type="button" className={c.primaryBtn} disabled={!dirty || busy} onClick={() => void save()}>
              Speichern
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
