"use client";

import type { CommMember } from "@/lib/comm/types";
import CommIcon from "./CommIcons";
import { fmtClose } from "./format";
import type { LocalMessage } from "./useComm";
import c from "./comm.module.css";

type Props = {
  msg: LocalMessage;
  teamMap: Map<string, CommMember>;
  canClose: boolean;
  onVote: (optionIds: string[]) => void;
  onClose: () => void;
};

export default function PollCard({ msg, teamMap, canClose, onVote, onClose }: Props) {
  const poll = msg.poll;
  if (!poll) return <div className={c.pollCard}>Abstimmung wird geladen …</div>;

  const mine = poll.options.filter((o) => o.mine).map((o) => o.id);
  const max = Math.max(1, ...poll.options.map((o) => o.votes));
  const total = poll.options.reduce((s, o) => s + o.votes, 0);

  const toggle = (id: string) => {
    if (poll.closed) return;
    if (poll.multiple) onVote(mine.includes(id) ? mine.filter((m) => m !== id) : [...mine, id]);
    else onVote(mine.includes(id) ? [] : [id]);
  };

  return (
    <div className={c.pollCard} data-closed={poll.closed ? "true" : "false"}>
      <div className={c.pollHead}>
        <CommIcon name="poll" className={c.pollIcon} />
        <span className={c.pollQuestion}>{poll.question}</span>
      </div>
      <div className={c.pollMeta}>
        {poll.multiple ? "Mehrfachauswahl" : "Eine Antwort"}
        {poll.anonymous ? " · anonym" : ""}
        {poll.closed ? " · beendet" : poll.closesAt ? ` · bis ${fmtClose(poll.closesAt)}` : ""}
      </div>
      <ul className={c.pollOptions}>
        {poll.options.map((o) => {
          const pct = total === 0 ? 0 : Math.round((o.votes / total) * 100);
          const names = o.voters.map((v) => teamMap.get(v)?.name ?? "?").join(", ");
          return (
            <li key={o.id}>
              <button type="button" className={c.pollOption} data-mine={o.mine ? "true" : "false"} disabled={poll.closed} onClick={() => toggle(o.id)} title={names || undefined}>
                <span className={c.pollBar} style={{ width: `${(o.votes / max) * 100}%` }} />
                <span className={c.pollMark} data-multi={poll.multiple ? "true" : "false"}>
                  {o.mine && <CommIcon name="check" className={c.pollCheck} />}
                </span>
                <span className={c.pollLabel}>{o.label}</span>
                <span className={c.pollCount}>
                  {o.votes} · {pct}%
                </span>
              </button>
              {!poll.anonymous && names && <div className={c.pollVoters}>{names}</div>}
            </li>
          );
        })}
      </ul>
      <div className={c.pollFoot}>
        <span>{poll.totalVoters === 1 ? "1 Stimme" : `${poll.totalVoters} Stimmen`}</span>
        {!poll.closed && canClose && (
          <button type="button" className={c.linkBtn} onClick={onClose}>
            Abstimmung beenden
          </button>
        )}
      </div>
    </div>
  );
}
