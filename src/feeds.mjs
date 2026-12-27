// 경제뉴스 RSS 목록. 추가하려면 { name, url } 한 줄만 넣으면 됩니다.
export const FEEDS = [
  { name: "연합뉴스", url: "https://www.yna.co.kr/rss/economy.xml" },
  { name: "한국경제", url: "https://www.hankyung.com/feed/economy" },
  { name: "매일경제", url: "https://www.mk.co.kr/rss/30100041/" },
  { name: "조선일보", url: "https://www.chosun.com/arc/outboundfeeds/rss/category/economy/?outputType=xml" },
  { name: "동아일보", url: "https://rss.donga.com/economy.xml" },
  { name: "경향신문", url: "https://www.khan.co.kr/rss/rssdata/economy_news.xml" },
  { name: "한겨레", url: "https://www.hani.co.kr/rss/economy/" },
  { name: "SBS", url: "https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=02" },
  { name: "서울경제", url: "https://www.sedaily.com/rss/economy" },
  { name: "이데일리", url: "http://rss.edaily.co.kr/economy_news.xml" },
  { name: "뉴시스", url: "https://newsis.com/RSS/economy.xml" },
];

// 제목에 이런 말이 있으면 뉴스가 아니라서 뺍니다.
export const SKIP_WORDS = ["[부고]", "[포토]", "[인사]", "[게시판]", "[알림]", "[사진]", "부고", "모친상", "부친상", "별세", "[오늘의 운세]", "[날씨]", "[표]"];
