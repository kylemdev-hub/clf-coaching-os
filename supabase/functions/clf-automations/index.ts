/* ==========================================================================
   Clash Lab Fitness (CLF Protocol) Unified Automations Edge Function
   Function slug: clf-automations
   Deploy with JWT verification OFF (verifies Coach JWT / Stripe HMAC inside)
   Env Secrets: RESEND_API_KEY, STRIPE_WEBHOOK_SECRET (optional until Stripe added)
   Auto-provided by Supabase: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
   ========================================================================== */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, stripe-signature',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const COACH_EMAIL = 'kyle@clashlabfitness.com';
const FROM_EMAIL = 'Clash Lab Fitness <kyle@clashlabfitness.com>';
const SITE_URL = 'https://clashlabfitness.com';
const STRIPE_8WEEK = 'https://buy.stripe.com/9B63cvct3fQS0TReVDaR200';
const STRIPE_MONTHLY = 'https://buy.stripe.com/aFa28r1Opawy9qn5l3aR201';

function buildStripeCheckoutUrl(planType: unknown, email: string) {
  const isMo = planType === 'monthly';
  const base = isMo ? STRIPE_MONTHLY : STRIPE_8WEEK;
  const bfActive = Date.now() < Date.parse('2026-12-01T08:00:00Z');
  const qs = new URLSearchParams();
  if (email) qs.set('prefilled_email', email.trim());
  if (bfActive) qs.set('prefilled_promo_code', 'LAB25');
  const qStr = qs.toString();
  return {
    isMo,
    bfActive,
    url: qStr ? `${base}?${qStr}` : base,
    planLabel: isMo ? 'Ongoing 1-on-1 Coaching ($50/mo)' : '8-Week Custom Intensive ($100)',
    ctaLabel: bfActive
      ? (isMo ? 'Complete $25 First-Month Checkout ->' : 'Complete $75 Black Friday Checkout ->')
      : (isMo ? 'Complete $50/mo Membership Checkout ->' : 'Complete $100 Enrollment Checkout ->'),
  };
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));

function wrapClfEmail(
  eyebrow: string,
  title: string,
  bodyHtml: string,
  ctaLabel?: string,
  ctaUrl?: string,
  secondaryLabel?: string,
  secondaryUrl?: string,
  unsubUrl?: string,
) {
  const stamp = `${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC · #${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const ctaBlock = ctaLabel && ctaUrl
    ? `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin:22px 0 10px;border-collapse:collapse">
        <tr>
          <td bgcolor="#25D6B2" style="background-color:#25D6B2;border:2px solid #25D6B2;border-radius:10px">
            <a href="${esc(ctaUrl)}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 20px;color:#03221C;font-weight:800;font-size:14px;line-height:1.2;text-decoration:none">${esc(ctaLabel)}<span style="display:none!important;font-size:0;line-height:0;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all"> ${esc(stamp)}</span></a>
          </td>
          ${secondaryLabel && secondaryUrl ? `<td style="width:10px;font-size:0">&nbsp;</td>
          <td bgcolor="#12211E" style="background-color:#12211E;border:1px solid #25D6B2;border-radius:10px">
            <a href="${esc(secondaryUrl)}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 18px;color:#25D6B2;font-weight:700;font-size:14px;line-height:1.2;text-decoration:none">${esc(secondaryLabel)}<span style="display:none!important;font-size:0;line-height:0;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all"> ${esc(stamp)}</span></a>
          </td>` : ''}
        </tr>
      </table>`
    : '';
  return `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#050807;color:#ECF3F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
  <div style="max-width:580px;margin:0 auto;background:#0C1110;border:1px solid #1C2E2A;border-radius:16px;overflow:hidden">
    <div style="height:5px;background:linear-gradient(90deg,#10B998,#25D6B2)"></div>
    <div style="padding:26px 24px">
      <div style="font-family:monospace;font-size:11px;letter-spacing:.08em;color:#25D6B2;text-transform:uppercase;font-weight:700">${esc(eyebrow)}</div>
      <h1 style="margin:8px 0 14px;font-size:22px;line-height:1.25;color:#F4F7F6">${esc(title)}</h1>
      <div style="font-size:15px;line-height:1.6;color:#C4D3D0">${bodyHtml}</div>
      ${ctaBlock}
      <div style="margin-top:24px;padding-top:16px;border-top:1px solid #182522;font-size:12.5px;color:#6E827E">
        Coach Kyle de Vroede &middot; ISSA CPT &middot; USAF Vet<br>
        <a href="${SITE_URL}" style="color:#25D6B2;text-decoration:none">clashlabfitness.com</a>
        <div style="margin-top:4px;font-family:monospace;font-size:10.5px;color:#475956">Dispatched ${esc(stamp)}</div>
        ${unsubUrl ? `<div style="margin-top:10px;font-size:11.5px;color:#5B6E6A">You are getting this because you signed up at clashlabfitness.com. <a href="${esc(unsubUrl)}" style="color:#7F9692;text-decoration:underline">Unsubscribe</a></div>` : ''}
      </div>
    </div>
  </div>
</body></html>`;
}

async function sbFetch(path: string, init: RequestInit = {}) {
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const headers = new Headers(init.headers || {});
  headers.set('apikey', key);
  headers.set('Authorization', `Bearer ${key}`);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return fetch(`${url}/rest/v1/${path}`, { ...init, headers });
}

async function logAutomation(
  event_type: string,
  recipient_email: string,
  subject: string,
  status = 'sent',
  metadata: Record<string, unknown> = {},
  dedupe_key?: string,
) {
  try {
    const payload: Record<string, unknown> = { event_type, recipient_email, subject, status, metadata };
    if (dedupe_key) payload.dedupe_key = dedupe_key;
    const res = await sbFetch('automation_logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok && dedupe_key) {
      const txt = await res.text().catch(() => '');
      if (/dedupe_key|column|PGRST204/i.test(txt) && !/23505|duplicate/i.test(txt)) {
        await sbFetch('automation_logs', {
          method: 'POST',
          body: JSON.stringify({ event_type, recipient_email, subject, status, metadata: { ...metadata, dedupe_key } }),
        });
      }
    }
  } catch (_) {}
}

async function claimEmailLock(
  dedupeKey: string,
  event_type: string,
  recipient_email: string,
  subject: string,
  metadata: Record<string, unknown> = {},
): Promise<{ claimed: boolean; logId: string | null }> {
  try {
    const res = await sbFetch('automation_logs', {
      method: 'POST',
      headers: { 'Prefer': 'return=representation' },
      body: JSON.stringify({
        dedupe_key: dedupeKey,
        event_type,
        recipient_email,
        subject,
        status: 'sending',
        metadata,
      }),
    });
    if (res.status === 409) {
      return { claimed: false, logId: null };
    }
    if (res.ok) {
      const rows = await res.json().catch(() => []);
      const row = Array.isArray(rows) ? rows[0] : rows;
      return { claimed: true, logId: row?.id ? String(row.id) : null };
    }
    const errTxt = await res.text().catch(() => '');
    if (/23505|duplicate key/i.test(errTxt)) {
      return { claimed: false, logId: null };
    }
    // Graceful fallback before clf_email_dedupe_fix.sql is run: insert 'sending' row BEFORE Resend call
    if (/dedupe_key|column|PGRST204/i.test(errTxt)) {
      const fbRes = await sbFetch('automation_logs', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify({
          event_type,
          recipient_email,
          subject,
          status: 'sending',
          metadata: { ...metadata, dedupe_key: dedupeKey },
        }),
      });
      if (fbRes.ok) {
        const rows = await fbRes.json().catch(() => []);
        const row = Array.isArray(rows) ? rows[0] : rows;
        return { claimed: true, logId: row?.id ? String(row.id) : null };
      }
    }
  } catch (_) {}
  return { claimed: true, logId: null };
}

async function finalizeEmailLock(logId: string | null, ok: boolean, extraPatch: Record<string, unknown> = {}) {
  if (!logId) return;
  try {
    if (!ok) {
      await sbFetch(`automation_logs?id=eq.${encodeURIComponent(logId)}`, { method: 'DELETE' });
    } else {
      await sbFetch(`automation_logs?id=eq.${encodeURIComponent(logId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'sent', ...extraPatch }),
      });
    }
  } catch (_) {}
}

async function sendResend(to: string, subject: string, html: string, replyTo = COACH_EMAIL, extraHeaders?: Record<string, string>) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return { ok: false, error: 'Missing RESEND_API_KEY secret' };
  const payload: Record<string, unknown> = { from: FROM_EMAIL, to: [to], reply_to: replyTo, subject, html };
  if (extraHeaders && Object.keys(extraHeaders).length) payload.headers = extraHeaders;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return { ok: res.ok, status: res.status, body: await res.text() };
}

async function syncToResendGeneral(email: string, firstName?: string | null) {
  const key = Deno.env.get('RESEND_API_KEY') ?? '';
  const segmentId = Deno.env.get('RESEND_GENERAL_SEGMENT_ID') ?? Deno.env.get('RESEND_AUDIENCE_ID') ?? '';
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!key || !cleanEmail) return { ok: false };
  const headers = { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' };
  try {
    const createRes = await fetch('https://api.resend.com/contacts', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email: cleanEmail,
        ...(firstName?.trim() ? { first_name: firstName.trim() } : {}),
        unsubscribed: false,
        ...(segmentId ? { segments: [{ id: segmentId }] } : {}),
      }),
    });
    if (segmentId) {
      await fetch(`https://api.resend.com/contacts/${encodeURIComponent(cleanEmail)}/segments/${encodeURIComponent(segmentId)}`, {
        method: 'POST',
        headers,
      });
    }
    return { ok: createRes.ok };
  } catch (_) {
    return { ok: false };
  }
}

async function generateAuthLinkAndOtp(email: string, redirectTo = `${SITE_URL}/client.html?set_password=1`) {
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const cleanEmail = String(email || '').trim().toLowerCase();
  const headers = {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
  let res = await fetch(`${url}/auth/v1/admin/generate_link`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      type: 'magiclink',
      email: cleanEmail,
      options: { redirect_to: redirectTo },
    }),
  });
  if (!res.ok) {
    // Auto-provision auth.users record if pre-onboarded client has not logged in yet
    await fetch(`${url}/auth/v1/admin/users`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: cleanEmail, email_confirm: true }),
    }).catch(() => null);
    res = await fetch(`${url}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        type: 'magiclink',
        email: cleanEmail,
        options: { redirect_to: redirectTo },
      }),
    });
  }
  if (!res.ok) {
    const errTxt = await res.text();
    return { ok: false, userId: '', hashedToken: '', emailOtp: '', actionLink: `${SITE_URL}/client.html?set_password=1`, error: errTxt };
  }
  const data = await res.json();
  const props = data?.properties || data || {};
  const userObj = data?.user || props?.user || {};
  return {
    ok: true,
    userId: String(userObj?.id || data?.id || '').trim(),
    hashedToken: String(props.hashed_token || data?.hashed_token || '').trim(),
    emailOtp: String(props.email_otp || data?.email_otp || '').trim(),
    actionLink: String(props.action_link || data?.action_link || `${SITE_URL}/client.html?set_password=1`).trim(),
    error: '',
  };
}

async function hashLoginCode(email: string, code: string): Promise<string> {
  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || 'clf-fallback-secret';
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(`${email.trim().toLowerCase()}:${code.trim()}`));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function issueSixDigitLoginCode(email: string, ttlMinutes = 30, userId: string | null = null) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rand = new Uint32Array(1);
  crypto.getRandomValues(rand);
  const sixDigitCode = String(100000 + (rand[0] % 900000));
  const codeHash = await hashLoginCode(cleanEmail, sixDigitCode);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
  await logAutomation('login_code', cleanEmail, 'CLF Protocol 6-digit verification code', 'sent', {
    code_length: 6,
    code_hash: codeHash,
    expires_at: expiresAt,
    user_id: userId,
  });
  return { sixDigitCode, codeHash, expiresAt };
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyCoachJwt(authHeader: string | null): Promise<boolean> {
  if (!authHeader?.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7);
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  if (token === key) return true;
  const uRes = await fetch(`${url}/auth/v1/user`, {
    headers: { 'apikey': key, 'Authorization': `Bearer ${token}` },
  });
  if (!uRes.ok) return false;
  const user = await uRes.json();
  const email = String(user?.email || '').toLowerCase();
  if (email === 'kyle@clashlabfitness.com' || email === 'clashlabfitness@gmail.com' || email === 'kylemdev@gmail.com') return true;
  const cRes = await sbFetch(`clients?coach_id=eq.${encodeURIComponent(user.id)}&select=id&limit=1`);
  const rows = cRes.ok ? await cRes.json() : [];
  return Array.isArray(rows) && rows.length > 0;
}

async function verifyStripeSig(rawBody: string, sigHeader: string, secret: string): Promise<boolean> {
  const parts = Object.fromEntries(sigHeader.split(',').map((kv) => kv.split('=') as [string, string]));
  const ts = parts.t, v1 = parts.v1;
  if (!ts || !v1) return false;
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(`${ts}.${rawBody}`));
  const hex = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex === v1;
}

/* ==========================================================================
   GROWTH ENGINE: unsubscribe tokens, cohort settings, lead nurture sequences
   ========================================================================== */
const QA_SLUGS = new Set(['app-review-test', 'clf-qa-sandbox']);
const lowerEmail = (s: unknown) => String(s ?? '').trim().toLowerCase();
const firstNameOf = (s: unknown) => {
  const f = String(s ?? '').trim().split(/\s+/)[0] || '';
  return f && f.toLowerCase() !== 'explorer' ? f : '';
};
const isInternalOrReviewerEmail = (em: string) =>
  !em ||
  em.endsWith('@example.com') ||
  /^(clftest@|reviewer@|kylemdev\+clfqa@|clashlabfitness\+test@|ar_user|teamguardiandummy)/i.test(em) ||
  em === 'kyle@clashlabfitness.com' ||
  em === 'clashlabfitness@gmail.com';
const hasCalcMacros = (rec: Record<string, any> | null | undefined) =>
  Boolean(rec && Number(rec.calories) > 0 && Number(rec.protein_g) > 0 && !/^app_signup:/i.test(String(rec.source || '')));

async function unsubToken(email: string): Promise<string> {
  const enc = new TextEncoder();
  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || 'clf';
  const key = await crypto.subtle.importKey('raw', enc.encode(`unsub:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(lowerEmail(email)));
  return Array.from(new Uint8Array(mac)).slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function unsubLinks(email: string) {
  const e = lowerEmail(email);
  const t = await unsubToken(e);
  const qs = `e=${encodeURIComponent(e)}&t=${t}`;
  const pageUrl = `${SITE_URL}/unsubscribe.html?${qs}`;
  const oneClickUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/clf-automations?action=unsubscribe&${qs}`;
  return {
    pageUrl,
    headers: {
      'List-Unsubscribe': `<${oneClickUrl}>, <mailto:${COACH_EMAIL}?subject=unsubscribe>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    } as Record<string, string>,
  };
}

async function applyUnsubscribe(email: string) {
  const e = lowerEmail(email);
  const enc = encodeURIComponent(e);
  const now = new Date().toISOString();
  await Promise.allSettled([
    sbFetch(`newsletter_subscribers?email=ilike.${enc}`, { method: 'PATCH', body: JSON.stringify({ status: 'unsubscribed', updated_at: now }) }),
    sbFetch(`clients?email=ilike.${enc}`, { method: 'PATCH', body: JSON.stringify({ marketing_opt_out: true }) }),
    sbFetch(`expo_leads?email=ilike.${enc}`, { method: 'PATCH', body: JSON.stringify({ unsubscribed: true }) }),
  ]);
  const key = Deno.env.get('RESEND_API_KEY');
  if (key) {
    try {
      await fetch(`https://api.resend.com/contacts/${enc}`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ unsubscribed: true }),
      });
    } catch (_) {}
  }
  await logAutomation('marketing_unsubscribe', e, 'Marketing unsubscribe', 'done');
}

type Cohort = { active: boolean; label: string; blurb: string; deadline: string | null; deadlineLabel: string; spotsLeft: number | null };

async function loadCohort(): Promise<Cohort> {
  const fallback: Cohort = { active: false, label: 'January Head Start', blurb: '', deadline: null, deadlineLabel: '', spotsLeft: null };
  try {
    const r = await sbFetch('vault_settings?id=eq.1&select=cohort_enabled,cohort_label,cohort_blurb,cohort_deadline,cohort_spots_left');
    const rows = r.ok ? await r.json() : [];
    const v = rows?.[0];
    if (!v) return fallback;
    const deadline = v.cohort_deadline ? String(v.cohort_deadline) : null;
    const notExpired = !deadline || Date.now() <= Date.parse(`${deadline}T23:59:59-08:00`);
    const spotsLeft = v.cohort_spots_left == null ? null : Number(v.cohort_spots_left);
    const deadlineLabel = deadline
      ? new Date(`${deadline}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })
      : '';
    return {
      active: v.cohort_enabled !== false && notExpired && (spotsLeft == null || spotsLeft > 0),
      label: String(v.cohort_label || 'January Head Start'),
      blurb: String(v.cohort_blurb || ''),
      deadline,
      deadlineLabel,
      spotsLeft,
    };
  } catch (_) {
    return fallback;
  }
}

type NurtureList = 'explorer' | 'newsletter' | 'expo';
const NURTURE_HOURS = [44, 115, 235];
const NURTURE_MIN_GAP_HRS = 60;

function applyUrlFor(email: string, first: string, src: string) {
  const qs = new URLSearchParams();
  if (email) qs.set('email', email);
  if (first) qs.set('first_name', first);
  qs.set('utm_source', 'nurture');
  qs.set('utm_campaign', src);
  return `${SITE_URL}/apply.html?${qs.toString()}`;
}

function cohortParagraph(c: Cohort) {
  if (!c.active) return '';
  const spots = c.spotsLeft != null ? ` ${c.spotsLeft} spot${c.spotsLeft === 1 ? '' : 's'} left.` : '';
  const closes = c.deadlineLabel ? ` Enrollment closes ${esc(c.deadlineLabel)}.` : '';
  return `<div style="margin:16px 0;padding:14px 16px;background:#111917;border:1px solid #233D37;border-left:3px solid #25D6B2;border-radius:10px">
    <div style="font-family:monospace;font-size:11px;letter-spacing:.08em;color:#25D6B2;text-transform:uppercase;font-weight:700">${esc(c.label)}</div>
    <div style="margin-top:6px;color:#F4F7F6;font-size:14.5px;line-height:1.55">${esc(c.blurb || 'Start in December and hit January 1 with your program, macros and habits already running.')}${closes}${spots}</div>
  </div>`;
}

/* Builds the subject + html for a given list/step. rec = row from the source table. */
function nurtureEmail(list: NurtureList, step: number, rec: Record<string, any>, cohort: Cohort, unsubUrl: string) {
  const email = lowerEmail(rec.email);
  const first = list === 'explorer' ? firstNameOf(rec.full_name) : firstNameOf(rec.first_name);
  const hey = first ? `Hey ${esc(first)},` : 'Hey,';
  const apply = applyUrlFor(email, first, `${list}_d${[2, 5, 10][step] || 0}`);
  const priceLine = `<p>The <b>8-Week Custom Intensive is $100</b>. <b>Ongoing 1-on-1 is $50/mo</b>. Both include the full CLF Protocol app on iPhone, Android and web.</p>`;
  const replyLine = `<p style="font-size:13.5px;color:#9BB0AC">Questions? Hit reply. It comes straight to me.</p>`;
  const headStartCta = cohort.active ? `Apply for the ${cohort.label} ->` : 'Apply for 1-on-1 Coaching ->';
  let subj = '';
  let html = '';

  if (list === 'expo') {
    if (!(Number(rec.calories) > 0 && Number(rec.protein_g) > 0)) {
      return nurtureEmail('explorer', step, { ...rec, full_name: rec.full_name || rec.first_name || '' }, cohort, unsubUrl);
    }
    const calNum = Math.round(Number(rec.calories));
    const protNum = Math.round(Number(rec.protein_g));
    const cal = esc(calNum);
    const prot = esc(protNum);
    const splitLabel = String(rec.recommended_split || '').trim();
    const splitPart = splitLabel ? ` &middot; ${esc(splitLabel)}` : '';
    if (step === 0) {
      subj = `How are the ${calNum} kcal and ${protNum}g protein feeling${first ? `, ${first}` : ''}?`;
      html = wrapClfEmail('CLF Nutrition & Training Tip', 'Quick check-in on your Macro Blueprint',
        `<p>${hey} two days ago you grabbed your Clash Lab Fitness starting numbers (<b>${cal} kcal &middot; ${prot}g protein${splitPart}</b>).</p>
         <p><b>Coach tip #1:</b> Hit within 10g of your ${prot}g protein target and take 5g of creatine daily for 14 straight days before you touch calories. Consistency beats perfection every single week.</p>
         <p>Want me to build your exact gym program and handle the weekly adjustments 1-on-1?</p>`,
        'Apply for Custom Coaching ->', apply, undefined, undefined, unsubUrl);
    } else if (step === 1) {
      subj = `Want me to build your custom ${rec.days_per_week || 4}-day CLF split${first ? `, ${first}` : ''}?`;
      html = wrapClfEmail('1-on-1 Coaching Invitation', `Stop guessing your workouts${first ? `, ${first}` : ''}`,
        `<p>Numbers on paper are step one. Progressive overload, form cues and weekly accountability are what actually change your physique.</p>
         ${cohortParagraph(cohort)}${priceLine}`,
        cohort.active ? headStartCta : 'Claim Your Coaching Spot ->', apply, undefined, undefined, unsubUrl);
    } else {
      subj = 'How a stuck lifter dropped 25 lb in 12 weeks on CLF Protocol';
      html = wrapClfEmail('Verified Client Case Study', `Real results without starving${first ? `, ${first}` : ''}`,
        `<p>Before joining Clash Lab Fitness, one of my clients was completely stalled and could not drop scale weight no matter how little he ate.</p>
         <p>Instead of slashing food harder, we rebuilt his protein floor, locked in 5g daily creatine and progressive overload inside <b>CLF Protocol</b>, and adjusted macros only when the 2-week rolling data called for it. Result: <b>down 25 lb in 3 months</b> while getting stronger.</p>
         ${cohortParagraph(cohort)}
         <p>If you are ready for that system built around your ${esc(rec.days_per_week || 4)}-day schedule, tap below (your stats are pre-filled):</p>`,
        cohort.active ? headStartCta : 'Start Your 8-Week Protocol ->', apply, undefined, undefined, unsubUrl);
    }
    return { subj, html };
  }

  if (list === 'explorer') {
    if (step === 0) {
      subj = `3 quick ways to use CLF Free this week${first ? `, ${first}` : ''}`;
      html = wrapClfEmail('CLF Free Logger', 'Get the most out of your free logbook',
        `<p>${hey} you created your free CLF Protocol account a couple of days ago. Here is how to get real mileage out of it right away:</p>
         <p><b>1. Tap + Add Exercise and log a real lift.</b> Pick from 85+ movements or type your own, track weight, reps, and RPE, and watch the app celebrate every new PR automatically.<br>
         <b>2. Log a 15-second morning weigh-in.</b> Your 7-day trend smooths out daily water swings.<br>
         <b>3. Tired of programming on your own?</b> Upgrade to 1-on-1 coaching anytime to unlock a custom 8-week split, 87+ biomechanical Form Demos, auto-progression targets, wearable sync, and weekly check-ins directly with me.</p>
         ${replyLine}`,
        'Open CLF Protocol ->', `${SITE_URL}/client.html`, 'Apply for 1-on-1 Coaching ->', apply, unsubUrl);
    } else if (step === 1) {
      subj = 'Why most people stall in month 2';
      html = wrapClfEmail('Coach Kyle', 'The month 2 stall (and the fix)',
        `<p>${hey} here is the pattern I see over and over. Weeks 1 to 4 go great. Then the scale stops, the lifts flatten, and people either cut food harder or quit.</p>
         <p>The fix is almost never less food. It is usually three things:</p>
         <p><b>A protein floor you hit every day.</b> Roughly 0.8 to 1g per pound of goal bodyweight.<br>
         <b>A program that adds load on purpose.</b> Same lifts, a little more weight or one more rep, logged every week.<br>
         <b>Someone reading your 2-week trend</b> before anything gets changed.</p>
         <p>That last part is what coaching is.</p>
         ${cohortParagraph(cohort)}`,
        headStartCta, apply, undefined, undefined, unsubUrl);
    } else {
      subj = cohort.active ? `Last note on the ${cohort.label}${first ? `, ${first}` : ''}` : `Last note from me${first ? `, ${first}` : ''}`;
      html = wrapClfEmail('Coach Kyle', cohort.active ? `${cohort.label}: last call` : 'Ready when you are',
        `<p>${hey} this is the last email I will send you about coaching.</p>
         ${cohortParagraph(cohort)}
         <p>What you get: a program built around your schedule and equipment, macros set from your actual numbers, weekly check-ins with me, and the full CLF Protocol app unlocked.</p>
         ${priceLine}
         <p>If now is not the right time, no problem at all. CLF Free stays free forever and you can reach me by replying here any time.</p>`,
        headStartCta, apply, undefined, undefined, unsubUrl);
    }
    return { subj, html };
  }

  /* newsletter */
  if (step === 0) {
    subj = first ? `The one habit I would start with, ${first}` : 'The one habit I would start with';
    html = wrapClfEmail('Clash Lab Dispatch', 'Start with protein',
      `<p>${hey} thanks for being on the list. Quick one.</p>
       <p>If you only change one thing this month, make it protein. Aim for roughly <b>0.8 to 1g per pound of goal bodyweight</b>, every day, before you worry about anything else. It protects muscle while you lose fat and it makes the rest of the plan easier to stick to.</p>
       <p>Want to see how I set up training and tracking for clients? You can tour the CLF Protocol app free. No card needed.</p>`,
      'Take the Free App Tour ->', `${SITE_URL}/client.html?tour=1`, undefined, undefined, unsubUrl);
  } else if (step === 1) {
    subj = 'The deadlift mistake I see every week';
    html = wrapClfEmail('Clash Lab Dispatch', 'Hips shooting up first',
      `<p>${hey} this is the one I correct the most.</p>
       <p>The hips rise before the chest. The bar drifts away from the legs, the back rounds to finish the rep, and your lower back takes the load your hamstrings and glutes should be taking.</p>
       <p><b>The cue that fixes it for most people:</b> push the floor away and keep the bar dragging up your shins. Chest and hips rise together.</p>
       <p>Want your own starting numbers? The free Macro Blueprint takes about a minute and emails you calories, protein and a training split for your schedule.</p>`,
      'Get My Macro Blueprint ->', `${SITE_URL}/expo.html?utm_source=nurture&utm_campaign=newsletter_d5`, undefined, undefined, unsubUrl);
  } else {
    subj = cohort.active ? `The ${cohort.label} is open${first ? `, ${first}` : ''}` : `Want me to build your plan${first ? `, ${first}` : ''}?`;
    html = wrapClfEmail('Clash Lab Dispatch', cohort.active ? `${cohort.label}` : '1-on-1 coaching',
      `<p>${hey} if you have been reading these and thinking about getting help with your training and nutrition, this is the easiest time to start.</p>
       ${cohortParagraph(cohort)}
       <p>What you get: a program built around your schedule and equipment, macros set from your actual numbers, weekly check-ins with me, and the full CLF Protocol app unlocked.</p>
       ${priceLine}${replyLine}`,
      headStartCta, apply, undefined, undefined, unsubUrl);
  }
  return { subj, html };
}

/* Sends one nurture step and advances the row. Returns true when sent. */
async function sendNurtureStep(list: NurtureList, rec: Record<string, any>, cohort: Cohort, source: string) {
  const email = lowerEmail(rec.email);
  if (!email) return { ok: false, error: 'No email' };
  const step = list === 'expo' ? Number(rec.drip_stage || 0) : Number(rec.nurture_step || 0);
  if (step >= 3) return { ok: false, error: 'Sequence already complete' };
  const links = await unsubLinks(email);
  const { subj, html } = nurtureEmail(list, step, rec, cohort, links.pageUrl);
  const lock = await claimEmailLock(`nurture:${list}:${rec.id}:${step}`, 'lead_nurture', email, subj, { list, step: step + 1, source });
  if (!lock.claimed) return { ok: false, error: 'Step already sent' };
  const sent = await sendResend(email, subj, html, COACH_EMAIL, links.headers);
  await finalizeEmailLock(lock.logId, sent.ok, { subject: subj });
  if (!sent.ok) return { ok: false, error: `Resend ${sent.status || ''}`.trim() };
  const nowIso = new Date().toISOString();
  const table = list === 'expo' ? 'expo_leads' : list === 'explorer' ? 'clients' : 'newsletter_subscribers';
  const patch = list === 'expo'
    ? { drip_stage: step + 1, last_emailed_at: nowIso }
    : { nurture_step: step + 1, nurture_last_sent_at: nowIso };
  await sbFetch(`${table}?id=eq.${rec.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  return { ok: true, step: step + 1, subject: subj };
}

/* Daily cron: Day 2 / 5 / 10 sequences across expo leads, Explorer accounts and newsletter subscribers. */
async function runLeadNurture() {
  const now = Date.now();
  const cohort = await loadCohort();
  const [expoRes, explRes, nlRes, allClientsRes, bannedRes, allExpoRes] = await Promise.all([
    sbFetch('expo_leads?converted=eq.false&drip_stage=lt.3&unsubscribed=not.is.true&select=*'),
    sbFetch('clients?account_tier=eq.explorer&banned=not.is.true&marketing_opt_out=not.is.true&nurture_step=lt.3&select=id,email,full_name,slug,created_at,nurture_step,nurture_last_sent_at'),
    sbFetch('newsletter_subscribers?status=eq.subscribed&nurture_step=lt.3&select=id,email,first_name,created_at,nurture_step,nurture_last_sent_at'),
    sbFetch('clients?select=email,account_tier,marketing_opt_out'),
    sbFetch('banned_emails?select=email'),
    sbFetch('expo_leads?select=email,calories,protein_g,source,drip_stage,last_emailed_at'),
  ]);
  const expo = expoRes.ok ? await expoRes.json() : [];
  const explorers = explRes.ok ? await explRes.json() : [];
  const subs = nlRes.ok ? await nlRes.json() : [];
  const allClients = allClientsRes.ok ? await allClientsRes.json() : [];
  const allExpoRows = allExpoRes.ok ? await allExpoRes.json() : [];
  const banned = new Set((bannedRes.ok ? await bannedRes.json() : []).map((b: { email?: string }) => lowerEmail(b.email)));
  const optedOut = new Set(allClients.filter((c: any) => c.marketing_opt_out).map((c: any) => lowerEmail(c.email)));
  const clientEmails = new Set(allClients.map((c: any) => lowerEmail(c.email)).filter(Boolean));
  const coachingEmails = new Set(allClients.filter((c: any) => c.account_tier !== 'explorer').map((c: any) => lowerEmail(c.email)).filter(Boolean));
  const anyCalcExpoEmails = new Set(allExpoRows.filter((l: any) => hasCalcMacros(l)).map((l: any) => lowerEmail(l.email)).filter(Boolean));
  const anyExpoEmails = new Set(allExpoRows.map((l: any) => lowerEmail(l.email)).filter(Boolean));
  const legacyAppStage = new Map<string, { step: number; last: string | null }>();
  for (const row of allExpoRows) {
    if (hasCalcMacros(row)) continue;
    const em = lowerEmail(row.email);
    const st = Number(row.drip_stage || 0);
    if (!em || st <= 0) continue;
    const prev = legacyAppStage.get(em);
    if (!prev || st > prev.step) legacyAppStage.set(em, { step: st, last: row.last_emailed_at || null });
  }
  const sentThisRun = new Set<string>();
  let sent = 0;

  const due = (createdAt: string, step: number, lastSent: string | null) => {
    if (step >= 3 || !createdAt) return false;
    const ageHrs = (now - Date.parse(createdAt)) / 3600000;
    if (ageHrs < NURTURE_HOURS[step]) return false;
    if (lastSent && (now - Date.parse(lastSent)) / 3600000 < NURTURE_MIN_GAP_HRS) return false;
    return true;
  };
  const blocked = (em: string) => !em || isInternalOrReviewerEmail(em) || banned.has(em) || optedOut.has(em) || sentThisRun.has(em);

  for (const l of expo) {
    const em = lowerEmail(l.email);
    if (blocked(em) || coachingEmails.has(em)) continue;
    if (!hasCalcMacros(l) && clientEmails.has(em)) continue;
    if (!due(l.created_at, Number(l.drip_stage || 0), l.last_emailed_at)) continue;
    const r = await sendNurtureStep('expo', l, cohort, 'cron');
    if (r.ok) { sent++; sentThisRun.add(em); }
  }
  for (const c of explorers) {
    const em = lowerEmail(c.email);
    if (blocked(em) || QA_SLUGS.has(String(c.slug || '')) || anyCalcExpoEmails.has(em)) continue;
    const leg = legacyAppStage.get(em);
    const effStep = Math.max(Number(c.nurture_step || 0), leg ? leg.step : 0);
    const effLast = c.nurture_last_sent_at || (leg ? leg.last : null);
    if (!due(c.created_at, effStep, effLast)) continue;
    const r = await sendNurtureStep('explorer', { ...c, nurture_step: effStep, nurture_last_sent_at: effLast }, cohort, 'cron');
    if (r.ok) { sent++; sentThisRun.add(em); }
  }
  for (const s of subs) {
    const em = lowerEmail(s.email);
    if (blocked(em) || clientEmails.has(em) || anyExpoEmails.has(em)) continue;
    if (!due(s.created_at, Number(s.nurture_step || 0), s.nurture_last_sent_at)) continue;
    const r = await sendNurtureStep('newsletter', s, cohort, 'cron');
    if (r.ok) { sent++; sentThisRun.add(em); }
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const rawBody = await req.text();
  const stripeSig = req.headers.get('stripe-signature');

  /* ------------------------------------------------------------------
     ROUTE 1: Stripe Webhook -> Auto-mark Paid / Past-Due in Supabase
     ------------------------------------------------------------------ */
  if (stripeSig) {
    const whSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
    if (whSecret && !(await verifyStripeSig(rawBody, stripeSig, whSecret))) {
      return new Response(JSON.stringify({ error: 'Invalid Stripe signature' }), { status: 400, headers: CORS });
    }
    const evt = JSON.parse(rawBody);
    const evtId = String(evt?.id || '').trim();
    if (evtId) {
      const evtLock = await claimEmailLock(`stripe_evt:${evtId}`, 'stripe_webhook_lock', COACH_EMAIL, `Stripe event ${evt.type || evtId}`, { event_id: evtId, type: evt.type });
      if (!evtLock.claimed) {
        return new Response(JSON.stringify({ received: true, deduped: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
      await finalizeEmailLock(evtLock.logId, true);
    }
    const obj = evt?.data?.object || {};
    const email = String(obj.customer_details?.email || obj.customer_email || '').trim().toLowerCase();
    const custId = String(obj.customer || '');
    const subId = String(obj.subscription || (evt.type?.startsWith('customer.subscription.') ? obj.id : '') || '');
    const amount = Number(obj.amount_total ?? obj.amount_paid ?? 0);
    const clientRef = String(obj.client_reference_id || obj.metadata?.client_reference_id || '').trim();
    const metaScope = String(obj.metadata?.vault_scope || '').trim();
    const metaSlug = String(obj.metadata?.vault_module_slug || '').trim();
    const isVaultAll = clientRef === 'vault_all_access' || metaScope === 'all_access';
    const vaultModSlug = clientRef.startsWith('vault_module:') ? clientRef.slice('vault_module:'.length).trim() : metaSlug;
    const isVaultPurchase = isVaultAll || Boolean(vaultModSlug);

    /* Helper: look up an existing Stripe Vault subscription entitlement by subId (or email fallback) */
    const findVaultSubEntitlement = async () => {
      if (subId) {
        const r = await sbFetch(`vault_entitlements?stripe_session_id=eq.${encodeURIComponent(subId)}&scope=eq.all_access&source=eq.stripe&limit=1`);
        const rows = r.ok ? await r.json() : [];
        if (Array.isArray(rows) && rows[0]) return rows[0];
      }
      if (isVaultAll && email) {
        const r = await sbFetch(`vault_entitlements?email=ilike.${encodeURIComponent(email)}&scope=eq.all_access&source=eq.stripe&order=created_at.desc&limit=1`);
        const rows = r.ok ? await r.json() : [];
        if (Array.isArray(rows) && rows[0]) return rows[0];
      }
      return null;
    };

    if (evt.type === 'checkout.session.completed') {
      if (isVaultPurchase && email) {
        let modId: string | null = null;
        let modTitle = vaultModSlug;
        if (vaultModSlug) {
          const mRes = await sbFetch(`vault_modules?slug=eq.${encodeURIComponent(vaultModSlug)}&select=id,title&limit=1`);
          const mRows = mRes.ok ? await mRes.json() : [];
          if (Array.isArray(mRows) && mRows[0]) {
            modId = mRows[0].id || null;
            modTitle = mRows[0].title || vaultModSlug;
          }
        }
        const isTrialStart = isVaultAll && amount === 0 && Boolean(subId);
        await sbFetch('vault_entitlements', {
          method: 'POST',
          body: JSON.stringify({
            email,
            scope: isVaultAll ? 'all_access' : 'module',
            module_id: modId,
            module_slug: isVaultAll ? null : vaultModSlug,
            source: 'stripe',
            stripe_session_id: String((isVaultAll && subId) ? subId : (obj.id || subId || '')),
            amount_cents: amount || 0,
            active: true,
          }),
        });
        if (isVaultAll) {
          await sbFetch(`clients?email=ilike.${encodeURIComponent(email)}`, {
            method: 'PATCH',
            body: JSON.stringify({ vault_access: true }),
          });
        }
        await syncToResendGeneral(email, obj.customer_details?.name?.split(' ')?.[0] || null);
        const targetUrl = isVaultAll
          ? `${SITE_URL}/vault.html?unlocked=all`
          : `${SITE_URL}/vault.html?module=${encodeURIComponent(vaultModSlug)}&unlocked=1`;
        const buyerSubj = isTrialStart
          ? 'Clash Lab Fitness: Your 7-Day Free Member Vault Trial Is Active'
          : isVaultAll
            ? 'Clash Lab Fitness: Your All-Access Member Vault Is Unlocked'
            : `Clash Lab Fitness: "${modTitle}" Is Unlocked`;
        await sendResend(
          email,
          buyerSubj,
          wrapClfEmail(
            isTrialStart ? '7-Day Free Trial Active' : 'CLF Member Vault Unlocked',
            isTrialStart
              ? 'Your 7-day free trial inside the CLF Member Vault is live'
              : (isVaultAll ? 'Welcome inside the CLF Member Vault' : `${modTitle} is ready to read`),
            `<p>Your access is active right now under <b>${esc(email)}</b>${isTrialStart ? ' (7 days free, then $15/mo unless canceled; canceling during the free trial ends trial access immediately)' : ''}.</p>
             <p>Tap below to sign in with Google, Apple, or a 6-digit email code using <b>${esc(email)}</b> to read on the web or inside the CLF Protocol mobile app:</p>`,
            isVaultAll ? 'Open CLF Member Vault ->' : 'Read Your Playbook Now ->',
            targetUrl,
          ),
        );
        const coachSubj = isTrialStart
          ? `New 7-Day Vault Trial Started: ${email}`
          : `Vault Sale ($${(amount / 100).toFixed(2)}): ${isVaultAll ? 'All-Access Pass' : modTitle} (${email})`;
        await sendResend(
          COACH_EMAIL,
          coachSubj,
          wrapClfEmail(
            isTrialStart ? 'CLF Vault 7-Day Trial' : 'CLF Vault Purchase',
            isTrialStart ? `${email} started a 7-day Vault trial` : `${email} unlocked ${isVaultAll ? 'All-Access Vault Pass' : modTitle}`,
            `<p><b>Amount Today:</b> $${(amount / 100).toFixed(2)}<br><b>Access Granted:</b> ${esc(isTrialStart ? 'All-Access Vault Pass (7-Day Free Trial -> $15/mo)' : (isVaultAll ? 'All-Access Vault Pass' : modTitle))}</p>`,
            'Open Member Vault Studio',
            `${SITE_URL}/coach.html`,
          ),
        );
        await logAutomation('vault_purchase', email, buyerSubj, 'sent', { scope: isVaultAll ? 'all_access' : 'module', slug: vaultModSlug, amount, trial: isTrialStart });
      } else if (amount > 0) {
        if (email) {
          await sbFetch(`intake_submissions?email=ilike.${encodeURIComponent(email)}`, {
            method: 'PATCH',
            body: JSON.stringify({ payment_status: 'paid', paid_amount_cents: amount || null, stripe_customer_id: custId || null, paid_at: new Date().toISOString() }),
          });
          await sbFetch(`clients?email=ilike.${encodeURIComponent(email)}`, {
            method: 'PATCH',
            body: JSON.stringify({ billing_status: 'active', vault_access: true, stripe_customer_id: custId || null, ...(subId ? { stripe_subscription_id: subId } : {}) }),
          });
          await sbFetch(`expo_leads?email=ilike.${encodeURIComponent(email)}`, {
            method: 'PATCH',
            body: JSON.stringify({ converted: true }),
          });
        }
        const subj = `Stripe Paid ($${(amount / 100).toFixed(2)}): ${email || custId}`;
        await sendResend(
          COACH_EMAIL,
          subj,
          wrapClfEmail(
            'Stripe Payment Confirmed',
            `Payment received from ${email || 'Client'}`,
            `<p>Amount: <b>$${(amount / 100).toFixed(2)}</b> (${esc(evt.type)})</p><p>Their application inside <b>coach.html</b> is now automatically marked <b>Stripe Paid</b> (with Member Vault unlocked) and ready to onboard.</p>`,
            'Open Coach Dashboard',
            `${SITE_URL}/coach.html`,
          ),
        );
        await logAutomation('stripe_paid', COACH_EMAIL, subj, 'sent', { email, amount });
      }
    } else if (evt.type === 'invoice.paid') {
      const isInitialSubInvoice = obj.billing_reason === 'subscription_create';
      const vaultEnt = await findVaultSubEntitlement();
      if (vaultEnt || isVaultAll) {
        if (subId) {
          await sbFetch(`vault_entitlements?stripe_session_id=eq.${encodeURIComponent(subId)}&scope=eq.all_access`, {
            method: 'PATCH',
            body: JSON.stringify({ active: true, ...(amount > 0 ? { amount_cents: amount } : {}) }),
          });
        }
        if (amount > 0 && !isInitialSubInvoice) {
          const targetEmail = email || vaultEnt?.email || custId;
          const coachSubj = `Vault Pass Paid ($${(amount / 100).toFixed(2)}): ${targetEmail}`;
          await sendResend(
            COACH_EMAIL,
            coachSubj,
            wrapClfEmail(
              'CLF Vault Subscription Paid',
              `${targetEmail} paid $${(amount / 100).toFixed(2)} for All-Access Vault Pass`,
              `<p><b>Amount:</b> $${(amount / 100).toFixed(2)}<br><b>Subscription:</b> ${esc(subId || 'Active')}</p>`,
              'Open Member Vault Studio',
              `${SITE_URL}/coach.html`,
            ),
          );
          await logAutomation('vault_renewal', COACH_EMAIL, coachSubj, 'sent', { email: targetEmail, amount });
        }
      } else if (amount > 0) {
        if (email) {
          await sbFetch(`intake_submissions?email=ilike.${encodeURIComponent(email)}`, {
            method: 'PATCH',
            body: JSON.stringify({ payment_status: 'paid', paid_amount_cents: amount || null, stripe_customer_id: custId || null, paid_at: new Date().toISOString() }),
          });
          await sbFetch(`clients?email=ilike.${encodeURIComponent(email)}`, {
            method: 'PATCH',
            body: JSON.stringify({ billing_status: 'active', vault_access: true, stripe_customer_id: custId || null, ...(subId ? { stripe_subscription_id: subId } : {}) }),
          });
        }
        if (!isInitialSubInvoice) {
          const subj = `Stripe Paid ($${(amount / 100).toFixed(2)}): ${email || custId}`;
          await sendResend(
            COACH_EMAIL,
            subj,
            wrapClfEmail(
              'Stripe Payment Confirmed',
              `Payment received from ${email || 'Client'}`,
              `<p>Amount: <b>$${(amount / 100).toFixed(2)}</b> (${esc(evt.type)})</p><p>Subscription active inside <b>coach.html</b>.</p>`,
              'Open Coach Dashboard',
              `${SITE_URL}/coach.html`,
            ),
          );
          await logAutomation('stripe_paid', COACH_EMAIL, subj, 'sent', { email, amount });
        }
      }
    } else if (
      evt.type === 'invoice.payment_failed' ||
      evt.type === 'customer.subscription.deleted' ||
      (evt.type === 'customer.subscription.updated' && obj.status === 'trialing' && obj.cancel_at_period_end === true)
    ) {
      const vaultEnt = await findVaultSubEntitlement();
      if (vaultEnt || isVaultAll) {
        const targetEmail = String(email || vaultEnt?.email || '').trim().toLowerCase();
        if (subId) {
          await sbFetch(`vault_entitlements?stripe_session_id=eq.${encodeURIComponent(subId)}&scope=eq.all_access&source=eq.stripe`, {
            method: 'PATCH',
            body: JSON.stringify({ active: false }),
          });
        } else if (targetEmail) {
          await sbFetch(`vault_entitlements?email=ilike.${encodeURIComponent(targetEmail)}&scope=eq.all_access&source=eq.stripe`, {
            method: 'PATCH',
            body: JSON.stringify({ active: false }),
          });
        }
        if (targetEmail) {
          await sbFetch(`clients?email=ilike.${encodeURIComponent(targetEmail)}&active=eq.false`, {
            method: 'PATCH',
            body: JSON.stringify({ vault_access: false }),
          });
        }
        const lockReason = evt.type === 'invoice.payment_failed' ? 'payment_failed' : 'canceled';
        const subj = `Vault Pass Auto-Locked (${lockReason}): ${targetEmail || subId}`;
        await sendResend(
          COACH_EMAIL,
          subj,
          wrapClfEmail(
            'CLF Vault Auto-Locked',
            `Vault access revoked (${lockReason})`,
            `<p><b>Member:</b> ${esc(targetEmail || subId)}<br><b>Action:</b> All-Access Vault Pass locked immediately inside Supabase.</p>`,
            'Open Member Vault Studio',
            `${SITE_URL}/coach.html`,
          ),
        );
        await logAutomation('vault_locked', COACH_EMAIL, subj, 'sent', { email: targetEmail, reason: lockReason });
      } else if (evt.type !== 'customer.subscription.updated') {
        const nextStatus = evt.type === 'invoice.payment_failed' ? 'past_due' : 'canceled';
        if (email) {
          await sbFetch(`clients?email=ilike.${encodeURIComponent(email)}`, { method: 'PATCH', body: JSON.stringify({ billing_status: nextStatus }) });
        } else if (custId) {
          await sbFetch(`clients?stripe_customer_id=eq.${encodeURIComponent(custId)}`, { method: 'PATCH', body: JSON.stringify({ billing_status: nextStatus }) });
        }
        const subj = `Stripe Billing Alert (${nextStatus}): ${email || custId}`;
        await sendResend(COACH_EMAIL, subj, wrapClfEmail('Stripe Billing Alert', `Client subscription ${nextStatus}`, `<p>Account: <b>${esc(email || custId)}</b></p><p>Flagged automatically inside coach.html.</p>`, 'Open Coach Dashboard', `${SITE_URL}/coach.html`));
        await logAutomation('stripe_alert', COACH_EMAIL, subj, 'sent', { email, nextStatus });
      }
    }
    return new Response(JSON.stringify({ received: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  const urlObj = new URL(req.url);
  let body: Record<string, any> = {};
  if (rawBody) {
    try { body = JSON.parse(rawBody); } catch (_) { body = {}; }
  }
  if (req.method === 'GET' && urlObj.searchParams.get('action')) {
    urlObj.searchParams.forEach((val, key) => { body[key] = val; });
  }

  /* ------------------------------------------------------------------
     ROUTE 1B: Public marketing unsubscribe (unsubscribe.html + RFC 8058 one-click POST)
     ------------------------------------------------------------------ */
  if (body.action === 'unsubscribe' || urlObj.searchParams.get('action') === 'unsubscribe') {
    const e = lowerEmail(body.e || body.email || urlObj.searchParams.get('e'));
    const t = String(body.t || body.token || urlObj.searchParams.get('t') || '');
    const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
    if (!e || !t) return json({ ok: false, error: 'Missing link details' }, 400);
    if (t !== (await unsubToken(e))) return json({ ok: false, error: 'This unsubscribe link is invalid or expired' }, 403);
    await applyUnsubscribe(e);
    return json({ ok: true, email: e });
  }

  /* ------------------------------------------------------------------
     ROUTE 2: Supabase DB Webhook on public.intake_submissions INSERT
     ------------------------------------------------------------------ */
  if (body.type === 'INSERT' && body.table === 'intake_submissions' && body.record) {
    const r = body.record;
    const intakeKey = `intake_insert:${String(r.id || r.email || Date.now()).trim().toLowerCase()}`;
    const fullName = `${r.first_name || ''} ${r.last_name || ''}`.trim() || 'New Applicant';
    const flagged = Boolean(r.medical_clearance_required);
    const coachSubj = `New CLF Application: ${fullName}${flagged ? ' (PAR-Q+ Flagged)' : ''}`;
    const intakeLock = await claimEmailLock(intakeKey, 'intake_auto_reply', String(r.email || COACH_EMAIL), coachSubj, { intake_id: r.id || null });
    if (!intakeLock.claimed) {
      return new Response(JSON.stringify({ ok: true, deduped: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const coachSent = await sendResend(
      COACH_EMAIL,
      coachSubj,
      wrapClfEmail(
        'New Client Intake',
        `${fullName} submitted apply.html`,
        `<p><b>Plan:</b> ${r.selected_plan === 'monthly' ? 'Ongoing ($50/mo)' : '8-Week Intensive ($100)'}<br>
         <b>Email:</b> ${esc(r.email)}<br>
         <b>Stats:</b> Age ${esc(r.age)}, ${esc(r.height)}, ${esc(r.current_weight)} lb to ${esc(r.goal_weight)} lb (${esc(r.days_per_week)}d/wk)<br>
         <b>Equipment:</b> ${esc((r.equipment || []).join(', '))}<br>
         <b>PAR-Q+ Status:</b> ${flagged ? 'Medical Clearance Required' : 'All No (Cleared)'}</p>`,
        'Review Intake in Coach Dashboard ->',
        `${SITE_URL}/coach.html?view=intake`,
      ),
      r.email || COACH_EMAIL,
    );
    let clientOk = true;
    if (r.email) {
      const clientSubj = flagged
        ? 'Clash Lab Fitness: Application Received + Medical Clearance Step'
        : 'Clash Lab Fitness: Application Received + Reply With Your 3-Day Food Log';
      const clientHtml = flagged
        ? wrapClfEmail(
            'Onboarding Next Step',
            `Hey ${r.first_name || 'there'}, we received your application!`,
            `<p>Because one or more items on your PAR-Q+ screening was marked Yes, please reply to this email with a brief physician clearance note for resistance training along with a <b>3-Day Food Log</b> (everything you eat and drink across 3 typical days).</p>`,
          )
        : wrapClfEmail(
            'Onboarding Next Step',
            `Hey ${r.first_name || 'there'}, reply with your 3-Day Food Log!`,
            `<p>Your intake, PAR-Q+ screening, and waiver are locked in.</p><p><b>Next step:</b> Hit Reply on this email and send over your <b>3-Day Food Log</b> (3 typical days of meals, snacks, drinks, and rough portions) so I can dial in your custom Week 1 macros and training split inside the CLF Protocol app.</p>`,
          );
      const cSent = await sendResend(r.email, clientSubj, clientHtml);
      clientOk = cSent.ok;
    }
    await finalizeEmailLock(intakeLock.logId, coachSent.ok || clientOk);
    return new Response(JSON.stringify({ ok: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ------------------------------------------------------------------
     ROUTE 3: Public Trade Show / QR Calculator Blueprint Email
     ------------------------------------------------------------------ */
  if (body.action === 'expo_macro_audit' && body.lead?.email) {
    const l = body.lead;
    const cleanLeadEmail = String(l.email || '').trim().toLowerCase();
    const subj = `${l.first_name || 'Your'} CLF Custom Macro & Split Blueprint (${l.calories} kcal)`;
    const expoLock = await claimEmailLock(
      `expo_blueprint:${cleanLeadEmail}:${Math.floor(Date.now() / 60000)}`,
      'expo_blueprint',
      cleanLeadEmail,
      subj,
    );
    if (!expoLock.claimed) {
      return new Response(JSON.stringify({ ok: true, deduped: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const applyQs = new URLSearchParams({
      first_name: l.first_name || '',
      email: l.email || '',
      age: String(l.age || ''),
      height: l.height_label || '',
      weight: String(l.weight_lb || ''),
      goal_weight: String(l.goal_weight_lb || l.weight_lb || ''),
      days: String(l.days_per_week || 4),
    }).toString();
    const html = wrapClfEmail(
      'CLF Custom Blueprint',
      `Here are your numbers, ${l.first_name || 'friend'}`,
      `<p>Based on your stats and ${esc(l.days_per_week)} training days/week, here is your Clash Lab Fitness starting target:</p>
       <div style="padding:14px 16px;background:#111917;border:1px solid #233D37;border-radius:12px;margin:14px 0;font-family:monospace;font-size:14px;color:#ECF3F2">
         <b>Daily Calories:</b> ${esc(l.calories)} kcal<br>
         <b>Protein:</b> ${esc(l.protein_g)}g &middot; <b>Carbs:</b> ${esc(l.carbs_g)}g &middot; <b>Fats:</b> ${esc(l.fats_g)}g<br>
         <b>Hydration:</b> ${esc(l.water_oz)} oz water + 5g Creatine Monohydrate<br>
         <b>Recommended Split:</b> ${esc(l.recommended_split)}
       </div>
       <p>Want me to build your exact 8-week exercise selection, progressive overload targets, and custom macros inside the <b>CLF Protocol</b> app? Tap below (your stats are already pre-filled):</p>`,
      'Apply for 1-on-1 Coaching ->',
      `${SITE_URL}/apply.html?${applyQs}`,
    );
    const [sent] = await Promise.all([
      sendResend(l.email, subj, html),
      syncToResendGeneral(l.email, l.first_name),
    ]);
    await finalizeEmailLock(expoLock.logId, sent.ok);
    return new Response(JSON.stringify({ ok: sent.ok }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ------------------------------------------------------------------
     ROUTE 3B: Guaranteed 6-Digit In-App Verification Code & Password Setup
     Generates & verifies a true 6-digit code independent of GoTrue OTP length
     ------------------------------------------------------------------ */
  if (body.action === 'request_login_code' && body.email) {
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const isPwSetup = body.purpose !== 'code_only';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return new Response(JSON.stringify({ ok: false, error: 'Enter a valid email address.' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    try {
      const bRes = await sbFetch(`banned_emails?email=ilike.${encodeURIComponent(cleanEmail)}&select=email&limit=1`);
      const bRows = bRes.ok ? await bRes.json() : [];
      if (Array.isArray(bRows) && bRows.length > 0) {
        return new Response(JSON.stringify({ ok: false, error: 'This account has been suspended. Contact support@clashlabfitness.com.' }), { status: 403, headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
    } catch (_) {}

    const recentCutoff = new Date(Date.now() - 15000).toISOString();
    try {
      const tRes = await sbFetch(`automation_logs?event_type=eq.login_code&recipient_email=ilike.${encodeURIComponent(cleanEmail)}&created_at=gte.${encodeURIComponent(recentCutoff)}&select=id&limit=1`);
      const tRows = tRes.ok ? await tRes.json() : [];
      if (Array.isArray(tRows) && tRows.length > 0) {
        return new Response(JSON.stringify({ ok: true, throttled: true, codeLength: 6 }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
    } catch (_) {}

    const authGen = await generateAuthLinkAndOtp(cleanEmail, `${SITE_URL}/client.html?set_password=1`);
    const { sixDigitCode } = await issueSixDigitLoginCode(cleanEmail, 30, authGen.userId || null);

    const subj = isPwSetup
      ? `${sixDigitCode} is your CLF Protocol 6-digit setup code`
      : `${sixDigitCode} is your CLF Protocol 6-digit verification code`;
    const html = wrapClfEmail(
      isPwSetup ? 'Create Your App Password' : 'CLF Protocol Verification Code',
      'Enter this 6-digit code inside the app',
      `<p>Enter the <b>6-digit verification code</b> below right inside the <b>CLF Protocol</b> app${isPwSetup ? ' along with your new password, then tap <b>Save Password &amp; Sign In</b>' : ' to sign directly into your portal'}:</p>
       <div style="margin:18px 0;padding:18px 16px;background:#111917;border:1.5px solid #25D6B2;border-radius:14px;text-align:center;font-family:monospace;font-size:34px;font-weight:800;letter-spacing:.24em;color:#25D6B2">${esc(sixDigitCode)}</div>
       <p style="font-size:13.5px;color:#9BB0AC">Once your password is saved, Face ID / Keychain will sign you into the iOS and Android app in one tap every time.</p>`,
      'Or Set Password on Web ->',
      authGen.actionLink || `${SITE_URL}/client.html?set_password=1`,
    );
    const sent = await sendResend(cleanEmail, subj, html);
    return new Response(JSON.stringify({ ok: sent.ok, codeLength: 6 }), { status: sent.ok ? 200 : 500, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  if (body.action === 'verify_login_code' && body.email && body.code) {
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const cleanCode = String(body.code || '').replace(/\D+/g, '').trim();
    const newPassword = typeof body.new_password === 'string' ? body.new_password : '';

    if (cleanCode.length !== 6) {
      return new Response(JSON.stringify({ ok: false, fallback_gotrue: true, error: 'Non-6-digit code; try GoTrue fallback.' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    // Brute-force guard: max 6 failed attempts per email in 15 minutes
    const failCutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const failRes = await sbFetch(`automation_logs?event_type=eq.login_code_fail&recipient_email=ilike.${encodeURIComponent(cleanEmail)}&created_at=gte.${encodeURIComponent(failCutoff)}&select=id&limit=7`);
    const failRows = failRes.ok ? await failRes.json() : [];
    if (Array.isArray(failRows) && failRows.length >= 6) {
      return new Response(JSON.stringify({ ok: false, error: 'Too many failed code attempts. Tap Resend code for a fresh 6-digit code.' }), { status: 429, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    const validCutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    const lRes = await sbFetch(`automation_logs?event_type=eq.login_code&status=eq.sent&recipient_email=ilike.${encodeURIComponent(cleanEmail)}&created_at=gte.${encodeURIComponent(validCutoff)}&select=id,created_at,metadata&order=created_at.desc&limit=8`);
    const lRows = lRes.ok ? await lRes.json() : [];
    const candidateHash = await hashLoginCode(cleanEmail, cleanCode);
    const nowMs = Date.now();

    const matchedRow = Array.isArray(lRows)
      ? lRows.find((r: { metadata?: { code_hash?: string; expires_at?: string } }) => {
          if (!r?.metadata?.code_hash || r.metadata.code_hash !== candidateHash) return false;
          if (r.metadata.expires_at && Date.parse(r.metadata.expires_at) < nowMs) return false;
          return true;
        })
      : null;

    if (!matchedRow) {
      await logAutomation('login_code_fail', cleanEmail, 'Invalid 6-digit code attempt', 'failed', {});
      return new Response(JSON.stringify({ ok: false, fallback_gotrue: true, error: 'Invalid or expired 6-digit code. Tap Resend code for a fresh one.' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    // Burn the single-use code immediately
    await sbFetch(`automation_logs?id=eq.${encodeURIComponent(String(matchedRow.id))}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'verified' }),
    });

    const authGen = await generateAuthLinkAndOtp(cleanEmail, `${SITE_URL}/client.html`);
    if (!authGen.ok) {
      return new Response(JSON.stringify({ ok: false, error: 'Account provisioning error. Please try again.' }), { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    let pwSaved = false;
    if (newPassword && newPassword.length >= 6 && authGen.userId) {
      const sbUrl = Deno.env.get('SUPABASE_URL')!;
      const srKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const pwRes = await fetch(`${sbUrl}/auth/v1/admin/users/${encodeURIComponent(authGen.userId)}`, {
        method: 'PUT',
        headers: {
          'apikey': srKey,
          'Authorization': `Bearer ${srKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: newPassword, email_confirm: true }),
      });
      pwSaved = pwRes.ok;
    }

    return new Response(JSON.stringify({
      ok: true,
      token_hash: authGen.hashedToken,
      password_saved: pwSaved,
    }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ------------------------------------------------------------------
     ROUTE 3B-2: Link Apple "Hide My Email" / Alternate Google Login to Coaching Profile
     Verifies 6-digit code sent to coaching_email and binds auth_user_id on public.clients
     ------------------------------------------------------------------ */
  if (body.action === 'link_coaching_email' && body.coaching_email && body.code) {
    const authHdr = req.headers.get('Authorization') || '';
    if (!authHdr.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ ok: false, error: 'Please sign in first.' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const sbUrl = Deno.env.get('SUPABASE_URL')!;
    const srKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const uRes = await fetch(`${sbUrl}/auth/v1/user`, {
      headers: { 'apikey': srKey, 'Authorization': authHdr },
    });
    if (!uRes.ok) {
      return new Response(JSON.stringify({ ok: false, error: 'Session expired. Sign in again and retry.' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const authUser = await uRes.json();
    const uid = String(authUser?.id || '').trim();
    const targetEmail = String(body.coaching_email || '').trim().toLowerCase();
    const cleanCode = String(body.code || '').replace(/\D+/g, '').trim();

    if (!uid || cleanCode.length !== 6) {
      return new Response(JSON.stringify({ ok: false, error: 'Enter the 6-digit verification code sent to your coaching email.' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    const validCutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    const lRes = await sbFetch(`automation_logs?event_type=eq.login_code&status=eq.sent&recipient_email=ilike.${encodeURIComponent(targetEmail)}&created_at=gte.${encodeURIComponent(validCutoff)}&select=id,metadata&order=created_at.desc&limit=6`);
    const lRows = lRes.ok ? await lRes.json() : [];
    const candidateHash = await hashLoginCode(targetEmail, cleanCode);
    const nowMs = Date.now();
    const matchedRow = Array.isArray(lRows)
      ? lRows.find((r: { metadata?: { code_hash?: string; expires_at?: string } }) => {
          if (!r?.metadata?.code_hash || r.metadata.code_hash !== candidateHash) return false;
          if (r.metadata.expires_at && Date.parse(r.metadata.expires_at) < nowMs) return false;
          return true;
        })
      : null;

    if (!matchedRow) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid or expired 6-digit code.' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    // Look up active coaching row matching targetEmail
    const cRes = await sbFetch(`clients?email=ilike.${encodeURIComponent(targetEmail)}&select=*&order=created_at.asc`);
    const cRows = cRes.ok ? await cRes.json() : [];
    const coachingRow = Array.isArray(cRows)
      ? cRows.find((c: Record<string, unknown>) => c.account_tier !== 'explorer' && !c.banned)
      : null;

    if (!coachingRow) {
      return new Response(JSON.stringify({ ok: false, error: `No active 1-on-1 coaching program found under ${targetEmail}.` }), { status: 404, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    await sbFetch(`automation_logs?id=eq.${encodeURIComponent(String(matchedRow.id))}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'verified' }),
    });

    // Clean up temporary auto-created Explorer row for this Apple/Google auth user before binding
    await sbFetch(`clients?auth_user_id=eq.${encodeURIComponent(uid)}&account_tier=eq.explorer`, { method: 'DELETE' }).catch(() => {});

    const bindRes = await sbFetch(`clients?id=eq.${encodeURIComponent(String(coachingRow.id))}`, {
      method: 'PATCH',
      body: JSON.stringify({ auth_user_id: uid }),
    });
    if (!bindRes.ok) {
      return new Response(JSON.stringify({ ok: false, error: 'Could not bind coaching profile. Contact Coach Kyle.' }), { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({ ok: true, client_id: coachingRow.id, full_name: coachingRow.full_name }), {
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }

  /* ------------------------------------------------------------------
     ROUTE 3C: Zero-Header 1-URL Wearable Sync Webhook (GET or POST)
     Works with Apple Health (iOS Shortcuts), Android Health Connect, Garmin, Whoop & Oura
     ------------------------------------------------------------------ */
  if (body.action === 'wearable_sync' || urlObj.searchParams.get('action') === 'wearable_sync') {
    const syncToken = String(body.token || body.p_token || urlObj.searchParams.get('token') || '').trim();
    if (!syncToken || syncToken.length < 6) {
      return new Response(JSON.stringify({ ok: false, error: 'Missing wearable sync token.' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const cRes = await sbFetch(`clients?health_sync_token=eq.${encodeURIComponent(syncToken)}&select=id,full_name,banned&limit=1`);
    const cRows = cRes.ok ? await cRes.json() : [];
    const client = Array.isArray(cRows) ? cRows[0] : null;
    if (!client || client.banned) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid or inactive wearable sync token.' }), { status: 403, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    const rawDate = String(body.date || body.p_date || '').trim();
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : new Date().toISOString().slice(0, 10);
    const rawSource = String(body.source || 'apple_health').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'apple_health';

    const numIn = (val: unknown, min: number, max: number, dec = 0): number | null => {
      if (val === undefined || val === null || String(val).trim() === '') return null;
      const cleaned = String(val).replace(/[^0-9.-]/g, '');
      const n = Number(cleaned);
      if (!Number.isFinite(n) || n < min || n > max) return null;
      return dec > 0 ? Number(n.toFixed(dec)) : Math.round(n);
    };

    const wWeight = numIn(body.weight ?? body.p_weight, 50, 600, 1);
    const wSteps = numIn(body.steps ?? body.p_steps, 0, 100000, 0);
    const wSleep = numIn(body.sleep_hrs ?? body.sleep ?? body.p_sleep, 0, 24, 2);
    const wActiveKcal = numIn(body.active_kcal ?? body.active_calories ?? body.p_active_calories, 0, 10000, 0);
    const wRhr = numIn(body.resting_hr ?? body.rhr, 30, 200, 0);
    const wHrv = numIn(body.hrv_ms ?? body.hrv, 5, 300, 1);
    const wCal = numIn(body.calories, 0, 10000, 0);
    const wPro = numIn(body.protein, 0, 500, 0);
    const wWat = numIn(body.water_oz, 0, 500, 0);

    // Fetch existing row for today so partial wearable syncs preserve manual macros/notes
    const exRes = await sbFetch(`checkins?client_id=eq.${encodeURIComponent(client.id)}&date=eq.${encodeURIComponent(dateStr)}&select=*&limit=1`);
    const exRows = exRes.ok ? await exRes.json() : [];
    const existing = (Array.isArray(exRows) && exRows[0]) ? exRows[0] : {};

    const mergedBase: Record<string, unknown> = {
      client_id: client.id,
      date: dateStr,
      weight: wWeight ?? existing.weight ?? null,
      steps: wSteps ?? existing.steps ?? null,
      sleep_hrs: wSleep ?? existing.sleep_hrs ?? null,
      calories: wCal ?? existing.calories ?? null,
      protein: wPro ?? existing.protein ?? null,
      water_oz: wWat ?? existing.water_oz ?? null,
      energy: existing.energy ?? null,
      joint_comfort: existing.joint_comfort ?? null,
      notes: existing.notes ?? '',
      source: existing.source && existing.source === 'manual' ? 'mixed' : rawSource,
      updated_at: new Date().toISOString(),
    };

    const fullPayload: Record<string, unknown> = {
      ...mergedBase,
      active_kcal: wActiveKcal ?? existing.active_kcal ?? null,
      resting_hr: wRhr ?? existing.resting_hr ?? null,
      hrv_ms: wHrv ?? existing.hrv_ms ?? null,
      wearable_synced_at: new Date().toISOString(),
    };

    let upRes = await sbFetch('checkins?on_conflict=client_id,date', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(fullPayload),
    });
    if (!upRes.ok) {
      // Backwards-compatible fallback if extended wearable SQL columns have not been added yet
      upRes = await sbFetch('checkins?on_conflict=client_id,date', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(mergedBase),
      });
    }

    try {
      await sbFetch(`clients?id=eq.${encodeURIComponent(client.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ last_wearable_source: rawSource, last_wearable_sync_at: new Date().toISOString() }),
      });
    } catch (_) {}

    if (!upRes.ok) {
      const errTxt = await upRes.text().catch(() => 'Upsert failed');
      return new Response(JSON.stringify({ ok: false, error: errTxt }), { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({
      ok: true,
      client: client.full_name,
      date: dateStr,
      source: rawSource,
      synced: { weight: fullPayload.weight, steps: fullPayload.steps, sleep_hrs: fullPayload.sleep_hrs, active_kcal: fullPayload.active_kcal, resting_hr: fullPayload.resting_hr, hrv_ms: fullPayload.hrv_ms },
    }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ------------------------------------------------------------------
     ROUTE 3D: Instant Coach <-> Client Chat Notification Engine
     Triggered by SQL trigger (on_clf_message_created) AND/OR app fetch, deduplicated & debounced
     ------------------------------------------------------------------ */
  if (body.action === 'notify_chat_message' && body.client_id && (body.body || body.media_type)) {
    const clientId = String(body.client_id || '').trim();
    const msgId = String(body.message_id || '').trim();
    const senderRole = body.sender_role === 'coach' ? 'coach' : 'client';
    const mediaType = body.media_type === 'video' ? 'video' : body.media_type === 'image' ? 'image' : '';
    const mediaLabel = mediaType === 'video' ? 'Video attached' : mediaType === 'image' ? 'Photo attached' : '';
    const rawMsgText = String(body.body || '').trim();
    const msgText = rawMsgText
      .replace(/(\d+\.\d*?[1-9])0+(\s*lb\b)/gi, '$1$2')
      .replace(/(\d+)\.0+(\s*lb\b)/gi, '$1$2');
    const displayMsgText = msgText || (mediaType === 'video' ? 'Shared a video in Coach Chat.' : mediaType === 'image' ? 'Shared a photo in Coach Chat.' : '');
    const mediaPillHtml = mediaLabel
      ? `<div style="display:inline-block;margin-bottom:${msgText ? '8px' : '0'};padding:3px 9px;border-radius:999px;background:#16302B;border:1px solid #2A5B51;color:#25D6B2;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase">${esc(mediaLabel)}</div>${msgText ? '<br>' : ''}`
      : '';
    const isGoalPivotReq = /^\s*Goal Pivot Request:/i.test(msgText);
    const isCoachingWin = /^\s*Coaching Win\b/i.test(msgText);

    // Verify authenticity: either confirm message_id exists in public.messages (created within 10 mins) OR valid Coach JWT
    let verified = false;
    if (msgId) {
      const mRes = await sbFetch(`messages?id=eq.${encodeURIComponent(msgId)}&client_id=eq.${encodeURIComponent(clientId)}&select=id,sender_role,created_at&limit=1`);
      const mRows = mRes.ok ? await mRes.json() : [];
      if (Array.isArray(mRows) && mRows[0]) {
        const ageMs = Date.now() - Date.parse(mRows[0].created_at || '');
        if (!Number.isNaN(ageMs) && ageMs < 600000) verified = true;
      }
    }
    if (!verified && (await verifyCoachJwt(req.headers.get('Authorization')))) {
      verified = true;
    }
    if (!verified) {
      return new Response(JSON.stringify({ ok: false, error: 'Unverified chat notification.' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    // Deduplicate exact message_id and debounce rapid multi-bubble bursts (90s window per thread+direction; never debounce Goal Pivot Requests)
    const recentIso = new Date(Date.now() - 180000).toISOString();
    try {
      const lRes = await sbFetch(`automation_logs?event_type=eq.chat_notify&created_at=gte.${encodeURIComponent(recentIso)}&select=id,created_at,metadata&order=created_at.desc&limit=15`);
      const lRows = lRes.ok ? await lRes.json() : [];
      if (Array.isArray(lRows)) {
        for (const lg of lRows) {
          const meta = lg?.metadata || {};
          if (msgId && meta.message_id === msgId) {
            return new Response(JSON.stringify({ ok: true, deduped: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
          }
          const ageSec = (Date.now() - Date.parse(lg.created_at || '')) / 1000;
          if (!isGoalPivotReq && meta.client_id === clientId && meta.sender_role === senderRole && ageSec < 90) {
            return new Response(JSON.stringify({ ok: true, debounced: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
          }
        }
      }
    } catch (_) {}

    let cRes = await sbFetch(`clients?id=eq.${encodeURIComponent(clientId)}&select=id,full_name,email,phase,banned,notification_prefs&limit=1`);
    if (!cRes.ok) cRes = await sbFetch(`clients?id=eq.${encodeURIComponent(clientId)}&select=id,full_name,email,phase&limit=1`);
    const cRows = cRes.ok ? await cRes.json() : [];
    const client = Array.isArray(cRows) ? cRows[0] : null;
    if (!client || client.banned) {
      return new Response(JSON.stringify({ ok: true, skipped: 'no_active_client' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    if (senderRole === 'coach') {
      const toEmail = String(client.email || '').trim().toLowerCase();
      const prefs = client.notification_prefs || {};
      if (!toEmail || !toEmail.includes('@') || prefs.email_chat === false) {
        return new Response(JSON.stringify({ ok: true, skipped: 'client_email_disabled_or_missing' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
      const first = String(client.full_name || 'there').trim().split(/\s+/)[0] || 'there';
      const subj = `New message from Coach Kyle | CLF Protocol`;
      const lockKey = msgId
        ? `chat_msg:${msgId}`
        : `chat_burst:${clientId}:coach:${Math.floor(Date.now() / 90000)}`;
      const chatLock = await claimEmailLock(lockKey, 'chat_notify', toEmail, subj, {
        message_id: msgId,
        client_id: clientId,
        sender_role: 'coach',
        media_type: mediaType || null,
      });
      if (!chatLock.claimed) {
        return new Response(JSON.stringify({ ok: true, deduped: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
      const html = wrapClfEmail(
        'Direct Coach Message',
        `Coach Kyle sent you a message, ${first}`,
        `<div style="padding:15px 16px;background:#111917;border-left:3px solid #25D6B2;border-radius:10px;margin:12px 0;color:#F4F7F6;white-space:pre-wrap">${mediaPillHtml}${msgText ? esc(msgText) : esc(displayMsgText)}</div>
         <p style="font-size:13.5px;color:#9BB0AC">Open the <b>CLF Protocol</b> app on your phone (Chat tab) or tap below to view and reply directly.</p>`,
        'Open Chat & Reply ->',
        `${SITE_URL}/client.html?tab=chat`,
      );
      const sent = await sendResend(toEmail, subj, html);
      await finalizeEmailLock(chatLock.logId, sent.ok);
      return new Response(JSON.stringify({ ok: sent.ok }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    } else {
      const cName = String(client.full_name || 'Client').trim();
      const cEmail = String(client.email || '').trim();
      const replyChatUrl = `${SITE_URL}/coach.html?client=${encodeURIComponent(clientId)}&tab=messages`;
      const pivotStudioUrl = `${SITE_URL}/coach.html?client=${encodeURIComponent(clientId)}&pivot=1`;
      const overviewUrl = `${SITE_URL}/coach.html?client=${encodeURIComponent(clientId)}&tab=overview`;
      const subj = isGoalPivotReq
        ? `Goal Pivot Request from ${cName} | CLF Protocol`
        : isCoachingWin
          ? `Coaching Win from ${cName} | CLF Protocol`
          : mediaType
            ? `New CLF ${mediaType === 'video' ? 'Video' : 'Photo'} from ${cName}`
            : `New CLF Chat from ${cName}`;
      const eyebrow = isGoalPivotReq ? 'Goal Pivot Request' : isCoachingWin ? 'Client Win Logged' : mediaType ? 'Client Media Shared' : 'Client Chat Alert';
      const heading = isGoalPivotReq
        ? `${cName} requested a Goal & Macro Pivot`
        : isCoachingWin
          ? `${cName} shared a Coaching Win`
          : mediaType
            ? `${cName} shared a ${mediaType} in CLF Protocol`
            : `${cName} messaged you in CLF Protocol`;
      const primaryLabel = isGoalPivotReq ? 'Review Pivot in Coach Dashboard ->' : 'Reply in Coach Dashboard ->';
      const primaryUrl = isGoalPivotReq ? pivotStudioUrl : replyChatUrl;
      const secondaryLabel = isGoalPivotReq ? 'Reply in Coach Dashboard ->' : 'Open Client Overview ->';
      const secondaryUrl = isGoalPivotReq ? replyChatUrl : overviewUrl;

      const lockKey = msgId
        ? `chat_msg:${msgId}`
        : `chat_burst:${clientId}:client:${isGoalPivotReq ? 'pivot:' : ''}${Math.floor(Date.now() / 90000)}`;
      const chatLock = await claimEmailLock(lockKey, 'chat_notify', COACH_EMAIL, subj, {
        message_id: msgId,
        client_id: clientId,
        sender_role: 'client',
        is_goal_pivot: isGoalPivotReq,
        media_type: mediaType || null,
      });
      if (!chatLock.claimed) {
        return new Response(JSON.stringify({ ok: true, deduped: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
      const html = wrapClfEmail(
        eyebrow,
        heading,
        `<div style="padding:15px 16px;background:#111917;border-left:3px solid #25D6B2;border-radius:10px;margin:12px 0;color:#F4F7F6;white-space:pre-wrap">${mediaPillHtml}${msgText ? esc(msgText) : esc(displayMsgText)}</div>
         <p style="font-size:13px;color:#9BB0AC;margin:10px 0 0">${esc(client.phase || 'CLF Protocol')}${cEmail ? ` &middot; ${esc(cEmail)}` : ''}</p>
         <p style="font-size:12.5px;color:#7F9692;margin:6px 0 0">${isGoalPivotReq ? 'Tap below to open the Goal &amp; Macro Pivot Studio pre-filled with their request, or jump straight into their Direct Chat.' : 'Tap below to view and reply inside Coach HQ.'}</p>`,
        primaryLabel,
        primaryUrl,
        secondaryLabel,
        secondaryUrl,
      );
      const sent = await sendResend(COACH_EMAIL, subj, html, cEmail || COACH_EMAIL);
      await finalizeEmailLock(chatLock.logId, sent.ok);
      return new Response(JSON.stringify({ ok: sent.ok }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
  }

  /* ------------------------------------------------------------------
     ROUTE 3B: Automatic Coach PR Alert (Verified Against workout_sets)
     Fires when a coaching client logs a genuine new PR even if they do
     not tap "Share a Win". Skips Explorer accounts and deduplicates per
     client + week + exercise over 24 hours.
     ------------------------------------------------------------------ */
  if (body.action === 'notify_client_pr' && body.client_id && body.exercise_name && body.week && body.set_num) {
    const clientId = String(body.client_id || '').trim();
    const weekNum = Number(body.week);
    const setNum = Number(body.set_num);
    const dayName = String(body.day_name || '').trim();
    const exerciseName = String(body.exercise_name || '').trim().slice(0, 120);
    if (!clientId || !exerciseName || !Number.isFinite(weekNum) || weekNum < 2 || !Number.isFinite(setNum) || setNum < 1) {
      return new Response(JSON.stringify({ ok: true, skipped: 'invalid_pr_payload' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    // 1. Verify active coaching client (never alert on Explorer / banned / inactive accounts)
    const cRes = await sbFetch(`clients?id=eq.${encodeURIComponent(clientId)}&select=id,full_name,email,phase,split,active,banned,account_tier&limit=1`);
    const cRows = cRes.ok ? await cRes.json() : [];
    const cli = Array.isArray(cRows) ? cRows[0] : null;
    if (!cli || cli.banned || cli.active === false || cli.account_tier === 'explorer') {
      return new Response(JSON.stringify({ ok: true, skipped: 'non_coaching_client' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    // 2. Verify the completed set exists in workout_sets and was logged within the last 10 minutes
    let setUrl = `workout_sets?client_id=eq.${encodeURIComponent(clientId)}&week=eq.${weekNum}&exercise_name=eq.${encodeURIComponent(exerciseName)}&set_num=eq.${setNum}&done=eq.true&select=id,week,day_name,exercise_name,set_num,weight,reps,rpe,logged_at&order=logged_at.desc&limit=1`;
    if (dayName) setUrl += `&day_name=eq.${encodeURIComponent(dayName)}`;
    const sRes = await sbFetch(setUrl);
    const sRows = sRes.ok ? await sRes.json() : [];
    const curSet = Array.isArray(sRows) ? sRows[0] : null;
    if (!curSet) {
      return new Response(JSON.stringify({ ok: false, error: 'Unverified PR set.' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const ageMs = Date.now() - Date.parse(curSet.logged_at || '');
    if (Number.isNaN(ageMs) || ageMs > 600000) {
      return new Response(JSON.stringify({ ok: true, skipped: 'stale_pr_set' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    // 3. Re-verify PR on server against prior weeks for the same exercise
    const pRes = await sbFetch(`workout_sets?client_id=eq.${encodeURIComponent(clientId)}&week=lt.${weekNum}&done=eq.true&select=exercise_name,weight,reps`);
    const pRows = pRes.ok ? await pRes.json() : [];
    const exLow = exerciseName.toLowerCase();
    const prior = (Array.isArray(pRows) ? pRows : []).filter((r: Record<string, unknown>) => String(r.exercise_name || '').toLowerCase() === exLow);
    const calcE1 = (w: number, r: number) => (!w || !r) ? 0 : (r === 1 ? w : w * (1 + r / 30));
    const curW = Number(curSet.weight || 0);
    const curR = Number(curSet.reps || 0);
    const isBw = Boolean(body.is_bodyweight) || !(curW > 0);

    let prevBest = 0;
    let curVal = 0;
    let deltaVal = 0;
    let metricLabel = '';
    if (isBw) {
      prevBest = prior.reduce((m: number, r: Record<string, unknown>) => Math.max(m, Number(r.reps || 0)), 0);
      curVal = curR;
      if (!(prevBest > 0 && curVal > prevBest)) {
        return new Response(JSON.stringify({ ok: true, skipped: 'not_a_rep_pr' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
      deltaVal = curVal - prevBest;
      metricLabel = `+${deltaVal} rep${deltaVal === 1 ? '' : 's'} PR`;
    } else {
      prevBest = prior.reduce((m: number, r: Record<string, unknown>) => Math.max(m, calcE1(Number(r.weight || 0), Number(r.reps || 0))), 0);
      curVal = calcE1(curW, curR);
      if (!(prevBest > 0 && curVal > prevBest + 0.5)) {
        return new Response(JSON.stringify({ ok: true, skipped: 'not_an_e1rm_pr' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
      }
      deltaVal = Math.max(1, Math.round(curVal - prevBest));
      metricLabel = `+${deltaVal} lb e1RM PR`;
    }

    // 4. Deduplicate per client + week + exercise over 24 hours so multiple PR sets in one lift send 1 clean alert
    const lockKey = `client_pr:${clientId}:wk${weekNum}:${exLow.replace(/[^a-z0-9]+/g, '_').slice(0, 48)}`;
    const since24h = new Date(Date.now() - 86400000).toISOString();
    const recentRes = await sbFetch(`automation_logs?event_type=eq.client_pr&created_at=gte.${encodeURIComponent(since24h)}&select=id,metadata&limit=40`);
    const recentRows = recentRes.ok ? await recentRes.json() : [];
    if (Array.isArray(recentRows) && recentRows.some((r: Record<string, unknown>) => String((r.metadata as Record<string, unknown> | null)?.dedupe_key || '') === lockKey)) {
      return new Response(JSON.stringify({ ok: true, deduped: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    const cName = String(cli.full_name || 'Client').trim();
    const first = cName.split(/\s+/)[0] || 'Client';
    const cEmail = String(cli.email || '').trim();
    const setSummary = isBw
      ? `${curR} reps (Bodyweight)${curSet.rpe != null ? ` @ RPE ${curSet.rpe}` : ''}`
      : `${curW} lb x ${curR} reps${curSet.rpe != null ? ` @ RPE ${curSet.rpe}` : ''}`;
    const compLine = isBw
      ? `${prevBest} reps -> ${curVal} reps (${metricLabel})`
      : `${Math.round(prevBest)} lb -> ${Math.round(curVal)} lb est. 1RM (${metricLabel})`;

    const subj = `Client PR Alert: ${cName} hit ${exerciseName} (${metricLabel})`;
    const prLock = await claimEmailLock(lockKey, 'client_pr', COACH_EMAIL, subj, {
      client_id: clientId,
      week: weekNum,
      day_name: curSet.day_name || dayName,
      exercise_name: exerciseName,
      set_num: setNum,
      dedupe_key: lockKey,
    });
    if (!prLock.claimed) {
      return new Response(JSON.stringify({ ok: true, deduped: true }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    const html = wrapClfEmail(
      'Automatic Client PR Alert',
      `${first} just hit a new PR on ${exerciseName}`,
      `<p><b>${esc(cName)}</b> logged a new personal record inside CLF Protocol (auto-detected even if they did not submit a Coaching Win).</p>
       <div style="padding:14px 16px;background:#111917;border-left:3px solid #25D6B2;border-radius:8px;margin:14px 0;color:#F4F7F6;font-size:14px;line-height:1.65">
         <b>Exercise:</b> ${esc(exerciseName)}<br>
         <b>Set Logged:</b> ${esc(setSummary)} (Week ${weekNum}${curSet.day_name ? ` · ${esc(curSet.day_name)}` : ''})<br>
         <b>PR Jump:</b> <span style="color:#25D6B2;font-weight:700">${esc(compLine)}</span>
       </div>
       <p style="font-size:13px;color:#9BB0AC">Jump into your Coach Dashboard Today queue to drop a 1-tap congrats message while it is fresh.</p>`,
      'Open Coach Dashboard ->',
      `${SITE_URL}/coach.html`,
    );
    const sent = await sendResend(COACH_EMAIL, subj, html, cEmail || COACH_EMAIL);
    await finalizeEmailLock(prLock.logId, sent.ok);
    return new Response(JSON.stringify({ ok: sent.ok }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* Verify Coach JWT, or a pg_cron call that carries the shared cron secret.
     Cron auth only unlocks the scheduled routes, never coach email or broadcast routes. */
  const CRON_ACTIONS = new Set(['sunday_checkin_nudge', 'monday_coach_digest', 'daily_lifecycle_check']);
  const cronSecret = Deno.env.get('CLF_CRON_SECRET') || '';
  const isCron = body.source === 'pg_cron'
    && CRON_ACTIONS.has(String(body.action || ''))
    && cronSecret.length >= 32
    && safeEqual(req.headers.get('x-clf-cron-secret') || '', cronSecret);
  const isCoach = isCron || (await verifyCoachJwt(req.headers.get('Authorization')));
  if (!isCoach) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ------------------------------------------------------------------
     ROUTE 4: 1-Click Branded Coach Emails from coach.html
     ------------------------------------------------------------------ */
  if (body.action === 'coach_send_email' && body.to) {
    const cleanTo = String(body.to || '').trim().toLowerCase();
    const tmplKey = String(body.template || 'coach_email').trim();
    const coachLock = await claimEmailLock(
      `coach_email:${tmplKey}:${cleanTo}:${Math.floor(Date.now() / 45000)}`,
      tmplKey,
      cleanTo,
      `Coach email (${tmplKey})`,
    );
    if (!coachLock.claimed) {
      return new Response(JSON.stringify({ ok: true, deduped: true, message: 'Already sent moments ago (duplicate suppressed).' }), {
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    }
    const first = String(body.name || 'there').split(/\s+/)[0];
    let subj = 'Update from Coach Kyle | Clash Lab Fitness';
    let html = '';

    if (body.template === 'app_invite') {
      const authGen = await generateAuthLinkAndOtp(body.to, `${SITE_URL}/client.html?set_password=1`);
      const { sixDigitCode } = await issueSixDigitLoginCode(body.to, 2880, authGen.userId || null);
      const otpBox = `<div style="margin:14px 0;padding:12px 14px;background:#111917;border:1px solid #233D37;border-radius:10px;font-size:13px;color:#C4D3D0"><b>6-Digit App Setup Code:</b> <span style="font-family:monospace;font-size:18px;font-weight:800;letter-spacing:.14em;color:#25D6B2;margin-left:6px">${esc(sixDigitCode)}</span></div>`;
      subj = 'Your Custom CLF Protocol App & Week 1 Split Are Live';
      html = wrapClfEmail(
        'Welcome to CLF Protocol',
        `Let's get to work, ${first}!`,
        `<p>Your custom training split, macro targets, supplement stack, and form demos are loaded inside the <b>CLF Protocol</b> app.</p>
         <p><b>Fastest setup (30 seconds):</b><br>
         1. <b>iPhone / iPad:</b> <a href="https://apps.apple.com/us/app/clf-protocol/id6840378009" style="color:#2DD4BF;font-weight:700">Download on the Apple App Store</a>.<br>
         2. <b>Android:</b> <a href="https://play.google.com/store/apps/details?id=com.clashlabfitness.clfprotocol" style="color:#2DD4BF;font-weight:700">Get it on Google Play</a>.<br>
         3. Open the app and sign in with 1-tap Apple/Google, or tap <b>Set Password</b> with <b>${esc(body.to)}</b> + the 6-digit code below:</p>
         ${otpBox}
         <p style="font-size:13px;color:#9BB0AC">Prefer setting your password in your browser first? Tap the button below:</p>`,
        'Set Your App Password on Web ->',
        authGen.actionLink,
      );
    } else if (body.template === 'password_setup') {
      const authGen = await generateAuthLinkAndOtp(body.to, `${SITE_URL}/client.html?set_password=1`);
      const { sixDigitCode } = await issueSixDigitLoginCode(body.to, 2880, authGen.userId || null);
      const otpBox = `<div style="margin:14px 0;padding:12px 14px;background:#111917;border:1px solid #233D37;border-radius:10px;font-size:13px;color:#C4D3D0"><b>6-Digit Verification Code:</b> <span style="font-family:monospace;font-size:18px;font-weight:800;letter-spacing:.14em;color:#25D6B2;margin-left:6px">${esc(sixDigitCode)}</span></div>`;
      subj = 'CLF Protocol Is Live on App Store & Google Play + Quick Sign-In';
      html = wrapClfEmail(
        'Official Mobile App Launch',
        `CLF Protocol is live on iOS & Android, ${first}!`,
        `<p>Our official <b>CLF Protocol</b> app is now live on both the Apple App Store and Google Play Store, with all of your workouts, PRs, check-ins, wearable sync, supplement streaks, and coach chat ready to go.</p>
         <p><b>Download &amp; sign in (30 seconds):</b><br>
         1. <b>iPhone / iPad:</b> <a href="https://apps.apple.com/us/app/clf-protocol/id6840378009" style="color:#2DD4BF;font-weight:700">Download on the Apple App Store</a>.<br>
         2. <b>Android:</b> <a href="https://play.google.com/store/apps/details?id=com.clashlabfitness.clfprotocol" style="color:#2DD4BF;font-weight:700">Get it on Google Play</a>.<br>
         3. Sign in with 1-tap Apple/Google, or tap <b>Set Password</b> with <b>${esc(body.to)}</b> + the 6-digit code below:</p>
         ${otpBox}
         <p style="font-size:13px;color:#9BB0AC">You can also save your password or train on desktop anytime at <a href="${SITE_URL}/client.html" style="color:#25D6B2">clashlabfitness.com/client.html</a>:</p>`,
        'Set Your App Password on Web ->',
        authGen.actionLink,
      );
    } else if (body.template === 'program_updated') {
      subj = `Coach Kyle Updated Your ${body.split || 'Training'} Split | CLF Protocol`;
      html = wrapClfEmail(
        'Program Updated',
        `Your training split is updated, ${first}!`,
        `<p>I just updated your <b>${esc(body.phase || 'current phase')} (${esc(body.split || 'custom split')})</b> inside <b>CLF Protocol</b>.</p>
         ${body.message ? `<div style="padding:14px 16px;background:#111917;border-left:3px solid #25D6B2;border-radius:8px;margin:12px 0;color:#F4F7F6">${esc(body.message)}</div>` : ''}
         <p>Open the app before your next session to review your updated exercise selection, target reps, and form cues.</p>`,
        'Open Updated Program ->',
        `${SITE_URL}/client.html`,
      );
    } else if (body.template === 'goal_pivoted') {
      const gLabel = String(body.goal_label || 'Updated Goal').trim();
      const wtSummary = String(body.weight_summary || '').trim();
      const calTxt = body.calories ? `${esc(body.calories)} kcal` : '';
      const protTxt = body.protein ? `${esc(body.protein)}g protein` : '';
      const waterTxt = body.water ? `${esc(body.water)} oz water` : '';
      const stepsTxt = body.steps ? `${esc(body.steps)} steps` : '';
      const targetBits = [calTxt, protTxt, waterTxt, stepsTxt].filter(Boolean).join(' &middot; ');
      subj = `New Goal Protocol Locked In: ${gLabel} | CLF Protocol`;
      html = wrapClfEmail(
        'Goal Pivot Locked In',
        `Your ${esc(gLabel)} targets are live, ${first}!`,
        `<p>We just locked in your updated <b>${esc(gLabel)}</b> nutrition and recovery targets${body.phase ? ` for <b>${esc(body.phase)}</b>` : ''} inside <b>CLF Protocol</b>.</p>
         <div style="padding:14px 16px;background:#0D1514;border:1px solid #1E3530;border-radius:10px;margin:12px 0;color:#E9F3F1;font-size:14px;line-height:1.6">
           <div><b>Active Goal:</b> ${esc(gLabel)}${wtSummary ? ` (${esc(wtSummary)})` : ''}</div>
           ${targetBits ? `<div style="margin-top:4px"><b>Daily Targets:</b> ${targetBits}</div>` : ''}
         </div>
         ${body.message ? `<div style="padding:14px 16px;background:#111917;border-left:3px solid #25D6B2;border-radius:8px;margin:12px 0;color:#F4F7F6">${esc(body.message)}</div>` : ''}
         <p>Open your <b>Progress</b> and <b>Check-in</b> tabs anytime to see your updated goal zone, macro targets, and completed phase history.</p>`,
        'View Updated Goal Protocol ->',
        `${SITE_URL}/client.html?tab=progress`,
      );
    } else if (body.template === 'supplement_recommended') {
      const sName = String(body.supp_name || 'New Supplement').trim();
      const sDose = String(body.supp_dosage || '').trim();
      const sTime = String(body.supp_timing || 'Daily').trim();
      subj = `Coach Kyle Recommended ${sName} in Your CLF Stack`;
      html = wrapClfEmail(
        'Supplement Stack Update',
        `New supplement added for you, ${first}`,
        `<p>I added <b>${esc(sName)}${sDose ? ` (${esc(sDose)})` : ''}</b> &middot; <b>${esc(sTime)}</b> to your CLF Protocol supplement stack.</p>
         ${body.message ? `<div style="padding:14px 16px;background:#111917;border-left:3px solid #25D6B2;border-radius:8px;margin:12px 0;color:#F4F7F6">${esc(body.message)}</div>` : ''}
         <p>Open the <b>Check-in</b> tab inside CLF Protocol to accept it into your daily stack and set your phone reminder time.</p>`,
        'Open Check-In & Stack ->',
        `${SITE_URL}/client.html?tab=checkin`,
      );
    } else if (body.template === 'food_log') {
      subj = 'Clash Lab Fitness: Reply With Your 3-Day Food Log';
      html = wrapClfEmail(
        'Client Onboarding',
        `Hey ${first}, send over your 3-Day Food Log`,
        `<p>I reviewed your Clash Lab Fitness intake and everything looks great.</p><p>Simply reply directly to this email with 3 typical days of eating and drinking (rough portions + water intake) so I can finalize your Week 1 nutrition targets and training split.</p>`,
      );
    } else if (body.template === 'clearance') {
      subj = 'Clash Lab Fitness: Medical Clearance Next Steps';
      html = wrapClfEmail(
        'Health Screening Follow-Up',
        `Hey ${first}, quick PAR-Q+ clearance step`,
        `<p>Because one or more questions on your PAR-Q+ health screening was marked Yes, please reply to this email with a brief note from your physician clearing you for resistance training so we can launch Week 1 safely.</p>`,
      );
    } else if (body.template === 'checkin_reviewed') {
      subj = `Coach Kyle Reviewed Your Check-In`;
      html = wrapClfEmail(
        'Weekly Coaching Note',
        `New note pinned for you, ${first}`,
        `<div style="padding:14px 16px;background:#111917;border-left:3px solid #25D6B2;border-radius:8px;margin:12px 0;color:#F4F7F6;white-space:pre-wrap">${esc(body.message)}</div><p>This note is also pinned at the top of your Train screen inside CLF Protocol.</p>`,
        'Open Training App ->',
        `${SITE_URL}/client.html`,
      );
    } else if (body.template === 'phase_rollover') {
      const emailQ = `?prefilled_email=${encodeURIComponent(body.to)}`;
      subj = body.plan_type === 'monthly'
        ? `Phase Gate Review: Ready for Next 8-Week Block`
        : `Keep Your Momentum Going: Phase 2 Coaching Options`;
      html = body.plan_type === 'monthly'
        ? wrapClfEmail(
            'Phase Gate Review',
            `Wrapping up ${body.phase || 'your current block'}, ${first}!`,
            `<p>I am building your next 8-week training phase this week. Log your latest weigh-in and progress photos, and reply with any exercises you loved or schedule changes for the new block.</p>`,
            'Open CLF Protocol ->',
            `${SITE_URL}/client.html`,
          )
        : wrapClfEmail(
            'Phase 2 Rollover',
            `Ready for Phase 2, ${first}?`,
            `<p>You are in the home stretch of your 8-week block! To roll straight into Phase 2 with a fresh 8-week split and updated macros while keeping all your logged PRs and trendlines:</p>
             <p><b>Option 1 (Most Popular):</b> Switch to Ongoing 1-on-1 Coaching ($50/mo, cancel anytime)<br>
             <b>Option 2:</b> Renew another standalone 8-Week Intensive ($100): <a href="${STRIPE_8WEEK}${emailQ}" style="color:#25D6B2">Renew 8-Week Block</a></p>`,
            'Roll Into Ongoing Coaching ($50/mo) ->',
            `${STRIPE_MONTHLY}${emailQ}`,
          );
    } else if (body.template === 'checkout_recovery') {
      const chk = buildStripeCheckoutUrl(body.plan_type, body.to);
      subj = `Complete Your Clash Lab Fitness Enrollment, ${first}`;
      html = wrapClfEmail(
        'Finish Your Enrollment',
        `Your CLF intake is saved, ${first}!`,
        `<p>I received your Clash Lab Fitness onboarding application and signed waiver for <b>${esc(chk.planLabel)}</b>, and everything is cleared on your PAR-Q+ screening.</p>
         <p>Whenever you are ready to lock in your spot so I can build your custom Week 1 training split, macro targets, and <b>CLF Protocol</b> app access, complete your secure Stripe checkout below (your email${chk.bfActive ? ' and $25 LAB25 discount are' : ' is'} already pre-filled):</p>
         <p style="font-size:13.5px;color:#9BB0AC">Have a quick question about equipment, travel, or scheduling before you start? Just hit <b>Reply</b> on this email and it comes straight to me.</p>`,
        chk.ctaLabel,
        chk.url,
      );
    } else if (body.template === 'referral_invite') {
      const refFirst = firstNameOf(body.name) || 'Member';
      const rSlug = String(body.slug || refFirst).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'member';
      const qs = `ref=${encodeURIComponent(rSlug)}&ref_name=${encodeURIComponent(refFirst)}`;
      const auditUrl = `${SITE_URL}/expo.html?${qs}`;
      const applyUrl = `${SITE_URL}/apply.html?${qs}`;
      const shareSnippet = `Hey! I have been training 1-on-1 with Coach Kyle at Clash Lab Fitness (custom split, practical macros, and app). You can run his free 60-second macro and split audit here: ${auditUrl}`;
      const unsub = await unsubLinks(cleanTo);
      subj = `Your Personal Clash Lab Fitness Invite Link ($25 Coaching Credit)`;
      html = wrapClfEmail(
        'CLF Referral Rewards',
        `Earn $25 off for every friend you bring in, ${first}`,
        `<p>Appreciate the work you have been putting in on the roster. With the new year right around the corner, a lot of spouses, coworkers, and gym partners start looking for a structured training and nutrition plan that actually fits real life.</p>
         <p>Your personal <b>Clash Lab Fitness</b> referral link is active now. Anytime someone uses your link and joins 1-on-1 coaching ($50/mo Ongoing or the $100 8-Week Intensive), my Coach Dashboard tags your name automatically and you earn a <b>$25 CLF Coaching Credit</b> toward your next month or next 8-week block. There is no cap on how many credits you can stack.</p>
         <div style="padding:14px 16px;background:#0D1514;border:1px solid #1E3530;border-radius:12px;margin:14px 0;color:#E9F3F1;font-size:13.5px;line-height:1.55">
           <div style="font-family:monospace;font-size:11px;letter-spacing:.06em;color:#25D6B2;text-transform:uppercase;font-weight:700;margin-bottom:6px">Your Personal Referral Links</div>
           <div style="margin-bottom:8px"><b>Free 60-Sec Macro &amp; Split Audit (Best to Share First):</b><br><a href="${esc(auditUrl)}" style="color:#2DD4BF;word-break:break-all">${esc(auditUrl)}</a></div>
           <div><b>Direct 1-on-1 Coaching Intake:</b><br><a href="${esc(applyUrl)}" style="color:#2DD4BF;word-break:break-all">${esc(applyUrl)}</a></div>
         </div>
         <div style="padding:12px 14px;background:#111917;border-left:3px solid #25D6B2;border-radius:8px;margin:12px 0;font-size:13px;color:#C4D3D0">
           <b style="color:#F4F7F6">Quick Copy-Paste Text / DM:</b><br>${esc(shareSnippet)}
         </div>
         <p style="font-size:13.5px;color:#9BB0AC">You can also tap <b>Share via Text / DM</b> anytime inside your <b>Progress</b> tab in the CLF Protocol app.</p>`,
        'Open Your Personal Invite Link ->',
        auditUrl,
        'Open CLF Protocol App ->',
        `${SITE_URL}/client.html?tab=progress`,
        unsub.pageUrl,
      );
      const sentRef = await sendResend(body.to, subj, html, COACH_EMAIL, unsub.headers);
      await finalizeEmailLock(coachLock.logId, sentRef.ok, { subject: subj });
      return new Response(JSON.stringify({ ok: sentRef.ok, message: sentRef.ok ? `Sent "${subj}"` : sentRef.error }), {
        status: sentRef.ok ? 200 : 500,
        headers: { ...CORS, 'Content-Type': 'application/json' },
      });
    } else if (body.template === 'onboarding_walkthrough') {
      /* Personal step-by-step app onboarding note written by the coach.
         Plain text is escaped; supported tokens: **bold**, [[IOS_LINK]], [[ANDROID_LINK]],
         [[WEB_LINK]], [[SETUP_CODE]] (issues a fresh 48h 6-digit code + auth link). */
      const rawMsg = String(body.message || '').slice(0, 8000);
      const needsCode = rawMsg.includes('[[SETUP_CODE]]');
      let actionLink = `${SITE_URL}/client.html`;
      let codeBox = '';
      if (needsCode) {
        const authGen = await generateAuthLinkAndOtp(body.to, `${SITE_URL}/client.html?set_password=1`);
        const { sixDigitCode } = await issueSixDigitLoginCode(body.to, 2880, authGen.userId || null);
        if (authGen.actionLink) actionLink = authGen.actionLink;
        codeBox = `<div style="margin:10px 0;padding:12px 14px;background:#111917;border:1px solid #233D37;border-radius:10px;font-size:13px;color:#C4D3D0"><b>6-Digit Setup Code:</b> <span style="font-family:monospace;font-size:18px;font-weight:800;letter-spacing:.14em;color:#25D6B2;margin-left:6px">${esc(sixDigitCode)}</span><div style="font-size:11.5px;color:#9BB0AC;margin-top:4px">Good for 48 hours.</div></div>`;
      }
      const linkCss = 'color:#2DD4BF;font-weight:700';
      const bodyHtml = rawMsg.split(/\n{2,}/).map((para) => {
        const p = esc(para.trim())
          .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
          .replace(/\[\[IOS_LINK\]\]/g, `<a href="https://apps.apple.com/us/app/clf-protocol/id6840378009" style="${linkCss}">Download on the App Store</a>`)
          .replace(/\[\[ANDROID_LINK\]\]/g, `<a href="https://play.google.com/store/apps/details?id=com.clashlabfitness.clfprotocol" style="${linkCss}">Get it on Google Play</a>`)
          .replace(/\[\[WEB_LINK\]\]/g, `<a href="${SITE_URL}/client.html" style="${linkCss}">clashlabfitness.com/client.html</a>`)
          .replace(/\n/g, '<br>');
        if (p.includes('[[SETUP_CODE]]')) {
          return p.split('[[SETUP_CODE]]').map((s) => s.replace(/^(<br>)+|(<br>)+$/g, '')).map((s) => (s ? `<p>${s}</p>` : '')).join(codeBox);
        }
        return p ? `<p>${p}</p>` : '';
      }).join('');
      subj = String(body.subject || `Let's get you set up in the CLF Protocol app, ${first}`).slice(0, 160);
      html = wrapClfEmail(
        'CLF Protocol Setup',
        String(body.title || `Let's get you set up, ${first}`).slice(0, 120),
        bodyHtml,
        needsCode ? 'Set Your App Password on Web ->' : 'Open CLF Protocol ->',
        actionLink,
      );
    } else {
      const hasMacros = Number(body.calories) > 0 && Number(body.protein) > 0;
      const splitTxt = String(body.split || '').trim();
      subj = `Ready to Build Your Custom 8-Week Split, ${first}?`;
      html = wrapClfEmail(
        'Clash Lab Fitness',
        hasMacros ? `Following up on your Macro & Split Blueprint` : `Ready for a custom plan inside CLF Protocol?`,
        hasMacros
          ? `<p>Hey ${first}, hope those starting macro targets (${esc(Math.round(Number(body.calories)))} kcal / ${esc(Math.round(Number(body.protein)))}g protein)${splitTxt ? ` and your <b>${esc(splitTxt)}</b> outline` : ''} were helpful!</p><p>Whenever you want a fully customized 8-week program built around your exact equipment with weekly check-ins inside the CLF Protocol app, tap below to apply:</p>`
          : `<p>Hey ${first}, thanks for checking out <b>CLF Protocol</b>${splitTxt ? ` (${esc(splitTxt)})` : ''}!</p><p>Whenever you want a fully customized 8-week program and practical macro targets built around your schedule and exact equipment with weekly 1-on-1 check-ins, tap below to apply:</p>`,
        'Apply for Custom Coaching ->',
        `${SITE_URL}/apply.html?email=${encodeURIComponent(body.to)}&first_name=${encodeURIComponent(first)}`,
      );
    }

    const sent = await sendResend(body.to, subj, html);
    await finalizeEmailLock(coachLock.logId, sent.ok, { subject: subj });
    return new Response(JSON.stringify({ ok: sent.ok, message: sent.ok ? `Sent "${subj}"` : sent.error }), {
      status: sent.ok ? 200 : 500,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }

  /* ------------------------------------------------------------------
     ROUTE 4B: 1-Click Broadcast Password Setup + iOS Launch to Active Roster
     ------------------------------------------------------------------ */
  if (body.action === 'broadcast_password_setup') {
    let cRes = await sbFetch('clients?active=eq.true&select=id,slug,full_name,email,banned,account_tier');
    if (!cRes.ok) cRes = await sbFetch('clients?active=eq.true&select=id,full_name,email');
    const rows = cRes.ok ? await cRes.json() : [];
    const seen = new Set<string>();
    let sentCount = 0;

    for (const c of rows) {
      if (c.banned || c.account_tier === 'explorer' || QA_SLUGS.has(String(c.slug || ''))) continue;
      const email = String(c.email || '').trim().toLowerCase();
      if (!email || !email.includes('@') || seen.has(email)) continue;
      seen.add(email);

      const first = String(c.full_name || 'there').trim().split(/\s+/)[0] || 'there';
      const authGen = await generateAuthLinkAndOtp(email, `${SITE_URL}/client.html?set_password=1`);
      const { sixDigitCode } = await issueSixDigitLoginCode(email, 2880, authGen.userId || null);
      const otpBox = `<div style="margin:14px 0;padding:12px 14px;background:#111917;border:1px solid #233D37;border-radius:10px;font-size:13px;color:#C4D3D0"><b>6-Digit Verification Code:</b> <span style="font-family:monospace;font-size:18px;font-weight:800;letter-spacing:.14em;color:#25D6B2;margin-left:6px">${esc(sixDigitCode)}</span></div>`;
      const subj = 'CLF Protocol Is Live on App Store & Google Play + Quick Sign-In';
      const html = wrapClfEmail(
        'Official Mobile App Launch',
        `CLF Protocol is live on iOS & Android, ${first}!`,
        `<p>Our official <b>CLF Protocol</b> app is now live on both the Apple App Store and Google Play Store, with all of your workouts, PRs, check-ins, wearable sync, supplement streaks, and coach chat ready to go.</p>
         <p><b>Download &amp; sign in (30 seconds):</b><br>
         1. <b>iPhone / iPad:</b> <a href="https://apps.apple.com/us/app/clf-protocol/id6840378009" style="color:#2DD4BF;font-weight:700">Download on the Apple App Store</a>.<br>
         2. <b>Android:</b> <a href="https://play.google.com/store/apps/details?id=com.clashlabfitness.clfprotocol" style="color:#2DD4BF;font-weight:700">Get it on Google Play</a>.<br>
         3. Sign in with 1-tap Apple/Google, or tap <b>Set Password</b> with <b>${esc(email)}</b> + the 6-digit code below:</p>
         ${otpBox}
         <p style="font-size:13px;color:#9BB0AC">You can also save your password or train on desktop anytime at <a href="${SITE_URL}/client.html" style="color:#25D6B2">clashlabfitness.com/client.html</a>:</p>`,
        'Set Your App Password on Web ->',
        authGen.actionLink,
      );
      const sent = await sendResend(email, subj, html);
      if (sent.ok) sentCount++;
    }

    await logAutomation('password_setup_broadcast', COACH_EMAIL, `iOS + Android Launch & Password Setup Broadcast (${sentCount} active clients)`);
    return new Response(JSON.stringify({
      ok: true,
      sentCount,
      message: sentCount
        ? `Sent iOS App Store + Password Setup email to ${sentCount} active client${sentCount === 1 ? '' : 's'}!`
        : 'No active clients with an email address found.',
    }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ------------------------------------------------------------------
     ROUTE 4C: 1-Click Broadcast $25 Referral Rewards Invite to Active Roster
     ------------------------------------------------------------------ */
  if (body.action === 'broadcast_referral_invite') {
    const cRes = await sbFetch('clients?active=eq.true&select=id,slug,full_name,email,banned,account_tier,marketing_opt_out');
    const rows = cRes.ok ? await cRes.json() : [];
    const seen = new Set<string>();
    const recipients: Array<{ name: string; email: string; auditUrl: string }> = [];
    let sentCount = 0;

    for (const c of rows) {
      const slug = String(c.slug || '').trim();
      const email = lowerEmail(c.email);
      if (c.banned || c.marketing_opt_out || c.account_tier === 'explorer' || QA_SLUGS.has(slug)) continue;
      if (!email || !email.includes('@') || seen.has(email)) continue;
      if (/^(clftest@|kylemdev\+clfqa@|ar_user|teamguardiandummy)/i.test(email) || email.endsWith('@privaterelay.appleid.com')) continue;
      seen.add(email);

      const first = firstNameOf(c.full_name) || 'there';
      const refFirst = firstNameOf(c.full_name) || 'Member';
      const rSlug = String(slug || refFirst).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'member';
      const qs = `ref=${encodeURIComponent(rSlug)}&ref_name=${encodeURIComponent(refFirst)}`;
      const auditUrl = `${SITE_URL}/expo.html?${qs}`;
      const applyUrl = `${SITE_URL}/apply.html?${qs}`;
      const shareSnippet = `Hey! I have been training 1-on-1 with Coach Kyle at Clash Lab Fitness (custom split, practical macros, and app). You can run his free 60-second macro and split audit here: ${auditUrl}`;

      const subj = `Your Personal Clash Lab Fitness Invite Link ($25 Coaching Credit)`;
      const dayBucket = new Date().toISOString().slice(0, 10);
      const lock = await claimEmailLock(`referral_broadcast:${dayBucket}:${email}`, 'referral_invite', email, subj, { slug: rSlug, audit_url: auditUrl });
      if (!lock.claimed) continue;

      const unsub = await unsubLinks(email);
      const html = wrapClfEmail(
        'CLF Referral Rewards',
        `Earn $25 off for every friend you bring in, ${first}`,
        `<p>Appreciate the work you have been putting in on the roster. With the new year right around the corner, a lot of spouses, coworkers, and gym partners start looking for a structured training and nutrition plan that actually fits real life.</p>
         <p>Your personal <b>Clash Lab Fitness</b> referral link is active now. Anytime someone uses your link and joins 1-on-1 coaching ($50/mo Ongoing or the $100 8-Week Intensive), my Coach Dashboard tags your name automatically and you earn a <b>$25 CLF Coaching Credit</b> toward your next month or next 8-week block. There is no cap on how many credits you can stack.</p>
         <div style="padding:14px 16px;background:#0D1514;border:1px solid #1E3530;border-radius:12px;margin:14px 0;color:#E9F3F1;font-size:13.5px;line-height:1.55">
           <div style="font-family:monospace;font-size:11px;letter-spacing:.06em;color:#25D6B2;text-transform:uppercase;font-weight:700;margin-bottom:6px">Your Personal Referral Links</div>
           <div style="margin-bottom:8px"><b>Free 60-Sec Macro &amp; Split Audit (Best to Share First):</b><br><a href="${esc(auditUrl)}" style="color:#2DD4BF;word-break:break-all">${esc(auditUrl)}</a></div>
           <div><b>Direct 1-on-1 Coaching Intake:</b><br><a href="${esc(applyUrl)}" style="color:#2DD4BF;word-break:break-all">${esc(applyUrl)}</a></div>
         </div>
         <div style="padding:12px 14px;background:#111917;border-left:3px solid #25D6B2;border-radius:8px;margin:12px 0;font-size:13px;color:#C4D3D0">
           <b style="color:#F4F7F6">Quick Copy-Paste Text / DM:</b><br>${esc(shareSnippet)}
         </div>
         <p style="font-size:13.5px;color:#9BB0AC">You can also tap <b>Share via Text / DM</b> anytime inside your <b>Progress</b> tab in the CLF Protocol app.</p>`,
        'Open Your Personal Invite Link ->',
        auditUrl,
        'Open CLF Protocol App ->',
        `${SITE_URL}/client.html?tab=progress`,
        unsub.pageUrl,
      );

      const sent = await sendResend(email, subj, html, COACH_EMAIL, unsub.headers);
      await finalizeEmailLock(lock.logId, sent.ok, { subject: subj });
      if (sent.ok) {
        sentCount++;
        recipients.push({ name: String(c.full_name || refFirst), email, auditUrl });
      }
    }

    await logAutomation('referral_invite_broadcast', COACH_EMAIL, `Referral Rewards ($25 Credit) Broadcast (${sentCount} active clients)`, 'sent', { count: sentCount });
    return new Response(JSON.stringify({
      ok: true,
      sentCount,
      recipients,
      message: sentCount
        ? `Sent $25 Referral Rewards invite email to ${sentCount} active client${sentCount === 1 ? '' : 's'}!`
        : 'All eligible active clients already received today\'s referral invite.',
    }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ==================================================================
     ROUTE 5A: Sunday Check-In Nudge
     ================================================================== */
  if (body.action === 'sunday_checkin_nudge') {
    const todayKey = new Date().toISOString().slice(0, 10);
    const sunLock = await claimEmailLock(`sunday_nudge:${todayKey}`, 'sunday_nudge', COACH_EMAIL, `Sunday Check-In Nudges (${todayKey})`);
    if (!sunLock.claimed) {
      return new Response(JSON.stringify({ ok: true, deduped: true, message: 'Sunday check-in nudge already ran today.' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const fiveDaysAgo = new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10);
    const [cRes, chkRes] = await Promise.all([
      sbFetch('clients?active=eq.true&select=id,full_name,email'),
      sbFetch(`checkins?date=gte.${fiveDaysAgo}&select=client_id`),
    ]);
    const clients = cRes.ok ? await cRes.json() : [];
    const recentIds = new Set((chkRes.ok ? await chkRes.json() : []).map((r: { client_id: string }) => r.client_id));
    let nudged = 0;
    for (const c of clients) {
      if (!c.email || recentIds.has(c.id)) continue;
      const first = String(c.full_name || 'there').split(/\s+/)[0];
      const subj = `Sunday Check-In Reminder | CLF Protocol`;
      await sendResend(
        c.email,
        subj,
        wrapClfEmail(
          'Weekly Check-In',
          `60-second Sunday check-in, ${first}`,
          `<p>Quick reminder to log your weekly weigh-in, macros, supplement streak, and progress photos inside <b>CLF Protocol</b> today so I can review your trends for the new week.</p>`,
          'Log Sunday Check-In ->',
          `${SITE_URL}/client.html`,
        ),
      );
      nudged++;
    }
    await finalizeEmailLock(sunLock.logId, true, { subject: `Sunday Check-In Nudges (${nudged} sent)` });
    return new Response(JSON.stringify({ ok: true, message: `Sent ${nudged} Sunday check-in nudges` }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ==================================================================
     ROUTE 5B: Monday 7 AM Coach Digest
     ================================================================== */
  if (body.action === 'monday_coach_digest') {
    const todayKey = new Date().toISOString().slice(0, 10);
    const monLock = await claimEmailLock(`monday_digest:${todayKey}`, 'monday_digest', COACH_EMAIL, `CLF Monday Coach Digest (${todayKey})`);
    if (!monLock.claimed) {
      return new Response(JSON.stringify({ ok: true, deduped: true, message: 'Monday Coach Digest already sent today.' }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    const [cRes, chkRes, setRes, slogRes] = await Promise.all([
      sbFetch('clients?active=eq.true&select=id,full_name,email,phase,weeks,start_date,targets,billing_status'),
      sbFetch(`checkins?date=gte.${sevenDaysAgo}&select=client_id,date,weight,protein`),
      sbFetch(`workout_sets?done=eq.true&select=client_id`),
      sbFetch(`supplement_logs?date=gte.${sevenDaysAgo}&taken=eq.true&select=client_id`),
    ]);
    const clients = cRes.ok ? await cRes.json() : [];
    const chks = chkRes.ok ? await chkRes.json() : [];
    const slogs = slogRes.ok ? await slogRes.json() : [];

    const rowsHtml = clients.map((c: Record<string, unknown>) => {
      const myChks = chks.filter((x: Record<string, unknown>) => x.client_id === c.id);
      const mySupps = slogs.filter((x: Record<string, unknown>) => x.client_id === c.id).length;
      const latestWt = myChks.length ? myChks[myChks.length - 1].weight : null;
      const adhPct = Math.min(100, Math.round((myChks.length / 7) * 100));
      const warn = adhPct < 70 || c.billing_status === 'past_due';
      return `<div style="padding:10px 0;border-bottom:1px solid #1C2E2A">
        <b style="color:${warn ? '#F2706A' : '#F4F7F6'}">${esc(c.full_name)}</b>
        <span style="font-size:12px;color:#8CA19D"> &middot; ${myChks.length}/7 check-ins (${adhPct}%) &middot; ${latestWt ? `${latestWt} lb` : 'No weigh-in'} &middot; ${mySupps} supp logs${c.billing_status && c.billing_status !== 'active' ? ` &middot; BILLING: ${esc(c.billing_status)}` : ''}</span>
      </div>`;
    }).join('');

    const subj = `CLF Monday Coach Digest (${clients.length} Active Clients)`;
    const sent = await sendResend(
      COACH_EMAIL,
      subj,
      wrapClfEmail(
        'Monday Coach Digest',
        `Weekly Roster Snapshot (${clients.length} Clients)`,
        rowsHtml || '<p>No active clients found yet.</p>',
        'Open Coach Dashboard ->',
        `${SITE_URL}/coach.html`,
      ),
    );
    await finalizeEmailLock(monLock.logId, sent.ok, { subject: subj });
    return new Response(JSON.stringify({ ok: sent.ok, message: `Sent Monday Coach Digest (${clients.length} clients)` }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  /* ==================================================================
     ROUTE 5B2: Coach 1-click "Send Next Nurture Step" (coach.html Growth view)
     ================================================================== */
  if (body.action === 'lead_nurture_send_next' && body.list && body.id) {
    const list = String(body.list) as NurtureList;
    const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
    if (!['explorer', 'newsletter', 'expo'].includes(list)) return json({ ok: false, error: 'Unknown list' }, 400);
    const table = list === 'expo' ? 'expo_leads' : list === 'explorer' ? 'clients' : 'newsletter_subscribers';
    const rRes = await sbFetch(`${table}?id=eq.${encodeURIComponent(String(body.id))}&select=*`);
    const rec = (rRes.ok ? await rRes.json() : [])[0];
    if (!rec) return json({ ok: false, error: 'Lead not found' }, 404);
    const em = lowerEmail(rec.email);
    const bRes = await sbFetch(`banned_emails?email=ilike.${encodeURIComponent(em)}&select=email`);
    const isBanned = bRes.ok && (await bRes.json()).length > 0;
    const unsub = (list === 'expo' && rec.unsubscribed) || (list === 'explorer' && (rec.marketing_opt_out || rec.banned)) || (list === 'newsletter' && rec.status !== 'subscribed');
    if (isBanned || unsub) return json({ ok: false, error: 'This contact has unsubscribed or is blocked' }, 409);
    if (list === 'explorer' && QA_SLUGS.has(String(rec.slug || ''))) return json({ ok: false, error: 'QA account skipped' }, 409);
    const cohort = await loadCohort();
    const r = await sendNurtureStep(list, rec, cohort, 'coach_manual');
    return json(r.ok ? { ok: true, step: r.step, message: `Sent Day ${[2, 5, 10][(r.step || 1) - 1]} email: ${r.subject}` } : { ok: false, error: r.error }, r.ok ? 200 : 409);
  }

  /* ==================================================================
     ROUTE 5C: Daily Lifecycle (24h Stripe Recovery + Week 7 Phase Gate + Day 2/5/10 Lead Nurture)
     ================================================================== */
  if (body.action === 'daily_lifecycle_check') {
    let actions = 0;
    const now = Date.now();

    /* A. 24-Hour Abandoned Stripe Checkout Recovery (Cleared PAR-Q+, Unpaid Intake) */
    const [unpaidRes, activeClientsRes, prevRecLogsRes] = await Promise.all([
      sbFetch('intake_submissions?payment_status=neq.paid&medical_clearance_required=is.false&select=*'),
      sbFetch('clients?active=eq.true&select=email'),
      sbFetch('automation_logs?event_type=eq.checkout_recovery&select=recipient_email'),
    ]);
    const unpaidIntakes = unpaidRes.ok ? await unpaidRes.json() : [];
    const activeEmails = new Set(
      (activeClientsRes.ok ? await activeClientsRes.json() : [])
        .map((x: { email?: string }) => String(x.email || '').trim().toLowerCase())
        .filter(Boolean),
    );
    const alreadyRecoveredEmails = new Set(
      (prevRecLogsRes.ok ? await prevRecLogsRes.json() : [])
        .map((x: { recipient_email?: string }) => String(x.recipient_email || '').trim().toLowerCase())
        .filter(Boolean),
    );

    for (const r of unpaidIntakes) {
      const em = String(r.email || '').trim().toLowerCase();
      if (!em || !r.created_at) continue;
      if (r.status === 'approved' || r.status === 'declined') continue;
      if (r.checkout_recovery_sent_at || activeEmails.has(em) || alreadyRecoveredEmails.has(em)) continue;

      const ageHrs = (now - Date.parse(r.created_at)) / 3600000;
      if (ageHrs >= 20 && ageHrs <= 168) {
        const first = String(r.first_name || 'there').trim().split(/\s+/)[0] || 'there';
        const chk = buildStripeCheckoutUrl(r.selected_plan, em);
        const subj = `Complete Your Clash Lab Fitness Enrollment, ${first}`;
        const sent = await sendResend(
          em,
          subj,
          wrapClfEmail(
            'Saved Application & Checkout',
            `Your CLF spot is ready whenever you are, ${first}`,
            `<p>Yesterday you completed your Clash Lab Fitness onboarding packet and signed waiver for <b>${esc(chk.planLabel)}</b>, and your PAR-Q+ health screening is all clear.</p>
             <p>If you got pulled away before finishing Stripe checkout, your application is still saved. Tap below to lock in your enrollment in 30 seconds (your email${chk.bfActive ? ' and $25 LAB25 discount are' : ' is'} pre-filled):</p>
             <p style="font-size:13.5px;color:#9BB0AC">Any questions on how we structure workouts around your schedule or gym setup? Hit <b>Reply</b> and ask me directly.</p>`,
            chk.ctaLabel,
            chk.url,
          ),
        );
        if (sent.ok) {
          alreadyRecoveredEmails.add(em);
          await logAutomation('checkout_recovery', em, subj, 'sent', { intake_id: r.id, selected_plan: r.selected_plan });
          try {
            await sbFetch(`intake_submissions?id=eq.${r.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ checkout_recovery_sent_at: new Date().toISOString() }),
            });
          } catch (_) {}
          actions++;
        }
      }
    }

    /* B. Week 7 Phase Gate Rollover */
    const cRes = await sbFetch('clients?active=eq.true&plan_type=eq.8_week&phase_gate_notified_at=is.null&select=id,full_name,email,start_date,phase');
    const clients = cRes.ok ? await cRes.json() : [];
    for (const c of clients) {
      if (!c.email || !c.start_date) continue;
      const daysIn = Math.floor((now - Date.parse(c.start_date)) / 86400000);
      if (daysIn >= 42 && daysIn <= 55) {
        const first = String(c.full_name || 'there').split(/\s+/)[0];
        const emailQ = `?prefilled_email=${encodeURIComponent(c.email)}`;
        const subj = `1 Week Left in ${c.phase || 'Phase 1'}: Lock In Phase 2 ($50/mo)`;
        await sendResend(
          c.email,
          subj,
          wrapClfEmail(
            'Week 7 Phase Gate',
            `Strong work through 7 weeks, ${first}!`,
            `<p>You have 1 week remaining in your initial 8-week block. To roll seamlessly into Phase 2 with a fresh 8-week training split and updated macros while keeping all your logged PRs, check-ins, and supplement streaks:</p>`,
            'Roll Into Ongoing Coaching ($50/mo) ->',
            `${STRIPE_MONTHLY}${emailQ}`,
          ),
        );
        await sbFetch(`clients?id=eq.${c.id}`, { method: 'PATCH', body: JSON.stringify({ phase_gate_notified_at: new Date().toISOString() }) });
        actions++;
      }
    }

    /* C. Day-2 / 5 / 10 Lead Nurture (expo leads, Explorer accounts, newsletter subscribers) */
    try {
      actions += await runLeadNurture();
    } catch (err) {
      await logAutomation('lead_nurture', COACH_EMAIL, 'Lead nurture error', 'failed', { error: String((err as Error)?.message || err) });
    }

    await logAutomation('daily_lifecycle', COACH_EMAIL, `Daily Lifecycle Check (${actions} emails sent)`);
    return new Response(JSON.stringify({ ok: true, message: `Completed daily check (${actions} lifecycle emails sent)` }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  return new Response(JSON.stringify({ ok: false, error: 'Unknown action' }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
});
