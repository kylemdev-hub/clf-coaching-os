/* ==========================================================================
   Clash Lab Fitness (CLF Protocol): Roster Control, Avatars & Self-Serve Explorer Auth
   Project: rvktkrodnkfktvpbleib
   Safe to run multiple times (100% idempotent)
   ========================================================================== */

create extension if not exists pgcrypto;

/* 1. Client Columns: Profile Avatar, Account Tier ('coaching' vs 'explorer'), and Ban State */
alter table public.clients
  add column if not exists avatar_url text,
  add column if not exists account_tier text not null default 'coaching',
  add column if not exists banned boolean not null default false,
  add column if not exists banned_reason text,
  add column if not exists signup_goal text;

/* Backfill any existing rows cleanly */
update public.clients
set account_tier = 'coaching'
where account_tier is null or trim(account_tier) = '';

/* 2. Banned Emails Blocklist (blocks re-signup from banned emails) */
create table if not exists public.banned_emails (
  email text primary key,
  coach_id uuid,
  reason text not null default 'Banned by coach',
  created_at timestamptz not null default now()
);

alter table public.banned_emails enable row level security;

drop policy if exists "coach_manage_banned_emails" on public.banned_emails;
create policy "coach_manage_banned_emails" on public.banned_emails
  for all to authenticated
  using (
    exists (select 1 from public.clients c where c.coach_id = auth.uid())
    or lower(coalesce(auth.jwt() ->> 'email', '')) in ('kyle@clashlabfitness.com', 'clashlabfitness@gmail.com')
  )
  with check (true);

/* 3. Public Avatars Storage Bucket + RLS Policies */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = true,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects
  for select to public
  using (bucket_id = 'avatars');

drop policy if exists "avatars_auth_write" on storage.objects;
create policy "avatars_auth_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or lower(coalesce(auth.jwt() ->> 'email', '')) in ('kyle@clashlabfitness.com', 'clashlabfitness@gmail.com')
    )
  );

drop policy if exists "avatars_auth_update" on storage.objects;
create policy "avatars_auth_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or lower(coalesce(auth.jwt() ->> 'email', '')) in ('kyle@clashlabfitness.com', 'clashlabfitness@gmail.com')
    )
  );

drop policy if exists "avatars_auth_delete" on storage.objects;
create policy "avatars_auth_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or lower(coalesce(auth.jwt() ->> 'email', '')) in ('kyle@clashlabfitness.com', 'clashlabfitness@gmail.com')
    )
  );

/* 4. Self-Serve Signup & Profile Auto-Link RPC (Explorer Funnel + Existing Client Link) */
drop function if exists public.ensure_client_account(text, text, text);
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
    'cut'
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

  /* Resolve Coach Kyle's user ID so Explorer signups appear in coach.html */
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

  v_split := case
    when v_goal = 'bjj' then 'Joint-Safe Sample A / B'
    when v_goal = 'recomp' then 'Upper / Lower Sample'
    else 'Full Body Sample'
  end;

  /* active = false keeps Explorer accounts out of coaching cron nudges until promoted */
  insert into public.clients (
    coach_id, auth_user_id, slug, full_name, email,
    active, account_tier, billing_status, signup_goal, avatar_url,
    plan_type, phase, split, start_date, weeks,
    targets, program_notes
  )
  values (
    v_coach_id, v_uid, v_slug, v_name, v_email,
    false, 'explorer', 'explorer', v_goal, nullif(trim(coalesce(p_avatar_url, '')), ''),
    '8_week', 'Explorer Preview', v_split, current_date, 8,
    jsonb_build_object('weight', 180, 'calories', 2300, 'protein', 180, 'water', 100, 'steps', 9500, 'sleep', 7.5),
    'Free CLF Protocol app signup (Goal: ' || v_goal || '). Ready to convert to 1-on-1 coaching.'
  )
  returning * into v_client;

  /* Seed 3 sample exercises so Explorer users can test logging, rest timer, and e1RM curves */
  begin
    insert into public.program_exercises (
      client_id, day_name, day_order, exercise_order, name, sets, target_reps, rep_label, rest_sec, is_bodyweight, cue
    )
    values
      (v_client.id, split_part(v_split, ' / ', 1), 1, 1, 'Incline DB Bench Press', 3, 10, '8-10', 90, false, 'Set bench to 15 to 30 degrees, tuck elbows 45 degrees, and control a 2-second lowering.'),
      (v_client.id, split_part(v_split, ' / ', 1), 1, 2, 'Chest-Supported DB Row', 3, 10, '10-12', 90, false, 'Drive elbows toward your hips and pause 1 count at peak contraction.'),
      (v_client.id, split_part(v_split, ' / ', 1), 1, 3, 'DB Goblet Squat', 3, 12, '10-12', 90, false, 'Brace 360 degrees before descending; keep heels planted and torso tall.');
  exception when others then null;
  end;

  /* Seed a warm Coach Kyle welcome note + chat opener */
  begin
    insert into public.coach_notes (client_id, coach_id, message, pinned)
    values (
      v_client.id,
      v_coach_id,
      'Welcome to CLF Protocol Explorer! Test the set logger and rest timer below, log a quick daily check-in, and message me in Chat anytime if you want a custom 8-week split and macro plan built around your schedule.',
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
      'Hey ' || split_part(v_name, ' ', 1) || '! Welcome inside CLF Protocol. Take the workout logger, daily check-in, and progress tracker for a spin. Reply right here anytime with your goals or equipment if you have questions about 1-on-1 coaching!'
    );
  exception when others then null;
  end;

  /* Add Explorer user into the marketing funnel (expo_leads + newsletter_subscribers) */
  begin
    insert into public.expo_leads (first_name, email, goal, source, recommended_split)
    values (split_part(v_name, ' ', 1), v_email, case when v_goal in ('cut','recomp','bulk') then v_goal else 'recomp' end, 'app_signup:' || v_goal, v_split)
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

/* 5. Safe Client Profile / Avatar Update RPC */
drop function if exists public.update_my_profile(text, text);
create or replace function public.update_my_profile(
  p_full_name text default null,
  p_avatar_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_client public.clients%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  update public.clients
  set full_name = coalesce(nullif(trim(coalesce(p_full_name, '')), ''), full_name),
      avatar_url = case
        when p_avatar_url = '__CLEAR__' then null
        when p_avatar_url is not null and trim(p_avatar_url) <> '' then trim(p_avatar_url)
        else avatar_url
      end
  where auth_user_id = v_uid
  returning * into v_client;

  if v_client.id is null then
    raise exception 'Profile not found';
  end if;

  return to_jsonb(v_client);
end;
$$;

grant execute on function public.update_my_profile(text, text) to authenticated;

/* 6. Coach Roster Governance RPC: Archive, Restore, Promote, Ban & Hard Delete */
drop function if exists public.coach_manage_client(uuid, text, text);
create or replace function public.coach_manage_client(
  p_client_id uuid,
  p_action text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_caller_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_target public.clients%rowtype;
  v_act text := lower(trim(coalesce(p_action, '')));
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select *
  into v_target
  from public.clients c
  where c.id = p_client_id
    and (
      c.coach_id = v_uid
      or v_caller_email in ('kyle@clashlabfitness.com', 'clashlabfitness@gmail.com')
    );

  if v_target.id is null then
    raise exception 'Client not found or unauthorized';
  end if;

  if v_act = 'archive' then
    update public.clients
    set active = false,
        billing_status = 'archived'
    where id = p_client_id
    returning * into v_target;
    return jsonb_build_object('ok', true, 'action', 'archive', 'client', to_jsonb(v_target));

  elsif v_act = 'restore' then
    update public.clients
    set active = (coalesce(account_tier, 'coaching') <> 'explorer'),
        banned = false,
        banned_reason = null,
        billing_status = case when coalesce(account_tier, 'coaching') = 'explorer' then 'explorer' else 'active' end
    where id = p_client_id
    returning * into v_target;

    if v_target.email is not null then
      delete from public.banned_emails where lower(trim(email)) = lower(trim(v_target.email));
    end if;

    if v_target.auth_user_id is not null and v_target.auth_user_id <> v_uid then
      begin
        update auth.users set banned_until = null where id = v_target.auth_user_id;
      exception when others then null;
      end;
    end if;
    return jsonb_build_object('ok', true, 'action', 'restore', 'client', to_jsonb(v_target));

  elsif v_act = 'promote' then
    update public.clients
    set active = true,
        banned = false,
        banned_reason = null,
        account_tier = 'coaching',
        billing_status = 'active',
        phase = case when phase = 'Explorer Preview' then 'Phase 1' else phase end,
        start_date = coalesce(start_date, current_date)
    where id = p_client_id
    returning * into v_target;
    return jsonb_build_object('ok', true, 'action', 'promote', 'client', to_jsonb(v_target));

  elsif v_act = 'ban' then
    update public.clients
    set active = false,
        banned = true,
        banned_reason = coalesce(nullif(trim(coalesce(p_reason, '')), ''), 'Suspended by coach'),
        billing_status = 'banned'
    where id = p_client_id
    returning * into v_target;

    if v_target.email is not null and trim(v_target.email) <> '' then
      insert into public.banned_emails (email, coach_id, reason)
      values (lower(trim(v_target.email)), v_uid, coalesce(nullif(trim(coalesce(p_reason, '')), ''), 'Suspended by coach'))
      on conflict (email) do update set reason = excluded.reason;
    end if;

    if v_target.auth_user_id is not null and v_target.auth_user_id <> v_uid then
      begin
        update auth.users set banned_until = '2099-12-31 00:00:00+00'::timestamptz where id = v_target.auth_user_id;
        delete from auth.sessions where user_id = v_target.auth_user_id;
      exception when others then null;
      end;
    end if;
    return jsonb_build_object('ok', true, 'action', 'ban', 'client', to_jsonb(v_target));

  elsif v_act = 'delete' then
    begin
      update public.intake_submissions set onboarded_client_id = null where onboarded_client_id = p_client_id;
    exception when others then null;
    end;
    begin
      update public.client_testimonials set client_id = null where client_id = p_client_id;
    exception when others then null;
    end;

    delete from public.supplement_logs where client_id = p_client_id;
    delete from public.client_supplements where client_id = p_client_id;
    delete from public.workout_sets where client_id = p_client_id;
    delete from public.program_exercises where client_id = p_client_id;
    delete from public.checkins where client_id = p_client_id;
    delete from public.measurements where client_id = p_client_id;
    delete from public.coach_notes where client_id = p_client_id;
    delete from public.messages where client_id = p_client_id;
    delete from public.progress_photos where client_id = p_client_id;
    delete from public.clients where id = p_client_id;

    /* Also remove their auth.users login (never touches the coach's own auth user) */
    if v_target.auth_user_id is not null and v_target.auth_user_id <> v_uid then
      begin
        delete from auth.users where id = v_target.auth_user_id;
      exception when others then null;
      end;
    end if;

    return jsonb_build_object('ok', true, 'action', 'delete', 'deleted_id', p_client_id);
  else
    raise exception 'Unsupported action: %', p_action;
  end if;
end;
$$;

grant execute on function public.coach_manage_client(uuid, text, text) to authenticated;

/* 7. Harden client self-service delete_my_account so intake/child FKs never block deletion */
drop function if exists public.delete_my_account();
create or replace function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_cid uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  /* Safety guard: never allow delete_my_account to delete a coach who owns clients */
  if exists (select 1 from public.clients where coach_id = v_uid) then
    raise exception 'Coach accounts cannot be deleted via client self-delete.';
  end if;

  for v_cid in select id from public.clients where auth_user_id = v_uid loop
    begin
      update public.intake_submissions set onboarded_client_id = null where onboarded_client_id = v_cid;
    exception when others then null;
    end;
    begin
      update public.client_testimonials set client_id = null where client_id = v_cid;
    exception when others then null;
    end;

    delete from public.supplement_logs where client_id = v_cid;
    delete from public.client_supplements where client_id = v_cid;
    delete from public.workout_sets where client_id = v_cid;
    delete from public.program_exercises where client_id = v_cid;
    delete from public.checkins where client_id = v_cid;
    delete from public.measurements where client_id = v_cid;
    delete from public.coach_notes where client_id = v_cid;
    delete from public.messages where client_id = v_cid;
    delete from public.progress_photos where client_id = v_cid;
    delete from public.clients where id = v_cid;
  end loop;

  delete from auth.users where id = v_uid;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.delete_my_account() to authenticated;

/* 8. Ensure non-banned Explorer & Coaching clients can always read their linked profile */
drop policy if exists "clf_client_or_coach_select" on public.clients;
create policy "clf_client_or_coach_select" on public.clients
  for select to authenticated
  using (
    coach_id = auth.uid()
    or (auth_user_id = auth.uid() and not coalesce(banned, false))
  );
