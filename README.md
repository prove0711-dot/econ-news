# 오늘의 경제뉴스

경제뉴스 RSS 11곳을 모아서 **여러 언론사가 함께 보도한 뉴스**를 중요한 순서로 보여주는 사이트.

## 작동 방식
1. `src/feeds.mjs`에 있는 언론사 RSS에서 최근 24시간 기사 제목과 링크를 가져온다.
2. 제목을 두 글자씩 잘라 비교해서 같은 사건을 다룬 기사끼리 묶는다.
3. 보도한 언론사가 많은 순서로 상위 10개를 고른다.
4. `docs/index.html`을 만든다. GitHub Actions가 하루 3번(07시, 12시, 18시) 자동으로 실행해서 GitHub Pages에 올린다.

## 내 컴퓨터에서 실행
```
npm ci
npm test
npm run build
npx http-server docs -p 3000 -c-1
```
그다음 `http://localhost:3000/index.html`을 연다. 파일을 더블클릭해서 열면 버튼이 작동하지 않는다.

## 로그인과 저장
- Google 로그인과 저장 목록은 Supabase를 쓴다. 테이블과 보안 규칙은 `supabase/schema.sql`에 있다.
- `src/config.mjs`에는 공개용 키만 넣는다. secret 키는 넣지 않는다.

## 조절할 수 있는 값 (`src/collect.mjs`, `src/build.mjs` 맨 위)
- `HOURS`: 최근 몇 시간 뉴스를 볼지 (기본 24)
- `TOP`: 중요 뉴스 개수 (기본 10)
- `SIMILAR`: 같은 뉴스로 볼 기준. 올리면 더 엄격하게, 내리면 더 느슨하게 묶는다 (기본 0.32)

## 다음 단계
- Claude API로 상위 10개 요약

RSS 원문은 저장하거나 보여주지 않는다. 제목과 원문 링크만 공개한다.
