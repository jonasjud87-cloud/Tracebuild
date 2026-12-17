import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_SOURCES } from "../settings";
import type { IdeaSettings } from "../types";
import { collectFree, normalizeSignals } from "./collect";
import { fetchGnews } from "./gnews";
import { fetchHn } from "./hn";
import { fetchReddit } from "./reddit";
import { fetchStackExchange } from "./stackexchange";
import type { FetchFn, RawSignal, SourceDeps } from "./types";

const SETTINGS: IdeaSettings = {
  profileText: "",
  keywords: ["KMU Software", "Bau"],
  subreddits: ["smallbusiness"],
  seSites: ["stackoverflow"],
  sources: { ...DEFAULT_SOURCES },
  highThreshold: 8,
  lowThreshold: 4,
  autoElaborate: false,
  monthlyBudgetUsd: null,
  ideasPerRun: 10,
};
const NOW = new Date("2026-12-14T04:30:00Z");
const SECRET = "geheimes-secret-123";

type Call = { url: string; init?: RequestInit };
function fakeFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>): { fetchFn: FetchFn; calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    fetchFn: async (url, init) => {
      calls.push({ url, init });
      return handler(url, init);
    },
  };
}
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json" } });
const deps = (fetchFn: FetchFn, env: Record<string, string | undefined> = {}): SourceDeps => ({ fetchFn, now: () => NOW, env });
const FORBIDDEN = ["author", "owner", "by", "username"];
const noAuthor = (signals: RawSignal[]) => {
  for (const s of signals) for (const k of FORBIDDEN) assert.ok(!(k in s), `Feld ${k} gefunden`);
  const text = JSON.stringify(signals);
  assert.ok(!text.includes("geheimer-autor"), "Autorname gespeichert");
};

test("HN: Felder ohne Autor, Fallback-Link, Zeitfilter", async () => {
  const f = fakeFetch(() =>
    json({
      hits: [
        { objectID: "1", title: "Ask HN: KMU-Buchhaltung?", url: null, points: 12, num_comments: 4, created_at: "2026-12-10T00:00:00Z", author: "geheimer-autor" },
        { objectID: "2", title: "", author: "x" },
      ],
    }),
  );
  const r = await fetchHn(deps(f.fetchFn), SETTINGS);
  assert.equal(r.signals.length, 2, "zwei Keywords, je ein gültiger Treffer");
  assert.equal(r.signals[0].url, "https://news.ycombinator.com/item?id=1");
  assert.equal(r.signals[0].points, 12);
  noAuthor(r.signals);
  assert.match(f.calls[0].url, /numericFilters=created_at_i%3E\d+/);
  assert.equal((f.calls[0].init?.headers as Record<string, string>)["User-Agent"], "tracebuild-ideen-radar/1.0");
});

test("HN: Fehler 500 und Timeout ergeben error ohne Wurf", async () => {
  const r500 = await fetchHn(deps(fakeFetch(() => json({}, 500)).fetchFn), SETTINGS);
  assert.deepEqual(r500, { signals: [], error: "HTTP 500" });
  const timeout = fakeFetch(() => {
    throw new DOMException("t", "TimeoutError");
  });
  const rt = await fetchHn(deps(timeout.fetchFn), SETTINGS);
  assert.equal(rt.error, "Zeitüberschreitung");
});

test("Reddit: ohne Env kein Aufruf", async () => {
  const f = fakeFetch(() => json({}));
  const r = await fetchReddit(deps(f.fetchFn), SETTINGS);
  assert.deepEqual(r, { signals: [], error: "nicht_konfiguriert" });
  assert.equal(f.calls.length, 0);
});

test("Reddit: mit Env Token, Listing ohne Autor", async () => {
  const f = fakeFetch((url) => {
    if (url.includes("access_token")) return json({ access_token: "tok-xyz" });
    return json({
      data: {
        children: [
          { data: { title: "Buchhaltung nervt", selftext: "Lang ".repeat(200), permalink: "/r/smallbusiness/comments/1/x/", score: 50, num_comments: 9, created_utc: 1765000000, author: "geheimer-autor" } },
          { data: { title: "Ohne Link", permalink: "https://evil" } },
        ],
      },
    });
  });
  const r = await fetchReddit(deps(f.fetchFn, { REDDIT_CLIENT_ID: "id", REDDIT_CLIENT_SECRET: SECRET }), SETTINGS);
  assert.equal(r.signals.length, 1);
  assert.equal(r.signals[0].url, "https://www.reddit.com/r/smallbusiness/comments/1/x/");
  assert.ok((r.signals[0].snippet ?? "").length <= 300);
  noAuthor(r.signals);
  assert.equal(f.calls[0].init?.method, "POST");
  assert.equal((f.calls[1].init?.headers as Record<string, string>).Authorization, "Bearer tok-xyz");
});

test("Reddit: Secret erscheint in keinem Fehlertext", async () => {
  const f = fakeFetch(() => json({ error: SECRET }, 401));
  const r = await fetchReddit(deps(f.fetchFn, { REDDIT_CLIENT_ID: "id", REDDIT_CLIENT_SECRET: SECRET }), SETTINGS);
  assert.equal(r.signals.length, 0);
  assert.ok(r.error);
  assert.ok(!JSON.stringify(r).includes(SECRET));
  assert.ok(!JSON.stringify(r).includes(Buffer.from(`id:${SECRET}`).toString("base64")));
});

test("Stack Exchange: owner nicht übernommen, backoff stoppt weitere Abfragen", async () => {
  const f = fakeFetch(() =>
    json({ items: [{ title: "How to &quot;invoice&quot;?", link: "https://stackoverflow.com/q/1", score: 3, answer_count: 1, creation_date: 1765000000, owner: { display_name: "geheimer-autor" } }], backoff: 10 }),
  );
  const r = await fetchStackExchange(deps(f.fetchFn), { ...SETTINGS, seSites: ["stackoverflow", "softwareengineering"] });
  assert.equal(f.calls.length, 1, "nach backoff keine weiteren Abfragen");
  assert.equal(r.signals[0].title, 'How to "invoice"?');
  assert.equal(r.error, "backoff");
  noAuthor(r.signals);
});

test("Google News: RSS geparst, Fehler tolerant", async () => {
  const xml = readFileSync(new URL("../../__fixtures__/ideas/gnews.xml", import.meta.url), "utf8");
  const f = fakeFetch((url) => (url.includes("Bau") ? new Response("", { status: 503 }) : new Response(xml, { status: 200 })));
  const r = await fetchGnews(deps(f.fetchFn), SETTINGS);
  assert.equal(r.signals.length, 2);
  assert.equal(r.error, "HTTP 503");
  assert.equal(r.signals[0].publishedAt, "2026-12-07T08:00:00.000Z");
  assert.match(f.calls[0].url, /gl=CH&ceid=CH:de/);
});

test("collectFree: deaktivierte Quellen bleiben still, eine kaputte Quelle stoppt nichts", async () => {
  const f = fakeFetch((url) => {
    if (url.includes("algolia")) throw new Error("boom");
    if (url.includes("stackexchange")) return json({ items: [{ title: "SE", link: "https://stackoverflow.com/q/2" }] });
    return new Response("<rss></rss>", { status: 200 });
  });
  const r = await collectFree(deps(f.fetchFn), { ...SETTINGS, sources: { ...DEFAULT_SOURCES, reddit: false } });
  assert.equal(r.errors.hn, "Netzwerkfehler");
  assert.equal(r.counts.stackexchange, 2);
  assert.equal(r.signals.length, 1, "doppelte URL einmal");
  assert.equal("reddit" in r.counts, false);
});

test("normalizeSignals: unsichere Links weg, gekürzt", () => {
  const s = normalizeSignals([
    { source: "hn", url: "javascript:alert(1)", title: "x", snippet: null, points: null, comments: null, publishedAt: null },
    { source: "hn", url: "https://a.ch/x?utm_source=1", title: "t".repeat(400), snippet: "s".repeat(900), points: null, comments: null, publishedAt: null },
  ]);
  assert.equal(s.length, 1);
  assert.equal(s[0].urlKey, "a.ch/x");
  assert.equal(s[0].title.length, 300);
  assert.equal(s[0].snippet?.length, 500);
});
