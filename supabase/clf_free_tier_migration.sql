/* ==========================================================================
   CLF Free Tier (DIY Workout & Weight Logger + Automatic CRM / Mailing List)
   Updates ensure_client_account() so free self-serve signups:
   - Start with a clean blank canvas (0 pre-programmed starter exercises)
   - Get Workout A / Workout B / Workout C tabs to log any movement freely
   - Auto-enroll in coach.html Leads (clients.account_tier = 'explorer'),
     automated email nurture (expo_leads), and newsletter (subscribe_newsletter)
   - Never touch existing coached clients (account_tier = 'coaching')
   ========================================================================== */

create or replace function public.ensure_client_account(
  p_full_name text default '',
  p_goal text default 'cut',
  p_avatar_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_meta jsonb := '{}'::jsonb;
  v_name text;
  v_goal text;
  v_coach_id uuid;
  v_slug text;
  v_split text;
  v_client public.clients%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select lower(trim(u.email)), coalesce(u.raw_user_meta_data, '{}'::jsonb)
  into v_email, v_meta
  from auth.users u
  where u.id = v_uid;

  if v_email is null or v_email = '' then
    raise exception 'Email missing on account';
  end if;

  /* Enforce ban list */
  if exists (select 1 from public.banned_emails b where lower(trim(b.email)) = v_email) then
    raise exception 'This account has been suspended.';
  end if;

  v_name := coalesce(
    nullif(trim(coalesce(p_full_name, '')), ''),
    nullif(trim(coalesce(v_meta ->> 'full_name', '')), ''),
    initcap(replace(split_part(v_email, '@', 1), '.', ' '))
  );
  v_goal := coalesce(
    nullif(trim(coalesce(p_goal, '')), ''),
    nullif(trim(coalesce(v_meta ->> 'goal', '')), ''),
    'recomp'
  );

  /* Check if coach already created a profile (or user already has one) */
  select *
  into v_client
  from public.clients c
  where c.auth_user_id = v_uid
     or (c.email is not null and lower(trim(c.email)) = v_email)
  order by (c.auth_user_id = v_uid) desc, c.active desc, c.created_at asc
  limit 1;

  if v_client.id is not null then
    if coalesce(v_client.banned, false) then
      raise exception 'This account has been suspended.';
    end if;

    update public.clients
    set auth_user_id = v_uid,
        avatar_url = coalesce(nullif(trim(coalesce(p_avatar_url, '')), ''), avatar_url),
        full_name = case
          when coalesce(trim(full_name), '') = '' then v_name
          else full_name
        end
    where id = v_client.id
    returning * into v_client;

    return to_jsonb(v_client);
  end if;

  /* Resolve Coach Kyle's user ID so CLF Free signups appear in coach.html Leads */
  select c.coach_id
  into v_coach_id
  from public.clients c
  where c.coach_id is not null
  order by c.created_at asc
  limit 1;

  if v_coach_id is null then
    select u.id
    into v_coach_id
    from auth.users u
    where lower(trim(u.email)) in ('kyle@clashlabfitness.com', 'clashlabfitness@gmail.com')
    order by u.created_at asc
    limit 1;
  end if;

  if v_coach_id is null then
    raise exception 'Coach workspace is not initialized yet.';
  end if;

  v_slug := regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug = '' then v_slug := 'member'; end if;
  v_slug := v_slug || '-' || substr(replace(v_uid::text, '-', ''), 1, 6);

  v_split := 'Workout A / Workout B / Workout C';

  /* active = false keeps CLF Free accounts out of paid coaching cron nudges until promoted */
  insert into public.clients (
    coach_id, auth_user_id, slug, full_name, email,
    active, account_tier, billing_status, signup_goal, avatar_url,
    plan_type, phase, split, start_date, weeks,
    targets, program_notes
  )
  values (
    v_coach_id, v_uid, v_slug, v_name, v_email,
    false, 'explorer', 'explorer', v_goal, nullif(trim(coalesce(p_avatar_url, '')), ''),
    '8_week', 'CLF Free', v_split, current_date, 8,
    jsonb_build_object('weight', 180, 'calories', 2300, 'protein', 180, 'water', 100, 'steps', 9500, 'sleep', 7.5),
    'CLF Free DIY logger signup (Goal: ' || v_goal || '). Blank canvas; ready to convert to 1-on-1 coaching.'
  )
  returning * into v_client;

  /* Blank canvas: intentionally seed ZERO program_exercises so free users add their own movements */

  /* Seed a warm Coach Kyle welcome note + chat opener (CLF Free includes 2 intro messages) */
  begin
    insert into public.coach_notes (client_id, coach_id, message, pinned)
    values (
      v_client.id,
      v_coach_id,
      'Welcome to CLF Free! Tap + Add Exercise below to log your own workouts, track morning weight, and celebrate PRs. Whenever you want a custom 8-week split, 87+ form demos, auto-targets, and weekly check-ins with me, message me in Chat.',
      true
    );
  exception when others then null;
  end;

  begin
    insert into public.messages (client_id, coach_id, sender_role, body)
    values (
      v_client.id,
      v_coach_id,
      'coach',
      'Hey ' || split_part(v_name, ' ', 1) || '! Welcome to CLF Free. Log your own lifts, rest times, and daily weight right inside the app. Your free account includes 2 direct intro messages here if you want to ask about 1-on-1 coaching, custom programming, or macros!'
    );
  exception when others then null;
  end;

  /* Automatically capture every free signup into CRM + email nurture + newsletter */
  begin
    insert into public.expo_leads (first_name, email, goal, source, recommended_split)
    values (split_part(v_name, ' ', 1), v_email, case when v_goal in ('cut','recomp','bulk') then v_goal else 'recomp' end, 'app_signup:' || v_goal, 'CLF Free Logger')
    on conflict (email) do nothing;
  exception when others then null;
  end;

  begin
    perform public.subscribe_newsletter(v_email, split_part(v_name, ' ', 1), 'app_signup_' || v_goal);
  exception when others then null;
  end;

  return to_jsonb(v_client);
end;
$$;

grant execute on function public.ensure_client_account(text, text, text) to authenticated;
