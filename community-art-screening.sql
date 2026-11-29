-- Stage 1: server moderation, still manual approval for every image.
begin;
update novel_private.community_settings set art_auto_publish=false where singleton;
alter table novel_private.posts add column if not exists art_scan_attempted_at timestamptz;
create or replace function public.community_art_claim(p_id bigint,p_owner uuid)
returns table(id bigint,image_data text,nickname text,subject text,body text)
language plpgsql security definer set search_path='' as $$
begin
 if not public.community_status() then return; end if;
 return query update novel_private.posts p set art_scan_attempted_at=now()
 where p.id=p_id and p.author_id=p_owner and p.room='art' and not p.hidden and not p.approved
 and p.art_scan_state='pending' and p.art_scan_attempted_at is null
 and octet_length(p.image_data)<=200000 and p.image_data ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$'
 returning p.id,p.image_data,p.nickname,p.subject,p.body;
end $$;
revoke all on function public.community_art_claim(bigint,uuid) from public,anon,authenticated;
grant execute on function public.community_art_claim(bigint,uuid) to service_role;
create or replace function public.community_art_record(p_id bigint,p_result text)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed bigint;
begin
 if p_result is null or p_result not in ('clear','review','error','child_risk') then raise exception 'Invalid result'; end if;
 update novel_private.posts p set
 art_scan_state=case p_result when 'clear' then 'safe' when 'child_risk' then 'rejected' when 'error' then 'pending' else 'review' end,
 hidden=(p_result='child_risk'),
 moderation_reason=case p_result when 'clear' then '一般AI判定：指摘なし（管理人確認が必要）' when 'review' then '一般AI判定：要確認' when 'error' then 'AI判定未完了：非公開' else '児童安全上の懸念：公開不可・画像表示禁止' end
 where p.id=p_id and p.room='art' and not p.approved and not p.hidden
 and p.art_scan_state='pending' and p.art_scan_attempted_at is not null;
 get diagnostics changed=row_count;
 return changed=1;
end $$;
revoke all on function public.community_art_record(bigint,text) from public,anon,authenticated;
grant execute on function public.community_art_record(bigint,text) to service_role;
-- Do not allow publication of locked child-risk images or publication before scan completion.
create or replace function public.community_moderate(p_id bigint,p_action text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.community_is_moderator() then raise exception 'Forbidden' using errcode='42501'; end if;
 case p_action
 when 'approve' then update novel_private.posts set approved=true,hidden=false where id=p_id
 and (room<>'art' or art_scan_state in ('safe','review'));
 when 'hide' then update novel_private.posts set hidden=true where id=p_id;
 when 'delete' then delete from novel_private.posts where id=p_id;
 else raise exception 'Invalid action';
 end case;
 if not found then raise exception 'Post unavailable or scan pending'; end if;
end $$;
revoke all on function public.community_moderate(bigint,text) from public,anon;
grant execute on function public.community_moderate(bigint,text) to authenticated;
create or replace function public.community_moderation_list(p_room text,p_pending boolean)
returns table(id bigint,room text,nickname text,subject text,body text,image_data text,approved boolean,hidden boolean,created_at timestamptz,moderation_reason text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.community_is_moderator() then raise exception 'Forbidden' using errcode='42501'; end if;
 return query select p.id,p.room,p.nickname,
 case when p.room='art' and p.art_scan_state='rejected' then '公開不可' else p.subject end,
 case when p.room='art' and p.art_scan_state='rejected' then '児童安全上の懸念。画像・本文の表示を停止しています。' else p.body end,
 case when p.room='art' and (p.art_scan_state='rejected' or (p.art_scan_state='pending' and not p.approved)) then null else p.image_data end,
 p.approved,p.hidden,p.created_at,
 case when p.room='art' and p.art_scan_state='pending' then coalesce(p.moderation_reason,'AI判定待ち・公開不可') else p.moderation_reason end
 from novel_private.posts p where p.room=p_room
 and (not p_pending or (not p.approved and (not p.hidden or p.moderation_reason is not null)))
 order by p.created_at desc,p.id desc limit case when p_room='art' then 4 else 50 end;
end $$;
revoke all on function public.community_moderation_list(text,boolean) from public,anon;
grant execute on function public.community_moderation_list(text,boolean) to authenticated;
commit;
select to_regprocedure('public.community_art_claim(bigint,uuid)') is not null as scan_ready,
not has_function_privilege('authenticated','public.community_art_record(bigint,text)','execute') as client_cannot_set_result,
(select art_auto_publish from novel_private.community_settings where singleton) as auto_publish_enabled;
