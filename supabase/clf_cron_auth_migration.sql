/*
  CLF cron auth hardening
  Scheduled jobs now prove who they are with a shared secret header.
  The secret itself lives in Supabase Vault (name: clf_cron_secret) and in the
  clf-automations Edge Function env (CLF_CRON_SECRET). It is never stored in this repo.
  Re-running this file is safe: cron.schedule replaces jobs with the same name.
*/

create or replace function public.clf_cron_invoke(p_action text)
returns bigint
language plpgsql
security definer
set search_path = public, vault, extensions
as $$
declare
  v_secret text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'clf_cron_secret' limit 1;
  if v_secret is null or length(v_secret) < 32 then
    raise exception 'clf_cron_secret missing from vault';
  end if;
  return net.http_post(
    url := 'https://rvktkrodnkfktvpbleib.supabase.co/functions/v1/clf-automations',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clf-cron-secret', v_secret),
    body := jsonb_build_object('action', p_action, 'source', 'pg_cron'),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke all on function public.clf_cron_invoke(text) from public, anon, authenticated;

select cron.schedule('clf-sunday-checkin-nudge', '0 16 * * 0', $$select public.clf_cron_invoke('sunday_checkin_nudge');$$);
select cron.schedule('clf-monday-coach-digest', '0 14 * * 1', $$select public.clf_cron_invoke('monday_coach_digest');$$);
select cron.schedule('clf-daily-lifecycle-drip', '0 17 * * *', $$select public.clf_cron_invoke('daily_lifecycle_check');$$);
