create table public.saved_news (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  news_id    text not null check (char_length(news_id) <= 64),
  title      text not null check (char_length(title) <= 300),
  category   text not null check (category in
    ('finance','market','realestate','industry','policy','global','living','etc')),
  news_time  timestamptz not null,
  summary    jsonb check (summary is null or pg_column_size(summary) <= 8192),
  articles   jsonb not null check (jsonb_typeof(articles) = 'array' and pg_column_size(articles) <= 16384),
  saved_at   timestamptz not null default now(),
  unique (user_id, news_id)
);
create index saved_news_user_time on public.saved_news (user_id, news_time desc);

alter table public.saved_news enable row level security;
revoke all on public.saved_news from anon, authenticated;
grant select on public.saved_news to anon;                  -- 정책이 없어서 항상 0줄
grant select, insert, delete on public.saved_news to authenticated;

create policy "내 것만 보기" on public.saved_news
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "내 것만 저장" on public.saved_news
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "내 것만 삭제" on public.saved_news
  for delete to authenticated using ((select auth.uid()) = user_id);
