-- TITAN Shield — selective restore of ONE account, run against a SCRATCH database restored from a backup (never production).
-- Prints a reviewable SQL script that puts back that member's rows: auth.users and every row that would be deleted with the
-- account (single-column foreign keys ON DELETE CASCADE to auth.users or public.profiles, then their own cascading children,
-- three levels deep). Rows that only mention the member (SET NULL attributions, other members' content) are not taken.
-- Usage (tools/shield/restore.sh export-user wraps it): psql <scratch url> -v uid=<uuid> -v mode=missing|overwrite -v source=<key> -f export-user.sql
\set ON_ERROR_STOP on
\pset footer off
\t on
\a
create or replace function pg_temp.shield_qn(r regclass) returns text language sql stable as $$
  select format('%I.%I', n.nspname, c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.oid = r
$$;
create or replace function pg_temp.shield_export_user(p_uid uuid, p_mode text, p_source text) returns setof text language plpgsql as $fn$
declare
  v_sel jsonb := '[]'::jsonb;  -- [{t: regclass text, w: where clause}]
  v_level int := 0; v_added int; rec record; v_t text; v_w text; v_row jsonb; v_order text[] := '{}'; v_left text[]; v_progress boolean;
begin
  if p_mode not in ('missing', 'overwrite') then raise exception 'mode must be missing or overwrite'; end if;
  if not exists (select 1 from auth.users where id = p_uid) then raise exception 'SHIELD_UNKNOWN_ACCOUNT: account absent from this backup'; end if;
  v_sel := jsonb_build_array(jsonb_build_object('t', 'auth.users', 'w', format('id = %L::uuid', p_uid)));
  loop
    v_added := 0;
    for rec in
      select distinct pg_temp.shield_qn(c.conrelid) as child, a.attname as col, p.t as parent, p.w as pw, pa.attname as refcol
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      join pg_attribute pa on pa.attrelid = c.confrelid and pa.attnum = c.confkey[1]
      join jsonb_to_recordset(v_sel) as p(t text, w text) on p.t::regclass = c.confrelid
      where c.contype = 'f' and cardinality(c.conkey) = 1 and c.confdeltype = 'c'
        and not exists (select 1 from jsonb_to_recordset(v_sel) as q(t text, w text) where q.t::regclass = c.conrelid)
    loop
      continue when v_sel @> jsonb_build_array(jsonb_build_object('t', rec.child));
      v_sel := v_sel || jsonb_build_object('t', rec.child,
        'w', format('%I in (select %I from %s where %s)', rec.col, rec.refcol, rec.parent, rec.pw));
      v_added := v_added + 1;
    end loop;
    v_level := v_level + 1;
    exit when v_added = 0 or v_level >= 4;
  end loop;
  -- Parents before children (foreign keys between the selected tables).
  select array_agg(x.t) into v_left from jsonb_to_recordset(v_sel) as x(t text, w text);
  while cardinality(v_left) > 0 loop
    v_progress := false;
    foreach v_t in array v_left loop
      if not exists (select 1 from pg_constraint c where c.contype = 'f' and c.conrelid = v_t::regclass and c.confrelid <> c.conrelid
                     and pg_temp.shield_qn(c.confrelid) = any (v_left)) then
        v_order := v_order || v_t; v_left := array_remove(v_left, v_t); v_progress := true;
      end if;
    end loop;
    if not v_progress then v_order := v_order || v_left; v_left := '{}'; end if;
  end loop;

  return next format('-- TITAN Shield : restauration sélective du compte %s, source %s, mode %s, générée le %s.', p_uid, p_source, p_mode, now());
  return next '-- DONNÉES PERSONNELLES : fichier à garder hors de GitHub, à relire puis à détruire après usage.';
  return next '-- Application (décision du propriétaire uniquement) : psql "<url>" --single-transaction -v ON_ERROR_STOP=1 -f <ce fichier>';
  return next $s$create or replace function pg_temp.shield_put(t regclass, r jsonb, mode text) returns void language plpgsql as $f$
declare cols text; pk text; sets text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum) into cols from pg_attribute
    where attrelid = t and attnum > 0 and not attisdropped and attgenerated = '';
  select string_agg(quote_ident(a.attname), ', '), string_agg(format('%1$I = excluded.%1$I', a.attname), ', ')
    into pk, sets from pg_constraint c join unnest(c.conkey) k(n) on true join pg_attribute a on a.attrelid = t and a.attnum = k.n
    where c.conrelid = t and c.contype = 'p';
  select string_agg(format('%1$I = excluded.%1$I', attname), ', ' order by attnum) into sets from pg_attribute
    where attrelid = t and attnum > 0 and not attisdropped and attgenerated = '';
  if mode = 'overwrite' and pk is not null then
    execute format('insert into %s (%s) overriding system value select %s from jsonb_populate_record(null::%s, $1) on conflict (%s) do update set %s',
      t, cols, cols, t, pk, sets) using r;
  else
    execute format('insert into %s (%s) overriding system value select %s from jsonb_populate_record(null::%s, $1) on conflict do nothing',
      t, cols, cols, t) using r;
  end if;
end $f$;$s$;
  return next format($s$do $g$ begin
  if to_regclass('private.titan_shield_erasures') is not null then
    if exists (select 1 from private.titan_shield_erasures where user_hash = encode(sha256(convert_to(%1$L, 'UTF8')), 'hex')) then
      raise exception 'SHIELD_RGPD_ERASED: ce compte a été effacé (droit à l''effacement) : il ne doit pas être restauré';
    end if;
  elsif coalesce(current_setting('titan.shield_rgpd_checked', true), '') <> 'on' then
    raise exception 'SHIELD_RGPD_UNCHECKED: registre des effacements absent ; vérifier que le membre n''a pas demandé l''effacement, puis set titan.shield_rgpd_checked = on';
  end if;
end $g$;$s$, p_uid::text);
  return next 'set local session_replication_role = replica;';
  foreach v_t in array v_order loop
    select x.w into v_w from jsonb_to_recordset(v_sel) as x(t text, w text) where x.t = v_t;
    for v_row in execute format('select to_jsonb(s) from %s s where %s', v_t, v_w) loop
      return next format('select pg_temp.shield_put(%L, %L::jsonb, %L);', v_t, v_row, p_mode);
    end loop;
  end loop;
  return next 'set local session_replication_role = origin;';
end $fn$;
select * from pg_temp.shield_export_user(:'uid'::uuid, :'mode', :'source');
