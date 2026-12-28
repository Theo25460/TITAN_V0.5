-- The living hamlet (mission F24): the name of the village and what the person placed there follow them from one device to another.
-- PREPARED, NOT APPLIED: owner's approval required.
--
--   No new table, no new right. The state of the Atlas (private.atlas_state) gets one more key, « hameau »: { nom, decors }. It is written by the action
--   that already changes the cape or the name of the bearer, « equiper », through titan_atlas_act_v1: same account check, same limit of actions, same journal.
--   It costs no Élan and writes no line of the chronicle.
--   titan_atlas_v1 and titan_atlas_act_v1 now answer « hameau »: true. An application that does not read it keeps the village on the device.
--
-- What changes in existing rows: nothing. The state of an account gets the key the day the person arranges their village.
-- Privacy: only the person reads it. The export already gives the whole state; erasing the account already erases it (20270105010100).
-- The applications work with and without this file. It opens no flag. Idempotent. The caller owns the transaction: never BEGIN/COMMIT here.
-- Rollback: tools/db/rollback/v2-35.sql. What people wrote stays in the state, unread, and is found again when the package comes back.

do $$ begin
  if to_regprocedure('private.titan_atlas_apply_before_hameau_v1(jsonb,jsonb,jsonb)') is null then
    alter function private.titan_atlas_apply(jsonb, jsonb, jsonb) rename to titan_atlas_apply_before_hameau_v1;
  end if;
  if to_regprocedure('private.titan_atlas_view_before_hameau_v1(uuid)') is null then
    alter function private.titan_atlas_view(uuid) rename to titan_atlas_view_before_hameau_v1;
  end if;
end $$;

-- Same rule as « equiper » in js/core/atlas-moteur.js. The whole village is sent each time: the last device that arranged it is right.
create or replace function private.titan_atlas_apply(p_pack jsonb, p_state jsonb, p_action jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $function$
declare
  v jsonb := p_action -> 'hameau';
  v_name text;
begin
  if v is null or p_action ->> 'v' is distinct from 'equiper' then return private.titan_atlas_apply_before_hameau_v1(p_pack, p_state, p_action); end if;
  if jsonb_typeof(v) <> 'object' or jsonb_typeof(v -> 'nom') is distinct from 'string' or jsonb_typeof(v -> 'decors') is distinct from 'object'
     or v - array['nom', 'decors'] <> '{}'::jsonb then
    raise exception 'ATLAS_INCONNU' using errcode = '22023';
  end if;
  v_name := v ->> 'nom';
  if char_length(v_name) > 24 or v_name <> btrim(v_name) or v_name ~ '  ' or v_name ~ '[[:cntrl:]<>&"/\\{}|;:=+*%$#@!?()~^`_,[]' or position(']' in v_name) > 0 then
    raise exception 'ATLAS_INCONNU' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_each(v -> 'decors') d
              where d.key not in ('source', 'seuil', 'chemin', 'rive') or jsonb_typeof(d.value) <> 'string'
                 or d.value #>> '{}' not in ('banc', 'cairn', 'fleurs', 'lanterne', 'charrette', 'ruche')) then
    raise exception 'ATLAS_INCONNU' using errcode = '22023';
  end if;
  return jsonb_build_object('state', p_state || jsonb_build_object('hameau', v), 'cost', 0, 'note', null);
end;
$function$;

create or replace function private.titan_atlas_view(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select private.titan_atlas_view_before_hameau_v1(p_user) || jsonb_build_object('hameau', true);
$function$;

revoke all on function private.titan_atlas_apply(jsonb, jsonb, jsonb), private.titan_atlas_apply_before_hameau_v1(jsonb, jsonb, jsonb),
  private.titan_atlas_view(uuid), private.titan_atlas_view_before_hameau_v1(uuid) from public, anon, authenticated;
