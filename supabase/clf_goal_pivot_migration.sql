-- ============================================================================
-- CLASH LAB FITNESS · GOAL PIVOT STUDIO, DIRECTIONAL GOALS & CLIENT REQUESTS
-- Safe, idempotent migration for Supabase SQL Editor (Project: rvktkrodnkfktvpbleib)
-- ============================================================================

-- 1. Add Goal Mode, Block Start Weight, Maintenance Corridor, History & Pending Request columns
alter table public.clients
  add column if not exists updated_at timestamptz default now(),
  add column if not exists signup_goal text,
  add column if not exists account_tier text,
  add column if not exists banned boolean default false,
  add column if not exists goal_type text default 'recomp',
  add column if not exists start_weight numeric,
  add column if not exists goal_tolerance_lb numeric default 2.5,
  add column if not exists goal_updated_at timestamptz default now(),
  add column if not exists goal_history jsonb default '[]'::jsonb,
  add column if not exists pending_goal_request jsonb;

-- 2. Backfill start_weight from earliest check-in (> 40 lb) where not yet recorded
with first_wt as (
  select distinct on (client_id)
    client_id,
    weight
  from public.checkins
  where weight is not null and weight > 40
  order by client_id, date asc
)
update public.clients c
set start_weight = fw.weight
from first_wt fw
where c.id = fw.client_id
  and c.start_weight is null;

-- 3. Backfill directional goal_type for existing roster rows
update public.clients c
set goal_type = case
  when c.signup_goal in ('cut', 'maintain', 'recomp', 'bulk', 'bjj') then c.signup_goal
  when nullif(c.targets->>'goal_type', '') in ('cut', 'maintain', 'recomp', 'bulk', 'bjj') then c.targets->>'goal_type'
  when substring(trim(coalesce(c.targets->>'weight', '')) from '^[0-9]+(\.[0-9]+)?$')::numeric is not null
       and c.start_weight is not null
       and substring(trim(coalesce(c.targets->>'weight', '')) from '^[0-9]+(\.[0-9]+)?$')::numeric < (c.start_weight - 1.5)
    then 'cut'
  when substring(trim(coalesce(c.targets->>'weight', '')) from '^[0-9]+(\.[0-9]+)?$')::numeric is not null
       and c.start_weight is not null
       and substring(trim(coalesce(c.targets->>'weight', '')) from '^[0-9]+(\.[0-9]+)?$')::numeric > (c.start_weight + 1.5)
    then 'bulk'
  else 'recomp'
end
where c.goal_type is null
   or c.goal_type not in ('cut', 'maintain', 'recomp', 'bulk', 'bjj');

update public.clients
set goal_history = '[]'::jsonb
where goal_history is null;

update public.clients
set goal_tolerance_lb = 2.5
where goal_tolerance_lb is null or goal_tolerance_lb <= 0;

-- 4. Secure Dual-Tier Goal Action RPC:
--    - Free Explorer accounts: self-serve switches goal_type + recalculates starter targets
--    - Active 1-on-1 Coaching clients: submits structured pending_goal_request + Coach Chat alert
--      without overwriting coach-prescribed macros
create or replace function public.submit_client_goal_action(
  p_goal_type text,
  p_goal_weight numeric default null,
  p_reason text default null,
  p_clear boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_client public.clients%rowtype;
  v_goal text := lower(trim(coalesce(p_goal_type, 'recomp')));
  v_latest_wt numeric;
  v_ref_wt numeric;
  v_raw_wt numeric;
  v_half int;
  v_goal_wt numeric;
  v_req_wt numeric := null;
  v_req_wt_txt text := null;
  v_cal int;
  v_prot int;
  v_water int;
  v_steps int;
  v_tol numeric;
  v_targets jsonb;
  v_req jsonb;
  v_goal_label text;
  v_msg text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select *
  into v_client
  from public.clients
  where auth_user_id = v_uid
    and not coalesce(banned, false)
  order by active desc nulls last, created_at asc
  limit 1;

  if v_client.id is null then
    raise exception 'Client profile not found';
  end if;

  if p_clear then
    update public.clients
    set pending_goal_request = null,
        updated_at = now()
    where id = v_client.id;

    return jsonb_build_object('ok', true, 'mode', 'cleared');
  end if;

  if v_goal not in ('cut', 'maintain', 'recomp', 'bulk', 'bjj') then
    v_goal := 'recomp';
  end if;

  v_goal_label := case v_goal
    when 'cut' then 'Fat Loss (Cut)'
    when 'maintain' then 'Maintenance / Reverse'
    when 'recomp' then 'Muscle & Recomp'
    when 'bulk' then 'Lean Bulk'
    when 'bjj' then 'Joint-Safe / BJJ & Performance'
    else 'Muscle & Recomp'
  end;

  select weight
  into v_latest_wt
  from public.checkins
  where client_id = v_client.id
    and weight is not null
    and weight > 40
  order by date desc
  limit 1;

  if v_latest_wt is not null then
    v_latest_wt := case
      when v_latest_wt = trunc(v_latest_wt) then (trunc(v_latest_wt)::int)::numeric
      else round(v_latest_wt, 1)
    end;
  end if;

  v_ref_wt := coalesce(
    v_latest_wt,
    v_client.start_weight,
    substring(trim(coalesce(v_client.targets->>'weight', '')) from '^[0-9]+(\.[0-9]+)?$')::numeric,
    180
  );
  v_ref_wt := case
    when v_ref_wt = trunc(v_ref_wt) then (trunc(v_ref_wt)::int)::numeric
    else round(v_ref_wt, 1)
  end;

  if p_goal_weight is not null and p_goal_weight >= 70 and p_goal_weight <= 500 then
    v_half := round(p_goal_weight * 2)::int;
    if mod(v_half, 2) = 0 then
      v_req_wt := (v_half / 2)::numeric;
      v_req_wt_txt := (v_half / 2)::text;
    else
      v_req_wt := round(v_half * 0.5, 1);
      v_req_wt_txt := (v_half / 2)::text || '.5';
    end if;
  end if;

  v_raw_wt := case
    when v_req_wt is not null then v_req_wt
    when v_goal = 'maintain' then v_ref_wt
    when v_goal = 'cut' then greatest(95, v_ref_wt - 10)
    when v_goal = 'bulk' then v_ref_wt + 8
    else v_ref_wt
  end;
  v_half := round(v_raw_wt * 2)::int;
  v_goal_wt := case
    when mod(v_half, 2) = 0 then (v_half / 2)::numeric
    else round(v_half * 0.5, 1)
  end;

  -- Tier Branch A: Free Explorer Self-Serve Goal Switch
  if not coalesce(v_client.active, false) or coalesce(v_client.account_tier, '') = 'explorer' then
    v_cal := case v_goal
      when 'cut' then greatest(1350, round((v_ref_wt * 14.5 - 450) / 25.0)::int * 25)
      when 'maintain' then greatest(1500, round((v_ref_wt * 14.5) / 25.0)::int * 25)
      when 'recomp' then greatest(1450, round((v_ref_wt * 14.5 - 150) / 25.0)::int * 25)
      when 'bulk' then greatest(1800, round((v_ref_wt * 14.5 + 250) / 25.0)::int * 25)
      when 'bjj' then greatest(1600, round((v_ref_wt * 15.0) / 25.0)::int * 25)
      else 2200
    end;

    v_prot := case v_goal
      when 'cut' then round(coalesce(v_goal_wt, v_ref_wt) * 1.0)::int
      when 'maintain' then round(v_ref_wt * 0.9)::int
      when 'recomp' then round(v_ref_wt * 1.0)::int
      when 'bulk' then round(v_ref_wt * 0.9)::int
      when 'bjj' then round(coalesce(v_goal_wt, v_ref_wt) * 1.0)::int
      else 165
    end;

    v_water := case when v_goal = 'bjj' then 110 when v_goal = 'bulk' then 105 else 100 end;
    v_steps := case v_goal
      when 'cut' then 10000
      when 'recomp' then 9000
      when 'bulk' then 8000
      else 8500
    end;
    v_tol := case when v_goal in ('maintain', 'recomp', 'bjj') then 2.5 else 1.0 end;

    v_targets := coalesce(v_client.targets, '{}'::jsonb) || jsonb_build_object(
      'weight', v_goal_wt,
      'calories', v_cal,
      'protein', v_prot,
      'water', v_water,
      'steps', v_steps,
      'sleep', coalesce(substring(trim(coalesce(v_client.targets->>'sleep', '')) from '^[0-9]+(\.[0-9]+)?$')::numeric, 7.5),
      'goal_type', v_goal,
      'start_weight', v_ref_wt,
      'tolerance_lb', v_tol
    );

    update public.clients
    set goal_type = v_goal,
        signup_goal = v_goal,
        start_weight = v_ref_wt,
        goal_tolerance_lb = v_tol,
        goal_updated_at = now(),
        pending_goal_request = null,
        targets = v_targets,
        updated_at = now()
    where id = v_client.id;

    return jsonb_build_object(
      'ok', true,
      'mode', 'applied_explorer',
      'goal_type', v_goal,
      'start_weight', v_ref_wt,
      'goal_tolerance_lb', v_tol,
      'targets', v_targets
    );
  end if;

  -- Tier Branch B: Active 1-on-1 Coaching Client Structured Pivot Request
  v_req := jsonb_build_object(
    'goal_type', v_goal,
    'goal_weight', v_req_wt,
    'reason', left(trim(coalesce(p_reason, '')), 500),
    'current_weight', v_latest_wt,
    'requested_at', now()
  );

  update public.clients
  set pending_goal_request = v_req,
      updated_at = now()
  where id = v_client.id;

  v_msg := 'Goal Pivot Request: ' || v_goal_label
    || case when v_req_wt_txt is not null then ' (Target ' || v_req_wt_txt || ' lb)' else '' end
    || case when length(trim(coalesce(p_reason, ''))) > 0 then '. Note: ' || left(trim(p_reason), 280) else '' end;

  begin
    insert into public.messages (client_id, coach_id, sender_role, body)
    values (v_client.id, v_client.coach_id, 'client', v_msg);
  exception when others then
    null;
  end;

  return jsonb_build_object(
    'ok', true,
    'mode', 'requested_coaching',
    'pending_goal_request', v_req
  );
end;
$$;

grant execute on function public.submit_client_goal_action(text, numeric, text, boolean) to authenticated;

-- 5. Clean up any existing trailing-zero weights (e.g. 120.00000000000000000000 lb) in messages & pending_goal_request
update public.messages
set body = regexp_replace(
             regexp_replace(body, '([0-9]+\.[1-9])0+(\s*lb)', '\1\2', 'g'),
             '([0-9]+)\.0+(\s*lb)', '\1\2', 'g'
           )
where body like '%000%lb%';

update public.clients
set pending_goal_request = jsonb_set(
  pending_goal_request,
  '{goal_weight}',
  case
    when mod(round((pending_goal_request->>'goal_weight')::numeric * 2)::int, 2) = 0
      then to_jsonb((round((pending_goal_request->>'goal_weight')::numeric * 2)::int / 2))
    else to_jsonb(round((round((pending_goal_request->>'goal_weight')::numeric * 2)::int) * 0.5, 1))
  end
)
where pending_goal_request is not null
  and jsonb_typeof(pending_goal_request->'goal_weight') = 'number';
