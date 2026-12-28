import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/web/store.js";
import { groupSaved, isSafeLink } from "../src/web/logic.js";

// Supabase 흉내: 중복 규칙(news_id)과 1,000줄 제한만 따라 한다.
function fakeClient(rows = [], failOn) {
  let nextId = 1;
  const run = (q) => {
    if (failOn === q.op) return { data: null, error: { code: "500", message: "fail" } };
    if (q.op === "insert") {
      if (rows.some((r) => r.news_id === q.row.news_id)) return { data: null, error: { code: "23505" } };
      const row = { id: `new${nextId++}`, ...q.row };
      rows.push(row);
      return { data: q.one ? row : null, error: null };
    }
    const hit = rows.filter((r) => q.filters.every((f) => f(r)));
    if (q.op === "delete") { for (const r of hit) rows.splice(rows.indexOf(r), 1); return { data: null, error: null }; }
    const page = hit.slice(q.from, Math.min(q.to + 1, q.from + 1000));
    return { data: q.one ? page[0] : page, error: null };
  };
  const from = () => {
    const q = { op: "select", filters: [], from: 0, to: 999 };
    const api = {
      select: () => api, order: () => api,
      insert: (row) => { q.op = "insert"; q.row = row; return api; },
      delete: () => { q.op = "delete"; return api; },
      eq: (k, v) => { q.filters.push((r) => r[k] === v); return api; },
      not: (k) => { q.filters.push((r) => r[k] != null); return api; },
      range: (a, b) => { q.from = a; q.to = b; return api; },
      single: () => { q.one = true; return api; },
      then: (ok, bad) => Promise.resolve().then(() => run(q)).then(ok, bad),
    };
    return api;
  };
  return { from, rows };
}
const news = (id, link) => ({ id, title: "제목", category: "etc", latest: 0, articles: [{ source: "가", title: "t", link, time: 1 }] });

test("id가 달라도 링크가 겹치면 이미 저장된 뉴스다", async () => {
  const db = fakeClient();
  const store = createStore(db);
  const first = await store.save(news("a", "https://a.kr/1"));
  assert.equal(await store.save(news("b", "https://a.kr/1")), first);
  assert.equal(db.rows.length, 1);
});

test("1,000개가 넘어도 모두 확인한다", async () => {
  const rows = Array.from({ length: 1500 }, (_, i) => ({ id: `r${i}`, news_id: `n${i}`, articles: [{ link: `https://a.kr/${i}` }] }));
  const store = createStore(fakeClient(rows));
  assert.equal((await store.list()).length, 1500);
  assert.equal(await store.save(news("x", "https://a.kr/1400")), "r1400");
});

test("DB 오류는 성공으로 처리하지 않는다", async () => {
  for (const op of ["select", "insert"]) {
    const db = fakeClient([], op);
    await assert.rejects(createStore(db).save(news("a", "https://a.kr/1")));
    assert.equal(db.rows.length, 0);
  }
  await assert.rejects(createStore(fakeClient([], "delete")).remove("a"));
});

test("삭제하고 되돌리면 저장 시각까지 한 번만 복구된다", async () => {
  const db = fakeClient();
  const store = createStore(db);
  const id = await store.save(news("a", "https://a.kr/1"));
  const row = { ...db.rows[0], saved_at: "2026-12-01T00:00:00Z" };
  await store.remove(id);
  assert.equal(db.rows.length, 0);
  await store.restore(row);
  assert.equal(db.rows.length, 1);
  assert.equal(db.rows[0].saved_at, row.saved_at);
});

test("카테고리로 묶고 한국 날짜로 나누며 최신이 위다", () => {
  const row = (id, category, news_time) => ({ id, category, news_time });
  const groups = groupSaved([
    row(1, "market", "2026-12-24T01:00:00Z"),
    row(2, "etc", "2026-12-26T14:59:00Z"), // 한국 12/26 23:59
    row(3, "etc", "2026-12-26T15:01:00Z"), // 한국 12/27 00:01
  ]);
  assert.deepEqual(groups.map((g) => [g.category, g.count]), [["etc", 2], ["market", 1]]);
  assert.deepEqual(groups[0].days.map((d) => d.items[0].id), [3, 2]);
  assert.match(groups[0].days[0].day, /12월 27일/);
});

test("http(s) 링크만 허용한다", () => {
  assert.ok(isSafeLink("https://a.kr"));
  assert.ok(!isSafeLink("javascript:alert(1)"));
  assert.ok(!isSafeLink(null));
});
