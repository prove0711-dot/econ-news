import { collect } from "./collect.mjs";
import { classify } from "./categories.mjs";
import { loadPreviousData, summarize } from "./summarize.mjs";
import { render } from "./render.mjs";
import { toPublic } from "./public.mjs";

const TOP = 10; // 중요 뉴스 몇 개를 보여줄지

async function main() {
  const { articles, ranked } = await collect();
  for (const news of ranked) news.category = classify(news._items.map((a) => a.title));

  const top = ranked.slice(0, TOP);
  const rest = ranked.slice(TOP).filter((n) => n.sourceCount >= 2).slice(0, 20);
  summarize(top, await loadPreviousData());

  const now = Date.now();
  const kst = (opt) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", ...opt }).format(now);
  const meta = {
    dateLabel: kst({ year: "numeric", month: "long", day: "numeric", weekday: "short" }),
    timeLabel: kst({ hour: "2-digit", minute: "2-digit" }),
    feedCount: new Set(articles.map((a) => a.source)).size,
    articleCount: articles.length,
  };

  // RSS 원문(_items)이 공개 파일에 섞이지 않도록 정해진 필드만 넘긴다.
  await render(top.map((n) => toPublic(n, true)), rest.map((n) => toPublic(n, false)), meta);

  console.log(`완료: 기사 ${articles.length}개 → 묶음 ${ranked.length}개`);
  top.forEach((n, i) => console.log(`${i + 1}. [${n.sourceCount}곳][${n.category}] ${n.title}`));
}

main().catch((e) => {
  console.error("빌드 실패:", e);
  process.exit(1);
});
