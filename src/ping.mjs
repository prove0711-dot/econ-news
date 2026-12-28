// Supabase 무료 프로젝트는 7일 동안 거의 안 쓰면 멈춘다. 자동 업데이트 때 한 번씩 조회해 둔다. (결과는 항상 0줄)
import { SUPABASE_URL, SUPABASE_KEY } from "./config.mjs";

const res = await fetch(`${SUPABASE_URL}/rest/v1/saved_news?select=id&limit=1`, {
  headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(15000),
});
console.log(`Supabase 응답: ${res.status}`);
if (!res.ok) process.exit(1);
