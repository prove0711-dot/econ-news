import { createHash } from "node:crypto";
import { FEEDS, SKIP_WORDS } from "./feeds.mjs";

const HOURS = 24;
const SIMILAR = 0.32;

export const decode = (s = "") =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
   .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
   .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
   .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
   .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
   .replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

const tag = (xml, name) => { 
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); 
  return m ? decode(m[1]) : ""; 
};

export function parseFeed(name, xml) {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/g) || [];
  return items.map((it) => {
    const date = tag(it, "pubDate") || tag(it, "dc:date");
    const description = tag(it, "description");
    const content = tag(it, "content:encoded");
    return {
      source: name,
      title: tag(it, "title"),
      link: tag(it, "link"),
      time: date ? new Date(date).getTime() : Date.now(),
      body: (content.length > description.length ? content : description).slice(0, 1500), // 요약 재료. 공개하지 않는다.
    };
  }).filter((a) => /^https?:\/\//.test(a.link));
}

async function fetchFeed({ name, url }) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (econ-news-bot)" }, signal: AbortSignal.timeout(15000) });
    return parseFeed(name, await res.text());
  } catch (e) {
    console.warn(`! ${name} 실패: ${e.message}`);
    return [];
  }
}

const clean = (t) => t.replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const getGrams = (t) => {
  const set = new Set();
  for (const w of clean(t).split(" ")) for (let i = 0; i < w.length - 1; i++) set.add(w.slice(i, i + 2));
  return set;
};

function cluster(articles) {
  const df = new Map();
  for (const a of articles) for (const g of a.grams) df.set(g, (df.get(g) || 0) + 1);
  const w = (g) => Math.log(articles.length / df.get(g));
  const norm = (a) => Math.sqrt([...a.grams].reduce((s, g) => s + w(g) ** 2, 0)) || 1;
  for (const a of articles) a.norm = norm(a);
  const sim = (a, b) => { let s = 0; for (const g of a.grams) if (b.grams.has(g)) s += w(g) ** 2; return s / (a.norm * b.norm); };

  const parent = articles.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < articles.length; i++)
    for (let j = i + 1; j < articles.length; j++)
      if (sim(articles[i], articles[j]) >= SIMILAR) parent[find(i)] = find(j);

  const groups = new Map();
  articles.forEach((a, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(a); });
  return [...groups.values()];
}

function generateId(link) {
  return createHash("sha256").update(link).digest("hex").slice(0, 12);
}

function rank(groups) {
  return groups
    .map((items) => {
      const sources = new Set(items.map((a) => a.source));
      items.sort((a, b) => a.time - b.time);
      const rep = items.reduce((best, a) => {
        const score = items.reduce((s, b) => s + [...a.grams].filter((g) => b.grams.has(g)).length, 0) / (a.grams.size || 1);
        return score > best.score ? { a, score } : best;
      }, { a: items[0], score: -1 }).a;
      
      const firstPerSource = [...sources].map((s) => {
        const first = items.find((a) => a.source === s);
        return { source: first.source, title: first.title, link: first.link, time: first.time };
      });

      return { 
        id: generateId(rep.link),
        title: rep.title, 
        sourceCount: sources.size, 
        count: items.length, 
        latest: Math.max(...items.map((a) => a.time)), 
        articles: firstPerSource,
        _items: items, // 분류와 요약에만 쓰고 공개하지 않는다
      };
    })
    .sort((a, b) => b.sourceCount - a.sourceCount || b.count - a.count || b.latest - a.latest);
}

export async function collect() {
  const now = Date.now();
  const all = (await Promise.all(FEEDS.map(fetchFeed))).flat();
  const seen = new Set();
  const articles = all
    .filter((a) => a.title && a.link && now - a.time < HOURS * 3600e3)
    .filter((a) => !SKIP_WORDS.some((w) => a.title.includes(w)))
    .filter((a) => (seen.has(a.link) ? false : seen.add(a.link)))
    .map((a) => ({ ...a, grams: getGrams(a.title) }))
    .filter((a) => a.grams.size >= 3);

  if (articles.length === 0) {
    throw new Error("RSS에서 기사를 하나도 가져오지 못했습니다.");
  }

  const ranked = rank(cluster(articles));
  return { articles, ranked };
}
