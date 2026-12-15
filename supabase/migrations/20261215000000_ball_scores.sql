-- 간당간당볼(k-BallPass) 랭킹. 하노이탑과 같은 서버를 쓰고 표만 따로 둔다.
-- 스테이지마다, Player(이름)마다 가장 빠른 탈출 기록 하나만 남는다
create table public.ball_scores (
  id         bigint generated always as identity primary key,
  name       text        not null check (name = btrim(name) and char_length(name) between 1 and 16),
  -- 게임 코드의 LEVELS[].id. 스테이지 순서가 바뀌어도 기록이 따라간다
  stage      text        not null check (stage ~ '^[a-z0-9-]{1,32}$'),
  ms         integer     not null check (ms between 500 and 3600000),
  created_at timestamptz not null default now(),
  constraint ball_scores_stage_name_key unique (stage, name)
);

create index ball_scores_rank_idx on public.ball_scores (stage, ms, created_at, id);

alter table public.ball_scores enable row level security;

-- 누구나 볼 수 있지만 표에 바로 쓰지는 못한다. 기록은 아래 함수로만 올린다
create policy "ball scores are readable by everyone"
  on public.ball_scores for select to anon, authenticated using (true);

revoke all on public.ball_scores from anon, authenticated;
grant select on public.ball_scores to anon, authenticated;

-- 처음이면 넣고(new), 더 빠르면 바꾸고(better), 아니면 그대로 둔다(kept). 지금 몇 위인지도 돌려준다
create function public.submit_ball_score(p_name text, p_stage text, p_ms integer)
returns table (outcome text, best_ms integer, place integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(p_name);
  v_outcome text;
  v_row public.ball_scores%rowtype;
begin
  insert into public.ball_scores (name, stage, ms)
  values (v_name, p_stage, p_ms)
  on conflict on constraint ball_scores_stage_name_key do nothing
  returning * into v_row;

  if found then
    v_outcome := 'new';
  else
    update public.ball_scores s
    set ms = p_ms, created_at = now()
    where s.stage = p_stage and s.name = v_name and s.ms > p_ms
    returning * into v_row;
    if found then
      v_outcome := 'better';
    else
      v_outcome := 'kept';
      select * into v_row from public.ball_scores s where s.stage = p_stage and s.name = v_name;
    end if;
  end if;

  return query
    select v_outcome, v_row.ms, count(*)::integer + 1
    from public.ball_scores s
    where s.stage = v_row.stage
      and (s.ms, s.created_at, s.id) < (v_row.ms, v_row.created_at, v_row.id);
end;
$$;

revoke all on function public.submit_ball_score(text, text, integer) from public;
grant execute on function public.submit_ball_score(text, text, integer) to anon, authenticated;
