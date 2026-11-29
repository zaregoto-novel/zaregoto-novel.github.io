-- Add explicit chat entry, exit, names and public system events. Run once after community-chat-ai.sql.
-- Existing posts, safety rules, moderation and inference quotas are preserved.
begin;
alter table novel_private.ai_presence add column if not exists nickname text;
create table if not exists novel_private.chat_presence_events (
 id bigint generated always as identity primary key,
 user_id uuid not null, nickname text not null,
 kind text not null check(kind in ('join','leave')),
 created_at timestamptz not null default now()
);
alter table novel_private.chat_presence_events enable row level security;
revoke all on novel_private.chat_presence_events from public,anon,authenticated;
create index if not exists chat_presence_events_created_idx on novel_private.chat_presence_events(created_at);
create index if not exists chat_presence_events_user_idx on novel_private.chat_presence_events(user_id,created_at);
create or replace function public.community_chat_join(p_nickname text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); nick text:=coalesce(nullif(btrim(p_nickname),''),'名無し'); prior text;
begin
 if u is null or not public.community_status() then return jsonb_build_object('ok',false,'reason','closed'); end if;
 if char_length(nick)>24 or nick ~* '(管理人|鮫島辰三|admin|moderator|システム|system|https?://|www[.]|@|[[:cntrl:]])' or nick ~ '(.)\1{9,}' then return jsonb_build_object('ok',false,'reason','invalid_name'); end if;
 perform pg_catalog.pg_advisory_xact_lock(1475771765::bigint);
 delete from novel_private.ai_presence where seen_at<now()-interval '90 seconds';
 delete from novel_private.chat_presence_events where created_at<now()-interval '2 days';
 select nickname into prior from novel_private.ai_presence where user_id=u;
 if prior is not null then
  if prior<>nick then return jsonb_build_object('ok',false,'reason','already_joined'); end if;
  update novel_private.ai_presence set seen_at=now() where user_id=u;
  return jsonb_build_object('ok',true,'nickname',nick,'existing',true);
 end if;
 if (select count(*) from novel_private.ai_presence where nickname is not null)>=100
 or (select count(*) from novel_private.chat_presence_events where kind='join' and created_at>=now()-interval '24 hours')>=500
 or (select count(*) from novel_private.chat_presence_events where kind='join' and user_id=u and created_at>=now()-interval '24 hours')>=20
 or exists(select 1 from novel_private.chat_presence_events where kind='join' and user_id=u and created_at>=now()-interval '10 seconds')
 or pg_catalog.pg_database_size(pg_catalog.current_database())>=350000000
 then return jsonb_build_object('ok',false,'reason','limit'); end if;
 insert into novel_private.ai_presence(user_id,nickname,seen_at) values(u,nick,now())
 on conflict(user_id) do update set nickname=excluded.nickname,seen_at=excluded.seen_at;
 insert into novel_private.chat_presence_events(user_id,nickname,kind) values(u,nick,'join');
 return jsonb_build_object('ok',true,'nickname',nick);
end $$;
create or replace function public.community_chat_heartbeat()
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or not public.community_status() then return false; end if;
 update novel_private.ai_presence set seen_at=now() where user_id=u and nickname is not null and seen_at>=now()-interval '90 seconds' and seen_at<now()-interval '15 seconds';
 return exists(select 1 from novel_private.ai_presence where user_id=u and nickname is not null and seen_at>=now()-interval '90 seconds');
end $$;
create or replace function public.community_chat_leave()
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); nick text;
begin
 if u is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(1475771765::bigint);
 delete from novel_private.ai_presence where user_id=u and nickname is not null and seen_at>=now()-interval '90 seconds' returning nickname into nick;
 if nick is not null and public.community_status() then insert into novel_private.chat_presence_events(user_id,nickname,kind) values(u,nick,'leave'); end if;
 return true;
end $$;
create or replace function public.community_chat_roster()
returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.community_status() then jsonb_build_object(
  'open',true,
  'names',coalesce((select jsonb_agg(nickname order by nickname) from novel_private.ai_presence where nickname is not null and seen_at>=now()-interval '90 seconds'),'[]'::jsonb),
  'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'nickname',e.nickname,'kind',e.kind,'created_at',e.created_at) order by e.id desc) from (select id,nickname,kind,created_at from novel_private.chat_presence_events where created_at>=now()-interval '24 hours' order by id desc limit 20) e),'[]'::jsonb),
  'own_name',(select nickname from novel_private.ai_presence where user_id=auth.uid() and nickname is not null and seen_at>=now()-interval '90 seconds')
 ) else jsonb_build_object('open',false,'names','[]'::jsonb,'events','[]'::jsonb) end
$$;
revoke all on function public.community_chat_join(text),public.community_chat_heartbeat(),public.community_chat_leave() from public,anon;
grant execute on function public.community_chat_join(text),public.community_chat_heartbeat(),public.community_chat_leave() to authenticated;
revoke all on function public.community_chat_roster() from public;
grant execute on function public.community_chat_roster() to anon,authenticated;
revoke all on function public.community_ai_presence() from public,anon,authenticated;
create or replace function public.community_ai_claim(p_post_id bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); msg text; n integer; recent jsonb;
begin
 if u is null or not public.community_status() then return jsonb_build_object('ok',false,'reason','closed'); end if;
 perform pg_catalog.pg_advisory_xact_lock(1475771765::bigint);
 if not exists(select 1 from novel_private.ai_presence where user_id=u and nickname is not null and seen_at>=now()-interval '90 seconds') then
 return jsonb_build_object('ok',false,'reason','not_joined'); end if;
 select p.body into msg from novel_private.posts p where p.id=p_post_id and p.author_id=u and p.room='chat';
 if msg is null then return jsonb_build_object('ok',false,'reason','post_not_found_or_not_owned'); end if;
 if not exists(select 1 from novel_private.posts p where p.id=p_post_id and p.author_id=u and p.approved and not p.hidden) then return jsonb_build_object('ok',false,'reason','post_not_public'); end if;
 if not exists(select 1 from novel_private.posts p where p.id=p_post_id and p.author_id=u and p.created_at>=now()-interval '2 minutes') then return jsonb_build_object('ok',false,'reason','post_expired'); end if;
 select count(*)::integer into n from novel_private.ai_presence where nickname is not null and seen_at>=now()-interval '90 seconds';
 if n>1 and msg !~ '(鮫島|AI管理人|@AI|@ai)' then return jsonb_build_object('ok',false,'reason','human_chat'); end if;
 delete from novel_private.ai_requests where created_at<now()-interval '2 days';
 if exists(select 1 from novel_private.ai_requests where post_id=p_post_id) then return jsonb_build_object('ok',false,'reason','duplicate'); end if;
 if (select count(*) from novel_private.ai_requests where created_at>=now()-interval '24 hours')>=100
 or (select count(*) from novel_private.ai_requests where user_id=u and created_at>=now()-interval '24 hours')>=10
 or exists(select 1 from novel_private.ai_requests where user_id=u and created_at>=now()-interval '20 seconds')
 then return jsonb_build_object('ok',false,'reason','limit'); end if;
 insert into novel_private.ai_requests(post_id,user_id) values(p_post_id,u);
 select coalesce(jsonb_agg(t.body order by t.created_at,t.id),'[]'::jsonb) into recent from
 (select p.id,p.body,p.created_at from novel_private.posts p where p.author_id=u and p.room='chat' and p.approved and not p.hidden and p.created_at>=now()-interval '10 minutes' and p.id<p_post_id order by p.created_at desc,p.id desc limit 3) t;
 return jsonb_build_object('ok',true,'message',msg,'history',recent);
end $$;
revoke all on function public.community_ai_claim(bigint) from public,anon;
grant execute on function public.community_ai_claim(bigint) to authenticated;

notify pgrst, 'reload schema';
commit;
select to_regprocedure('public.community_chat_join(text)') is not null as join_ready,
to_regprocedure('public.community_chat_roster()') is not null as roster_ready,
to_regprocedure('public.community_ai_claim(bigint)') is not null as ai_ready,
public.community_status() as community_open,
has_function_privilege('anon','public.community_chat_roster()','execute') as roster_public,
has_function_privilege('authenticated','public.community_chat_join(text)','execute') as join_permission,
(public.community_chat_roster()->>'open')::boolean as roster_open;

