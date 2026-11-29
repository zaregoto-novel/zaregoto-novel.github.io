-- Run once in the EXISTING website Supabase project. No existing posts are changed.
begin;
create table if not exists novel_private.survey_votes(
 voter_id uuid not null,
 kind text not null check(kind in ('design','character')),
 choice text,
 work text,
 character_name text,
 reason text,
 created_at timestamptz not null default now(),
 primary key(voter_id,kind),
 check((kind='design' and choice in ('classic','otaku') and work is null and character_name is null and reason is null) or
 (kind='character' and choice is null and char_length(work) between 1 and 100 and char_length(character_name) between 1 and 80 and char_length(reason)<=300))
);
alter table novel_private.survey_votes enable row level security;
revoke all on novel_private.survey_votes from public,anon,authenticated;
create index if not exists survey_votes_created_idx on novel_private.survey_votes(created_at);
create or replace function public.survey_results() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('open',public.community_status(),'counts',jsonb_build_object(
 'classic',count(*) filter(where kind='design' and choice='classic'),
 'otaku',count(*) filter(where kind='design' and choice='otaku'))) from novel_private.survey_votes
$$;
create or replace function public.survey_my_votes() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('design',exists(select 1 from novel_private.survey_votes where voter_id=auth.uid() and kind='design'),
 'character',exists(select 1 from novel_private.survey_votes where voter_id=auth.uid() and kind='character'))
$$;
create or replace function public.survey_vote(p_kind text,p_choice text,p_work text,p_character text,p_reason text) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); is_open boolean; combined text;
begin
 if u is null then raise exception 'Authentication required'; end if;
 select enabled into is_open from novel_private.community_settings where singleton for share;
 if is_open is distinct from true then raise exception 'Community paused'; end if;
 perform pg_catalog.pg_advisory_xact_lock(1475771765::bigint);
 if (select count(*) from novel_private.survey_votes where created_at>now()-interval '10 minutes')>=100 then raise exception 'Rate limited'; end if;
 if pg_catalog.pg_database_size(pg_catalog.current_database())>=350000000 then raise exception 'Database budget reached'; end if;
 if p_kind='design' and p_choice in ('classic','otaku') then
  insert into novel_private.survey_votes(voter_id,kind,choice) values(u,'design',p_choice) on conflict do nothing;
 elsif p_kind='character' then
  p_work:=btrim(coalesce(p_work,''));p_character:=btrim(coalesce(p_character,''));p_reason:=btrim(coalesce(p_reason,''));
  if char_length(p_work) not between 1 and 100 or char_length(p_character) not between 1 and 80 or char_length(p_reason)>300 then raise exception 'Invalid text'; end if;
  combined:=p_work||' '||p_character||' '||p_reason;
  if combined ~* '(https?://|www[.]|[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,})' then raise exception 'Links or contact details not allowed'; end if;
  insert into novel_private.survey_votes(voter_id,kind,work,character_name,reason) values(u,'character',p_work,p_character,p_reason) on conflict do nothing;
 else raise exception 'Invalid survey'; end if;
 return true;
end $$;
revoke all on function public.survey_results() from public,anon,authenticated;
grant execute on function public.survey_results() to anon,authenticated;
revoke all on function public.survey_my_votes() from public,anon,authenticated;
grant execute on function public.survey_my_votes() to authenticated;
revoke all on function public.survey_vote(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.survey_vote(text,text,text,text,text) to authenticated;
commit;
select public.survey_results() as survey_ready;
-- 管理人のみ: キャラクター希望の集計
-- select work,character_name,count(*) as votes from novel_private.survey_votes where kind='character' group by work,character_name order by votes desc,work,character_name;
-- 管理人のみ: 希望する立ち位置を含む一覧
-- select created_at,work,character_name,reason as requested_role from novel_private.survey_votes where kind='character' order by created_at desc;
