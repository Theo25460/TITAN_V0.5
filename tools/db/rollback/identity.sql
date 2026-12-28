-- An erased account names nobody any more: the person is looked for in every column of every table. Read by tools/db/rollback/run.sh on a copy of the
-- database where fictitious people have used every package (fill.sql). A table where the first person has written nothing yet receives a made-up row for
-- each of its columns that points to a person: a new table is covered the day it is created. Never on a real server.
do $$ begin
  if current_database() not like 'titan\_test\_%' or inet_server_addr() is not null then raise exception 'Refused: a local titan_test_ disposable database only'; end if;
end $$;

-- Every « schema.table.column » that answers to a pattern.
create function rollback_test.found_in(p_pattern text) returns text[] language plpgsql as $f$
declare t record; c text[]; v text[] := '{}';
begin
  for t in select k.oid::regclass as rel, n.nspname || '.' || k.relname as name from pg_class k join pg_namespace n on n.oid = k.relnamespace
    where k.relkind = 'r' and n.nspname in ('public', 'private', 'auth', 'storage') order by 2 loop
    execute format('select array_agg(distinct %L || e.key) from %s x, jsonb_each_text(to_jsonb(x)) e where e.value ~ $1', t.name || '.', t.rel) into c using p_pattern;
    v := v || coalesce(c, '{}');
  end loop;
  return v; end $f$;

-- The columns that hold somebody's id: those with a key to an account, and those whose name says so without a key.
create view rollback_test.people as
  select a.attrelid, a.attname, k.oid is not null as keyed from pg_attribute a join pg_class t on t.oid = a.attrelid and t.relkind = 'r' join pg_namespace n on n.oid = t.relnamespace
    left join pg_constraint k on k.contype = 'f' and k.conrelid = a.attrelid and k.conkey = array[a.attnum] and k.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
   where n.nspname in ('public', 'private') and a.attnum > 0 and not a.attisdropped and a.atttypid = 'uuid'::regtype and t.oid <> 'public.profiles'::regclass
     and (k.oid is not null or not exists (select 1 from pg_constraint o where o.contype in ('f', 'p') and o.conrelid = a.attrelid and o.conkey = array[a.attnum])
       and a.attname ~ '(^|_)(user|sender|recipient|receiver|reporter|reported|actor|author|owner|member|athlete|coach|admin|winner|creator)(_user)?(_id)?$|_by$');

-- One made-up row: p_column is the first person, somebody else is anywhere else, and what the row depends on is a real row, made up too when there is
-- none (the first person's own when they have one). A refused value is replaced by the next idea. Answers why not, or nothing.
create function rollback_test.made_up(p_table regclass, p_column name) returns text language plpgsql as $f$
declare a record; k record; given jsonb := '{}'; parent jsonb; ideas jsonb := '{}'; tries jsonb := '{}'; names text; vals text; v text; w text; salt integer := 0; others integer; found boolean; con text; last text; def text; said text; state text;
  shapes text[]; usual constant text[] := array['rollback1', 'a', '2026-W50', '10:00', 'ABCDEFGH', 'G-ABCD', 'fr', '#aabbcc', 'https://essai.invalid/a', repeat('a', 64), repeat('a', 32), repeat('a', 43), 'aube', 'running', 'essai-un', 'scene.aube', '1', 'abcdef0123456789', 'essai:1', 'ExponentPushToken[essai0essai0]', 'abcde12345'];
begin
  for k in select c.confrelid::regclass as rel, bool_or(m.attnotnull or m.attname = p_column) as needed, array_agg(m.attname::text order by u.o) as mine, array_agg(f.attname::text order by u.o) as theirs
    from pg_constraint c cross join lateral unnest(c.conkey, c.confkey) with ordinality u(m, f, o) join pg_attribute m on m.attrelid = c.conrelid and m.attnum = u.m join pg_attribute f on f.attrelid = c.confrelid and f.attnum = u.f
    where c.contype = 'f' and c.conrelid = p_table and c.confrelid not in ('auth.users'::regclass, 'public.profiles'::regclass, p_table) group by c.oid, c.confrelid order by c.oid loop
    if not k.needed then given := (select jsonb_object_agg(m, 'null') from unnest(k.mine) m where not exists (select 1 from rollback_test.people p where p.attrelid = p_table and p.attname = m)) || given; continue; end if;
    select string_agg(format('x.%I::text = %L', f, case when m = p_column then rollback_test.who('1')::text else trim(both '''' from given ->> m) end), ' and ') into w
      from unnest(k.mine, k.theirs) u(m, f) where m = p_column or coalesce(given ->> m, 'null') <> 'null';
    for i in 1..2 loop
      execute format('select to_jsonb(x) from %s x where %s order by to_jsonb(x)::text ~ $1 desc limit 1', k.rel, coalesce(w, 'true')) into parent using rollback_test.who('1')::text;
      exit when parent is not null or i = 2;
      said := rollback_test.made_up(k.rel, coalesce((select f from unnest(k.mine, k.theirs) u(m, f) where m = p_column), (select p.attname from rollback_test.people p where p.attrelid = k.rel order by p.keyed desc, p.attname limit 1), ''));
    end loop;
    if parent is null then return format('nothing in %s to depend on: %s', k.rel, said); end if;
    given := given || (select jsonb_object_agg(m, coalesce(quote_literal(parent ->> f), 'null')) from unnest(k.mine, k.theirs) u(m, f) where m <> p_column);
  end loop;
  said := null; w := null;
  for i in 1..400 loop
    shapes := array(select translate(s, 'aA1', substr('abcdef', salt + 1, 1) || substr('ABCDEF', salt + 1, 1) || (salt + 1)) from unnest(usual) with ordinality u(s, o) where salt > 0 order by o) || usual;
    names := ''; vals := ''; others := 0;
    for a in select t.*, format_type(t.atttypid, null) as type, exists (select 1 from rollback_test.people p where p.attrelid = t.attrelid and p.attname = t.attname) as person
      from pg_attribute t where t.attrelid = p_table and t.attnum > 0 and not t.attisdropped and t.attgenerated = '' and t.attidentity = '' order by t.attnum loop
      v := case
        when a.attname = p_column then quote_literal(rollback_test.who('1'))
        when given ? a.attname::text then given ->> a.attname::text
        when ideas ? a.attname::text then ideas ->> a.attname::text
        when a.person then case when a.attnotnull then quote_literal(rollback_test.who(to_hex(least(3 + salt + others, 15)))) end
        when a.type in ('text', 'character varying') and (p_column = 'user_id' and a.attname ~ '(^|_)(username|email)$' or p_column = regexp_replace(a.attname, '_name$', '_id')) then quote_literal('rollback_1')
        when a.type in ('text', 'character varying') then quote_literal('Ecrit1 ' || a.attname || coalesce(nullif(salt, 0)::text, ''))
        when a.type in ('jsonb', 'json') then '''{"mot": "Ecrit1"}'''
        when a.type = 'text[]' then '''{Ecrit1}'''
        when a.atthasdef or not a.attnotnull then null
        when a.type = 'uuid' then 'gen_random_uuid()' when a.type = 'boolean' then 'true' when a.type = 'date' then 'current_date' when a.type like 'timestamp%' then 'now()'
        when a.type = 'bytea' then '''\x00''' when a.type = 'uuid[]' then '''{}''' when a.type in ('integer', 'bigint', 'numeric') then (a.attnum * 100)::text else '''1''' end;
      if a.person then others := others + 1; end if;
      if v is not null then names := names || ', ' || quote_ident(a.attname); vals := vals || ', ' || v; end if;
    end loop;
    begin
      execute format('insert into %s (%s) values (%s)', p_table, substr(names, 3), substr(vals, 3));
      return null;
    exception when others then
      get stacked diagnostics con = constraint_name, said = message_text, state = returned_sqlstate;
      if state = '23505' then
        execute format('select exists (select 1 from %s where %I = $1)', p_table, nullif(p_column, '')) into found using rollback_test.who('1');
        if found then return null; end if;      -- the first person is there already
        -- Another made-up row has these values: the first person takes a place in it, or else other people and other words.
        begin
          execute format('update %1$s set %2$I = $1 where ctid = (select ctid from %1$s where %2$I is distinct from $1 limit 1)', p_table, p_column) using rollback_test.who('1');
          return null;
        exception when others then null; end;
        salt := salt + 1; ideas := '{}'; tries := '{}'; last := null; if salt > 5 then return said; end if;
        continue;
      end if;
      -- The next idea for one column of the rule that said no: a word the rule itself quotes, then a usual shape, then nothing.
      -- An idea of the wrong type, or an empty one where something is asked, is the fault of the last rule that spoke.
      if state in ('22P02', '22007', '22008', '22003', '23502', '42804') and last is not null then con := last; end if; last := con;
      select pg_get_constraintdef(c.oid) into def from pg_constraint c where c.conrelid = p_table and c.conname = con;
      if def is null then return said; end if;
      declare cols text[]; pool text[]; n integer; begin
        select array_agg(t.attname::text order by t.attnum) into cols from pg_constraint c join pg_attribute t on t.attrelid = c.conrelid and t.attnum = any (c.conkey) and not given ? t.attname::text
          where c.conrelid = p_table and c.conname = con and t.attname <> p_column and not exists (select 1 from rollback_test.people p where p.attrelid = p_table and p.attname = t.attname);
        if cols is null then
          -- A rule between people only (« never the same one twice »): somebody else is in the row the first person depends on.
          select t.attname::text into w from pg_constraint c join pg_attribute t on t.attrelid = c.conrelid and t.attnum = any (c.conkey)
            where c.conrelid = p_table and c.conname = con and t.attname <> p_column and given ->> t.attname::text = quote_literal(rollback_test.who('1')) limit 1;
          if w is null then return said; end if;
          -- That person has to be somebody the other table knows, when the column depends on it alone.
          v := null;
          for k in select c.confrelid::regclass as rel, f.attname as theirs from pg_constraint c join pg_attribute m on m.attrelid = c.conrelid and m.attnum = c.conkey[1] join pg_attribute f on f.attrelid = c.confrelid and f.attnum = c.confkey[1]
            where c.contype = 'f' and c.conrelid = p_table and cardinality(c.conkey) = 1 and m.attname = w and c.confrelid not in ('auth.users'::regclass, 'public.profiles'::regclass) loop
            execute format('select quote_literal(x.%1$I) from %2$s x where x.%1$I <> $1 limit 1', k.theirs, k.rel) into v using rollback_test.who('1');
          end loop;
          given := given - w || case when v is null then '{}'::jsonb else jsonb_build_object(w, v) end; continue;
        end if;
        n := coalesce((tries ->> con)::integer, 0); tries := tries || jsonb_build_object(con, n + 1); w := cols[1 + n % cardinality(cols)];
        select array_agg(quote_literal(x) order by o) into pool from (select m[1] x, min(o) o from regexp_matches(def, '''([^'']+)''::', 'g') with ordinality r(m, o) where m[1] !~ '[\^\\$]' group by 1) q;
        select coalesce(pool, '{}') || array(select quote_literal(s) from unnest(shapes) s) || array['''[]''', '''{}''', '''{"v": 1}''', '''["Ecrit1"]''', '0', '3', '7', '10', '30', '1000', '2000', '3000', 'date_trunc(''week'', now())::date', 'now()', 'now() + interval ''7 days''', 'now() + interval ''28 days''', 'current_date', 'current_date + 7', 'decode(repeat(''ab'', 32), ''hex'')', 'null'] into pool;
        if exists (select 1 from pg_attribute o where o.attrelid = p_table and o.attname = w and (o.atthasdef or not o.attnotnull)) then pool := array['default'] || pool; end if;
        n := n / cardinality(cols) + 1; if n > cardinality(pool) then return said; end if;
        ideas := ideas || jsonb_build_object(w, pool[n]);
      end;
    end;
  end loop;
  return said; end $f$;

-- 1. The first person is written in every column that can hold a person. A transaction of its own: PostgreSQL checks again every link of a row that was
-- made in the transaction that changes it, and refuses erasures that work in real life.
create function rollback_test.everywhere() returns void language plpgsql as $f$
declare p record; s text; v text[]; row_id tid;
begin
  -- What the functions of the applications write about somebody, in the words of the server.
  update auth.users set email = 'rollback_1@essai.invalid' where id = rollback_test.who('1');
  insert into auth.users(id, raw_user_meta_data) select rollback_test.who(to_hex(g)), '{}' from generate_series(4, 15) g on conflict do nothing;
  perform rollback_test.be('1');
  perform public.titan_send_guild_message('Bonjour');
  perform public.titan_club_announce_v1((select c.id from private.titan_clubs c where c.name = 'Club à deux'), 'Bonjour');
  perform public.titan_send_global_message('Bonjour');
  -- Then a row for each column that points to a person. The triggers of the tables wait: they would refuse a made-up row.
  perform set_config('session_replication_role', 'replica', true);
  update public.profiles set email = 'rollback_1@essai.invalid' where id = rollback_test.who('1');
  for p in select * from rollback_test.people order by attrelid::regclass::text, attname loop
    s := rollback_test.made_up(p.attrelid, p.attname);
    if s is not null then raise exception '%.% could not be tried: %. Teach a value to rollback_test.made_up (identity.sql).', p.attrelid::regclass, p.attname, s; end if;
  end loop;
  -- One person may hold every place of a row: in one row of each table, the first person takes all those the rules allow.
  for p in select attrelid, attrelid::regclass as rel, array_agg(attname order by attname) as places from rollback_test.people group by attrelid having count(*) > 1 loop
    select format('select ctid from %s where %s limit 1', p.rel, string_agg(format('%I = %L', x, rollback_test.who('1')), ' or ')) into s from unnest(p.places) x;
    execute s into row_id;
    for i in 1..cardinality(p.places) loop
      begin
        execute format('update %s set %I = $1 where ctid = $2 returning ctid', p.rel, p.places[i]) into row_id using rollback_test.who('1'), row_id;
      exception when others then null; end;
    end loop;
  end loop;
  perform set_config('session_replication_role', 'origin', true);
  v := rollback_test.found_in(rollback_test.who('1')::text || '|rollback_1');
  select string_agg(x.nspname || '.' || k.relname || '.' || q.attname, ', ') into s from rollback_test.people q join pg_class k on k.oid = q.attrelid join pg_namespace x on x.oid = k.relnamespace
    where x.nspname || '.' || k.relname || '.' || q.attname <> all (v);
  assert s is null, 'the search is blind: the person is not in ' || s;
  assert cardinality(v) >= 200, format('the search is blind: the person is in %s columns only', cardinality(v));
end $f$;

-- 2. The search itself, by each way an account is erased.
create function rollback_test.nobody() returns void language plpgsql as $f$
declare s text; way text; who text := rollback_test.who('1')::text || '|rollback_1';
  -- What may stay, and why. No function writes messages.receiver_id, and these messages live 48 hours.
  allowed constant text[] := array['public.messages.receiver_id'];
begin
  assert not exists (select 1 from pg_proc f join pg_namespace x on x.oid = f.pronamespace where x.nspname in ('public', 'private') and f.prosrc ~* '(insert into|update)\s+(public\.)?messages\M[^;]*receiver_id'), 'messages.receiver_id is written: it must be emptied with the account';
  foreach way in array array['by the person', 'by an administrator or the dashboard'] loop
    begin
      if way = 'by the person' then perform rollback_test.be('1'); perform public.delete_own_account();
      else perform set_config('request.jwt.claims', '', true); delete from auth.users where id = rollback_test.who('1'); end if;
      -- What « Supprimer mon compte » announces: the journal of the administration, twelve months. It says who among the administrators did what.
      delete from public.audit_logs where table_name in ('admin_logs', 'admin_messages') or (table_name = 'messages' and operation = 'UPDATE' and old_data ->> 'hidden_by' is not null);
      s := array_to_string(array(select x from unnest(rollback_test.found_in(who)) x where x <> all (allowed)), ', ');
      raise exception 'ROLLBACK_TEST_UNDO';
    exception when others then if sqlerrm <> 'ROLLBACK_TEST_UNDO' then raise exception 'erased %: refused: %', way, sqlerrm; end if; end;
    assert s = '', format('erased %s, the account is still in %s', way, s);
  end loop; end $f$;
