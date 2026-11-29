-- AI chat: global 100 requests per rolling 24 hours; no personal AI quota.
-- Preserves authentication, public-post check, deduplication, presence and existing posts.
begin;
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
 if n>1 and msg !~* '鮫島AI' then return jsonb_build_object('ok',false,'reason','human_chat'); end if;
 delete from novel_private.ai_requests where created_at<now()-interval '2 days';
 if exists(select 1 from novel_private.ai_requests where post_id=p_post_id) then return jsonb_build_object('ok',false,'reason','duplicate'); end if;
 if (select count(*) from novel_private.ai_requests where created_at>=now()-interval '24 hours')>=100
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
select position('>=100' in pg_get_functiondef('public.community_ai_claim(bigint)'::regprocedure))>0 as global_limit_100,
position('>=10' || chr(10) in pg_get_functiondef('public.community_ai_claim(bigint)'::regprocedure))=0 as personal_limit_removed,
position('20 seconds' in pg_get_functiondef('public.community_ai_claim(bigint)'::regprocedure))=0 as ai_interval_removed,
position('鮫島AI' in pg_get_functiondef('public.community_ai_claim(bigint)'::regprocedure))>0 as exact_ai_call_ready;
