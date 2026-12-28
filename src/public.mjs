// 공개해도 되는 필드만 골라 담는다 (설계서 4-2). 새 필드는 여기에 적어야만 밖으로 나간다.
export function toPublic(n, withSummary) {
  const out = {
    id: n.id,
    title: n.title,
    category: n.category,
    sourceCount: n.sourceCount,
    count: n.count,
    latest: n.latest,
    articles: n.articles.map(({ source, title, link, time }) => ({ source, title, link, time })),
  };
  if (withSummary) {
    const s = n.summary;
    out.summary = s ? { lead: s.lead, points: s.points, basedOn: s.basedOn } : null;
    if (n.summaryKey) out.summaryKey = n.summaryKey;
  }
  return out;
}
