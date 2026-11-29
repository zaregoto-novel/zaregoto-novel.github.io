-- Chat log moderation: hide system entry/exit events and their generated greetings.
-- Existing events remain intact until existing automatic cleanup; rate-limit counters are preserved.
begin;
alter table novel_private.chat_presence_events add column if not exists moderation_hidden boolean not null default false;
create or replace function public.community_chat_roster()
returns jsonb language sql stable security definer set search_path='' as $$
 select case when public.community_status() then jsonb_build_object(
  'open',true,
  'names',coalesce((select jsonb_agg(nickname order by nickname) from novel_private.ai_presence where nickname is not null and seen_at>=now()-interval '90 seconds'),'[]'::jsonb),
  'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'nickname',e.nickname,'kind',e.kind,'created_at',e.created_at) order by e.id desc) from (select id,nickname,kind,created_at from novel_private.chat_presence_events where not moderation_hidden and created_at>=now()-interval '24 hours' order by id desc limit 20) e),'[]'::jsonb),
  'own_name',(select nickname from novel_private.ai_presence where user_id=auth.uid() and nickname is not null and seen_at>=now()-interval '90 seconds')
 ) else jsonb_build_object('open',false,'names','[]'::jsonb,'events','[]'::jsonb) end
$$;
revoke all on function public.community_chat_roster() from public;
grant execute on function public.community_chat_roster() to anon,authenticated;
create or replace function public.community_chat_moderation_events()
returns table(id bigint,nickname text,kind text,created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.community_is_moderator() then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select e.id,e.nickname,e.kind,e.created_at from novel_private.chat_presence_events e
 where not e.moderation_hidden and e.created_at>=now()-interval '24 hours'
 order by e.id desc limit 1000;
end $$;
create or replace function public.community_chat_moderation_hide(p_id bigint,p_all boolean)
returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not public.community_is_moderator() then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_id is null or p_id<1 or p_all is null then raise exception 'Invalid event'; end if;
 perform pg_catalog.pg_advisory_xact_lock(1475771765::bigint);
 update novel_private.chat_presence_events e set moderation_hidden=true
 where not e.moderation_hidden and e.created_at>=now()-interval '24 hours'
 and (case when p_all then e.id<=p_id else e.id=p_id end);
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function public.community_chat_moderation_events(),public.community_chat_moderation_hide(bigint,boolean) from public,anon;
grant execute on function public.community_chat_moderation_events(),public.community_chat_moderation_hide(bigint,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
select to_regprocedure('public.community_chat_moderation_events()') is not null as chat_log_list_ready,
to_regprocedure('public.community_chat_moderation_hide(bigint,boolean)') is not null as chat_log_hide_ready,
not has_function_privilege('anon','public.community_chat_moderation_hide(bigint,boolean)','execute') as anonymous_blocked;
