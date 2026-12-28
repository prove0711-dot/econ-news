import { SUPABASE_URL, SUPABASE_KEY } from "./config.mjs";

function connect() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "pkce" } });
  } catch (e) {
    console.warn("로그인 기능을 켜지 못했습니다:", e.message);
    return null;
  }
}

// 설정이 없으면 null. 이때도 뉴스 보기는 정상 작동해야 한다.
export const supabase = connect();

const IN_APP = /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|NAVER\(inapp|Line\//i;

export async function signIn(page) {
  if (IN_APP.test(navigator.userAgent)) {
    alert("이 앱에서는 Google 로그인이 막혀 있어요. Chrome이나 Safari에서 열어 주세요.");
    return false;
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL(page, location.href).href,
      queryParams: { prompt: "select_account" }, // 로그인할 때마다 계정을 고르게 한다
    },
  });
  if (error) alert("로그인하지 못했어요. 다시 눌러 주세요.");
  return !error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: "local" }); // 다른 기기의 로그인은 유지
  if (error) alert("로그아웃하지 못했어요. 다시 눌러 주세요.");
}

// 사용자가 바뀔 때만 부른다. 콜백 안에서 바로 DB를 부르면 멈출 수 있어서 setTimeout으로 미룬다.
export function onUserChange(callback) {
  let last;
  supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user ?? null;
    const id = user?.id ?? null;
    if (id === last) return;
    last = id;
    setTimeout(() => callback(user), 0);
  });
}
