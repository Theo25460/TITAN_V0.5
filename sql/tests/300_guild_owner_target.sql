-- E4.1 (REPO-B3-56, F-152): only the owner of a guild sets its weekly effort target; a member or a stranger gets
-- GUILD_OWNER_REQUIRED and the target is unchanged; the owner's value is bounded (60 to 100 000). Full rollback.
begin;
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); o uuid := gen_random_uuid(); g uuid;
begin
  insert into auth.users(id,raw_user_meta_data) values (a,'{}'),(b,'{}'),(o,'{}');
  insert into public.guilds(name, owner_id, code, weekly_effort_target) values ('Les Crêtes', a, 'G-OWN01', 300) returning id into g;
  insert into public.guild_members(guild_id, user_id, role) values (g, a, 'owner'), (g, b, 'member');
  perform set_config('titan.go_a',a::text,true); perform set_config('titan.go_b',b::text,true); perform set_config('titan.go_o',o::text,true); perform set_config('titan.go_g',g::text,true);
end $$;
set local role authenticated;
do $$
declare a uuid := current_setting('titan.go_a')::uuid; b uuid := current_setting('titan.go_b')::uuid; o uuid := current_setting('titan.go_o')::uuid; ok boolean; who uuid;
begin
  foreach who in array array[b, o] loop
    perform set_config('request.jwt.claims',json_build_object('sub',who,'role','authenticated')::text,true);
    ok := false; begin perform public.titan_guild_set_effort_target(900); exception when others then ok := sqlerrm = 'GUILD_OWNER_REQUIRED'; end;
    assert ok, 'member or stranger: GUILD_OWNER_REQUIRED';
  end loop;
  perform set_config('request.jwt.claims',json_build_object('sub',a,'role','authenticated')::text,true);
  perform public.titan_guild_set_effort_target(10);
end $$;
reset role;
do $$
declare g uuid := current_setting('titan.go_g')::uuid;
begin
  assert (select weekly_effort_target from public.guilds where id = g) = 60, 'the owner sets it, bounded to 60: ' || (select weekly_effort_target from public.guilds where id = g);
end $$;
rollback;
