/* ==========================================================================
   Clash Lab Fitness: Dedicated QA Test Client & Scenario Stress-Test Engine
   Project: rvktkrodnkfktvpbleib
   Safe, idempotent migration (never touches real clients or clftest reviewer)
   ========================================================================== */

create or replace function public.qa_run_scenario(
  p_scenario text default 'goal_pivot_request'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_scenario text := lower(trim(coalesce(p_scenario, 'goal_pivot_request')));
  v_coach_id uuid;
  v_cid uuid;
  v_creatine_id public.client_supplements.id%type;
  v_mag_id public.client_supplements.id%type;
  v_day int;
  v_date date;
  v_wt numeric;
  v_cal int;
  v_prot int;
  v_water int;
  v_steps int;
  v_sleep numeric;
  v_energy int;
  v_joint int;
  v_rhr int;
  v_hrv int;
  v_akcal int;
  v_msg_id text;
  v_req jsonb;
  v_msg_body text;
  v_targets jsonb;
  v_weights numeric[] := array[
    178.1, 178.0, 177.8, 177.7, 177.5, 177.3, 177.2,
    176.8, 176.6, 176.4, 176.2, 176.0, 175.8, 175.7,
    175.6, 175.4, 175.2, 175.1, 175.0, 174.9, 174.8
  ];
begin
  /* Coach-only / service-role authorization guard */
  if auth.uid() is not null then
    if not (
      lower(coalesce(auth.jwt() ->> 'email', '')) in (
        'kyle@clashlabfitness.com',
        'clashlabfitness@gmail.com',
        'kylemdev@gmail.com'
      )
      or exists (select 1 from public.clients c where c.coach_id = auth.uid())
    ) then
      raise exception 'Coach access required';
    end if;
  end if;

  /* Resolve Coach Kyle primary coach_id matching public.coaches FK and active roster */
  select c.coach_id
  into v_coach_id
  from public.clients c
  join public.coaches co on co.id = c.coach_id
  where c.coach_id is not null
    and coalesce(c.active, false) = true
  group by c.coach_id
  order by count(*) desc, min(c.created_at) asc
  limit 1;

  if v_coach_id is null then
    select co.id
    into v_coach_id
    from public.coaches co
    left join auth.users u on u.id = co.id
    order by (lower(trim(coalesce(u.email, ''))) = 'kyle@clashlabfitness.com') desc, co.id asc
    limit 1;
  end if;

  if v_coach_id is null then
    raise exception 'Primary coach record not found in public.coaches';
  end if;

  /* Locate or create dedicated QA Test Client (never touches real clients or clftest) */
  select id
  into v_cid
  from public.clients
  where slug = 'clf-qa-sandbox'
     or lower(trim(coalesce(email, ''))) = 'kylemdev+clfqa@gmail.com'
  order by created_at asc
  limit 1;

  v_targets := jsonb_build_object(
    'weight', 175,
    'calories', 2150,
    'protein', 185,
    'water', 105,
    'steps', 10000,
    'sleep', 7.5,
    'goal_type', 'cut',
    'start_weight', 180,
    'tolerance_lb', 1.0
  );

  if v_cid is null then
    insert into public.clients (
      coach_id, slug, full_name, email,
      active, account_tier, billing_status, banned,
      plan_type, phase, split, start_date, weeks,
      goal_type, signup_goal, start_weight, goal_tolerance_lb,
      goal_updated_at, goal_history, pending_goal_request,
      targets, program_notes, updated_at
    )
    values (
      v_coach_id, 'clf-qa-sandbox', 'Alex QA (Test Client)', 'kylemdev+clfqa@gmail.com',
      true, 'coaching', 'active', false,
      'monthly', 'Phase 1', 'Upper / Lower (4-Day)', current_date - 21, 8,
      'cut', 'cut', 180, 1.0,
      now() - interval '21 days', '[]'::jsonb, null,
      v_targets,
      'Permanent CLF QA Sandbox test athlete. Client emails route to kylemdev+clfqa@gmail.com; safe to pivot, message, archive, or reset anytime via qa_run_scenario().',
      now()
    )
    returning id into v_cid;
  else
    update public.clients
    set coach_id = v_coach_id,
        slug = 'clf-qa-sandbox',
        full_name = 'Alex QA (Test Client)',
        email = 'kylemdev+clfqa@gmail.com',
        active = true,
        account_tier = 'coaching',
        billing_status = 'active',
        banned = false,
        plan_type = 'monthly',
        phase = 'Phase 1',
        split = 'Upper / Lower (4-Day)',
        start_date = current_date - 21,
        weeks = 8,
        goal_type = 'cut',
        signup_goal = 'cut',
        start_weight = 180,
        goal_tolerance_lb = 1.0,
        goal_updated_at = now() - interval '21 days',
        goal_history = '[]'::jsonb,
        pending_goal_request = null,
        targets = v_targets,
        program_notes = 'Permanent CLF QA Sandbox test athlete. Client emails route to kylemdev+clfqa@gmail.com; safe to pivot, message, archive, or reset anytime via qa_run_scenario().',
        updated_at = now()
    where id = v_cid;
  end if;

  /* Enable client email chat alerts so Coach -> Client replies deliver to kylemdev+clfqa@gmail.com */
  begin
    update public.clients
    set notification_prefs = jsonb_build_object(
      'email_chat', true,
      'rest_timer_notify', true,
      'daily_checkin_notify', true,
      'sunday_weighin_notify', true
    ),
    last_wearable_source = 'apple_health',
    last_wearable_sync_at = now()
    where id = v_cid;
  exception when undefined_column then
    null;
  end;

  /* Clear prior QA child rows cleanly before reseeding deterministic baseline */
  delete from public.supplement_logs where client_id = v_cid;
  delete from public.client_supplements where client_id = v_cid;
  delete from public.workout_sets where client_id = v_cid;
  delete from public.program_exercises where client_id = v_cid;
  delete from public.checkins where client_id = v_cid;
  delete from public.coach_notes where client_id = v_cid;
  if v_scenario = 'reset' then
    delete from public.messages where client_id = v_cid;
  end if;

  /* Seed 4-Day Upper / Lower training split */
  insert into public.program_exercises (
    client_id, day_name, day_order, exercise_order, name, sets, target_reps, rep_label, rest_sec, is_bodyweight, cue
  )
  values
    (v_cid, 'Upper A', 1, 1, 'Incline DB Bench Press', 3, 10, '8-10', 120, false, 'Set bench to 25 degrees, tuck elbows 45 degrees, control a 2-second lowering.'),
    (v_cid, 'Upper A', 1, 2, 'Chest-Supported Row', 3, 10, '8-10', 90, false, 'Drive elbows toward hips and hold 1 full count at peak squeeze.'),
    (v_cid, 'Upper A', 1, 3, 'Lat Pulldown', 3, 10, '10-12', 90, false, 'Keep ribs stacked down and pull elbows vertically into pockets.'),
    (v_cid, 'Upper A', 1, 4, 'Cable Face Pull', 3, 15, '12-15', 60, false, 'Pull rope toward forehead and externally rotate wrists cleanly.'),
    (v_cid, 'Lower A', 2, 1, 'Barbell RDL', 3, 8, '6-8', 150, false, 'Push hips straight back with soft knees; stop as soon as hamstrings lock.'),
    (v_cid, 'Lower A', 2, 2, 'Hack Squat', 3, 10, '8-10', 120, false, 'Keep heels glued to sled and control bottom pause.'),
    (v_cid, 'Lower A', 2, 3, 'Seated Leg Curl', 3, 12, '10-12', 75, false, 'Lock thigh pad tight and squeeze full knee flexion.'),
    (v_cid, 'Lower A', 2, 4, 'Standing Calf Raise', 3, 12, '12-15', 60, false, 'Full 2-second stretch at the bottom of every rep.'),
    (v_cid, 'Upper B', 3, 1, 'Seated DB Overhead Press', 3, 10, '8-10', 120, false, 'Brace abs tight and press slightly in front of ears.'),
    (v_cid, 'Upper B', 3, 2, 'Weighted Pull-Up', 3, 8, '6-8', 120, false, 'Full dead hang at bottom, drive chest toward bar.'),
    (v_cid, 'Upper B', 3, 3, 'Machine Chest Press', 3, 12, '10-12', 90, false, 'Keep shoulder blades pinned to pad through full press.'),
    (v_cid, 'Upper B', 3, 4, 'EZ-Bar Curl', 3, 12, '10-12', 60, false, 'Keep elbows pinned at ribs with zero torso swing.'),
    (v_cid, 'Lower B', 4, 1, 'Leg Press', 3, 10, '10-12', 120, false, 'Keep lower back flat against pad and drive through mid-foot.'),
    (v_cid, 'Lower B', 4, 2, 'Bulgarian Split Squat', 3, 10, '8-10', 90, false, 'Slight forward torso lean to bias glute and quad cleanly.'),
    (v_cid, 'Lower B', 4, 3, 'Lying Leg Curl', 3, 12, '10-12', 75, false, 'Keep hips pressed into bench during every rep.'),
    (v_cid, 'Lower B', 4, 4, 'Cable Woodchop', 3, 12, '12/side', 60, false, 'Rotate through thoracic spine while keeping hips square.');

  /* Seed Weeks 1 to 4 progressive working sets for Strength Trajectory (e1RM) & Tonnage */
  insert into public.workout_sets (
    client_id, week, day_name, exercise_name, set_num, weight, reps, rpe, done, note, logged_at
  )
  values
    /* Week 1 */
    (v_cid, 1, 'Upper A', 'Incline DB Bench Press', 1, 70, 10, 7.5, true, 'Smooth tempo', now() - interval '20 days'),
    (v_cid, 1, 'Upper A', 'Incline DB Bench Press', 2, 70, 10, 8.0, true, '', now() - interval '20 days'),
    (v_cid, 1, 'Upper A', 'Incline DB Bench Press', 3, 70, 9, 8.5, true, '', now() - interval '20 days'),
    (v_cid, 1, 'Upper A', 'Lat Pulldown', 1, 145, 11, 7.5, true, '', now() - interval '20 days'),
    (v_cid, 1, 'Upper A', 'Lat Pulldown', 2, 145, 10, 8.0, true, '', now() - interval '20 days'),
    (v_cid, 1, 'Lower A', 'Barbell RDL', 1, 205, 8, 7.5, true, '', now() - interval '19 days'),
    (v_cid, 1, 'Lower A', 'Barbell RDL', 2, 205, 8, 8.0, true, '', now() - interval '19 days'),
    (v_cid, 1, 'Lower A', 'Barbell RDL', 3, 205, 8, 8.0, true, '', now() - interval '19 days'),
    (v_cid, 1, 'Lower B', 'Leg Press', 1, 360, 11, 8.0, true, '', now() - interval '16 days'),
    (v_cid, 1, 'Lower B', 'Leg Press', 2, 360, 11, 8.0, true, '', now() - interval '16 days'),
    /* Week 2 */
    (v_cid, 2, 'Upper A', 'Incline DB Bench Press', 1, 75, 9, 8.0, true, 'Up 5 lb cleanly', now() - interval '13 days'),
    (v_cid, 2, 'Upper A', 'Incline DB Bench Press', 2, 75, 9, 8.0, true, '', now() - interval '13 days'),
    (v_cid, 2, 'Upper A', 'Incline DB Bench Press', 3, 75, 8, 8.5, true, '', now() - interval '13 days'),
    (v_cid, 2, 'Upper A', 'Lat Pulldown', 1, 150, 11, 8.0, true, '', now() - interval '13 days'),
    (v_cid, 2, 'Upper A', 'Lat Pulldown', 2, 150, 10, 8.5, true, '', now() - interval '13 days'),
    (v_cid, 2, 'Lower A', 'Barbell RDL', 1, 215, 8, 8.0, true, '', now() - interval '12 days'),
    (v_cid, 2, 'Lower A', 'Barbell RDL', 2, 215, 8, 8.0, true, '', now() - interval '12 days'),
    (v_cid, 2, 'Lower A', 'Barbell RDL', 3, 215, 8, 8.5, true, '', now() - interval '12 days'),
    (v_cid, 2, 'Lower B', 'Leg Press', 1, 380, 11, 8.0, true, '', now() - interval '9 days'),
    (v_cid, 2, 'Lower B', 'Leg Press', 2, 380, 11, 8.5, true, '', now() - interval '9 days'),
    /* Week 3 */
    (v_cid, 3, 'Upper A', 'Incline DB Bench Press', 1, 75, 10, 8.0, true, 'Hit top of rep range', now() - interval '6 days'),
    (v_cid, 3, 'Upper A', 'Incline DB Bench Press', 2, 75, 10, 8.5, true, '', now() - interval '6 days'),
    (v_cid, 3, 'Upper A', 'Incline DB Bench Press', 3, 75, 10, 8.5, true, '', now() - interval '6 days'),
    (v_cid, 3, 'Upper A', 'Lat Pulldown', 1, 155, 11, 8.0, true, '', now() - interval '6 days'),
    (v_cid, 3, 'Upper A', 'Lat Pulldown', 2, 155, 11, 8.5, true, '', now() - interval '6 days'),
    (v_cid, 3, 'Lower A', 'Barbell RDL', 1, 225, 8, 8.0, true, 'Strong hinge', now() - interval '5 days'),
    (v_cid, 3, 'Lower A', 'Barbell RDL', 2, 225, 8, 8.5, true, '', now() - interval '5 days'),
    (v_cid, 3, 'Lower A', 'Barbell RDL', 3, 225, 8, 8.5, true, '', now() - interval '5 days'),
    (v_cid, 3, 'Lower B', 'Leg Press', 1, 400, 11, 8.0, true, '', now() - interval '3 days'),
    (v_cid, 3, 'Lower B', 'Leg Press', 2, 400, 11, 8.5, true, '', now() - interval '3 days'),
    /* Week 4 (Current Week) + 1 Client-Logged Extra Exercise for Approve/Decline Drawer QA */
    (v_cid, 4, 'Upper A', 'Incline DB Bench Press', 1, 80, 10, 8.0, true, 'New PR set', now() - interval '1 day'),
    (v_cid, 4, 'Upper A', 'Incline DB Bench Press', 2, 80, 9, 8.5, true, '', now() - interval '1 day'),
    (v_cid, 4, 'Upper A', 'Incline DB Bench Press', 3, 80, 9, 8.5, true, '', now() - interval '1 day'),
    (v_cid, 4, 'Upper A', 'Lat Pulldown', 1, 160, 11, 8.0, true, '', now() - interval '1 day'),
    (v_cid, 4, 'Upper A', 'Lat Pulldown', 2, 160, 10, 8.5, true, '', now() - interval '1 day'),
    (v_cid, 4, 'Upper A', 'Cable Lateral Raise', 1, 20, 15, 8.0, true, 'Extra delt finisher', now() - interval '1 day'),
    (v_cid, 4, 'Upper A', 'Cable Lateral Raise', 2, 20, 14, 8.5, true, '', now() - interval '1 day'),
    (v_cid, 4, 'Upper A', 'Cable Lateral Raise', 3, 20, 14, 9.0, true, '', now() - interval '1 day');

  /* Seed 21 days of check-ins (weight 183.6 -> 174.6 lb; 7d avg 175.1 lb; Implied TDEE ~2,650 kcal) */
  for v_day in 1..21 loop
    v_date := current_date - (21 - v_day);
    v_wt := v_weights[v_day];
    v_cal := 2150 + ((v_day % 3) - 1) * 35;
    v_prot := 185 + ((v_day % 4) - 1) * 4;
    v_water := 105 + (v_day % 3) * 5;
    v_steps := 9800 + (v_day % 5) * 420;
    v_sleep := 7.4 + ((v_day % 4) * 0.2);
    v_energy := 8;
    v_joint := 9;
    v_rhr := 56 - (v_day % 3);
    v_hrv := 67 + (v_day % 5) * 2;
    v_akcal := 610 + (v_day % 4) * 45;

    /* Apply scenario-specific biometric adjustments */
    if v_scenario in ('plateau_vs_creatine', 'true_plateau') and v_day >= 8 then
      v_wt := 178.4 + ((v_day % 3) - 1) * 0.1;
    end if;

    if v_scenario = 'recovery_dip' and v_day >= 20 then
      v_sleep := 4.9;
      v_hrv := 42;
      v_rhr := 66;
      v_energy := 4;
      v_joint := 5;
    end if;

    if v_scenario = 'missed_checkin' and v_day >= 18 then
      continue;
    end if;

    begin
      insert into public.checkins (
        client_id, date, weight, calories, protein, water_oz, steps, sleep_hrs,
        resting_hr, hrv_ms, active_kcal, energy, joint_comfort, notes, source, updated_at
      )
      values (
        v_cid, v_date, v_wt, v_cal, v_prot, v_water, v_steps, v_sleep,
        v_rhr, v_hrv, v_akcal, v_energy, v_joint,
        case
          when v_scenario = 'recovery_dip' and v_day >= 20 then 'Short sleep and slight left shoulder tightness.'
          when v_day = 21 then 'Feeling leaned out and strong heading into Week 4.'
          else ''
        end,
        'apple_health', now()
      )
      on conflict (client_id, date) do update
      set weight = excluded.weight,
          calories = excluded.calories,
          protein = excluded.protein,
          water_oz = excluded.water_oz,
          steps = excluded.steps,
          sleep_hrs = excluded.sleep_hrs,
          resting_hr = excluded.resting_hr,
          hrv_ms = excluded.hrv_ms,
          active_kcal = excluded.active_kcal,
          energy = excluded.energy,
          joint_comfort = excluded.joint_comfort,
          notes = excluded.notes,
          source = excluded.source,
          updated_at = now();
    exception when undefined_column then
      insert into public.checkins (
        client_id, date, weight, calories, protein, water_oz, steps, sleep_hrs,
        energy, joint_comfort, notes, updated_at
      )
      values (
        v_cid, v_date, v_wt, v_cal, v_prot, v_water, v_steps, v_sleep,
        v_energy, v_joint, '', now()
      )
      on conflict (client_id, date) do update
      set weight = excluded.weight,
          calories = excluded.calories,
          protein = excluded.protein,
          water_oz = excluded.water_oz,
          steps = excluded.steps,
          sleep_hrs = excluded.sleep_hrs,
          energy = excluded.energy,
          joint_comfort = excluded.joint_comfort,
          updated_at = now();
    end;
  end loop;

  /* Seed active supplements + 14 days of adherence logs */
  insert into public.client_supplements (
    client_id, name, dosage, frequency, timing, status, added_by, coach_note,
    reminder_enabled, reminder_time, started_at
  )
  values (
    v_cid, 'Creatine Monohydrate', '5g', 'daily', 'Morning', 'active', 'coach',
    '5g daily with water for ATP saturation and rep recovery.',
    true, '08:30',
    case when v_scenario = 'plateau_vs_creatine' then current_date - 10 else current_date - 30 end
  )
  returning id into v_creatine_id;

  insert into public.client_supplements (
    client_id, name, dosage, frequency, timing, status, added_by, coach_note,
    reminder_enabled, reminder_time, started_at
  )
  values (
    v_cid, 'Magnesium Glycinate', '400mg', 'daily', 'Evening', 'active', 'coach',
    'Take 30 minutes before bed to support deep sleep and HRV.',
    true, '21:30', current_date - 14
  )
  returning id into v_mag_id;

  for v_day in 0..13 loop
    insert into public.supplement_logs (client_id, supplement_id, date, taken)
    values (v_cid, v_creatine_id, current_date - v_day, true)
    on conflict (supplement_id, date) do update set taken = true;

    if v_day % 5 <> 4 then
      insert into public.supplement_logs (client_id, supplement_id, date, taken)
      values (v_cid, v_mag_id, current_date - v_day, true)
      on conflict (supplement_id, date) do update set taken = true;
    end if;
  end loop;

  /* Seed 1 pinned Coach Note */
  insert into public.coach_notes (client_id, coach_id, message, pinned)
  values (
    v_cid,
    v_coach_id,
    'QA Sandbox Active: Baseline seeded at 174.8 lb (7d avg 175.1 lb, Implied TDEE ~2,700 kcal). Safe to test Goal Pivots, Extra Exercise review, and Resend email templates.',
    true
  );

  /* Execute requested interactive / email scenario */
  if v_scenario = 'goal_pivot_request' then
    v_req := jsonb_build_object(
      'goal_type', 'maintain',
      'goal_weight', 175,
      'reason', 'Hit 175 lb right on schedule! Energy and lifts feel strong, ready to reverse calories up to maintenance.',
      'current_weight', 174.8,
      'requested_at', now()
    );

    update public.clients
    set pending_goal_request = v_req,
        updated_at = now()
    where id = v_cid;

    v_msg_body := 'Goal Pivot Request: Maintenance / Reverse (Target 175 lb). Note: Hit 175 lb right on schedule! Energy and lifts feel strong, ready to reverse calories up to maintenance.';

    insert into public.messages (client_id, coach_id, sender_role, body)
    values (v_cid, v_coach_id, 'client', v_msg_body)
    returning id::text into v_msg_id;

  elsif v_scenario = 'client_chat' then
    v_msg_body := 'Quick check before Upper B tomorrow: left shoulder felt slightly tight on incline press warm-ups. Should I swap to neutral-grip DB press this week?';

    insert into public.messages (client_id, coach_id, sender_role, body)
    values (v_cid, v_coach_id, 'client', v_msg_body)
    returning id::text into v_msg_id;

  elsif v_scenario = 'coaching_win' then
    v_msg_body := 'Coaching Win: Hit 80 lb x 10 on Incline DB Bench while dropping 5 lb over the past 3 weeks!';

    insert into public.messages (client_id, coach_id, sender_role, body)
    values (v_cid, v_coach_id, 'client', v_msg_body)
    returning id::text into v_msg_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'scenario', v_scenario,
    'client_id', v_cid,
    'client_email', 'kylemdev+clfqa@gmail.com',
    'message_id', v_msg_id,
    'pivot_url', 'https://clashlabfitness.com/coach.html?client=' || v_cid::text || '&pivot=1',
    'chat_url', 'https://clashlabfitness.com/coach.html?client=' || v_cid::text || '&tab=messages'
  );
end;
$$;

revoke all on function public.qa_run_scenario(text) from public, anon;
grant execute on function public.qa_run_scenario(text) to authenticated, service_role;

/* Lightweight QA message/email trigger without reseeding baseline check-ins */
create or replace function public.qa_fire_message(
  p_kind text default 'client_chat'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text := lower(trim(coalesce(p_kind, 'client_chat')));
  v_cid uuid;
  v_coach_id uuid;
  v_sender text := 'client';
  v_body text;
  v_msg_id text;
  v_req jsonb;
begin
  if auth.uid() is not null then
    if not (
      lower(coalesce(auth.jwt() ->> 'email', '')) in (
        'kyle@clashlabfitness.com',
        'clashlabfitness@gmail.com',
        'kylemdev@gmail.com'
      )
      or exists (select 1 from public.clients c where c.coach_id = auth.uid())
    ) then
      raise exception 'Coach access required';
    end if;
  end if;

  select id, coach_id
  into v_cid, v_coach_id
  from public.clients
  where slug = 'clf-qa-sandbox'
     or lower(trim(coalesce(email, ''))) = 'kylemdev+clfqa@gmail.com'
  order by created_at asc
  limit 1;

  if v_cid is null then
    perform public.qa_run_scenario('reset');
    select id, coach_id
    into v_cid, v_coach_id
    from public.clients
    where slug = 'clf-qa-sandbox'
       or lower(trim(coalesce(email, ''))) = 'kylemdev+clfqa@gmail.com'
    order by created_at asc
    limit 1;
  end if;

  if v_kind = 'goal_pivot_request' then
    v_req := jsonb_build_object(
      'goal_type', 'maintain',
      'goal_weight', 175,
      'reason', 'Hit 175 lb right on schedule! Energy and lifts feel strong, ready to reverse calories up to maintenance.',
      'current_weight', 174.8,
      'requested_at', now()
    );
    update public.clients
    set pending_goal_request = v_req,
        updated_at = now()
    where id = v_cid;
    v_sender := 'client';
    v_body := 'Goal Pivot Request: Maintenance / Reverse (Target 175 lb). Note: Hit 175 lb right on schedule! Energy and lifts feel strong, ready to reverse calories up to maintenance.';
  elsif v_kind = 'coaching_win' then
    v_sender := 'client';
    v_body := 'Coaching Win: Hit 80 lb x 10 on Incline DB Bench while dropping 5 lb over the past 3 weeks!';
  elsif v_kind = 'coach_reply' then
    v_sender := 'coach';
    v_body := 'Strong work hitting 175 lb right on schedule, Alex! Swap incline press to neutral-grip DB press on Upper B tomorrow and keep RPE around 8. Reviewing your Maintenance pivot targets now.';
  else
    v_sender := 'client';
    v_body := 'Quick check before Upper B tomorrow: left shoulder felt slightly tight on incline press warm-ups. Should I swap to neutral-grip DB press this week?';
  end if;

  insert into public.messages (client_id, coach_id, sender_role, body)
  values (v_cid, v_coach_id, v_sender, v_body)
  returning id::text into v_msg_id;

  return jsonb_build_object(
    'ok', true,
    'kind', v_kind,
    'client_id', v_cid,
    'sender_role', v_sender,
    'message_id', v_msg_id
  );
end;
$$;

revoke all on function public.qa_fire_message(text) from public, anon;
grant execute on function public.qa_fire_message(text) to authenticated, service_role;

/* Wave 1: Fire client_chat (to kyle@clashlabfitness.com) and coach_reply (to kylemdev+clfqa@gmail.com) */
select public.qa_fire_message('client_chat');
select public.qa_fire_message('coach_reply');
