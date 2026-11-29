-- Email notifications: read-only, dedicated token, no post bodies or images.
-- Run after community-install.sql and community-safety.sql.
begin;
create table if not exists novel_private.mail_notification_config (
 singleton boolean primary key default true check(singleton),
 token text not null default (replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-',''))
);
alter table novel_private.mail_notification_config enable row level security;
revoke all on novel_private.mail_notification_config from public,anon,authenticated;
insert into novel_private.mail_notification_config(singleton) values(true) on conflict do nothing;
create table if not exists novel_private.mail_notification_events (
 id bigint generated always as identity primary key,
 room text not null check(room in ('review','talk','chat','art')),
 kind text not null check(kind in ('post','approval','quarantine')),
 created_at timestamptz not null default now()
);
alter table novel_private.mail_notification_events enable row level security;
revoke all on novel_private.mail_notification_events from public,anon,authenticated;
create or replace function novel_private.mail_notification_capture()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- The existing community_guard serializes inserts before this trigger runs.
 insert into novel_private.mail_notification_events(room,kind)
 values(new.room,case when new.hidden then 'quarantine' when not new.approved then 'approval' else 'post' end);
 return new;
end $$;
revoke all on function novel_private.mail_notification_capture() from public,anon,authenticated;
drop trigger if exists mail_notification_capture on novel_private.posts;
create trigger mail_notification_capture after insert on novel_private.posts
 for each row execute function novel_private.mail_notification_capture();
create or replace function public.community_mail_counts(p_token text,p_after text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare cursor_id bigint; result jsonb;
begin
 if p_token is null or length(p_token)<>64 or not exists(
 select 1 from novel_private.mail_notification_config c where c.singleton and c.token=p_token
 ) then raise exception 'Forbidden' using errcode='42501'; end if;
 if p_after is null or p_after !~ '^[0-9]{1,18}$' then raise exception 'Invalid cursor'; end if;
 cursor_id:=p_after::bigint;
 with new_events as (
 select e.id,e.room,e.kind from novel_private.mail_notification_events e where e.id>cursor_id order by e.id limit 1000
 ) select jsonb_build_object(
 'cursor',coalesce(max(id),cursor_id)::text,
 'review',count(*) filter(where room='review'),
 'talk',count(*) filter(where room='talk'),
 'chat',count(*) filter(where room='chat'),
 'art',count(*) filter(where room='art'),
 'approval',count(*) filter(where kind='approval'),
 'quarantine',count(*) filter(where kind='quarantine'),
 'art_pending',(select count(*) from novel_private.posts p where p.room='art' and not p.approved and not p.hidden)
 ) into result from new_events;
 return result;
end $$;
revoke all on function public.community_mail_counts(text,text) from public;
grant execute on function public.community_mail_counts(text,text) to anon,authenticated;
commit;
-- Copy the notification token privately into Apps Script Script Properties.
-- This key can read only notification counts, not images or post contents.
select token as notification_token from novel_private.mail_notification_config where singleton;
