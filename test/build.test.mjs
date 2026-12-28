import test from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/categories.mjs";
import { parseFeed } from "../src/collect.mjs";
import { toPublic } from "../src/public.mjs";
import { renderIndex } from "../src/render.mjs";
import { summarize } from "../src/summarize.mjs";

test("키워드로 카테고리를 나눈다", () => {
  const cases = {
    finance: "금감원, 보험 판매 점검", market: "코스피 최고치", realestate: "서울 아파트 전세 상승",
    industry: "반도체 공장 증설", policy: "기준금리 동결한 한은", global: "미국 관세 인상",
    living: "장바구니 물가 상승", etc: "오늘 열린 행사",
  };
  for (const [code, title] of Object.entries(cases)) assert.equal(classify([title]), code, title);
});

test("RSS 본문을 깨끗한 글자로 읽고, 긴 쪽을 쓰고, 이상한 링크는 버린다", () => {
  const xml = `<rss><item><title><![CDATA[제목 &amp; 하나]]></title><link>https://a.kr/1</link>
    <description>&lt;p&gt;짧은 글&lt;/p&gt;</description><content:encoded><![CDATA[<p>더 긴   본문</p><img src="x">입니다]]></content:encoded></item>
    <item><title>나쁜 링크</title><link>javascript:alert(1)</link></item></rss>`;
  const items = parseFeed("가", xml);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "제목 & 하나");
  assert.equal(items[0].body, "더 긴 본문입니다");
});

const secret = "공개되면 안 되는 원문";
const raw = (over = {}) => ({
  id: "abc", title: "제목 </script><b>", category: "etc", sourceCount: 1, count: 1, latest: 1, summary: null,
  articles: [{ source: "가", title: "기사", link: "https://a.kr/1", time: 1, body: secret, grams: {}, norm: 1 }],
  _items: [{ body: secret }], ...over,
});

test("RSS 원문과 계산용 값은 공개 파일에 나가지 않는다", () => {
  const news = toPublic(raw(), true);
  const html = renderIndex([news], [toPublic(raw({ id: "def" }), false)], { dateLabel: "", timeLabel: "", feedCount: 1, articleCount: 1 });
  for (const out of [JSON.stringify(news), html]) {
    assert.ok(!out.includes(secret));
    for (const key of ["body", "grams", "norm", "_items"]) assert.ok(!out.includes(`"${key}"`), key);
  }
  assert.ok(!html.includes("제목 </script>"), "제목이 HTML로 실행되면 안 된다");
});

test("지난 요약은 링크가 겹칠 때만 재사용하고, v1 형식도 견딘다", () => {
  const prev = { category: "market", summary: { lead: "핵심", points: [], basedOn: [] }, articles: [{ link: "https://a.kr/1" }] };
  const same = raw(), other = raw({ articles: [{ link: "https://b.kr/2" }] }), v1 = raw();
  summarize([same, other], { top: [prev] });
  assert.equal(same.summary.lead, "핵심");
  assert.equal(same.category, "market");
  assert.equal(other.summary, null);
  summarize([v1], { top: [{ articles: prev.articles }] });
  assert.equal(v1.summary, null);
  summarize([v1], null);
});
