-- Verified human administrator identity. Run in the existing Supabase project.
-- Preserve deployed posting and room functions; change only nickname rules.
begin;
do $owner_migration$
declare def text; patched text;
begin
 select pg_get_functiondef('public.community_post(text,text,text,text,text)'::regprocedure) into def;
 if position($marker$p_nickname:='鮫島辰三（人間）'$marker$ in def)=0 then
  patched:=replace(def,$old$if p_nickname is null or char_length(btrim(p_nickname)) not between 1 and 24 or btrim(p_nickname) ~* '(管理人|鮫島辰三|admin|moderator)' then raise exception 'Invalid nickname'; end if;$old$,$new$if public.community_is_moderator() then
  p_nickname:='鮫島辰三（人間）';
 elsif p_nickname is null or char_length(btrim(p_nickname)) not between 1 and 24 or btrim(p_nickname) ~* '(管理人|鮫島辰三|鮫島AI|admin|moderator)' then raise exception 'Invalid nickname'; end if;$new$);
  if patched=def then raise exception 'Posting function differs; no changes applied'; end if;
  execute patched;
 end if;
 select pg_get_functiondef('public.community_chat_join(text)'::regprocedure) into def;
 if position($marker$nick:='鮫島辰三（人間）'$marker$ in def)=0 then
  patched:=replace(def,$old$if char_length(nick)>24 or nick ~* '(管理人|鮫島辰三|admin|moderator|システム|system|https?://|www[.]|@|[[:cntrl:]])' or nick ~ '(.)\1{9,}' then return jsonb_build_object('ok',false,'reason','invalid_name'); end if;$old$,$new$if public.community_is_moderator() then nick:='鮫島辰三（人間）';
 elsif char_length(nick)>24 or nick ~* '(管理人|鮫島辰三|鮫島AI|admin|moderator|システム|system|https?://|www[.]|@|[[:cntrl:]])' or nick ~ '(.)\1{9,}' then return jsonb_build_object('ok',false,'reason','invalid_name'); end if;$new$);
  if patched=def then raise exception 'Chat join function differs; no changes applied'; end if;
  execute patched;
 end if;
end
$owner_migration$;
-- Independent database-level protection for the reserved nickname.
create or replace function novel_private.owner_identity_guard()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from novel_private.moderators m where m.user_id=new.author_id) then
  new.nickname:='鮫島辰三（人間）';
 elsif new.nickname ~* '(管理人|鮫島辰三|鮫島AI|admin|moderator)' then
  raise exception 'Reserved nickname' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function novel_private.owner_identity_guard() from public,anon,authenticated;
drop trigger if exists owner_identity_guard on novel_private.posts;
create trigger owner_identity_guard before insert on novel_private.posts for each row execute function novel_private.owner_identity_guard();
notify pgrst, 'reload schema';
commit;
select position($marker$p_nickname:='鮫島辰三（人間）'$marker$ in pg_get_functiondef('public.community_post(text,text,text,text,text)'::regprocedure))>0 as owner_post_ready,
position($marker$nick:='鮫島辰三（人間）'$marker$ in pg_get_functiondef('public.community_chat_join(text)'::regprocedure))>0 as owner_chat_ready,
exists(select 1 from pg_trigger where tgrelid='novel_private.posts'::regclass and tgname='owner_identity_guard' and not tgisinternal) as identity_guard_ready,
public.community_status() as community_open;
