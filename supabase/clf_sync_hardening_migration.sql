-- ============================================================================
-- CLASH LAB FITNESS · ANDROID & CROSS-PLATFORM CHECK-IN SYNC HARDENING
-- Safe, idempotent migration for Supabase SQL Editor (Project: rvktkrodnkfktvpbleib)
-- ============================================================================

-- 1. Expand checkins_source_check to allow Android Health Connect and supported wearables
alter table public.checkins
  drop constraint if exists checkins_source_check;

alter table public.checkins
  add constraint checkins_source_check
  check (
    source = any (
      array[
        'manual'::text,
        'apple_health'::text,
        'health_connect'::text,
        'google_fit'::text,
        'garmin'::text,
        'whoop'::text,
        'oura'::text,
        'fitbit'::text,
        'samsung_health'::text,
        'wearable'::text,
        'mixed'::text
      ]
    )
  );

-- 2. Ensure extended wearable telemetry columns exist on public.checkins and public.clients
alter table public.checkins
  add column if not exists active_kcal integer,
  add column if not exists resting_hr integer,
  add column if not exists hrv_ms numeric,
  add column if not exists wearable_synced_at timestamptz;

alter table public.clients
  add column if not exists last_wearable_source text,
  add column if not exists last_wearable_sync_at timestamptz;

-- 3. Secure RPC allowing signed-in clients to update only their own wearable sync metadata
create or replace function public.record_client_wearable_sync(
  p_source text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_src text := lower(trim(coalesce(p_source, 'wearable')));
begin
  if v_uid is null then
    return;
  end if;

  if v_src not in (
    'apple_health', 'health_connect', 'google_fit',
    'garmin', 'whoop', 'oura', 'fitbit', 'samsung_health', 'wearable', 'mixed'
  ) then
    v_src := 'wearable';
  end if;

  update public.clients
  set last_wearable_source = v_src,
      last_wearable_sync_at = now(),
      updated_at = now()
  where auth_user_id = v_uid;
end;
$$;

grant execute on function public.record_client_wearable_sync(text) to authenticated;

-- 4. Align client_supplements and supplement_logs RLS with auth_user_id (is_client_self)
--    so OAuth / Apple Hide-My-Email accounts sync reliably alongside email match
drop policy if exists client_supplements_access on public.client_supplements;
create policy client_supplements_access
  on public.client_supplements
  for all
  using (
    is_coach_of(client_id)
    or is_client_self(client_id)
    or exists (
      select 1 from public.clients c
      where c.id = client_supplements.client_id
        and (
          c.coach_id = auth.uid()
          or lower(coalesce(c.email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  )
  with check (
    is_coach_of(client_id)
    or is_client_self(client_id)
    or exists (
      select 1 from public.clients c
      where c.id = client_supplements.client_id
        and (
          c.coach_id = auth.uid()
          or lower(coalesce(c.email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  );

drop policy if exists supplement_logs_access on public.supplement_logs;
create policy supplement_logs_access
  on public.supplement_logs
  for all
  using (
    is_coach_of(client_id)
    or is_client_self(client_id)
    or exists (
      select 1 from public.clients c
      where c.id = supplement_logs.client_id
        and (
          c.coach_id = auth.uid()
          or lower(coalesce(c.email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  )
  with check (
    is_coach_of(client_id)
    or is_client_self(client_id)
    or exists (
      select 1 from public.clients c
      where c.id = supplement_logs.client_id
        and (
          c.coach_id = auth.uid()
          or lower(coalesce(c.email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  );
