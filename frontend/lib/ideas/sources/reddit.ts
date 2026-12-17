/**
 * Reddit über die offizielle OAuth-API (App-only, client_credentials). Ohne REDDIT_CLIENT_ID und
 * REDDIT_CLIENT_SECRET wird die Quelle übersprungen. Token und Secret erscheinen nie in Fehlern oder Logs.
 * Kein Autor, kein Benutzername.
 */
import type { IdeaSettings } from "../types";
import { getJson, isObj, isoFromSeconds, joinErrors, MAX_PER_SOURCE, numOrNull, str, type RawSignal, type SourceDeps, type SourceResult } from "./types";

const MAX_SUBREDDITS = 6;
const SUB_RE = /^[A-Za-z0-9_]{2,21}$/;

export function redditConfigured(env: Readonly<Record<string, string | undefined>>): boolean {
  return Boolean(env.REDDIT_CLIENT_ID && env.REDDIT_CLIENT_SECRET);
}

async function token(deps: SourceDeps): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const basic = Buffer.from(`${deps.env.REDDIT_CLIENT_ID}:${deps.env.REDDIT_CLIENT_SECRET}`).toString("base64");
  const r = await getJson(deps, "https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!r.ok) return { ok: false, error: `Anmeldung fehlgeschlagen (${r.error})` };
  const t = isObj(r.data) ? str(r.data.access_token) : "";
  return t ? { ok: true, token: t } : { ok: false, error: "Anmeldung fehlgeschlagen" };
}

export async function fetchReddit(deps: SourceDeps, settings: IdeaSettings): Promise<SourceResult> {
  if (!redditConfigured(deps.env)) return { signals: [], error: "nicht_konfiguriert" };
  const subs = settings.subreddits.filter((s) => SUB_RE.test(s)).slice(0, MAX_SUBREDDITS);
  if (!subs.length) return { signals: [] };
  const auth = await token(deps);
  if (!auth.ok) return { signals: [], error: auth.error };

  const signals: RawSignal[] = [];
  const errors: string[] = [];
  for (const sub of subs) {
    const r = await getJson(deps, `https://oauth.reddit.com/r/${sub}/top?t=week&limit=25&raw_json=1`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    });
    if (!r.ok) {
      errors.push(r.error);
      continue;
    }
    const children = isObj(r.data) && isObj(r.data.data) && Array.isArray(r.data.data.children) ? r.data.data.children : [];
    for (const c of children) {
      const d = isObj(c) && isObj(c.data) ? c.data : null;
      if (!d) continue;
      const title = str(d.title).trim();
      const permalink = str(d.permalink);
      if (!title || !permalink.startsWith("/")) continue;
      signals.push({
        source: "reddit",
        url: `https://www.reddit.com${permalink}`,
        title,
        snippet: str(d.selftext).replace(/\s+/g, " ").trim().slice(0, 300) || null,
        points: numOrNull(d.score),
        comments: numOrNull(d.num_comments),
        publishedAt: isoFromSeconds(d.created_utc),
      });
    }
  }
  return { signals: signals.slice(0, MAX_PER_SOURCE), error: joinErrors(errors) };
}
