-- Chat AI: separate bounded presence and request ledger, no changes to existing posting functions.
begin;
create table if not exists novel_private.ai_presence (
 user_id uuid primary key, seen_at timestamptz not null default now()
);
create table if not exists novel_private.ai_requests (
 post_id bigint primary key, user_id uuid not null, created_at timestamptz not null default now()
);
alter table novel_private.ai_presence enable row level security;
alter table novel_private.ai_requests enable row level security;
revoke all on novel_private.ai_presence,novel_private.ai_requests from public,anon,authenticated;
create index if not exists ai_presence_seen_idx on novel_private.ai_presence(seen_at);
create index if not exists ai_requests_created_idx on novel_private.ai_requests(created_at);
create index if not exists ai_requests_user_idx on novel_private.ai_requests(user_id,created_at);
create or replace function public.community_ai_presence()
returns integer language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); n integer;
begin
 if u is null or not public.community_status() then return -1; end if;
 perform pg_catalog.pg_advisory_xact_lock(1475771765::bigint);
 delete from novel_private.ai_presence where seen_at<now()-interval '90 seconds';
 if not exists(select 1 from novel_private.ai_presence where user_id=u)
 and (select count(*) from novel_private.ai_presence)>=1000 then return -1; end if;
 insert into novel_private.ai_presence(user_id,seen_at) values(u,now())
 on conflict(user_id) do update set seen_at=excluded.seen_at where novel_private.ai_presence.seen_at<now()-interval '15 seconds';
 select count(*)::integer into n from novel_private.ai_presence where seen_at>=now()-interval '90 seconds';
 return n;
end $$;
revoke all on function public.community_ai_presence() from public,anon;
grant execute on function public.community_ai_presence() to authenticated;
create or replace function public.community_ai_claim(p_post_id bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); msg text; n integer; recent jsonb;
begin
 if u is null or not public.community_status() then return jsonb_build_object('ok',false,'reason','closed'); end if;
 perform pg_catalog.pg_advisory_xact_lock(1475771765::bigint);
 if not exists(select 1 from novel_private.ai_presence where user_id=u and seen_at>=now()-interval '90 seconds') then
 return jsonb_build_object('ok',false,'reason','not_joined'); end if;
 select p.body into msg from novel_private.posts p where p.id=p_post_id and p.author_id=u and p.room='chat' and p.approved and not p.hidden and p.created_at>=now()-interval '2 minutes';
 if msg is null then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 select count(*)::integer into n from novel_private.ai_presence where seen_at>=now()-interval '90 seconds';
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
commit;
select to_regprocedure('public.community_ai_presence()') is not null as presence_ready,
to_regprocedure('public.community_ai_claim(bigint)') is not null as ai_claim_ready,
not has_function_privilege('anon','public.community_ai_claim(bigint)','execute') as anonymous_blocked;
