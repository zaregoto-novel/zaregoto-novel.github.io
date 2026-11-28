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
