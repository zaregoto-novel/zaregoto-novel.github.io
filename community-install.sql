-- Run in a new dedicated Supabase project. Never expose secret or service_role keys.
begin;
create schema if not exists novel_private;
revoke all on schema novel_private from public, anon, authenticated;
create table if not exists novel_private.posts (
 id bigint generated always as identity primary key,
 author_id uuid not null,
 room text not null check(room in ('review','talk','art','chat')),
 nickname text not null check(char_length(nickname) between 1 and 24),
 subject text not null check(char_length(subject)<=80),
 body text not null check(char_length(body) between 1 and 2000),
 image_data text,
 approved boolean not null default false,
 hidden boolean not null default false,
 created_at timestamptz not null default now()
);
alter table novel_private.posts enable row level security;
revoke all on all tables in schema novel_private from public,anon,authenticated;
create index if not exists novel_posts_room_idx on novel_private.posts(room,created_at desc);
create index if not exists novel_posts_author_idx on novel_private.posts(author_id,created_at desc);
create or replace function public.community_list(p_room text)
returns table(id bigint,nickname text,subject text,body text,image_data text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select p.id,p.nickname,p.subject,p.body,p.image_data,p.created_at
 from novel_private.posts p where p.room=p_room and p.approved and not p.hidden
 and (p.room<>'chat' or p.created_at>now()-interval '24 hours')
 order by p.created_at desc,p.id desc limit case when p_room='art' then 12 else 100 end
$$;
revoke all on function public.community_list(text) from public;
grant execute on function public.community_list(text) to anon,authenticated;
create or replace function public.community_post(p_room text,p_nickname text,p_subject text,p_body text,p_image text)
returns bigint language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); result_id bigint; last_post timestamptz; recent_count bigint;
begin
 if u is null then raise exception 'Authentication required'; end if;
 if p_room is null or p_room not in ('review','talk','art','chat') then raise exception 'Invalid room'; end if;
 if p_nickname is null or char_length(btrim(p_nickname)) not between 1 and 24 or btrim(p_nickname) ~* '(管理人|鮫島辰三|admin|moderator)' then raise exception 'Invalid nickname'; end if;
 if p_subject is null or char_length(p_subject)>80 or p_body is null or char_length(btrim(p_body)) not between 1 and (case when p_room='chat' then 300 else 2000 end) then raise exception 'Invalid text'; end if;
 if p_room='art' then
  if p_image is null or octet_length(p_image)>700000 or p_image !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$' then raise exception 'Invalid image'; end if;
 elsif p_image is not null then raise exception 'Images allowed only in art'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 select max(p.created_at) into last_post from novel_private.posts p where p.author_id=u and p.room=p_room;
 if last_post>now()-(case when p_room='chat' then interval '5 seconds' else interval '60 seconds' end) then raise exception 'Please wait before posting again'; end if;
 select count(*) into recent_count from novel_private.posts p where p.author_id=u and p.created_at>now()-interval '24 hours';
 if recent_count>=120 then raise exception 'Daily limit'; end if;
 if p_room='art' and (select count(*) from novel_private.posts p where p.author_id=u and p.room='art' and p.created_at>now()-interval '24 hours')>=3 then raise exception 'Daily image limit'; end if;
 insert into novel_private.posts(author_id,room,nickname,subject,body,image_data,approved)
 values(u,p_room,btrim(p_nickname),btrim(p_subject),btrim(p_body),p_image,p_room<>'art') returning id into result_id;
 return result_id;
end $$;
revoke all on function public.community_post(text,text,text,text,text) from public,anon;
grant execute on function public.community_post(text,text,text,text,text) to authenticated;
commit;
-- Moderator: view awaiting fan art (only in private SQL editor):
-- select id,nickname,subject,body,created_at from novel_private.posts where room='art' and not approved and not hidden;
-- Approve only after viewing the actual image via trusted admin tools:
-- update novel_private.posts set approved=true where id=123 and room='art' and not hidden;
-- Hide abuse: update novel_private.posts set hidden=true where id=123;
-- Retention maintenance (run periodically): delete from novel_private.posts where room='chat' and created_at<now()-interval '7 days';


-- Apply AFTER community-schema.sql. Run only in the dedicated website project.
begin;
create table if not exists novel_private.moderators (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table novel_private.moderators enable row level security;
revoke all on novel_private.moderators from public,anon,authenticated;
create or replace function public.community_is_moderator()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from novel_private.moderators m where m.user_id=auth.uid())
 and coalesce(auth.jwt()->>'is_anonymous','true')='false'
$$;
revoke all on function public.community_is_moderator() from public,anon;
grant execute on function public.community_is_moderator() to authenticated;
create or replace function public.community_moderation_list(p_room text,p_pending boolean)
returns table(id bigint,room text,nickname text,subject text,body text,image_data text,approved boolean,hidden boolean,created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.community_is_moderator() then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select p.id,p.room,p.nickname,p.subject,p.body,p.image_data,p.approved,p.hidden,p.created_at
 from novel_private.posts p
 where p.room=p_room and (not p_pending or (not p.approved and not p.hidden))
 order by p.created_at desc,p.id desc limit case when p_room='art' then 12 else 100 end;
end $$;
revoke all on function public.community_moderation_list(text,boolean) from public,anon;
grant execute on function public.community_moderation_list(text,boolean) to authenticated;
create or replace function public.community_moderate(p_id bigint,p_action text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.community_is_moderator() then raise exception 'Forbidden' using errcode='42501'; end if;
 case p_action
 when 'approve' then update novel_private.posts set approved=true,hidden=false where id=p_id;
 when 'hide' then update novel_private.posts set hidden=true where id=p_id;
 when 'delete' then delete from novel_private.posts where id=p_id;
 else raise exception 'Invalid action';
 end case;
 if not found then raise exception 'Post not found'; end if;
end $$;
revoke all on function public.community_moderate(bigint,text) from public,anon;
grant execute on function public.community_moderate(bigint,text) to authenticated;
commit;
-- In Authentication > Users, create a dedicated non-anonymous administrator.
-- After verifying the exact user's UUID, run as the database administrator:
-- insert into novel_private.moderators(user_id) values ('REPLACE-WITH-VERIFIED-UUID');
-- Do not use anonymous visitor UUIDs. Never publish passwords or service keys.

-- Check that the initial tables and functions were created.
select to_regclass('novel_private.posts') is not null as posts_ready,
       to_regclass('novel_private.moderators') is not null as moderators_ready,
       to_regprocedure('public.community_post(text,text,text,text,text)') is not null as posting_ready,
       to_regprocedure('public.community_list(text)') is not null as listing_ready,
       to_regprocedure('public.community_moderate(bigint,text)') is not null as moderation_ready;
