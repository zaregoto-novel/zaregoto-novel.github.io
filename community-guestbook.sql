-- Add a dedicated guestbook room to the existing Zaregoto community.
-- Run once in the existing Supabase project's SQL Editor. All changes atomic.
-- Preserves existing posts, approval policy, emergency switch, CAPTCHA, quotas and mail token.
begin;
do $migration$
declare definition text; patched text;
begin
  -- Preserve the deployed posting RPC rather than replacing its safety logic.
  select pg_get_functiondef('public.community_post(text,text,text,text,text)'::regprocedure) into definition;
  if position('''guest''' in definition)=0 then
    patched:=replace(definition, '(''review'',''talk'',''art'',''chat'')', '(''review'',''talk'',''art'',''chat'',''guest'')');
    if patched=definition then raise exception 'Unexpected posting function; no changes applied'; end if;
    execute patched;
  end if;
end
$migration$;
alter table novel_private.posts drop constraint if exists posts_room_check;
alter table novel_private.posts add constraint posts_room_check check(room in ('review','talk','art','chat','guest'));
-- Retain existing Apps Script without requiring a second deployment:
-- guestbook posts are included in the existing talk notification count.
create or replace function novel_private.mail_notification_capture()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into novel_private.mail_notification_events(room,kind)
 values(case when new.room='guest' then 'talk' else new.room end,
 case when new.hidden then 'quarantine' when not new.approved then 'approval' else 'post' end);
 return new;
end $$;
revoke all on function novel_private.mail_notification_capture() from public,anon,authenticated;
create or replace function public.community_guestbook_ready()
returns boolean language sql stable security definer set search_path='' as $$ select true $$;
revoke all on function public.community_guestbook_ready() from public;
grant execute on function public.community_guestbook_ready() to anon,authenticated;
commit;
select public.community_guestbook_ready() as guestbook_ready,public.community_status() as community_open,
exists(select 1 from pg_trigger where tgrelid='novel_private.posts'::regclass and tgname='community_guard' and not tgisinternal) as spam_guard_ready,
exists(select 1 from pg_trigger where tgrelid='novel_private.posts'::regclass and tgname='community_budget_guard' and not tgisinternal) as budget_guard_ready;
