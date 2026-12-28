// 화면과 상관없는 계산만 모아 둔 파일 (테스트하기 쉽게)

export const isSafeLink = (link) => typeof link === "string" && /^https?:\/\//i.test(link);

// 하루 3번 다시 묶이면서 id가 바뀔 수 있어서, 기사 링크가 하나라도 겹치면 같은 뉴스로 본다.
export function findSaved(news, savedRows) {
  const links = new Set(news.articles.map((a) => a.link));
  return savedRows.find((row) => row.articles.some((a) => links.has(a.link))) ?? null;
}

const dayFormat = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "short" });
export const dayLabel = (time) => dayFormat.format(new Date(time));

// 카테고리로 묶고, 그 안에서 날짜별로 묶는다. 둘 다 최신이 위.
export function groupSaved(rows) {
  const sorted = [...rows].sort((a, b) => new Date(b.news_time) - new Date(a.news_time));
  const categories = new Map();
  for (const row of sorted) {
    if (!categories.has(row.category)) categories.set(row.category, new Map());
    const days = categories.get(row.category);
    const day = dayLabel(row.news_time);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(row);
  }
  return [...categories].map(([category, days]) => ({
    category,
    count: [...days.values()].reduce((sum, items) => sum + items.length, 0),
    days: [...days].map(([day, items]) => ({ day, items })),
  }));
}
