export const CATEGORIES = [
  { code: "finance", name: "금융·보험", keywords: ["은행", "보험", "대출", "금감원", "금융위", "카드", "예금"] },
  { code: "market", name: "증시·환율", keywords: ["코스피", "코스닥", "주가", "환율", "증시", "상장", "ETF", "비트코인"] },
  { code: "realestate", name: "부동산", keywords: ["부동산", "아파트", "전세", "집값", "분양", "재건축"] },
  { code: "industry", name: "산업·기업", keywords: ["반도체", "삼성", "SK", "현대차", "LG", "배터리", "조선", "공장"] },
  { code: "policy", name: "경제정책", keywords: ["정부", "기재부", "한은", "기준금리", "세금", "예산", "공정위"] },
  { code: "global", name: "국제경제", keywords: ["미국", "중국", "일본", "관세", "연준", "트럼프", "유가"] },
  { code: "living", name: "생활·소비", keywords: ["물가", "마트", "소비자", "식품", "유통", "여행"] },
  { code: "etc", name: "기타", keywords: [] },
];

// 묶음 안 모든 기사 제목에서 키워드가 나온 횟수로 정한다. 같으면 위쪽 카테고리.
export function classify(titles) {
  const text = titles.join(" ").toLowerCase();
  let best = "etc", max = 0;
  for (const { code, keywords } of CATEGORIES) {
    const count = keywords.reduce((sum, kw) => sum + text.split(kw.toLowerCase()).length - 1, 0);
    if (count > max) { max = count; best = code; }
  }
  return best;
}
