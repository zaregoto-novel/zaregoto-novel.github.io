-- Free-plan budget guard. Apply after community-install.sql and community-safety.sql.
-- No deletion, no change to approval or emergency stop.
begin;
create or replace function novel_private.community_budget_guard()
returns trigger language plpgsql security definer set search_path='' as $$
declare image_total bigint; daily_art bigint;
begin
 if new.room='art' then
  -- Use the same global lock as the existing community_guard.
  perform pg_catalog.pg_advisory_xact_lock(1475771764::bigint);
  if new.image_data is null or octet_length(new.image_data)>200000 then
   raise exception 'Image payload exceeds free-plan limit';
  end if;
  select count(*) into daily_art from novel_private.posts p
   where p.room='art' and p.created_at>now()-interval '24 hours';
  if daily_art>=10 then raise exception 'Community daily image limit'; end if;
  select coalesce(sum(octet_length(p.image_data)),0) into image_total
   from novel_private.posts p where p.room='art';
  if image_total+octet_length(new.image_data)>100000000 then
   raise exception 'Image storage budget reached';
  end if;
 end if;
 -- Reserve headroom for other tables, auth, indexes and database overhead.
 if pg_catalog.pg_database_size(pg_catalog.current_database())>=350000000 then
  raise exception 'Community database budget reached';
 end if;
 return new;
end $$;
revoke all on function novel_private.community_budget_guard() from public,anon,authenticated;
drop trigger if exists community_budget_guard on novel_private.posts;
create trigger community_budget_guard before insert on novel_private.posts
 for each row execute function novel_private.community_budget_guard();
create or replace function public.community_list(p_room text)
returns table(id bigint,nickname text,subject text,body text,image_data text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select p.id,p.nickname,p.subject,p.body,p.image_data,p.created_at
 from novel_private.posts p where public.community_status()
 and p.room=p_room and p.approved and not p.hidden
 and (p.room<>'chat' or p.created_at>now()-interval '24 hours')
 order by p.created_at desc,p.id desc
 limit case when p_room='art' then 4 when p_room='chat' then 30 else 50 end
$$;
revoke all on function public.community_list(text) from public;
grant execute on function public.community_list(text) to anon,authenticated;
commit;
-- Check the guard and current storage. Existing posts are retained.
select exists(select 1 from pg_trigger where tgname='community_budget_guard' and tgrelid='novel_private.posts'::regclass and not tgisinternal) as budget_guard_ready,
pg_catalog.pg_database_size(pg_catalog.current_database()) as database_bytes,
(select coalesce(sum(octet_length(image_data)),0) from novel_private.posts where room='art') as art_payload_bytes,
public.community_status() as community_open;
