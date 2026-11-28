-- Optional trusted server-side image screening. Apply only after community-install.sql
-- and community-safety.sql. Does not activate automatic publishing.
begin;
alter table novel_private.community_settings add column if not exists art_auto_publish boolean not null default false;
alter table novel_private.posts add column if not exists art_scan_state text not null default 'pending'
 check (art_scan_state in ('pending','safe','review','rejected'));
-- Fetch the exact stored image only for the server-side moderation service.
-- The service must independently validate image and text, including child-safety risks.
create or replace function public.community_art_scan_queue(p_limit integer default 5)
returns table(id bigint,image_data text,nickname text,subject text,body text)
language sql stable security definer set search_path='' as $$
 select p.id,p.image_data,p.nickname,p.subject,p.body from novel_private.posts p
 where exists(select 1 from novel_private.community_settings s where s.singleton and s.enabled and s.art_auto_publish)
 and p.room='art' and not p.approved and not p.hidden and p.art_scan_state='pending'
 order by p.created_at,p.id limit greatest(1,least(coalesce(p_limit,5),10))
$$;
revoke all on function public.community_art_scan_queue(integer) from public,anon,authenticated;
grant execute on function public.community_art_scan_queue(integer) to service_role;
-- Exact stored content must match the content independently screened by the service.
-- 'safe' is reserved for an independently verified high-confidence all-ages result.
-- Never derive this decision from client-supplied scores or flags.
create or replace function public.community_art_scan_finish(p_id bigint,p_image text,p_nickname text,p_subject text,p_body text,p_result text)
returns boolean language plpgsql security definer set search_path='' as $$
declare active boolean; changed bigint;
begin
 if p_result is null or p_result not in ('safe','review','rejected') then raise exception 'Invalid screening result'; end if;
 select (enabled and art_auto_publish) into active from novel_private.community_settings where singleton for share;
 if active is distinct from true then return false; end if;
 update novel_private.posts p
 set art_scan_state=p_result,
 approved=(p_result='safe'),hidden=(p_result='rejected'),
 moderation_reason=case p_result when 'review' then 'サーバー画像判定：要確認' when 'rejected' then 'サーバー画像判定：公開不可' else null end
 where p.id=p_id and p.room='art' and not p.approved and not p.hidden and p.art_scan_state='pending'
 and p.image_data=p_image and p.nickname=p_nickname and p.subject=p_subject and p.body=p_body;
 get diagnostics changed=row_count;
 return changed=1;
end $$;
revoke all on function public.community_art_scan_finish(bigint,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.community_art_scan_finish(bigint,text,text,text,text,text) to service_role;
commit;
-- No activation by this migration. Verify roles and safety default.
select not has_function_privilege('authenticated','public.community_art_scan_finish(bigint,text,text,text,text,text)','execute') as client_cannot_approve,
not has_function_privilege('anon','public.community_art_scan_queue(integer)','execute') as anonymous_cannot_read_queue,
has_function_privilege('service_role','public.community_art_scan_finish(bigint,text,text,text,text,text)','execute') as server_can_finalize,
(select art_auto_publish from novel_private.community_settings where singleton) as auto_publish_enabled;
