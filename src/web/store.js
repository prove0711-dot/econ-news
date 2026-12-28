import { findSaved } from "./logic.js";

const TABLE = "saved_news";
const PAGE = 1000; // Supabase가 한 번에 주는 최대 줄 수

// user_id는 DB가 로그인한 사용자로 채우고, 남의 데이터는 RLS가 막는다.
export function createStore(client) {
  const check = ({ data, error }) => {
    if (error) throw error;
    return data;
  };

  async function list() {
    const rows = [];
    for (;;) {
      const page = check(await client.from(TABLE).select("*")
        .order("news_time", { ascending: false }).order("id")
        .range(rows.length, rows.length + PAGE - 1));
      rows.push(...page);
      if (page.length < PAGE) return rows;
    }
  }

  // 저장된 행의 id를 돌려준다. 이미 저장한 뉴스면 덮어쓰지 않고 그 행의 id를 준다.
  async function save(news) {
    const existing = findSaved(news, await list());
    if (existing) return existing.id;

    const { data, error } = await client.from(TABLE).insert({
      news_id: news.id,
      title: news.title.slice(0, 300),
      category: news.category,
      news_time: new Date(news.latest).toISOString(),
      summary: news.summary ?? null,
      articles: news.articles.map(({ source, title, link }) => ({ source, title, link })),
    }).select("id").single();
    if (error?.code === "23505") { // 다른 탭이나 기기에서 방금 저장함
      return check(await client.from(TABLE).select("id").eq("news_id", news.id).single()).id;
    }
    return check({ data, error }).id;
  }

  async function remove(id) {
    check(await client.from(TABLE).delete().eq("id", id));
  }

  async function removeAll() {
    check(await client.from(TABLE).delete().not("id", "is", null));
  }

  // 삭제 되돌리기
  async function restore({ news_id, title, category, news_time, summary, articles, saved_at }) {
    const { error } = await client.from(TABLE).insert({ news_id, title, category, news_time, summary, articles, saved_at });
    if (error && error.code !== "23505") throw error;
  }

  return { list, save, remove, removeAll, restore };
}
