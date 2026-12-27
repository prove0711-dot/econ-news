import { writeFile, mkdir } from "node:fs/promises";
import { FEEDS, SKIP_WORDS } from "./feeds.mjs";

const HOURS = 24;          // 최근 몇 시간 뉴스를 볼지
const TOP = 10;            // 중요 뉴스 몇 개를 보여줄지
const SIMILAR = 0.32;      // 제목이 얼마나 비슷하면 같은 뉴스로 볼지 (0~1)

// ---------- 1. 모으기 ----------
const decode = (s = "") =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
   .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
   .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
   .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
   .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
   .replace(/<[^>]+>/g, "").trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]) : ""; };

async function fetchFeed({ name, url }) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (econ-news-bot)" }, signal: AbortSignal.timeout(15000) });
    const xml = await res.text();
    const items = xml.match(/<item[\s>][\s\S]*?<\/item>/g) || [];
    return items.map((it) => {
      const date = tag(it, "pubDate") || tag(it, "dc:date");
      return { source: name, title: tag(it, "title"), link: tag(it, "link"), time: date ? new Date(date).getTime() : Date.now() };
    });
  } catch (e) {
    console.warn(`! ${name} 실패: ${e.message}`);
    return [];
  }
}

// ---------- 2. 같은 뉴스끼리 묶기 ----------
// 한국어는 띄어쓰기/조사 때문에 단어 비교가 어려워서, 두 글자씩 자른 조각(bigram)으로 비교합니다.
const clean = (t) => t.replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const grams = (t) => {
  const set = new Set();
  for (const w of clean(t).split(" ")) for (let i = 0; i < w.length - 1; i++) set.add(w.slice(i, i + 2));
  return set;
};

function cluster(articles) {
  // 흔한 조각(예: "기업", "정부")은 덜 중요하게, 드문 조각은 더 중요하게 (IDF 가중치)
  const df = new Map();
  for (const a of articles) for (const g of a.grams) df.set(g, (df.get(g) || 0) + 1);
  const w = (g) => Math.log(articles.length / df.get(g));
  const norm = (a) => Math.sqrt([...a.grams].reduce((s, g) => s + w(g) ** 2, 0)) || 1;
  for (const a of articles) a.norm = norm(a);
  const sim = (a, b) => { let s = 0; for (const g of a.grams) if (b.grams.has(g)) s += w(g) ** 2; return s / (a.norm * b.norm); };

  // 비슷한 것끼리 이어 붙이기 (union-find)
  const parent = articles.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < articles.length; i++)
    for (let j = i + 1; j < articles.length; j++)
      if (sim(articles[i], articles[j]) >= SIMILAR) parent[find(i)] = find(j);

  const groups = new Map();
  articles.forEach((a, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(a); });
  return [...groups.values()];
}

// ---------- 3. 순위 매기기 ----------
// 여러 언론사가 같이 다룰수록 중요한 뉴스. 같으면 기사 수, 그다음 최신순.
function rank(groups) {
  return groups
    .map((items) => {
      const sources = new Set(items.map((a) => a.source));
      items.sort((a, b) => a.time - b.time);
      // 대표 제목: 묶음 안 다른 제목들과 가장 많이 겹치는 제목
      const rep = items.reduce((best, a) => {
        const score = items.reduce((s, b) => s + [...a.grams].filter((g) => b.grams.has(g)).length, 0) / (a.grams.size || 1);
        return score > best.score ? { a, score } : best;
      }, { a: items[0], score: -1 }).a;
      const firstPerSource = [...sources].map((s) => items.find((a) => a.source === s));
      return { title: rep.title, sourceCount: sources.size, count: items.length, latest: Math.max(...items.map((a) => a.time)), articles: firstPerSource };
    })
    .sort((a, b) => b.sourceCount - a.sourceCount || b.count - a.count || b.latest - a.latest);
}

// ---------- 4. 페이지 만들기 ----------
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const kst = (t, opt) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", ...opt }).format(t);

function render(top, rest, meta) {
  const card = (n, i) => `
    <li class="card">
      <div class="rank">${i + 1}</div>
      <div class="body">
        <h2>${esc(n.title)}</h2>
        <p class="meta"><b>${n.sourceCount}개 언론사</b> 보도 · 마지막 ${kst(n.latest, { hour: "2-digit", minute: "2-digit" })}</p>
        <div class="links">${n.articles.map((a) => `<a href="${esc(a.link)}" target="_blank" rel="noopener" title="${esc(a.title)}">${esc(a.source)}</a>`).join("")}</div>
      </div>
    </li>`;
  const line = (n) => `<li><a href="${esc(n.articles[0].link)}" target="_blank" rel="noopener">${esc(n.title)}</a> <span>${esc(n.articles.map((a) => a.source).join(", "))}</span></li>`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>오늘의 경제뉴스 · ${meta.dateLabel}</title>
<meta name="description" content="여러 언론사가 함께 다룬 오늘의 중요한 경제뉴스">
<style>
  :root { --bg:#f6f5f1; --fg:#1d1d1b; --sub:#6b6a65; --card:#fff; --line:#e4e2db; --accent:#1f5f4a; }
  @media (prefers-color-scheme: dark) { :root { --bg:#151614; --fg:#ecebe6; --sub:#9a9993; --card:#1f201d; --line:#33342f; --accent:#7cc4a6; } }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--fg); font-family: Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif; line-height:1.5; }
  main { max-width:760px; margin:0 auto; padding:40px 20px 80px; }
  header h1 { font-size:28px; margin:0 0 4px; letter-spacing:-0.02em; }
  header p { margin:0; color:var(--sub); font-size:14px; }
  ol { list-style:none; padding:0; margin:28px 0 0; }
  .card { display:flex; gap:16px; background:var(--card); border:1px solid var(--line); border-radius:12px; padding:18px 20px; margin-bottom:12px; }
  .rank { font-size:22px; font-weight:700; color:var(--accent); min-width:28px; font-variant-numeric:tabular-nums; }
  .card h2 { font-size:17px; margin:0 0 6px; letter-spacing:-0.01em; }
  .meta { margin:0 0 10px; font-size:13px; color:var(--sub); }
  .meta b { color:var(--accent); font-weight:600; }
  .links { display:flex; flex-wrap:wrap; gap:6px; }
  .links a { font-size:13px; text-decoration:none; color:var(--fg); border:1px solid var(--line); border-radius:999px; padding:3px 10px; }
  .links a:hover { border-color:var(--accent); color:var(--accent); }
  h3 { font-size:16px; margin:40px 0 8px; }
  ul.rest { padding:0; list-style:none; margin:0; }
  ul.rest li { padding:8px 0; border-bottom:1px solid var(--line); font-size:14px; }
  ul.rest a { color:var(--fg); text-decoration:none; }
  ul.rest a:hover { color:var(--accent); }
  ul.rest span { color:var(--sub); font-size:12px; margin-left:6px; }
  footer { margin-top:40px; font-size:12px; color:var(--sub); }
</style>
</head>
<body>
<main>
  <header>
    <h1>오늘의 경제뉴스</h1>
    <p>${meta.dateLabel} · ${meta.timeLabel} 업데이트 · 언론사 ${meta.feedCount}곳, 기사 ${meta.articleCount}개 분석</p>
  </header>
  <ol>${top.map(card).join("")}</ol>
  <h3>그 밖에 2곳 이상 보도한 뉴스</h3>
  <ul class="rest">${rest.map(line).join("") || "<li>없음</li>"}</ul>
  <footer>여러 언론사가 함께 보도할수록 위에 보여요. 제목을 누르면 각 언론사 원문으로 이동해요. 기사 저작권은 각 언론사에 있어요.</footer>
</main>
</body>
</html>`;
}

// ---------- 실행 ----------
const now = Date.now();
const all = (await Promise.all(FEEDS.map(fetchFeed))).flat();
const seen = new Set();
const articles = all
  .filter((a) => a.title && a.link && now - a.time < HOURS * 3600e3)
  .filter((a) => !SKIP_WORDS.some((w) => a.title.includes(w)))
  .filter((a) => (seen.has(a.link) ? false : seen.add(a.link)))
  .map((a) => ({ ...a, grams: grams(a.title) }))
  .filter((a) => a.grams.size >= 3);

const ranked = rank(cluster(articles));
const top = ranked.slice(0, TOP);
const rest = ranked.slice(TOP).filter((n) => n.sourceCount >= 2).slice(0, 20);
const meta = {
  dateLabel: kst(now, { year: "numeric", month: "long", day: "numeric", weekday: "short" }),
  timeLabel: kst(now, { hour: "2-digit", minute: "2-digit" }),
  feedCount: new Set(articles.map((a) => a.source)).size,
  articleCount: articles.length,
};

await mkdir("docs", { recursive: true });
await writeFile("docs/index.html", render(top, rest, meta));
await writeFile("docs/data.json", JSON.stringify({ updatedAt: new Date(now).toISOString(), ...meta, top, rest }, null, 2));
console.log(`기사 ${articles.length}개 → 묶음 ${ranked.length}개`);
top.forEach((n, i) => console.log(`${i + 1}. [${n.sourceCount}곳] ${n.title}`));
