# Clash Lab Fitness: Master Operations & System Playbook

**Living Reference Manual · Version 2.8 (Updated Nov 30, 2026)**  
**Owner:** Coach Kyle de Vroede (`kyle@clashlabfitness.com` · `support@clashlabfitness.com`)

> [!IMPORTANT]
> This is a **living playbook**. Every time we add or update a feature across your website, Coach Dashboard, Client App, or Supabase backend, this document will be updated so you always have one single source of truth for how your entire business runs.

---

## 1. High-Level System Map

Clash Lab Fitness runs on four connected layers with zero monthly SaaS bloat:

| Layer | Where It Lives | What It Powers |
| :--- | :--- | :--- |
| **Public Website & Lead Capture** | GitHub Pages (`kylemdev-hub/clf-coaching-os` at `https://clashlabfitness.com`) | [clf-ui.css](file:///home/antigravity/clf-coaching-os/clf-ui.css) (TestFlight-grade `touch-action: pan-y` iOS viewport, safe-area & horizontal-lock rules), [clf-system.css](file:///home/antigravity/clf-coaching-os/clf-system.css) (shared precision visual system, v2 tactile dark surfaces, `.appstore-pill` badge & mobile scaling across all 12 pages), iOS Safari Smart App Banners (`app-id=6840378009`), [index.html](file:///home/antigravity/clf-coaching-os/index.html) & [about.html](file:///home/antigravity/clf-coaching-os/about.html) (with Goal-Unlock Dispatch sheet/modal), [links.html](file:///home/antigravity/clf-coaching-os/links.html) (Bio Hub with flagship App Store card), [expo.html](file:///home/antigravity/clf-coaching-os/expo.html), [giveaway.html](file:///home/antigravity/clf-coaching-os/giveaway.html), [apply.html](file:///home/antigravity/clf-coaching-os/apply.html), [contact.html](file:///home/antigravity/clf-coaching-os/contact.html), [privacy.html](file:///home/antigravity/clf-coaching-os/privacy.html), [support.html](file:///home/antigravity/clf-coaching-os/support.html), [delete-account.html](file:///home/antigravity/clf-coaching-os/delete-account.html) |
| **Coach & Client Web Portals** | `clashlabfitness.com/coach.html` & `clashlabfitness.com/client.html` | [coach.html](file:///home/antigravity/clf-coaching-os/coach.html) (Coach Console v2 with coach/client circular avatars, single/bulk Delete, Ban, Archive & `App Signups` Explorer promotion) and [client.html](file:///home/antigravity/clf-coaching-os/client.html) (Client App v2 with self-serve `Create Account`, `256x256` mobile-hardened profile avatars, Guided Explorer Tour, partial-set progress hairlines, `Back to Today` jump & tap-to-retry sync status) |
| **Native Mobile Apps** | Private repo `kylemdev-hub/clf-protocol-native` + Codemagic CI/CD (`com.clashlabfitness.clfprotocol`) | **Apple App Store LIVE (`v1.0.0`)** at `https://apps.apple.com/us/app/clf-protocol/id6840378009` (`Apple ID: 6840378009`, Ready for Distribution across 174 countries/regions excluding China mainland); **Google Play Store** (Internal/Closed Testing to Production release track + local push notifications) |
| **Database, Auth, Cron & Automations** | Supabase (`rvktkrodnkfktvpbleib`) + Resend (`clashlabfitness.com`) + Stripe | PostgreSQL tables with Row-Level Security, public `avatars` & private `progress-photos` buckets, idempotent [clf_account_and_roster_migration.sql](file:///home/antigravity/clf-coaching-os/supabase/clf_account_and_roster_migration.sql) (`ensure_client_account`, `update_my_profile`, `coach_manage_client`, `delete_my_account`), `pg_cron` schedules, Resend `General` Segment sync, and [index.ts](file:///home/antigravity/clf-coaching-os/supabase/functions/clf-automations/index.ts) (`clf-automations`) |

> [!NOTE]
> **Two-Stylesheet Architecture:** [clf-ui.css](file:///home/antigravity/clf-coaching-os/clf-ui.css) holds base safe-area, `16px` input auto-zoom protection, and `touch-action: pan-y` rules, while [clf-system.css](file:///home/antigravity/clf-coaching-os/clf-system.css) loads immediately after each page's inline `<style>` to enforce the authoritative post-inline `pan-y` / `overflow-x: clip` lockdown (Section 15), tactile v2 dark surfaces, typography, and mobile scaling across all 12 pages.

```mermaid
flowchart LR
  Visitor["Website / QR Scan"] --> Expo["expo.html (60s Macro Audit)"]
  Visitor --> Apply["apply.html (3-Step Intake + PAR-Q+ + Waiver)"]
  Expo -->|"Pre-fills stats"| Apply
  Apply -->|"All No on PAR-Q+"| Stripe["Stripe Checkout (\$100 or \$50/mo)"]
  Apply -->|"INSERT Webhook"| EdgeFn["Edge Fn: clf-automations"]
  Stripe -->|"Stripe Webhook"| EdgeFn
  EdgeFn -->|"Resend Emails"| Inbox["Kyle Alert + Client Auto-Reply"]
  Apply --> Coach["coach.html (Coach Dashboard)"]
  Coach -->|"1-Click Approve & Onboard"| Client["client.html & Mobile App"]
```

---

## 2. Lead Capture & New Client Onboarding Protocol

### Path A: Trade Shows, Festivals & Social Traffic ([expo.html](file:///home/antigravity/clf-coaching-os/expo.html))
1. **60-Second Custom Macro & Split Audit (`clashlabfitness.com/expo.html`)**:
   * Visitors enter first name, email, sex, age, height, current weight, goal weight, goal (Cut / Recomp / Bulk), activity level, and training days per week.
   * Instantly calculates calories, protein, carbs, fats, daily water (`oz`), `5g` creatine baseline, and a recommended training split.
   * Saves the lead via `submit_expo_lead` into `public.expo_leads` (and subscribes them to **The CLF Dispatch** if checked), then triggers `clf-automations` (`expo_macro_audit`) to email them a branded blueprint.
   * Clicking **Apply for 1-on-1 Coaching** passes their stats via URL parameters (`?first_name=...&email=...&weight=...`) into [apply.html](file:///home/antigravity/clf-coaching-os/apply.html) so they do not have to type their numbers twice.
2. **Booth Kiosk Mode (`clashlabfitness.com/expo.html?kiosk=1`)**:
   * Designed for an iPad or tablet at your festival/trade show booth. Hides website navigation clutter and shows a **Reset for Next Visitor** button after each calculation.
   * Click the **Booth QR** button in the header anytime to download a `300 DPI` (`5x7 in`) printable tabletop QR tent sign.
3. **Interactive Goal-Unlock Dispatch Modal & iOS Sheet ([index.html](file:///home/antigravity/clf-coaching-os/index.html) & [about.html](file:///home/antigravity/clf-coaching-os/about.html))**:
   * Triggers only for engaged visitors (`40%` page scroll, `15 seconds` active dwell, or desktop exit-intent; never on cold page load), suppressed for 14 days on dismiss and permanently once subscribed (`clf_dispatch_subscribed = '1'`).
   * Visitors pick 1 of 4 training tracks (`3-Day Busy Lifter`, `Joint-Safe / BJJ`, `Fat Loss + Protein`, or `Hypertrophy + Recomp`), subscribe via `subscribe_newsletter` (`p_source: dispatch_popup_<goal>`), sync into Resend's `General` Contacts segment, and unlock a 1-tap pre-filled jump straight into [expo.html](file:///home/antigravity/clf-coaching-os/expo.html).

### Path B: Direct Onboarding Application ([apply.html](file:///home/antigravity/clf-coaching-os/apply.html))
Every coaching client completes 3 steps on `clashlabfitness.com/apply.html`:
1. **Step 1 (Plan, Stats, Equipment, Nutrition & Current Supplements)**:
   * Selects **8-Week Intensive (\$100 one-time)** or **Ongoing Membership (\$50/mo)** (automatically displays `LAB25` promo pricing during Black Friday through Cyber Monday).
   * Captures body stats, training days/week, exact gym/home equipment, injury history, eating habits, and **Current Supplements** (multi-select pills + custom write-in).
2. **Step 2 (7-Question PAR-Q+ Health Screening)**:
   * Evaluates all 7 official Physical Activity Readiness questions plus digital signature.
3. **Step 3 (Digital Liability Waiver & Submission)**:
   * Saves the signed packet into `public.intake_submissions` via `submit_client_intake`.
   * **Automatic PAR-Q+ Safety & Payment Gate**:
     * **All 7 Answers "No" (Cleared):** Immediately reveals the Stripe Checkout button with the client's email pre-filled (and `LAB25` pre-applied during Black Friday).
     * **Any Answer "Yes" (Medical Clearance Needed):** Hides the Stripe payment button so the applicant is not charged prematurely, and instructs them to reply with a physician clearance note.
4. **Instant Email Alerts + Your 3-Step Coach Action**:
   * As soon as `intake_submissions` receives the new row, the `on_intake_submission_created` webhook triggers `clf-automations`:
     * **You get an instant email** at `kyle@clashlabfitness.com` with their full stats, equipment, plan, and PAR-Q+ status (even if they have not paid on Stripe yet).
     * **The applicant automatically gets a branded CLF email** asking them to hit **Reply** with their **3-Day Food Log** (or physician clearance note + food log if PAR-Q+ flagged).
   * When they complete Stripe Checkout, the **Stripe Webhook** automatically marks their intake row `Stripe Paid` inside [coach.html](file:///home/antigravity/clf-coaching-os/coach.html) and emails you a payment confirmation.

### Path C: Self-Serve Free App Account & Guided Explorer Tour ([client.html](file:///home/antigravity/clf-coaching-os/client.html))
1. **Self-Serve `Create Account` (`clashlabfitness.com/client.html?signup=1`)**:
   * Anyone visiting the website, Bio Hub, or mobile app can switch to **Create Account** on [client.html](file:///home/antigravity/clf-coaching-os/client.html) before becoming a paying client, upload an optional **Profile Photo** (auto-cropped to `256x256` JPEG), enter their name/email/password, and select their primary goal (`Drop Body Fat`, `Build Lean Muscle`, `Strength & PRs`, or `Joint-Safe / BJJ`).
   * On first sign-in, `ensure_client_account` (`SECURITY DEFINER`) checks `banned_emails`, auto-links any existing coach-created client row if you already added their email, or provisions a free **Explorer** profile (`account_tier = 'explorer'`, `active = false`) seeded with 3 sample Upper/Lower exercises, a pinned Coach Kyle welcome note, and a welcome Coach Chat message, while logging them into `expo_leads` + `newsletter_subscribers` (`source: app_signup`).
   * Because Explorer rows use `active = false`, they never pollute your **Active Clients** KPIs or trigger Sunday check-in / Monday digest cron emails, yet appear cleanly inside the dedicated **App Signups** tab of [coach.html](file:///home/antigravity/clf-coaching-os/coach.html).
2. **4-Step Guided Explorer Tour & 1-Click Promotion**:
   * Inside [client.html](file:///home/antigravity/clf-coaching-os/client.html), Explorer accounts see a collapsible **Explorer Tour** checklist (*1. Log a sample set & trigger Smart Rest · 2. Try a 30s Check-in · 3. Preview 8-week e1RM curve · 4. Message Coach Kyle in Chat*) paired with pre-filled **Apply for 1-on-1 Coaching** (`apply.html`) and **Free 60s Macro Audit** (`expo.html`) CTAs (automatically switching to direct Coach Chat on native iOS/Android builds).
   * When an Explorer applies on `apply.html` (or when you click **Promote** in `coach.html`), their existing account upgrades in place (`active = true`, `account_tier = 'coaching'`, `Phase 1`) while keeping their login, profile photo, and chat history intact.

> [!TIP]
> **Your Step-by-Step Onboarding Checklist in `coach.html`:**
> 1. Open **Intake** in [coach.html](file:///home/antigravity/clf-coaching-os/coach.html) and verify the `Stripe Paid` badge (and doctor's note if PAR-Q+ flagged).
> 2. Once they reply with their 3-Day Food Log, click **+ Approve & Onboard**. This automatically creates their `clients` profile (or promotes their existing free Explorer account if they signed up earlier!), copies over their goal weight, equipment, injuries, and current supplements, generates a starter split matching their training days, and opens **Program Builder**.
> 3. Dial in their Week 1 exercises, macro targets (`Nutrition & Health` tab), and any recommended supplements (`Supplements` tab).
> 4. Click **Send App Invite** (sends a branded Resend welcome email in 1 click, with `mailto:` fallback) so they log into `client.html` or the mobile app.
> 5. Attach or share the **8-Slide New Client Welcome & Quick-Start Guide PDF** (`Clash Lab Fitness: New Client Welcome & Quick-Start Guide.pdf` in Google Drive / [clf_client_welcome_deck.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/clf_client_welcome_deck.html)) so they know every tab, supplement streak reminder, and Day-1 checklist step in 2 minutes flat.

---

## 3. Coach Dashboard Guide ([coach.html](file:///home/antigravity/clf-coaching-os/coach.html))

Log in at `clashlabfitness.com/coach.html` with your coach account (`kyle@clashlabfitness.com`).

### Top-Level Sections
* **Overview KPIs, Roster Filter Tabs & Bulk Governance:**
  * **Header Action Bar:** `Open client app` ghost link next to **Refresh** (triggers zero-layout-jump dark shimmer skeletons across KPIs and roster rows) and **+ Add client**.
  * **4-Card Hero KPI Row:** `Active clients`, `Checked in today`, `Sets logged this week`, and **Check-in rate · 7 days** (fairly calculated against days elapsed since each client's `start_date` so new clients are never penalized), rendered in geometric sans tabular numerals (`#F0F2F5` off-white).
  * **3 Roster Filter Views + Multi-Select Bulk Cleanup (`Select`):**
    * **Active:** Your paying 1-on-1 coaching roster with profile avatars (`avatar_url` or initials fallback), human-readable check-in dates (`Today`, `Yesterday`, `Nov 28`), `3px` teal week progress bars, compact unlinked-email dot, and hover chevron.
    * **App Signups:** Free self-serve Explorer accounts exploring `CLF Protocol`, with goal tags and a 1-click **Promote** button.
    * **Archived / Banned:** Former or suspended accounts hidden from KPIs and email nudges, with 1-click **Restore**.
    * **Single & Bulk Delete / Ban / Archive (`coach_manage_client` RPC):** Click **Select** on the Roster header (or open any client profile) to **Archive**, **Ban** (revokes active `auth.sessions`, sets `banned_until`, and adds their email to `public.banned_emails` so they cannot re-register), or **Delete** (permanently wipes all child data + `clients` row + their `auth.users` login so you never have to log into test accounts individually).
* **Intake Queue:** Live badge count of pending applications from [apply.html](file:///home/antigravity/clf-coaching-os/apply.html), `Referred by:` attribution badges (`\$25` credit eligible), full questionnaire & signature viewer, 1-click Resend follow-up buttons (**Request 3-Day Food Log** / **Request Clearance**), and **+ Approve & Onboard**.
* **Automations & Booth Leads:**
  * **Manual Run Triggers & Bio Hub Link:** Fire `Sunday Check-In Nudge`, `Monday Coach Digest`, or `Daily Lifecycle Drip` on demand anytime, or copy your native Link-in-Bio URL (`clashlabfitness.com/links.html`).
  * **Client Referral Engine (`\$25` Credit Loop):** Displays every active client's personal invite link (`expo.html?ref=...&ref_name=...`) with live counts of referred Macro Audits and referred Intake Applications.
  * **Booth & QR Calculator Leads:** Every lead from [expo.html](file:///home/antigravity/clf-coaching-os/expo.html) with their calculated calories, protein, split, source (`bio_links`, `ref:Name`, `expo_qr`, `app_signup`), drip stage, and a **1-Click Follow-Up Email** button.
  * **Verified Client Wins:** Quotes submitted by clients from inside [client.html](file:///home/antigravity/clf-coaching-os/client.html) with a **1-Click Copy (`Quote + Verified Client`)** button for website/social graphics.
  * **Outbound Automation Audit Log:** Timestamped history of automated emails sent by `clf-automations`.

### Inside Any Selected Client Profile (7 Tabs)
| Tab | What You Can Do Here |
| :--- | :--- |
| **1. Overview** | View weekly adherence snapshot, Bodyweight Trend & Strength Trajectory charts (with **Overlay Supplements** toggle), pin a **Weekly Coaching Note** to the top of the client's Train tab (with optional checkbox to **also email the note via Resend**), **Send App Invite**, **Edit profile** (including uploading/removing their `256x256` profile photo), **Promote** / **Archive** / **Ban** / **Delete**, or click **Start Next Phase** to roll them into a new 8-week block. |
| **2. Program Builder** | Build or edit their split days, exercises, sets, rep ranges, RIR/RPE cues, and rest times; save or load reusable **Program Templates**; customize or override any **Exercise Demo Video URL**; and review **Client-Logged Extra Exercises** (`+N extra`) with a 1-click **Promote to Split** button. |
| **3. Training Log** | Inspect every logged working set across all 8 weeks, filter by lift or session date, and verify PRs and volume progression. |
| **4. Nutrition & Health** | Set custom daily **Calories, Protein, Carbs, Fats, Water (`oz`), and Steps** targets; review daily check-in logs; and copy the client's personal **Apple Health Shortcut Sync** endpoint/token. |
| **5. Supplements** | Recommend supplements in 1 click using presets (`Creatine Monohydrate · 5g`, `Electrolytes`, `Whey Protein`, `Omega-3`, `Magnesium`, or custom) with dosage, timing, and a coaching note. View whether each item is `Pending Client Opt-In` or `Active`, plus 7-day & 30-day adherence percentages. |
| **6. Measurements & Photos** | Review logged tape measurements (`Waist, Chest, Arms, Thighs, Body Fat %`) and private `Front / Side / Back` progress photos stored in Supabase Storage. |
| **7. Messages** | Direct 1-on-1 chat thread synced live with the client's app. |

---

## 4. Client Portal & Mobile App Guide ([client.html](file:///home/antigravity/clf-coaching-os/client.html))

Clients and prospective members access `CLF Protocol` via the official **Apple App Store** iPhone & iPad app (`https://apps.apple.com/us/app/clf-protocol/id6840378009`, `Apple ID: 6840378009`), the **Google Play** Android app (`com.clashlabfitness.clfprotocol`), or directly on the web (`clashlabfitness.com/client.html`, which also serves an iOS Safari Smart App Banner `app-id=6840378009` to jump straight into the native iOS app). The auth screen offers 3 tabs: **Sign In** (Password), **Create Account** (free self-serve Explorer signup with `256x256` profile photo picker + goal selector), and **Magic Link**. Both Coach Kyle and clients can upload, change, or remove their circular **Profile Photo** anytime (`avatars` bucket + `update_my_profile` RPC + `createImageBitmap` / pure-JS Blob upload pipeline), rendered live inside Chat and the Coach Console sidebar.

### Client Tabs & Built-In Guardrails
1. **Train Tab**:
   * **Pinned Coach Note** at the very top whenever you post weekly feedback.
   * **Coach Supplement Recommendations Banner:** Clients tap **Accept & Set Reminder** (activating daily tracking + reminders) or **Skip for now**.
   * **Week 1 to 8 & Split Day Selector:** Includes a **Future-Week Guardrail** modal so clients do not accidentally log sets into Week 6 when they are currently in Week 2.
   * **Set Logger, Auto-Overload & Rest Timer:** Shows last session's numbers, suggests next-session progressive overload (`+2.5 to 5 lb` or `+1 rep`), fires a countdown rest timer on set completion, awards **PR Badges**, opens **Form Demo Videos & Cues**, and lets clients log **+ Extra Exercises** when they hit bonus movements.
2. **Check-in Tab**:
   * **Daily Habits & Biometrics:** Bodyweight, Protein, Calories, Carbs, Fats, Water, Steps, Sleep, and quick notes.
   * **1-Tap Supplement Stack Pills & Reminders:** Clients tap each active supplement once per day to build their **Consistency Streak** (critical for daily creatine saturation). Includes **+ Add My Own Supplement** and **Two-Layer Phone Reminders**:
     * *Layer 1 (Works on Every iPhone & Android Immediately):* Downloads/opens a recurring daily Calendar/Alarm reminder at their chosen time (e.g., `8:30 AM`).
     * *Layer 2 (Native Mobile App):* Schedules a daily local lock-screen push notification via `@capacitor/local-notifications`.
   * **Apple Health Sync:** Step-by-step iOS Shortcut setup so bodyweight, steps, and sleep sync in 1 tap.
3. **Progress Tab**:
   * **Strength Trajectory (`e1RM`) & Bodyweight Trend Charts** with the **Overlay Supplements** toggle (vertical start-date markers, `85%+` adherence shading, and a **Before vs. On-Stack Comparison Card** that explains why creatine can bump scale weight `1 to 2 lb` from intracellular muscle water while strength accelerates).
   * **Body Measurements & Private Progress Photos** (`Front / Side / Back` camera/gallery upload).
   * **Week 7 to 8 Phase Gate Rollover Card:** Automatically appears in Weeks 7 and 8 of an `8_week` plan so clients can roll seamlessly into Ongoing Coaching (`\$50/mo`) or renew another 8-Week block (`\$100`).
   * **1-Tap Client Referral Card (`Share via Text / DM`):** Gives each client a personal referral URL (`clashlabfitness.com/expo.html?ref=...&ref_name=...`) that persists for 30 days into [apply.html](file:///home/antigravity/clf-coaching-os/apply.html) so every referred friend who joins earns them a `\$25` coaching credit (automatically switches to App Store Guideline 3.1.1 neutral accountability copy inside native mobile builds).
   * **Share a Win (Verified Client Testimonial):** 1-tap form for clients to submit a win/quote directly to your Coach Dashboard.
4. **Chat & Account Tab**:
   * Direct 1-on-1 messaging with Coach Kyle, password update, sign out, and App Store / Google Play required self-service **Delete My Account** (`delete_my_account` RPC).

> [!NOTE]
> **App Store & Google Play Compliance Guardrail (Guideline 3.1.1):** Whenever [client.html](file:///home/antigravity/clf-coaching-os/client.html) runs inside the native Capacitor iOS/Android wrapper (`window.Capacitor.isNativePlatform()`), external checkout and affiliate links (Stripe Phase 2 checkout buttons and Ekkovision partner links) are automatically hidden and replaced with `"Message Coach Kyle in Chat"` so Apple and Google never flag the binary for external payment links.

### Reviewer Demo Account Cheat Sheet (App Store & Google Play)
* **Test Email (User Name):** `clftest@clashlabfitness.com` *(always enter the full `@clashlabfitness.com` email in App Store Connect, since the login input validates email format)*
* **Test Password:** *(stored in App Store Connect -> App Review Information)*
* **30-Second Recreate Recipe (if ever needed):**
  1. Open **Supabase -> Authentication -> Users -> Add user -> Create new user**, enter `clftest@clashlabfitness.com` + your App Review password with **Auto Confirm User ON**, and click **Create user**.
  2. Run the 1-click profile & workout seed SQL in [apple_test_login_setup.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/apple_test_login_setup.html) inside **Supabase SQL Editor** (`rvktkrodnkfktvpbleib`).

---

## 5. All Backend Automations (`clf-automations` + `pg_cron`)

All server-side automations run through one unified Supabase Edge Function ([index.ts](file:///home/antigravity/clf-coaching-os/supabase/functions/clf-automations/index.ts), deployed as slug `clf-automations` with `Verify JWT` turned OFF because it verifies Coach JWTs and Stripe HMAC signatures internally) plus [clf_automations_migration.sql](file:///home/antigravity/clf-coaching-os/supabase/clf_automations_migration.sql).

```mermaid
flowchart TD
  subgraph Realtime["Real-Time Event Triggers"]
    W1["DB Webhook: on_intake_submission_created (INSERT on intake_submissions)"] --> Fn["Edge Function: clf-automations"]
    W2["Stripe Webhook (checkout.session.completed, invoice.paid, payment_failed, subscription.deleted)"] --> Fn
    W3["Public Call from expo.html (action: expo_macro_audit)"] --> Fn
    W4["1-Click Coach Buttons in coach.html (action: coach_send_email)"] --> Fn
  end

  subgraph Scheduled["Automated pg_cron Schedules"]
    C1["Sunday 8 AM PST (0 16 * * 0): sunday_checkin_nudge"] --> Fn
    C2["Monday 6 AM PST (0 14 * * 1): monday_coach_digest"] --> Fn
    C3["Daily 9 AM PST (0 17 * * *): daily_lifecycle_check"] --> Fn
  end

  Fn --> Resend["Resend Email API (kyle@clashlabfitness.com)"]
  Fn --> Audit["public.automation_logs Table"]
```

### Summary of All 5 Automation Engines
1. **Instant Intake Alert + Branded Applicant Auto-Reply (`Route 2`)**:
   * Emails `kyle@clashlabfitness.com` the full intake summary immediately on `apply.html` submit, and emails the applicant asking them to reply with their **3-Day Food Log** (or physician clearance note if PAR-Q+ flagged).
2. **Stripe Payment & Subscription Auto-Sync (`Route 1`)**:
   * Listens for `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, and `customer.subscription.deleted`. Marks `intake_submissions.payment_status = 'paid'`, updates `clients.billing_status` (`active` / `past_due` / `canceled`), marks matching `expo_leads.converted = true`, and emails you a billing alert.
3. **Trade Show & QR Macro Audit Lead Engine + 3-Step Follow-Up Drip (`Route 3` & `Route 5C`)**:
   * Sends the instant Macro & Split Blueprint email with a pre-filled `apply.html` link (and displays a **Verified Client Results** proof strip right inside `expo.html`).
   * If `converted = false`, automatically sends **Drip #1 at ~48 hours** (14-day protein & `5g` creatine consistency tip), **Drip #2 at ~5 days** (coaching invitation), and **Drip #3 at ~10 days** (Verified Client `-25 lb in 3 months` case study), then stops cleanly.
4. **1-Click Branded Coach Emails (`Route 4`)**:
   * Lets you send `app_invite` (with direct Apple App Store `id6840378009` + Web/Android login links), `food_log`, `clearance`, `checkout_recovery` (**Send Stripe Link** on unpaid cleared applications), `checkin_reviewed` (pinned coach note), `phase_rollover`, and `expo_followup` directly from [coach.html](file:///home/antigravity/clf-coaching-os/coach.html) via Resend, automatically falling back to `mailto:` if Resend is ever unreachable.
5. **Weekly Client Nudge, Monday Coach Digest, 24h Stripe Recovery & Week 7 Phase Gate (`Routes 5A, 5B, 5C`)**:
   * **Sunday 8:00 AM PST:** Nudges any active client who has not logged a check-in in the past 5 days.
   * **Monday 6:00 AM PST:** Emails you a single roster digest with every active client's 7-day check-in adherence, latest weigh-in, supplement logs, and any `past_due` flags.
   * **Daily 9:00 AM PST:** Automatically sends a one-time **24-Hour Abandoned Stripe Checkout Recovery** email (`checkout_recovery_sent_at` + `automation_logs` deduplication) to any cleared applicant whose `payment_status != 'paid'`, plus checks for `8_week` clients entering **Week 7 (Days 42 to 55)** for Phase 2 rollover (`phase_gate_notified_at`).

### Required Supabase Secrets (`Edge Functions -> Secrets`)
* `RESEND_API_KEY`: Your **Full access** Resend key (`re_...`, not `Sending access`) for `clashlabfitness.com`, so `clf-automations` (`syncToResendGeneral`) can both send transactional emails (`POST /emails`) and upsert subscribers into Resend's `General` Contacts Segment (`POST /contacts`).
* `STRIPE_WEBHOOK_SECRET`: Signing secret (`whsec_...`) from `dashboard.stripe.com/webhooks` pointing to `https://rvktkrodnkfktvpbleib.supabase.co/functions/v1/clf-automations`.
* `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`: Automatically injected by Supabase.

---

## 6. The 15-Minute Sunday & Monday Coach Routine

Built so you can run a high-touch 1-on-1 coaching roster in **15 focused minutes per week** without stealing evening or weekend hours from your family.

### Sunday Evening (Optional 5-Minute Pre-Scan)
* **Automated Check-In Nudge Already Ran:** Every Sunday at `8:00 AM PST`, `clf-automations` automatically emails any active client who has not logged a check-in in the past 5 days, so you never have to chase check-ins by hand.
* **Quick Glance in [coach.html](file:///home/antigravity/clf-coaching-os/coach.html):** Check **Intake** for any weekend applications (`Stripe Paid` badge + 3-Day Food Log replies in `kyle@clashlabfitness.com`) and check **Messages** for any quick form or equipment swap questions before Monday lifts begin.

### Monday Morning (10 to 15 Minutes Roster Review)
1. **Read Your 6:00 AM PST Coach Digest Email (2 Minutes)**
   * Open your **Monday Coach Digest** email in `kyle@clashlabfitness.com`. In one single table, you see every active client's 7-day check-in count, latest weigh-in, supplement logs, and any `<70%` consistency or `Past Due` billing flags.
   * Flag only the clients who need adjustments first instead of clicking blindly through every tab.
2. **Pin Weekly Coaching Notes in `Overview` (5 Minutes)**
   * Open [coach.html](file:///home/antigravity/clf-coaching-os/coach.html) and select each active client.
   * In **Overview**, write a crisp 2-to-3 sentence **Weekly Coaching Note** (call out a PR or consistency streak, plus 1 clear focus cue for the week), check **Also email note to client**, and click **Save Note**. They get an instant branded Resend email and see your note pinned at the top of their `Train` tab.
3. **Smart Macro & Supplement Check in `Nutrition & Health` (3 Minutes)**
   * Only adjust daily calories (`+100 to 150 kcal` or `-100 to 150 kcal`) when a client's rolling **2-week average bodyweight** has genuinely stalled while adherence is `85%+`.
   * **Creatine Water Check:** Toggle **Overlay Supplements** on their Bodyweight chart before cutting calories. If they started `5g` daily creatine within the last 1 to 2 weeks, a `1 to 2 lb` scale bump paired with rising strength (`e1RM`) is intracellular muscle water, not fat gain. Hold macros steady.
4. **Program & Phase Rollover Check in `Program Builder` (3 Minutes)**
   * Check for any `(+N extra)` badge on the **Program Builder** tab. If a client logged a solid bonus movement consistently, click **Promote to Split** in 1 click.
   * For any `8_week` client in **Week 7 or 8**, verify `clf-automations` sent their Phase 2 Rollover email (or click **Send Phase 2 Rollover** / **Start Next Phase** in `Overview` once they renew).
5. **Booth Leads & Verified Wins Sweep (2 Minutes)**
   * Open **Automations & Booth Leads**: fire a 1-click personal follow-up to any high-intent [expo.html](file:///home/antigravity/clf-coaching-os/expo.html) calculator leads, and copy any new **Verified Client Wins** (`Quote + Verified Client`) for your weekly social carousel.

---

## 7. Official Partnerships, Promo Codes & Merch Assets

### Website Partnerships (`#partners` on [index.html](file:///home/antigravity/clf-coaching-os/index.html))
| Partner | Category | Referral URL | Promo Code |
| :--- | :--- | :--- | :--- |
| **Ekkovision** | Supplements & Apparel | `https://ekkovision.com/?ref=Clashlab` | `clashlab10` |
| **Goblin Gear** | Wraps, Sleeves & Belts | `https://goblingear.com/?sca_ref=10572039.rUE3jzrERv` | `clashlab` |
| **Cronometer** | Macro & Micro Tracker | Official Awin tracking link on `index.html` | Free signup link |
| **Nova Peptides** | Laboratory Research Only (`21+`) | `https://novapeptidesupply.com/?ref=Clashlab` | `clashlab` |

### Branded Print & Merch Production Kits
* **600-DPI Full-Bleed Canva Business Cards (`3.75 x 2.25 in` + All 7 Social Icons):** [clf_business_cards.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/clf_business_cards.html)
* **Branded Bills PVC Hat Patch + TravisMathew/Custom Performance Polo Kit:** [clf_merch_pack.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/clf_merch_pack.html)
* **Jiu-Jitsu Rashguard ("No-Gi Protocol" Short/Long Sleeve + IBJJF Ranked Cuffs + `300 DPI` Sublimation Panels):** [clf_bjj_rashguard_pack.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/clf_bjj_rashguard_pack.html)
* **LinkedIn Company & Founder Banners + Brand Marks:** [linkedin_launch_pack.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/linkedin_launch_pack.html)
* **24-Second `1080p` Client Promotional Video Suite (`9:16` Reel & `16:9` Website/LinkedIn + Homepage Tour Embed):** [clf_promo_video_pack.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/clf_promo_video_pack.html), saved in Google Drive and embedded inside `#features` on [index.html](file:///home/antigravity/clf-coaching-os/index.html)
* **Gmail Per-Address Rich Email Signature (`kyle@clashlabfitness.com` only):** [clf_email_signature_pack.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/clf_email_signature_pack.html)
* **8-Slide `16:9` New Client Welcome & Quick-Start Guide (`1920x1080` Slides + `1.24 MB` PDF in Google Drive):** [clf_client_welcome_deck.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/clf_client_welcome_deck.html) (walks new clients through Web + iOS/Android sign-in, all 4 `CLF Protocol` tabs, weekly coach cadence, and their 5-minute Day-1 checklist)
* **Apple App Store Live Listing (`Apple ID: 6840378009`) + `24-Bit RGB` Screenshot Suite:** `https://apps.apple.com/us/app/clf-protocol/id6840378009` · [apple_app_store_ready_pack.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/apple_app_store_ready_pack.html)
* **Google Play Store Internal-to-Production Release Kit:** [google_play_production_finish_pack.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/304752ab-53a7-4782-a4f5-adc13925aa73/google_play_production_finish_pack.html)

### Social Media Cross-Posting, Bio Hub & Email Signature SOP
* **Native Link-in-Bio Hub (`https://clashlabfitness.com/links.html`):** Replaces Linktree across Instagram, TikTok, YouTube, Threads, and X bios so 100% of social traffic stays on your own domain, highlights **Download CLF Protocol on the App Store** (`id6840378009`), routes top-of-funnel visitors into the **Free 60s Macro Audit** (`source: bio_links`), lets followers copy Ekkovision (`clashlab10`) and Goblin Gear (`clashlab`) codes in 1 tap, and captures Sunday **CLF Dispatch** subscribers inline.
* **1-Upload Multi-Platform Hub (`Metricool` Free Plan · `https://app.metricool.com/`):** Connects `@clashlabfitness` across **Instagram Professional, Clash Lab Fitness Facebook Page, Threads, TikTok, and YouTube Shorts** under 1 free brand (`50` scheduled posts/month). Open **Planning -> + Create new post**, highlight the channel icons at the top, upload once, and click **Publish now** or **Schedule**.
* **Native Meta Auto-Share (`https://accountscenter.instagram.com/connected_experiences/cross_posting/`):** Automatically mirrors Instagram Stories, Posts, and Reels directly to the **Clash Lab Fitness Facebook Page** and **Threads** whenever posting natively from your phone (leave the Facebook icon unchecked inside Metricool if native IG-to-FB auto-share is turned ON so Facebook does not post twice).
* **LinkedIn Company Page (`https://www.linkedin.com/company/144179412/`):** Metricool's Free tier excludes LinkedIn, so post or schedule your `16:9` widescreen videos and founder posts directly using LinkedIn's built-in **Clock (Schedule)** button inside the post composer.

### Evidence-Based Best Posting Times by Day of Week (2026 Multi-Study Benchmark)

Synthesized strictly from four empirical 2026 datasets with zero guesswork: **Buffer 2026 State of Social Media Engagement** (`52M+` posts across `200K+` accounts using median engagement rate `(Likes + Comments + Shares + Saves) / Followers`), **Metricool 2026 Social Media Study** (`39M` posts across `1M+` accounts, including `24.4M` IG and `2.3M` TikTok posts), **Sprout Social 2026 Index** (`~2B` engagements across `307K` profiles), and the **IDEQO 2026 Fitness Industry Heatmap**.

#### 1. Platform-by-Platform Daily Peak Windows (Viewer's Local Time)

| Day | Instagram (`9.6M` Buffer / `24.4M` Metricool) | TikTok (`7.1M` Buffer / `2.3M` Metricool) | Facebook (`14M`) | Threads (`2.5M`) & X (`8.7M`) | YouTube (`1.8M` Shorts & Long) | LinkedIn (`4.8M`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Monday** | **7:00 PM** (`6 to 8 PM` unwind) & **12 to 2 PM** (`5:30 AM` pre-lift niche surge) | **1:00 PM** (`#2` weekly slot in Buffer; alt `11 AM`, `6 PM`) | **9 AM to 12 PM** (alt `12 to 2 PM`) | **8 AM to 11 AM** | **6 PM to 9 PM** | **1 PM to 4 PM** |
| **Tuesday** | **7 to 8 PM** (`#1` Buffer/Metricool Tue) & **11 AM to 2 PM** (`98/100` fitness peak) | **6:00 AM** pre-lift (`#1` Buffer Tue) & **2 to 6 PM** (Sprout/Metricool) | **9 AM to 2 PM** | **9:00 AM** (`#1` weekly X slot in Buffer) | **6 PM to 9 PM** | **11 AM to 5 PM** |
| **Wednesday** *(#1 Overall)* | **12:00 PM** (`#2` weekly IG slot; `11 AM to 3 PM` fitness `98/100`) & **6:00 PM** (`#3` IG slot) | **1 to 6 PM** (Sprout) & **9 to 10 PM** (Buffer late scroll; alt `6 AM`) | **8 AM to 12 PM** (`#1` FB day) | **9 AM to 12 PM** (`#2` Threads `12 PM`; `#2/#3` X `9 to 10 AM`) | **6 PM to 9 PM** | **4:00 PM** (`#1` weekly LinkedIn slot) |
| **Thursday** *(#2 Overall)* | **9:00 AM** (**`#1` single IG slot all week**; `8 to 10 AM` fitness `95/100`) | **1:00 PM** (`#1` Buffer Thu & Sprout `1 to 5 PM`; alt `6 AM`, `10 PM`) | **9:00 AM** (**`#1` single FB slot all week**) | **9:00 AM** (**`#1` single Threads slot all week**) | **6 PM to 9 PM** (`#3` Shorts day) | **1 PM to 5 PM** |
| **Friday** | **9 to 11 AM** daytime fitness (or **9 to 10 PM** late scroll; low feed day) | **3 to 6 PM** (`6 PM` `#1` Fri in Buffer; alt `8 to 10 PM`) | **8 AM to 11 AM** (drops after `2 PM`) | **8 AM to 11 AM** | **4:00 PM** (**`#1` weekly YT Shorts slot**; `4 to 7 PM` Fri; Long `12 PM`) | **3 to 4 PM** (`#2/#3` weekly LinkedIn slots) |
| **Saturday** | **4 to 6 PM** or **8 to 10 PM** *(skip `6 to 9 AM` feed; lifters are training)* | **3 to 5 PM** (`5 PM` leads `#1` TikTok day in Buffer) | Lowest day *(skip or passive)* | Lowest day *(skip)* | **4 to 7 PM** Shorts (`#2` day); **9 to 11 AM** Long | Skip (weekend) |
| **Sunday** | **5 to 9 PM** (`8 to 9 PM` weekly split & meal-prep save spike) | **9:00 AM** (**`#1` single TikTok slot all week**; alt `12 to 1 PM`) | **9 to 11 AM** light | **9 to 11 AM** light | **9 to 10 AM** (**`#1 & #2` weekly Long-Form slots**) | Skip (weekend) |

#### 2. Coach Kyle's Practical 1-Upload Metricool Schedule (`Pacific Time PT` -> Nationwide US Overlap)

Because `~77%` of the US coaching market lives in **Eastern (`47.6%`) and Central (`29.1%`) Time** (`2 to 3 hours` ahead of `PT`), scheduling your single multi-platform Metricool upload at these **Pacific Time (`PT`)** clock times hits **East/Central peak windows and West Coast morning/afternoon windows simultaneously** while firing `30 to 60 minutes` ahead of peak velocity (Instagram Head Adam Mosseri's 2026 ranking recommendation):

| Day | Exact Metricool Schedule (`PT`) | What It Hits Nationwide (`ET` / `PT`) | Priority & Recommended CLF Pillar |
| :--- | :--- | :--- | :--- |
| **Monday** | **`9:30 AM PT`** *(alt `4:00 PM PT`)* | `12:30 PM ET` (`#2` TikTok `1 PM ET` + midday IG/FB) & `9:30 AM PT` Threads/X *(alt `7:00 PM ET` IG/YT evening)* | **CORE #1 (3x/wk):** Busy-Dad / Shift-Worker Split Reel (`comment RUSH`) |
| **Tuesday** | **`3:30 PM PT`** *(alt `9:00 AM PT`)* | `6:30 PM ET` (`30 min` before `7 to 8 PM ET` IG/TikTok/YT prime) & `3:30 PM PT` pre-gym lift window | **OPTIONAL #4:** Nutrition / Protein Execution (`comment MACRO`) |
| **Wednesday** | **`9:00 AM PT`** *(alt `3:00 PM PT`)* | `12:00 PM ET` (bullseye on `#2` IG slot, `#2` Threads slot, `#1` FB day) & `9:00 AM PT` (`#2` X slot) | **CORE #2 (3x/wk):** BJJ / Joint-Safe Strength or Client Proof (`comment RUSH`) |
| **Thursday** | **`8:30 AM PT`** *(or `6:00 AM PT`)* | `8:30 AM PT` (`30 min` before `#1` `9 AM` IG/FB/Threads slot) + `11:30 AM ET` midday (`6 AM PT` = exact `9 AM ET` `#1` slot + `6 AM PT` pre-lift crew) | **CORE #3 (3x/wk):** Coaching Method, Form Cue, or App Tour |
| **Friday** | **`1:00 PM PT`** *(or Rest Day)* | `4:00 PM ET` (`#1` weekly YouTube Shorts slot + `3 to 6 PM ET` TikTok + `3 to 4 PM` LinkedIn) | **OPTIONAL:** Fast `9:16` Short / Weekend Protein Tip (or skip on 3x/wk) |
| **Saturday** | **Rest / IG Stories Only** *(alt `1:30 PM PT`)* | `4:30 PM ET` (`#1` Buffer TikTok `5 PM` + YT Shorts) while keeping Saturday morning family/open-mat time free | **REST:** Raw gym/mat/family IG Story only (skip Saturday AM feed posts) |
| **Sunday** | **`8:00 AM PT`** *(or `4:30 PM PT`)* | `8 AM PT / 11 AM ET` (**Sunday CLF Dispatch** email + `#1` TikTok `9 AM` / `#1` YT `10 AM`), or `4:30 PM PT / 7:30 PM ET` ahead of `8 PM` IG week-ahead saves | **DISPATCH + OPTIONAL:** Weekly Split / Meal-Prep Saveable Carousel or Reel |

#### 3. Four Objective Evidence Rules (Where Studies Agree vs. Diverge)
1. **Unanimous Midweek Winner:** Every major dataset (`Buffer 52M`, `Sprout 2B`, `IDEQO Fitness`) ranks **Wednesday and Thursday** (followed closely by **Tuesday**) as the highest-converting days overall, and ranks **Friday evening + Saturday morning** dead last on Instagram, Facebook, Threads, X, and LinkedIn.
2. **Instagram's Thursday Morning Anomaly:** Across `9.6M` Instagram posts, **Thursday `9:00 AM` local** is the `#1` slot of the entire week and the *only* weekday where morning (`7:00 AM to 10:00 AM`) decisively beats evening (`10:00 PM` Thursday drops to `21/100`).
3. **Where Platforms Diverge (TikTok & YouTube Weekends):** Enterprise brand studies (`Sprout`) favor weekday afternoons on TikTok (`Tue to Fri, 1 to 6 PM`), whereas creator/SMB datasets (`Buffer 7.1M` TikTok + `1.8M` YouTube) show **Sunday `9:00 AM to 10:00 AM`** and **Friday/Saturday `4:00 PM to 5:00 PM`** outperforming because short-form entertainment and long-form deep dives spike when people are off work.
4. **When Your Own Data Overrides Benchmarks (`500 to 1,000+` Followers):** Industry datasets are the optimal mathematical baseline for a growing account. Once `@clashlabfitness` passes `500 to 1,000` followers, toggle on **Best times (`%` shading)** inside Metricool's **Planning** calendar (and check **Instagram Insights -> Total Followers -> Most Active Times**) to schedule `30 to 45 minutes` before *your* exact followers' darkest hourly block.

---

## 8. Playbook Changelog

| Version | Date | Summary of Updates |
| :--- | :--- | :--- |
| **v1.0** | Nov 27, 2026 | Initial comprehensive playbook documenting website architecture, family-first About copy refresh, `expo.html` QR Macro Audit + Kiosk Mode, `apply.html` PAR-Q+ gate, `coach.html` 7-tab Coach OS, `client.html` + Google Play native app, Supplement Stack & 2-layer reminders, all 5 `clf-automations` workflows, official partner links, and print/merch kits. |
| **v1.1** | Nov 27, 2026 | Added **Section 6: The 15-Minute Sunday & Monday Coach Routine** and synced living master copies to both Google Drive (native Google Doc) and GitHub (`CLF_OPERATIONS_PLAYBOOK.md` in `kylemdev-hub/clf-coaching-os`). |
| **v1.2** | Nov 27, 2026 | Added `1080p` `9:16` & `16:9` Promotional Videos (`24s` `120 BPM` tour), saved both MP4s to Google Drive, and embedded the `16:9` App Tour player on `index.html`. |
| **v1.3** | Nov 27, 2026 | Added second Verified Client transformation (`#results` on `index.html`) and replaced all plain-text `CLF` header/footer squares with the official dark `CLF.` brand logo (`email-logo.png`) across all 10 website and app pages (`index`, `client`, `coach`, `about`, `apply`, `expo`, `contact`, `privacy`, `support`, `delete-account`). |
| **v1.4** | Nov 27, 2026 | Re-rendered Promo Videos to 100% Client-Focused edition, added `kyle@clashlabfitness.com` Gmail signature kit, and documented the `Metricool` (`app.metricool.com`) + Meta Accounts Center cross-posting SOP. |
| **v1.5** | Nov 27, 2026 | Built native `clashlabfitness.com/links.html` Link-in-Bio Hub replacing Linktree, wired end-to-end 1-Tap Client Referral Engine (`\$25` coaching credit loop across `client.html`, `expo.html`, `apply.html`, and `coach.html`), and added YouTube Studio `150x150` transparent watermarks + Skool-to-Stripe zero-churn migration calculator. |
| **v1.6** | Nov 27, 2026 | Added third Verified Client Before & After transformation (`#t3-before` / `#t3-after` inside `#results` on `index.html`, chin-down privacy-cropped `400x533` WebP with quote placeholder ready for client quote). |
| **v1.7** | Nov 28, 2026 | Created the **8-Slide `16:9` New Client Welcome & Quick-Start Guide** (`1920x1080` slides + `1.24 MB` PDF in Google Drive) and added the Codemagic iOS API auto-provisioning & `24-bit RGB` App Store launch kit (`clf-app-store`). |
| **v1.8** | Nov 28, 2026 | Added October 2026 Apple required `6.3"` Dynamic Island (`1206x2622`) + `13"` iPad (`2064x2752`) screenshot suite and permanent App Store / Google Play Reviewer Demo Account Cheat Sheet (`clftest@clashlabfitness.com`). |
| **v2.0** | Nov 28, 2026 | Added **24-Hour Abandoned Stripe Checkout Recovery** (`checkout_recovery` inside `daily_lifecycle_check` + 1-click **Send Stripe Link** button in `coach.html`), **Day-10 Verified Client Case Study Drip #3**, and the **Verified Client Results** proof strip on `expo.html`. |
| **v2.1** | Nov 28, 2026 | Built **New Year 8-Week Transformation Giveaway** ([giveaway.html](file:///home/antigravity/clf-coaching-os/giveaway.html)) with live countdown, instant Macro Blueprint email via `clf-automations`, `+5` bonus entry follower/share engine (`giveaway_2027` / `giveaway_ref:Name`), and 100% Winner-Refund Guarantee. |
| **v2.2** | Nov 29, 2026 | Shipped [clf-ui.css](file:///home/antigravity/clf-coaching-os/clf-ui.css) native iOS viewport lockdown & studio UI elevation across all 12 entry points (`45/45` Playwright QA checks), added the engaged-visitor **Goal-Unlock Dispatch Modal/Sheet** (`index.html` & `about.html` -> pre-filled `expo.html`), wired Resend `Full access` + `General` Contacts Segment sync (`syncToResendGeneral`), added the Google Play Internal-to-Production release workflow, and documented the **Evidence-Based Mon-to-Sun Social Posting Schedule** (`Buffer 52M` + `Metricool 39M` + `Sprout 2B` + `IDEQO Fitness`). |
| **v2.3** | Nov 29, 2026 | Shipped **CLF Visual System v1 + Coach Console v2** via shared [clf-system.css](file:///home/antigravity/clf-coaching-os/clf-system.css) across all 12 pages while keeping [clf-ui.css](file:///home/antigravity/clf-coaching-os/clf-ui.css) byte-identical: flat teal CTAs (zero neon glow or radial auras), asymmetric homepage bento with logging telemetry flow, hairline timeline & FAQ rows, tabular numerals across metrics, stepped Coach OS dark surfaces (`#08090A` -> `#0D0F12` -> `#111317` -> `#181B21` with `#F0F2F5` headings), **7-Day Check-In Rate** 4th KPI + header `Open client app` ghost action, visual Roster telemetry (relative dates with hover timestamps, `3px` week progress bar, unlinked-email dot, hover chevron), `120ms` view-switch glide, and shimmer `Refresh` skeletons. |
| **v2.4** | Nov 29, 2026 | Shipped **Client App v2 Tactile Pass** across [client.html](file:///home/antigravity/clf-coaching-os/client.html) and Section 13 of [clf-system.css](file:///home/antigravity/clf-coaching-os/clf-system.css) (`clf-ui.css` untouched): unified stepped dark surfaces (`#08090A` canvas, `#0B0D10` recessed wells, `#111317` cards, `#181B21` elevated overlays, `#F0F2F5` headings), geometric sans tabular hero readouts on Progress & Rest Timer, partial-set `2px` progress hairlines on collapsed exercises, Check-In relative day badge + `Back to Today` pill, human-readable measurement dates, PR lift chevrons, toast clearance above the active Rest Timer dock, `120ms` tab/day glide, 1-tap `Sync latest` shimmer skeletons, plus the replacement **CLF Dispatch Issue 05** broadcast pack for Sunday, Dec 27. |
| **v2.5** | Nov 29, 2026 | Shipped **Coach Roster Governance, Client Profile Avatars & Self-Serve Explorer Funnel** across [clf_account_and_roster_migration.sql](file:///home/antigravity/clf-coaching-os/supabase/clf_account_and_roster_migration.sql), [coach.html](file:///home/antigravity/clf-coaching-os/coach.html), [client.html](file:///home/antigravity/clf-coaching-os/client.html), and Section 14 of [clf-system.css](file:///home/antigravity/clf-coaching-os/clf-system.css): single & multi-select bulk **Delete** (wipes child rows + `auth.users` login), **Ban** (revokes sessions + blocks email in `banned_emails`), **Archive**, and **Restore** (`coach_manage_client` RPC); dedicated **App Signups** roster tab (`active = false`, `account_tier = 'explorer'`) isolated from Active KPIs and cron nudges; `256x256` circular **Profile Photos** (`avatars` bucket + `update_my_profile` RPC); and self-serve **Create Account** + 4-step **Guided Explorer Tour** on `client.html`. |
| **v2.6** | Nov 29, 2026 | Shipped **TestFlight-Grade Mobile Website Lockdown, Tactile Surface Parity & App Scaling** across [clf-ui.css](file:///home/antigravity/clf-coaching-os/clf-ui.css) and Section 15 of [clf-system.css](file:///home/antigravity/clf-coaching-os/clf-system.css) (automatically powering all 12 pages with zero HTML bloat): switched root and interactive `touch-action` from `manipulation` (`pan-x pan-y pinch-zoom`) to strict `pan-y` (natively disabling horizontal swipe drift and two-finger pinch-zoom in iOS WebKit while preserving `pan-x pan-y` on `.lift-pills`, `.tabs`, `.roster-tabs`, `.coach-bar`, `.table-wrap`, and mobile `.side`), enforced `overflow-x: clip`, `overscroll-behavior-x: none`, and `min-width: 0` across all website grids (`0px` overflow across `320px to 430px` on all 12 pages), unified all 10 website pages onto the v2 dark luminance hierarchy (`#08090A` canvas, `#0D0F12` nav, `#111317` cards, `#050608` wells, `#F0F2F5` headings + geometric sans tabular hero numbers), and tightened mobile website proportions (`56px` nav bar, 2-line hero `h1`, above-the-fold trajectory preview, and 4-column giveaway countdown). |
| **v2.6.1** | Nov 30, 2026 | Added idempotent `drop function if exists` guards to [clf_account_and_roster_migration.sql](file:///home/antigravity/clf-coaching-os/supabase/clf_account_and_roster_migration.sql) (resolving PostgreSQL `42P13` on `delete_my_account()`) and hardened mobile camera/HEIC Profile Photo uploads across [client.html](file:///home/antigravity/clf-coaching-os/client.html) and [coach.html](file:///home/antigravity/clf-coaching-os/coach.html) (`createImageBitmap` + pure-JS `dataUrlToBlob`, `auth.uid()` Storage path prefixing, Coach + Client + Explorer avatar sync, circular avatars in Chat & Coach Console sidebar, and tap-to-retry `#sync-chip`). |
| **v2.7** | Nov 30, 2026 | **Official Apple App Store Launch (`v1.0.0` Approved & Live · `Apple ID: 6840378009`):** Activated `CLF Protocol` (`https://apps.apple.com/us/app/clf-protocol/id6840378009`) across 174 countries and regions (excluding China mainland), added iOS Safari **Smart App Banners** (`<meta name="apple-itunes-app" content="app-id=6840378009">`) across all public pages and `client.html`, added tactile `.appstore-pill` and App Store download CTAs across [index.html](file:///home/antigravity/clf-coaching-os/index.html), [links.html](file:///home/antigravity/clf-coaching-os/links.html), [expo.html](file:///home/antigravity/clf-coaching-os/expo.html), [giveaway.html](file:///home/antigravity/clf-coaching-os/giveaway.html), [apply.html](file:///home/antigravity/clf-coaching-os/apply.html), [about.html](file:///home/antigravity/clf-coaching-os/about.html), [contact.html](file:///home/antigravity/clf-coaching-os/contact.html), [support.html](file:///home/antigravity/clf-coaching-os/support.html), and Section 16 of [clf-system.css](file:///home/antigravity/clf-coaching-os/clf-system.css), and wired direct App Store download links into 1-click Coach Invite emails ([coach.html](file:///home/antigravity/clf-coaching-os/coach.html) & [index.ts](file:///home/antigravity/clf-coaching-os/supabase/functions/clf-automations/index.ts)). |
| **v2.8** | Nov 30, 2026 | **In-App 6-Digit Email Code Sign-In, 1-Click Client Password Setup & Demo Privacy Sanitization:** Replaced the Safari-looping Magic Link login tab in [client.html](file:///home/antigravity/clf-coaching-os/client.html) with in-app **6-Digit Email Code (`verifyOtp`) + Optional Password Save**, added dedicated `?set_password=1` / `PASSWORD_RECOVERY` and in-Settings password setup screens, added `request_login_code`, `password_setup`, and 1-click active-roster `broadcast_password_setup` routes to [index.ts](file:///home/antigravity/clf-coaching-os/supabase/functions/clf-automations/index.ts) + [coach.html](file:///home/antigravity/clf-coaching-os/coach.html), and scrubbed all personal names from Demo Mode across [client.html](file:///home/antigravity/clf-coaching-os/client.html) (`Demo`), [coach.html](file:///home/antigravity/clf-coaching-os/coach.html) (`Demo Athlete 1/2/3`), and all App Store social launch graphics while preserving Coach Kyle's authenticated multi-client portal switcher. |



