// AI 요약은 4단계에서 연결한다. 지금은 배포된 요약이 있으면 재사용하고, 없으면 null로 둔다.
const LIVE_DATA = "https://prove0711-dot.github.io/econ-news/data.json";

export async function loadPreviousData() {
  try {
    const res = await fetch(LIVE_DATA, { signal: AbortSignal.timeout(15000) });
    if (res.ok) return await res.json();
  } catch (e) {
    console.warn(`! 지난 data.json을 가져오지 못했습니다: ${e.message}`);
  }
  return null;
}

export function summarize(top, prevData) {
  const previous = (Array.isArray(prevData?.top) ? prevData.top : []).filter((p) => p.summary && Array.isArray(p.articles));
  let reused = 0;
  for (const news of top) {
    const links = new Set(news.articles.map((a) => a.link));
    const prev = previous.find((p) => p.articles.some((a) => links.has(a.link)));
    news.summary = prev?.summary ?? null;
    if (prev) {
      news.category = prev.category;
      news.summaryKey = prev.summaryKey;
      reused++;
    }
  }
  console.log(`AI 요약 꺼짐 (지난 요약 재사용 ${reused}개)`);
}
