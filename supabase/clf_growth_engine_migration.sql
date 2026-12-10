-- ==========================================================================
-- CLF Growth Engine migration (idempotent, safe to re-run)
--   1. Lead nurture tracking for Explorer accounts + newsletter subscribers
--   2. Marketing unsubscribe flags across every marketing list
--   3. January Head Start cohort settings (public read via vault_settings)
--   4. Client win prompt tracking + testimonial approval timestamps
-- ==========================================================================

-- 1 + 2. Explorer (clients) nurture + opt-out
alter table public.clients add column if not exists nurture_step int not null default 0;
alter table public.clients add column if not exists nurture_last_sent_at timestamptz;
alter table public.clients add column if not exists marketing_opt_out boolean not null default false;

-- Newsletter nurture
alter table public.newsletter_subscribers add column if not exists nurture_step int not null default 0;
alter table public.newsletter_subscribers add column if not exists nurture_last_sent_at timestamptz;

-- Expo calculator lead opt-out
alter table public.expo_leads add column if not exists unsubscribed boolean not null default false;

-- 3. Founding cohort settings (coach editable in coach.html > Vault Studio)
alter table public.vault_settings add column if not exists cohort_enabled boolean not null default true;
alter table public.vault_settings add column if not exists cohort_label text default 'January Head Start';
alter table public.vault_settings add column if not exists cohort_blurb text default 'Start in December and hit January 1 with your program, macros and habits already running. Small group, coached 1-on-1 by Kyle.';
alter table public.vault_settings add column if not exists cohort_deadline date default '2026-12-31';
alter table public.vault_settings add column if not exists cohort_spots_total int;
alter table public.vault_settings add column if not exists cohort_spots_left int;

insert into public.vault_settings (id) values (1) on conflict (id) do nothing;

-- 4. Client win prompts + testimonial approval
alter table public.client_testimonials add column if not exists approved_at timestamptz;

create index if not exists idx_clients_nurture on public.clients (account_tier, nurture_step);
create index if not exists idx_newsletter_nurture on public.newsletter_subscribers (status, nurture_step);
