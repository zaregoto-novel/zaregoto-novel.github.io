-- Community emergency stop and automatic quarantine. Apply after community-install.sql.
begin;
create table if not exists novel_private.community_settings (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
alter table novel_private.community_settings enable row level security;
revoke all on novel_private.community_settings from public,anon,authenticated;
insert into novel_private.community_settings(singleton,enabled) values(true,false) on conflict do nothing;
alter table novel_private.posts add column if not exists moderation_reason text;
create or replace function public.community_status()
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select enabled from novel_private.community_settings where singleton),false)
$$;
revoke all on function public.community_status() from public;
grant execute on function public.community_status() to anon,authenticated;
create or replace function public.community_set_enabled(p_enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.community_is_moderator() then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_enabled is null then raise exception 'Invalid setting'; end if;
 update novel_private.community_settings set enabled=p_enabled where singleton;
 if not found then raise exception 'Missing settings'; end if;
 return p_enabled;
end $$;
revoke all on function public.community_set_enabled(boolean) from public,anon;
grant execute on function public.community_set_enabled(boolean) to authenticated;

create or replace function novel_private.community_guard()
returns trigger language plpgsql security definer set search_path='' as $$
declare is_open boolean; combined text; reason text; links integer; total_recent bigint;
begin
 -- Share the settings lock with other posts; an emergency stop waits for in-flight inserts.
 select enabled into is_open from novel_private.community_settings where singleton for share;
 if is_open is distinct from true then raise exception 'Community paused'; end if;
 -- Serialize the short quota/duplicate check across accounts.
 perform pg_catalog.pg_advisory_xact_lock(1475771764::bigint);
 select count(*) into total_recent from novel_private.posts where created_at>now()-interval '10 minutes';
 if total_recent>=180 then raise exception 'Community temporarily rate limited'; end if;
 combined:=lower(new.nickname||' '||new.subject||' '||new.body);
 select count(*) into links from pg_catalog.regexp_matches(combined,'https?://|www[.]','g');
 if links>=3 then reason:='複数の外部URL';
 elsif combined ~ '(.)\1{19,}' then reason:='同一文字の大量反復';
 elsif combined ~ '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}' then reason:='メールアドレスの可能性';
 elsif new.room<>'chat' and exists (
   select 1 from novel_private.posts p where p.created_at>now()-interval '10 minutes'
   and p.room=new.room and p.author_id=new.author_id and p.body=new.body
   and p.subject=new.subject
 ) then reason:='同じ利用者による短時間の重複投稿';
 elsif char_length(new.body)>=40 and exists (
   select 1 from novel_private.posts p where p.created_at>now()-interval '10 minutes'
   and p.room=new.room and p.body=new.body and p.author_id<>new.author_id
 ) then reason:='複数アカウントからの同一長文';
 end if;
 if reason is not null then
   new.approved:=false; new.hidden:=true; new.moderation_reason:=reason;
 end if;
 return new;
end $$;
revoke all on function novel_private.community_guard() from public,anon,authenticated;
drop trigger if exists community_guard on novel_private.posts;
create trigger community_guard before insert on novel_private.posts
 for each row execute function novel_private.community_guard();

create or replace function public.community_list(p_room text)
returns table(id bigint,nickname text,subject text,body text,image_data text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select p.id,p.nickname,p.subject,p.body,p.image_data,p.created_at
 from novel_private.posts p where public.community_status()
 and p.room=p_room and p.approved and not p.hidden
 and (p.room<>'chat' or p.created_at>now()-interval '24 hours')
 order by p.created_at desc,p.id desc limit case when p_room='art' then 12 else 100 end
$$;
revoke all on function public.community_list(text) from public;
grant execute on function public.community_list(text) to anon,authenticated;

drop function if exists public.community_moderation_list(text,boolean);
create function public.community_moderation_list(p_room text,p_pending boolean)
returns table(id bigint,room text,nickname text,subject text,body text,image_data text,approved boolean,hidden boolean,created_at timestamptz,moderation_reason text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.community_is_moderator() then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select p.id,p.room,p.nickname,p.subject,p.body,p.image_data,p.approved,p.hidden,p.created_at,p.moderation_reason
 from novel_private.posts p where p.room=p_room
 and (not p_pending or (not p.approved and (not p.hidden or p.moderation_reason is not null)))
 order by p.created_at desc,p.id desc limit case when p_room='art' then 12 else 100 end;
end $$;
revoke all on function public.community_moderation_list(text,boolean) from public,anon;
grant execute on function public.community_moderation_list(text,boolean) to authenticated;
commit;
-- Verification: all flags should be true, and community_open should initially be false.
select to_regclass('novel_private.community_settings') is not null as settings_ready,
exists(select 1 from pg_trigger where tgname='community_guard' and tgrelid='novel_private.posts'::regclass and not tgisinternal) as guard_ready,
to_regprocedure('public.community_set_enabled(boolean)') is not null as switch_ready,
public.community_status() as community_open;
