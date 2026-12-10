/* ==========================================================================
 * Clash Lab Biomechanics Form HUD v3 (shared by client.html + coach.html)
 * Equipment-accurate SVG inverse-kinematics rigs with asymmetric lifting tempo,
 * working-muscle highlights, hairline telemetry grid, and collapse memory.
 * ========================================================================== */
(function () {
  'use strict';
  if (window.CLFFormHUD) return;

  const FY = 332; // floor line
  const TEAL = '#2DD4BF';
  const RED = '#F2706A';
  const OKC = '#5EE3A1';
  const INK = '#0D0F12';
  const MONO = "'Geist Mono', 'SF Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  const SANS = "'Geist', Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const RM = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PREF_KEY = 'clf_fhud_open_v1';

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const rad = d => (d * Math.PI) / 180;
  const f1 = n => Number(n).toFixed(1);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const unit = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
  const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  const P = p => `${f1(p[0])} ${f1(p[1])}`;

  /* Per-frame render state (set by sceneSvg, read by the figure builders). */
  const RS = { mus: [], musOn: false, u: 0, p: 0, ghost: false };

  function solveIK(ax, ay, bx, by, L1, L2, bendDir = 1) {
    const dx = bx - ax, dy = by - ay;
    const d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 0.4, L1 + L2 - 0.4);
    const base = Math.atan2(dy, dx);
    const ang = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const th = base + bendDir * ang;
    return [ax + Math.cos(th) * L1, ay + Math.sin(th) * L1];
  }
  const polar = (o, len, deg) => [o[0] + Math.cos(rad(deg)) * len, o[1] + Math.sin(rad(deg)) * len];
  const dot = (p, c, r = 4.2) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="${c}"/>`;
  const label = (x, y, txt, c, anchor = 'start') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" fill="${c}" font-family="${SANS}" font-size="12.5" font-weight="600" letter-spacing="0.07em" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round" paint-order="stroke">${esc(txt)}</text>`;
  const dash = (a, b, c, op = 0.72) => `<g opacity="${op}"><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${c}" stroke-width="1.25" stroke-dasharray="1.5 5" stroke-linecap="round"/><circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="2" fill="${c}"/><circle cx="${f1(b[0])}" cy="${f1(b[1])}" r="2" fill="${c}"/></g>`;
  const qpath = (a, m, b, c, op = 0.82) => `<path d="M ${f1(a[0])} ${f1(a[1])} Q ${f1(m[0])} ${f1(m[1])} ${f1(b[0])} ${f1(b[1])}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" opacity="${op}" marker-end="url(#fhArr${c === RED ? 'R' : 'T'}GID)"/>`;

  /* Fault marker: crisp ring + center pip + one expanding pulse. */
  function ring(p, t, i = 0) {
    const ph = RM ? 0.35 : (t * 0.0009 + i * 0.37) % 1;
    const x = f1(p[0]), y = f1(p[1]);
    return `<g><circle cx="${x}" cy="${y}" r="${f1(9 + ph * 14)}" fill="none" stroke="${RED}" stroke-width="1.2" opacity="${f1((1 - ph) * 0.7)}"/>`
      + `<circle cx="${x}" cy="${y}" r="8.2" fill="rgba(242,112,106,0.12)" stroke="${RED}" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="2.1" fill="${RED}"/></g>`;
  }

  /* Equipment frame: uprights get a brushed-steel gradient, pads get a soft top-lit gradient. */
  const rect = (x, y, w, h) => {
    const upright = h > w * 2.2;
    return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${upright ? 2 : 4}" fill="url(#${upright ? 'fhPost' : 'fhPad'}GID)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>`
      + (upright ? '' : `<line x1="${f1(x + 3)}" y1="${f1(y + 0.8)}" x2="${f1(x + w - 3)}" y2="${f1(y + 0.8)}" stroke="rgba(255,255,255,0.13)" stroke-width="1"/>`);
  };
  const beam = (a, b, w = 10) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="#252C34" stroke-width="${w}" stroke-linecap="round"/><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="rgba(255,255,255,0.08)" stroke-width="1" stroke-linecap="round" transform="translate(0 ${f1(-w * 0.32)})"/>`;

  function plate(p, A, lbl = '45', r = 32) {
    const x = f1(p[0]), y = f1(p[1]);
    const txt = lbl && r >= 20 ? `<text x="${x}" y="${f1(p[1] + r * 0.62 + 3)}" text-anchor="middle" fill="rgba(235,242,244,0.55)" font-family="${SANS}" font-size="${f1(clamp(r * 0.27, 6.5, 9))}" font-weight="700" letter-spacing="0.06em">${lbl}</text>` : '';
    return `<g><circle cx="${x}" cy="${y}" r="${f1(r)}" fill="url(#fhPlateGID)" stroke="rgba(255,255,255,0.11)" stroke-width="1"/>`
      + `<circle cx="${x}" cy="${y}" r="${f1(r - 2.4)}" fill="none" stroke="${A}" stroke-width="1.4" opacity="0.65"/>`
      + `<circle cx="${x}" cy="${y}" r="${f1(r * 0.66)}" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="${f1(r * 0.16)}"/>`
      + `<circle cx="${x}" cy="${y}" r="${f1(Math.max(4.5, r * 0.27))}" fill="url(#fhHubGID)"/><circle cx="${x}" cy="${y}" r="${f1(Math.max(1.8, r * 0.1))}" fill="${INK}"/>${txt}</g>`;
  }
  function dumbbell(p, A, ang = 0) {
    return `<g transform="translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(ang)})">
      <rect x="-13" y="-2.6" width="26" height="5.2" rx="2.6" fill="url(#fhHubGID)"/>
      <rect x="-22" y="-11.5" width="10" height="23" rx="3" fill="url(#fhPlateGID)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <rect x="12" y="-11.5" width="10" height="23" rx="3" fill="url(#fhPlateGID)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <line x1="-17" y1="-7.5" x2="-17" y2="7.5" stroke="${A}" stroke-width="1.4" stroke-linecap="round" opacity="0.72"/>
      <line x1="17" y1="-7.5" x2="17" y2="7.5" stroke="${A}" stroke-width="1.4" stroke-linecap="round" opacity="0.72"/></g>`;
  }
  const handle = (p, A) => `<g transform="translate(${f1(p[0])} ${f1(p[1])})"><line x1="-15" y1="-3" x2="15" y2="3" stroke="#B9C4C9" stroke-width="5" stroke-linecap="round"/><line x1="-7" y1="-1.4" x2="7" y2="1.4" stroke="#2A3138" stroke-width="6.4" stroke-linecap="round"/><circle r="3.4" fill="none" stroke="${A}" stroke-width="1.5"/></g>`;
  const band = (a, b, A) => { const d = `M ${f1(a[0])} ${f1(a[1])} Q ${f1((a[0] + b[0]) / 2 + 8)} ${f1((a[1] + b[1]) / 2)} ${f1(b[0])} ${f1(b[1])}`; return `<path d="${d}" fill="none" stroke="${A}" stroke-width="2.8" stroke-linecap="round" opacity="0.52"/><path d="${d}" fill="none" stroke="rgba(255,255,255,0.26)" stroke-width="0.9" stroke-linecap="round"/>`; };
  const cable = (a, b) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="#9AA5B1" stroke-width="1.35" opacity="0.88"/>`;

  /* Machine language: upholstered pad (any angle), selector stack, vertical grip, pulley hub. */
  const pad = (a, b, w = 12) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="#2A323B" stroke-width="${w}" stroke-linecap="round"/><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="rgba(255,255,255,0.11)" stroke-width="1" stroke-linecap="round" transform="translate(0 ${f1(-w * 0.3)})"/>`;
  const hub = (p, r = 6.5) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="url(#fhHubGID)" stroke="${INK}" stroke-width="2"/>`;
  const gripV = (p, A, h = 9) => `<line x1="${f1(p[0])}" y1="${f1(p[1] - h)}" x2="${f1(p[0])}" y2="${f1(p[1] + h)}" stroke="#C2CCD2" stroke-width="5" stroke-linecap="round"/><circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="3.2" fill="none" stroke="${A}" stroke-width="1.4"/>`;
  function stackSvg(x, lift, A, n = 7) {
    let s = `<line x1="${x + 4}" y1="${FY - 146}" x2="${x + 4}" y2="${FY}" stroke="#39434D" stroke-width="1.4"/><line x1="${x + 24}" y1="${FY - 146}" x2="${x + 24}" y2="${FY}" stroke="#39434D" stroke-width="1.4"/>`;
    for (let i = 0; i < n; i++) {
      const top = i >= n - 2;
      const y = FY - 4 - (i + 1) * 9 - (top ? lift : 0);
      s += `<rect x="${x}" y="${f1(y)}" width="28" height="7.8" rx="1.5" fill="url(#fhPlateGID)" stroke="${top ? A : 'rgba(255,255,255,0.08)'}" stroke-width="1"/>`;
    }
    return s;
  }
  const stackTop = (lift, n = 7) => FY - 4 - n * 9 - lift;

  /* ---------- Figure geometry: tapered capsules + contoured torso ---------- */
  function circPath(c, r) { return `M ${f1(c[0] - r)} ${f1(c[1])} A ${f1(r)} ${f1(r)} 0 1 0 ${f1(c[0] + r)} ${f1(c[1])} A ${f1(r)} ${f1(r)} 0 1 0 ${f1(c[0] - r)} ${f1(c[1])} Z`; }
  function capsule(a, b, ra, rb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    if (d < Math.abs(ra - rb) + 0.05) return circPath(ra >= rb ? a : b, Math.max(ra, rb));
    const th = Math.atan2(dy, dx), ph = Math.acos(clamp((ra - rb) / d, -1, 1));
    const big = ph > Math.PI / 2;
    const p1 = [a[0] + ra * Math.cos(th + ph), a[1] + ra * Math.sin(th + ph)];
    const p2 = [b[0] + rb * Math.cos(th + ph), b[1] + rb * Math.sin(th + ph)];
    const p3 = [b[0] + rb * Math.cos(th - ph), b[1] + rb * Math.sin(th - ph)];
    const p4 = [a[0] + ra * Math.cos(th - ph), a[1] + ra * Math.sin(th - ph)];
    return `M ${P(p1)} L ${P(p2)} A ${f1(rb)} ${f1(rb)} 0 ${big ? 1 : 0} 0 ${P(p3)} L ${P(p4)} A ${f1(ra)} ${f1(ra)} 0 ${big ? 0 : 1} 0 ${P(p1)} Z`;
  }
  const chainD = (pts, radii) => { let d = ''; for (let i = 0; i < pts.length - 1; i++) d += capsule(pts[i], pts[i + 1], radii[i], radii[i + 1]) + ' '; return d; };
  const LEG_F = [9.4, 6.6, 4.5], LEG_B = [8.8, 6.2, 4.3], ARM_F = [6.3, 4.7, 3.7], ARM_B = [5.9, 4.4, 3.5];
  const footRadii = pts => (pts.length > 2 ? [4.2, 4.5, 3.1] : [4.4, 3.1]);
  const fills = () => (RS.ghost ? { body: '#9AA8B2', far: '#9AA8B2' } : { body: 'url(#fhBodyGID)', far: 'url(#fhFarGID)' });
  function limbSvg(pts, radii, fill, outline) {
    const d = chainD(pts, radii);
    return (outline && !RS.ghost ? `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` : '') + `<path d="${d}" fill="${fill}"/>`;
  }
  const handSvg = (p, fill, r = 4.3) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="${fill}"/>`;
  const jointMark = (p, A) => (RS.ghost ? '' : `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="3.1" fill="${INK}" stroke="${A}" stroke-width="1.5"/>`);
  function armLimb(pts) { const { body } = fills(); return limbSvg(pts, ARM_F, body, true) + handSvg(pts[pts.length - 1], body); }

  const WF = [[0, 9.6], [0.18, 9.2], [0.4, 9.6], [0.62, 12.2], [0.8, 13.4], [0.93, 11.2], [1, 8.4]];
  const WB = [[0, 11.8], [0.14, 12.6], [0.36, 9.8], [0.6, 10.8], [0.8, 12.2], [0.93, 11.2], [1, 8.4]];
  const prof = (tbl, s) => { for (let i = 1; i < tbl.length; i++) if (s <= tbl[i][0]) { const [s0, v0] = tbl[i - 1], [s1, v1] = tbl[i]; return lerp(v0, v1, (s - s0) / (s1 - s0)); } return tbl[tbl.length - 1][1]; };
  function smoothThrough(pts) {
    let d = '';
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C ${P([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${P([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${P(p2)}`;
    }
    return d;
  }
  function torsoGeo(hip, mid, sh, face) {
    const at = s => {
      const a = 1 - s;
      const c = [a * a * hip[0] + 2 * a * s * mid[0] + s * s * sh[0], a * a * hip[1] + 2 * a * s * mid[1] + s * s * sh[1]];
      const tg = unit([2 * a * (mid[0] - hip[0]) + 2 * s * (sh[0] - mid[0]), 2 * a * (mid[1] - hip[1]) + 2 * s * (sh[1] - mid[1])]);
      return { c, tg, n: [-tg[1] * face, tg[0] * face], wf: prof(WF, s), wb: prof(WB, s) };
    };
    const N = 10, F = [], K = [], C = [];
    for (let i = 0; i <= N; i++) { const g = at(i / N); C.push(g.c); F.push(add(g.c, g.n, g.wf)); K.push(add(g.c, g.n, -g.wb)); }
    const g0 = at(0), g1 = at(1);
    const d = `M ${P(F[0])}${smoothThrough(F)} Q ${P(add(g1.c, g1.tg, 10))} ${P(K[N])}${smoothThrough(K.slice().reverse())} Q ${P(add(g0.c, g0.tg, -11))} ${P(F[0])} Z`;
    const spine = C.map((c, i) => add(c, at(i / N).n, -at(i / N).wb * 0.45));
    return { d, at, spine };
  }
  function headSvg(c, up, face, fill, r = 14.6) {
    const fr = [-up[1] * face, up[0] * face];
    const s = up[0] * fr[1] - up[1] * fr[0] > 0 ? 1 : -1;
    const au = Math.atan2(up[1], up[0]);
    const a0 = au + s * rad(28), a1 = au - s * rad(128);
    const pts = [];
    for (let i = 0; i <= 14; i++) { const a = lerp(a0, a1, i / 14); pts.push([c[0] + Math.cos(a) * (r + 0.7), c[1] + Math.sin(a) * (r + 0.7)]); }
    const ctrl = add(add(c, fr, -2), up, 4.5);
    const head = `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="${r}" fill="${fill}" stroke="${RS.ghost ? 'none' : INK}" stroke-width="2"/>`;
    if (RS.ghost) return head;
    const hair = `<path d="M ${P(pts[0])} L ${pts.slice(1).map(P).join(' L ')} Q ${P(ctrl)} ${P(pts[0])} Z" fill="#323B45"/>`;
    const ear = `<ellipse cx="${f1(c[0] - fr[0] * 1.5)}" cy="${f1(c[1] - fr[1] * 1.5)}" rx="2.4" ry="3.2" transform="rotate(${f1((au * 180) / Math.PI + 90)} ${f1(c[0] - fr[0] * 1.5)} ${f1(c[1] - fr[1] * 1.5)})" fill="rgba(13,15,18,0.24)"/>`;
    return head + hair + ear;
  }

  /* Disciplined working-muscle activation overlays keyed off RIGS[].mus. */
  const MUS_MAP = [
    [/quad/, { seg: 'thigh', side: 1 }], [/hamstring/, { seg: 'thigh', side: -1 }], [/adductor/, { seg: 'thigh', side: 0 }],
    [/gastroc|soleus|calf/, { seg: 'shank', side: -1 }],
    [/glute/, { seg: 'torso', side: -1, s0: 0.0, s1: 0.2 }], [/hip flexor/, { seg: 'torso', side: 1, s0: 0.0, s1: 0.16 }],
    [/erector/, { seg: 'torso', side: -1, s0: 0.12, s1: 0.5 }], [/lat|teres/, { seg: 'torso', side: -1, s0: 0.42, s1: 0.8 }],
    [/mid-back|rhomboid|mid trap|upper back/, { seg: 'torso', side: -1, s0: 0.66, s1: 0.94 }], [/trap/, { seg: 'torso', side: -1, s0: 0.86, s1: 1 }],
    [/pec|chest/, { seg: 'torso', side: 1, s0: 0.62, s1: 0.9 }], [/core|abs|oblique/, { seg: 'torso', side: 1, s0: 0.2, s1: 0.55 }],
    [/rear delt/, { seg: 'delt', side: -1 }], [/front delt/, { seg: 'delt', side: 1 }], [/delt|shoulder|rotator/, { seg: 'delt', side: 0 }],
    [/bicep|brachialis/, { seg: 'upper', side: 1 }], [/tricep/, { seg: 'upper', side: -1 }], [/forearm|brachioradialis|grip/, { seg: 'fore', side: 0 }],
  ];
  const MUS_CACHE = {};
  function musSpecs(list) {
    const key = (list || []).join('|');
    if (MUS_CACHE[key]) return MUS_CACHE[key];
    const out = [];
    (list || []).forEach(m => { const k = m.toLowerCase(); const hit = MUS_MAP.find(([re]) => re.test(k)); if (hit) out.push(hit[1]); });
    return (MUS_CACHE[key] = out);
  }
  const musOp = () => 0.14 + 0.28 * RS.u;
  function glow(d0, d1) { const o = musOp(); return `<path d="${d0}" fill="${TEAL}" opacity="${f1(o * 0.48)}"/><path d="${d1}" fill="${TEAL}" opacity="${f1(o)}"/>`; }
  function segGlow(a, b, ra, rb, side, face) {
    const dir = unit([b[0] - a[0], b[1] - a[1]]);
    const fr = [dir[1] * face, -dir[0] * face];
    const p0 = add(mix(a, b, 0.2), fr, side * ra * 0.36), p1 = add(mix(a, b, 0.78), fr, side * rb * 0.36);
    const r0 = lerp(ra, rb, 0.2), r1 = lerp(ra, rb, 0.78);
    return glow(capsule(p0, p1, r0 * 0.6, r1 * 0.6), capsule(p0, p1, r0 * 0.34, r1 * 0.34));
  }
  function torsoGlow(geo, sp) {
    const pts = [], rr = [];
    for (let i = 0; i <= 3; i++) {
      const g = geo.at(lerp(sp.s0, sp.s1, i / 3));
      const w = sp.side > 0 ? g.wf : sp.side < 0 ? g.wb : (g.wf + g.wb) / 2;
      pts.push(add(g.c, g.n, sp.side * w * 0.42)); rr.push(w * 0.52);
    }
    return glow(chainD(pts, rr), chainD(pts, rr.map(r => r * 0.54)));
  }

  /* Side-view athlete (faces right by default, face=-1 faces left). */
  function athlete(o) {
    const { hip, sh, A, t = 0 } = o;
    const round = o.round || 0;
    const ta = o.ta || 0;
    const face = o.face || 1;
    const mid = o.mid || [(hip[0] + sh[0]) / 2 - Math.cos(ta) * round, (hip[1] + sh[1]) / 2 - Math.sin(ta) * round];
    const head = o.head || [sh[0] + Math.sin(ta) * 31, sh[1] - Math.cos(ta) * 31];
    const up = unit([head[0] - sh[0], head[1] - sh[1]]);
    const { body, far } = fills();
    const geo = torsoGeo(hip, mid, sh, face);
    const mus = RS.musOn ? RS.mus : [];
    let ath = '';
    if (o.legB) ath += limbSvg(o.legB, LEG_B, far, false);
    if (o.footB) ath += limbSvg(o.footB, footRadii(o.footB), far, false);
    if (o.armB) ath += limbSvg(o.armB, ARM_B, far, false) + handSvg(o.armB[o.armB.length - 1], far, 3.9);
    ath += `<path d="${geo.d}" fill="${body}" stroke="${RS.ghost ? 'none' : INK}" stroke-width="2" stroke-linejoin="round"/>`;
    mus.filter(m => m.seg === 'torso').forEach(m => { ath += torsoGlow(geo, m); });
    if (!RS.ghost) ath += `<path d="M ${P(geo.spine[0])}${smoothThrough(geo.spine)}" fill="none" stroke="${A}" stroke-width="1.5" stroke-linecap="round" opacity="0.88"/>`;
    ath += `<path d="${capsule(add(sh, up, 2), add(head, up, -10), 5.6, 4.8)}" fill="${body}"/>`;
    ath += headSvg(head, up, face, body);
    if (o.legF) {
      ath += limbSvg(o.legF, LEG_F, body, true);
      const [h, k, a] = o.legF;
      mus.forEach(m => {
        if (m.seg === 'thigh' && k) ath += segGlow(h, k, LEG_F[0], LEG_F[1], m.side, face);
        if (m.seg === 'shank' && a) ath += segGlow(k, a, LEG_F[1], LEG_F[2], m.side, face);
      });
    }
    if (o.footF) ath += limbSvg(o.footF, footRadii(o.footF), body, false);
    ath += jointMark(hip, A) + (o.legF && o.legF[1] ? jointMark(o.legF[1], A) : '');
    let front = '';
    if (o.armF) {
      const [s, e, hd] = o.armF;
      front += armLimb(o.armF);
      mus.forEach(m => {
        if (m.seg === 'upper' && e) front += segGlow(s, e, ARM_F[0], ARM_F[1], m.side, face);
        if (m.seg === 'fore' && hd) front += segGlow(e, hd, ARM_F[1], ARM_F[2], m.side, face);
      });
      if (e) front += jointMark(e, A);
    }
    mus.filter(m => m.seg === 'delt').forEach(m => {
      const g = geo.at(0.97); const c = add(add(sh, g.n, m.side * 3.2), g.tg, -2);
      front += glow(circPath(c, 8), circPath(c, 4.6));
    });
    front += jointMark(sh, A);
    const fx = (o.faults || []).map((p, i) => ring(p, t, i)).join('');
    return { ath, front, fx, mid, head };
  }

  /* Front-view athlete for raises, shrugs, chops, suitcase carry, and hip machines. */
  function athleteFront(o) {
    const { cx = 320, shL, shR, hipY, A, headY } = o;
    const { body } = fills();
    const hipL = [cx - 20, hipY], hipR = [cx + 20, hipY];
    const footL = o.footL || [cx - 30, FY], footR = o.footR || [cx + 30, FY];
    const kneeL = o.kneeL || [lerp(hipL[0], footL[0], 0.5) - 2, lerp(hipY, footL[1], 0.5)];
    const kneeR = o.kneeR || [lerp(hipR[0], footR[0], 0.5) + 2, lerp(hipY, footR[1], 0.5)];
    const neck = [(shL[0] + shR[0]) / 2, (shL[1] + shR[1]) / 2];
    const hx = o.headX ?? neck[0];
    const waistY = lerp(neck[1], hipY, 0.68);
    const tor = `M ${P([neck[0] - 9, neck[1] - 3])} Q ${P([shL[0] + 6, shL[1] - 7])} ${P([shL[0] - 3, shL[1] - 4])}`
      + ` Q ${P([shL[0] - 11, shL[1] - 1])} ${P([shL[0] - 9, shL[1] + 12])}`
      + ` C ${P([shL[0] - 6, shL[1] + 36])} ${P([cx - 27, waistY - 22])} ${P([cx - 24, waistY])}`
      + ` C ${P([cx - 23, waistY + 10])} ${P([hipL[0] - 8, hipY - 10])} ${P([hipL[0] - 7, hipY + 4])}`
      + ` Q ${P([cx, hipY + 16])} ${P([hipR[0] + 7, hipY + 4])}`
      + ` C ${P([hipR[0] + 8, hipY - 10])} ${P([cx + 23, waistY + 10])} ${P([cx + 24, waistY])}`
      + ` C ${P([cx + 27, waistY - 22])} ${P([shR[0] + 6, shR[1] + 36])} ${P([shR[0] + 9, shR[1] + 12])}`
      + ` Q ${P([shR[0] + 11, shR[1] - 1])} ${P([shR[0] + 3, shR[1] - 4])}`
      + ` Q ${P([shR[0] - 6, shR[1] - 7])} ${P([neck[0] + 9, neck[1] - 3])} Q ${P([neck[0], neck[1] + 1])} ${P([neck[0] - 9, neck[1] - 3])} Z`;
    const mus = RS.musOn && !o.noAutoMus ? RS.mus : [];
    let g = limbSvg([hipL, kneeL, footL], LEG_F, body, true) + limbSvg([hipR, kneeR, footR], LEG_F, body, true)
      + limbSvg([[footL[0] - 2, footL[1]], [footL[0] - 9, footL[1] + 1]], [4.4, 3.4], body, false)
      + limbSvg([[footR[0] + 2, footR[1]], [footR[0] + 9, footR[1] + 1]], [4.4, 3.4], body, false)
      + `<path d="${capsule([neck[0], neck[1] + 4], [hx, headY + 8], 6.4, 5.4)}" fill="${body}"/>`
      + `<path d="${tor}" fill="${body}" stroke="${RS.ghost ? 'none' : INK}" stroke-width="2" stroke-linejoin="round"/>`;
    let top = '';
    mus.forEach(m => {
      if (m.seg === 'delt') {
        if (o.deltSide !== 'R') top += glow(circPath(shL, 8.6), circPath(shL, 5));
        if (o.deltSide !== 'L') top += glow(circPath(shR, 8.6), circPath(shR, 5));
      }
      if (m.seg === 'torso' && m.s0 >= 0.86) g += glow(capsule([neck[0] - 26, neck[1] + 2], [neck[0] - 8, neck[1] - 4], 6, 5) + capsule([neck[0] + 26, neck[1] + 2], [neck[0] + 8, neck[1] - 4], 6, 5), capsule([neck[0] - 22, neck[1] + 1], [neck[0] - 10, neck[1] - 3], 3.4, 3) + capsule([neck[0] + 22, neck[1] + 1], [neck[0] + 10, neck[1] - 3], 3.4, 3));
      if (m.seg === 'torso' && m.side > 0 && m.s1 <= 0.6) g += glow(capsule([cx, waistY - 26], [cx, hipY - 8], 13, 11), capsule([cx, waistY - 22], [cx, hipY - 12], 7, 6));
    });
    if (RS.musOn && o.extraGlow) top += o.extraGlow;
    if (!RS.ghost) g += `<line x1="${f1(neck[0])}" y1="${f1(neck[1] + 10)}" x2="${cx}" y2="${f1(hipY - 6)}" stroke="${A}" stroke-width="1.5" stroke-linecap="round" opacity="0.88"/>`;
    g += `<circle cx="${f1(hx)}" cy="${f1(headY)}" r="16" fill="${body}" stroke="${RS.ghost ? 'none' : INK}" stroke-width="2"/>`;
    if (!RS.ghost) g += `<path d="M ${P([hx - 16.6, headY - 1])} A 16.6 16.6 0 0 1 ${P([hx + 16.6, headY - 1])} Q ${P([hx, headY - 9])} ${P([hx - 16.6, headY - 1])} Z" fill="#2A323A"/>`;
    (o.arms || []).forEach(a => { g += armLimb(a); });
    const kMarks = o.markKnees ? jointMark(kneeL, A) + jointMark(kneeR, A) : '';
    return g + top + kMarks + jointMark(shL, A) + jointMark(shR, A) + (o.arms || []).map(a => jointMark(a[1], A)).join('');
  }

  const standLegs = (hip, A, opts = {}) => {
    const fF = opts.footF || 316, fB = opts.footB || 302;
    const kF = solveIK(hip[0] + 3, hip[1], fF, FY, 68, 66, -1);
    const kB = solveIK(hip[0] - 5, hip[1] + 1, fB, FY, 68, 66, -1);
    return {
      legF: [[hip[0] + 3, hip[1]], kF, [fF, FY]], footF: [[fF - 3, FY], [fF + 22, FY]],
      legB: [[hip[0] - 5, hip[1] + 1], kB, [fB, FY]], footB: [[fB - 3, FY], [fB + 20, FY]],
    };
  };
  const seatedLegs = (hip, fx = 362) => ({
    legF: [hip, [fx - 4, hip[1] + 2], [fx, FY]], footF: [[fx - 4, FY], [fx + 20, FY]],
    legB: [[hip[0] - 4, hip[1] + 1], [fx - 12, hip[1] + 3], [fx - 8, FY]], footB: [[fx - 12, FY], [fx + 10, FY]],
  });
  const shFrom = (hip, ta, len = 88) => [hip[0] + Math.sin(ta) * len, hip[1] - Math.cos(ta) * len];

  /* Top-down figure pieces (bench top camera, cable fly, pec deck, rear delt fly). */
  function topBody(cx, shY, A, opts = {}) {
    const { body } = fills();
    const w = opts.w || 52, len = opts.len || 130, hy = opts.headY || shY - 44;
    const tor = `M ${P([cx - w, shY])} Q ${P([cx, shY - 14])} ${P([cx + w, shY])} C ${P([cx + w + 4, shY + 30])} ${P([cx + w - 14, shY + len * 0.55])} ${P([cx + w - 18, shY + len])}`
      + ` Q ${P([cx, shY + len + 10])} ${P([cx - w + 18, shY + len])} C ${P([cx - w + 14, shY + len * 0.55])} ${P([cx - w - 4, shY + 30])} ${P([cx - w, shY])} Z`;
    return `<path d="${capsule([cx, shY - 4], [cx, hy + 10], 9, 8)}" fill="${body}"/>`
      + `<path d="${tor}" fill="${body}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
      + `<line x1="${cx}" y1="${f1(shY + 6)}" x2="${cx}" y2="${f1(shY + len - 8)}" stroke="${A}" stroke-width="1.5" stroke-linecap="round" opacity="0.85"/>`
      + `<circle cx="${cx}" cy="${f1(hy)}" r="19" fill="${body}" stroke="${INK}" stroke-width="2"/>`
      + `<path d="M ${P([cx - 19.6, hy + 2])} A 19.6 19.6 0 0 1 ${P([cx + 19.6, hy + 2])} Q ${P([cx, hy - 8])} ${P([cx - 19.6, hy + 2])} Z" fill="#2A323A"/>`;
  }

  /* ======================================================================
   * SCENES: each returns { back, guides, ath, front, fx, tele }
   * u = 0..1 movement progress (from start position), f = fault mode
   * ====================================================================== */
  const SCENES = {};

  /* ---- HINGE: conventional / trap bar deadlift (from floor) + RDL family ---- */
  SCENES.hinge = (u, f, A, t, v) => {
    const isRdl = /rdl|band|dbrdl/.test(v);
    const footFX = 316, footBX = 300;
    let hip, ta, round, bar, tele;
    if (!isRdl) {
      if (!f) { hip = [lerp(264, 315, u), lerp(244, 198, u)]; ta = lerp(1.04, 0.04, u); round = 0; bar = [335, lerp(296, 203, u)]; tele = 'SPINE NEUTRAL · BAR OVER MID-FOOT'; }
      else { hip = [lerp(264, 314, u), lerp(244, 196, clamp(u * 1.45))]; ta = lerp(1.18, -0.15, Math.pow(u, 1.15)); round = 24 * Math.sin(u * Math.PI * 0.85 + 0.3); bar = [335 + 22 * Math.sin(u * Math.PI), lerp(296, 203, u)]; tele = 'FAULT: LUMBAR ROUND + BAR DRIFT'; }
    } else {
      if (!f) { hip = [lerp(315, 262, u), lerp(198, 210, u)]; ta = lerp(0.04, 1.25, u); round = 0; bar = [334, lerp(203, 268, u)]; tele = 'HIPS BACK · BAR SHAVES THIGHS'; }
      else { hip = [lerp(315, 278, u), lerp(198, 236, u)]; ta = lerp(0.04, 1.08, u); round = 26 * u; bar = [334 + 26 * u, lerp(203, 262, u)]; tele = 'FAULT: ROUNDED BACK + BAR DRIFT'; }
    }
    const sh = shFrom(hip, ta);
    const head = [sh[0] + Math.sin(ta + round * 0.008) * 31, sh[1] - Math.cos(ta + round * 0.008) * 31];
    const kF = solveIK(hip[0] + 4, hip[1], footFX, FY, 68, 66, -1);
    const kB = solveIK(hip[0] - 6, hip[1] + 1, footBX, FY, 68, 66, -1);
    const eF = solveIK(sh[0], sh[1], bar[0], bar[1], 50, 49, 1);
    const eB = solveIK(sh[0] - 5, sh[1] + 2, bar[0] - 4, bar[1], 50, 49, 1);
    const r = athlete({
      hip, sh, ta, round, head, A, t,
      legF: [[hip[0] + 4, hip[1]], kF, [footFX, FY]], footF: [[footFX - 3, FY], [footFX + 22, FY]],
      legB: [[hip[0] - 6, hip[1] + 1], kB, [footBX, FY]], footB: [[footBX - 3, FY], [footBX + 20, FY]],
      armB: [[sh[0] - 5, sh[1] + 2], eB, [bar[0] - 4, bar[1]]], armF: [sh, eF, bar],
      faults: f && u > 0.2 ? [[(hip[0] + sh[0]) / 2 - 10, (hip[1] + sh[1]) / 2 - 8]] : [],
    });
    let load = plate(bar, A, v === 'trap' ? 'TB' : '45', 34);
    if (v === 'dbrdl') load = dumbbell(bar, A, 90);
    if (v === 'band') load = band([footFX + 6, FY], bar, A) + handle(bar, A);
    const laserX = isRdl ? 334 : 335;
    return {
      back: v === 'band' || v === 'dbrdl' ? '' : rect(150, FY - 4, 340, 5),
      guides: dash([laserX, 150], [laserX, FY - 4], A, 0.7) + label(laserX + 10, 164, f ? 'BAR DRIFTS AWAY' : 'MID-FOOT LASER', A),
      ath: r.ath, front: r.front + load, fx: r.fx, tele,
    };
  };

  /* ---- SQUAT: back / front / goblet / banded / 45-deg hack squat machine ---- */
  SCENES.squat = (u, f, A, t, v) => {
    if (v === 'hack') {
      const ta = -0.60;
      const down = [Math.sin(0.60), Math.cos(0.60)];
      const tr = lerp(0, f ? 42 : 72, u);
      const hip = [320 + down[0] * tr + (f ? 11 * u : 0), 188 + down[1] * tr];
      const sh = shFrom(hip, ta, 86);
      const ank = [404, 286];
      const ankB = [398, 290];
      const kF = solveIK(hip[0] + 2, hip[1], ank[0], ank[1], 68, 66, -1);
      const kB = solveIK(hip[0] - 4, hip[1] + 2, ankB[0], ankB[1], 68, 66, -1);
      const hnd = [sh[0] + 24, sh[1] + 6];
      const elb = solveIK(sh[0], sh[1], hnd[0], hnd[1], 44, 42, 1);
      const r = athlete({
        hip, sh, ta, round: f ? 14 * u : 0, A, t,
        legF: [[hip[0] + 2, hip[1]], kF, ank], footF: [[ank[0] - 4, ank[1] + 3], [ank[0] + 18, ank[1] - 12]],
        legB: [[hip[0] - 4, hip[1] + 2], kB, ankB], footB: [[ankB[0] - 4, ankB[1] + 3], [ankB[0] + 16, ankB[1] - 11]],
        armF: [sh, elb, hnd],
        faults: f && u > 0.35 ? [hip, ank] : [],
      });
      const back = beam([226, 92], [388, 328], 5) + beam([216, 99], [378, 332], 5) + beam([232, 114], [184, FY], 8)
        + pad([sh[0] - 13, sh[1] + 9], [hip[0] - 12, hip[1] + 12], 13)
        + pad([sh[0] - 6, sh[1] - 9], [sh[0] + 20, sh[1] - 24], 11)
        + beam([380, 316], [448, 270], 12) + beam([426, 286], [446, FY], 8)
        + plate([sh[0] - 26, sh[1] + 26], A, '45', 22);
      return {
        back,
        guides: dash([272, 118], [322, 191], A, 0.55) + label(434, 186, f ? 'HIPS PEEL + HALF REP' : 'HIPS GLUED TO SLED', A),
        ath: r.ath, front: r.front, fx: r.fx,
        tele: f ? 'FAULT: SHORT ROM + PELVIS TUCK' : 'SLED TRACKS FULL DEPTH · BACK GLUED',
      };
    }
    const footFX = 316, footBX = 302;
    let hip, ta, round = 0, heel = 0, tele;
    const upright = v === 'front' || v === 'goblet' || v === 'band';
    if (!f) { hip = [lerp(314, upright ? 280 : 274, u), lerp(198, 270, u)]; ta = lerp(0.08, upright ? 0.4 : 0.56, u); tele = u > 0.72 ? 'DEPTH BELOW PARALLEL' : 'TORSO BRACED · MID-FOOT'; }
    else { hip = [lerp(314, 286, u), lerp(198, 244, u)]; ta = lerp(0.08, 1.04, u); round = 16 * u; heel = 9 * u; tele = 'FAULT: CHEST DUMP + HIGH DEPTH'; }
    const sh = shFrom(hip, ta);
    const head = [sh[0] + Math.sin(ta * 0.7) * 30, sh[1] - Math.cos(ta * 0.7) * 30];
    const ankY = FY - heel;
    const kF = solveIK(hip[0] + 3, hip[1], footFX + heel * 0.6, ankY, 68, 66, -1);
    const kB = solveIK(hip[0] - 6, hip[1] + 1, footBX + heel * 0.6, ankY, 68, 66, -1);
    let armF, load, back = '';
    if (v === 'goblet') {
      const db = [sh[0] + Math.cos(ta) * 20 + 4, sh[1] + Math.sin(ta) * 20 + 18];
      armF = [sh, [sh[0] + 6, sh[1] + 40], db];
      load = dumbbell(db, A, 90);
    } else if (v === 'band') {
      const hnd = [sh[0] + Math.cos(ta) * 16 + 2, sh[1] + Math.sin(ta) * 16 + 6];
      armF = [sh, [sh[0] + 10, sh[1] + 38], hnd];
      load = band([footFX + 8, FY], hnd, A) + handle(hnd, A);
    } else if (v === 'front') {
      const bar = [sh[0] + Math.cos(ta) * 14, sh[1] + Math.sin(ta) * 14 - 2];
      armF = [sh, [sh[0] + 30, sh[1] + 16], bar];
      load = plate(bar, A, '45', 30);
    } else {
      const bar = [sh[0] - 4, sh[1] + 5];
      armF = [sh, [sh[0] - 16, sh[1] + 34], bar];
      load = plate(bar, A, '45', 31);
    }
    if (v === 'back' || v === 'front') back = rect(248, 64, 8, FY - 64) + rect(386, 64, 8, FY - 64) + rect(244, 60, 154, 8);
    const r = athlete({
      hip, sh, ta, round, head, A, t,
      legF: [[hip[0] + 3, hip[1]], kF, [footFX + heel * 0.6, ankY]], footF: [[footFX - 2, ankY], [footFX + 23, FY]],
      legB: [[hip[0] - 6, hip[1] + 1], kB, [footBX + heel * 0.6, ankY]], footB: [[footBX - 2, ankY], [footBX + 21, FY]],
      armF, faults: f && u > 0.35 ? [kF, [(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2]] : [],
    });
    const ok = !f && u > 0.72;
    return {
      back,
      guides: `<line x1="256" y1="264" x2="386" y2="264" stroke="${ok ? OKC : 'rgba(255,255,255,0.22)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(236, 268, 'PARALLEL', ok ? OKC : '#8A96A0', 'end') + dash([318, 82], [318, FY], A, 0.5),
      ath: r.ath, front: r.front + load, fx: r.fx, tele,
    };
  };

  /* ---- SEATED MACHINE CHEST PRESS (upright seat, back pad, lever arms) ---- */
  SCENES.press = (u, f, A, t) => {
    const hip = [294, 250];
    const ta = f ? lerp(-0.13, 0.14, u) : -0.13;
    const round = f ? 11 * u : 0;
    const sh = shFrom(hip, ta, 84);
    const piv = [326, 46];
    const deg = lerp(98, f ? 75 : 69, u);
    const hnd = polar(piv, 144, deg);
    const elb = solveIK(sh[0], sh[1], hnd[0], hnd[1], 50, 48, 1);
    const elbB = solveIK(sh[0] - 4, sh[1] + 2, hnd[0] - 4, hnd[1], 50, 48, 1);
    const lift = u * 42;
    const r = athlete({
      hip, sh, ta, round, A, t,
      ...seatedLegs(hip, 362),
      armB: [[sh[0] - 4, sh[1] + 2], elbB, [hnd[0] - 4, hnd[1]]],
      armF: [sh, elb, hnd],
      faults: f && u > 0.35 ? [sh] : [],
    });
    const back = rect(166, FY - 6, 210, 6) + rect(210, 44, 10, FY - 44) + beam([176, 46], [330, 46], 8)
      + stackSvg(172, lift, A, 7) + cable([186, stackTop(lift, 7)], [186, 46]) + cable([186, 42], [326, 42])
      + rect(260, 258, 72, 10) + rect(288, 268, 8, FY - 268) + pad([276, 255], [260, 140], 13);
    const lever = beam(piv, [hnd[0], hnd[1] - 10], 6) + hub(piv, 7) + gripV(hnd, A, 9);
    const p0 = polar(piv, 144, 98), p1 = polar(piv, 144, 69);
    const guides = !f
      ? qpath(p0, [lerp(p0[0], p1[0], 0.5), p0[1] + 5], p1, TEAL, 0.8) + label(394, 174, 'FORWARD LEVER ARC', TEAL)
      : dash(p0, hnd, RED, 0.8) + label(384, 152, 'SHOULDERS ROLL OFF PAD', RED);
    return {
      back, guides, ath: r.ath, front: r.front + lever, fx: r.fx,
      tele: f ? 'FAULT: SCAPULAE PROTRACT OFF PAD' : 'BACK PINNED · DRIVE HANDLES FORWARD',
    };
  };

  /* ---- BENCH PRESS: side + top camera, barbell / DB / incline ---- */
  SCENES.bench = (u, f, A, t, v, cam) => {
    const isDb = /db/.test(v), incline = /incline/.test(v);
    if (cam === 'top') {
      const shLX = 270, shRX = 370, shY = 160, deg = f ? 90 : 45;
      const reach = lerp(34, 72, u);
      const eL = [shLX - Math.sin(rad(deg)) * reach, shY + Math.cos(rad(deg)) * reach];
      const eR = [shRX + Math.sin(rad(deg)) * reach, shY + Math.cos(rad(deg)) * reach];
      const barY = f ? lerp(160, 156, u) : lerp(164, 200, u);
      const hL = isDb ? [eL[0] + 10, barY] : [216, barY], hR = isDb ? [eR[0] - 10, barY] : [424, barY];
      const { body } = fills();
      const TOPARM = [8, 6, 4.8];
      const wedge = (c, e, sweep) => {
        const a0 = Math.PI / 2, a1 = Math.atan2(e[1] - c[1], e[0] - c[0]), r = 30;
        const p0 = [c[0] + Math.cos(a0) * r, c[1] + Math.sin(a0) * r], p1 = [c[0] + Math.cos(a1) * r, c[1] + Math.sin(a1) * r];
        return `<path d="M ${P(c)} L ${P(p0)} A ${r} ${r} 0 0 ${sweep} ${P(p1)} Z" fill="${A}" opacity="0.14"/><path d="M ${P(p0)} A ${r} ${r} 0 0 ${sweep} ${P(p1)}" fill="none" stroke="${A}" stroke-width="1.4"/>`;
      };
      const degTxt = x => `<text x="${x}" y="${shY + 96}" text-anchor="middle" fill="${A}" font-family="${SANS}" font-size="14" font-weight="600" stroke="${INK}" stroke-width="3.4" paint-order="stroke">${deg}°</text>`;
      const pl = x => `<rect x="${x}" y="${f1(barY - 26)}" width="12" height="52" rx="3" fill="url(#fhPlateGID)" stroke="rgba(255,255,255,0.12)"/><line x1="${x + 6}" y1="${f1(barY - 20)}" x2="${x + 6}" y2="${f1(barY + 20)}" stroke="${A}" stroke-width="1.4" opacity="0.7"/>`;
      return {
        back: `<rect x="278" y="70" width="84" height="278" rx="16" fill="url(#fhPadGID)" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>`,
        guides: dash([shLX, shY], [shLX, shY + 66], 'rgba(255,255,255,0.5)', 0.4) + dash([shRX, shY], [shRX, shY + 66], 'rgba(255,255,255,0.5)', 0.4),
        ath: topBody(320, 154, A, { w: 50, len: 134, headY: 108 })
          + limbSvg([[shLX, shY], eL, hL], TOPARM, body, true) + handSvg(hL, body, 5.4) + limbSvg([[shRX, shY], eR, hR], TOPARM, body, true) + handSvg(hR, body, 5.4)
          + wedge([shLX, shY], eL, 1) + wedge([shRX, shY], eR, 0) + jointMark([shLX, shY], A) + jointMark([shRX, shY], A) + jointMark(eL, A) + jointMark(eR, A),
        front: isDb ? dumbbell(hL, A, 90) + dumbbell(hR, A, 90)
          : `<line x1="154" y1="${f1(barY)}" x2="486" y2="${f1(barY)}" stroke="#B9C4C9" stroke-width="5" stroke-linecap="round"/>` + pl(168) + pl(460),
        fx: (f ? ring([shLX, shY], t) + ring([shRX, shY], t, 1) : '') + degTxt(shLX - 34) + degTxt(shRX + 34),
        tele: f ? 'ELBOWS 90 DEG T-FLARE (IMPINGEMENT)' : 'ELBOWS 45 DEG ARROW TUCK (SAFE)',
      };
    }
    const sh0 = [258, 238], hip = [368, 242];
    const archY = f ? 241 : 223;
    const bar0 = [f ? 242 : lerp(258, 282, u), lerp(152, 214, u)];
    const foot = f ? [454, 316] : [426, FY];
    const k = solveIK(hip[0], hip[1], foot[0], foot[1], 64, 62, -1);
    const elb0 = solveIK(sh0[0], sh0[1], bar0[0], bar0[1], 48, 47, f ? -1 : 1);
    const ang = rad(incline ? 24 : 0);
    const rot = p => [hip[0] + (p[0] - hip[0]) * Math.cos(ang) - (p[1] - hip[1]) * Math.sin(ang), hip[1] + (p[0] - hip[0]) * Math.sin(ang) + (p[1] - hip[1]) * Math.cos(ang)];
    const sh = rot(sh0), bar = rot(bar0);
    const pivot = `rotate(${incline ? 24 : 0} ${hip[0]} ${hip[1]})`;
    const benchPad = incline
      ? `<g transform="${pivot}">${rect(198, 250, 176, 12)}</g>` + rect(352, 250, 44, 12) + rect(364, 262, 8, FY - 262) + beam([300, FY], [352, 258], 8)
      : rect(214, 124, 8, FY - 124) + rect(198, 250, 194, 12) + rect(224, 262, 8, FY - 262) + rect(364, 262, 8, FY - 262);
    const guides = !f
      ? qpath([258, 152], [274, 184], [282, 214], TEAL) + label(300, 168, 'J-CURVE BAR PATH', TEAL)
      : dash([242, 152], [242, 218], RED, 0.85) + label(260, 168, 'HIGH NECK DROP', RED);
    const r = athlete({
      hip, sh, head: rot([226, 233]), mid: rot([314, archY]), face: 1, A, t,
      legF: [hip, k, foot], footF: [[foot[0] - 3, foot[1]], [foot[0] + 20, foot[1]]],
      armF: [sh, rot(elb0), bar], faults: f ? [sh] : [],
    });
    return {
      back: benchPad,
      guides: incline ? `<g transform="${pivot}">${guides}</g>` : guides,
      ath: r.ath,
      front: r.front + (isDb ? dumbbell(bar, A, 0) : plate(bar, A, '45', 30)),
      fx: r.fx,
      tele: f ? 'FAULT: HIGH NECK PATH + 90 DEG FLARE' : (incline ? 'INCLINE 30 DEG · UPPER CHEST TARGET' : 'J-CURVE TO STERNUM · 45 DEG TUCK'),
    };
  };

  /* ---- PUSH-UP / DB HANDLES / PLANK (faces left) ---- */
  SCENES.pushup = (u, f, A, t, v) => {
    const plank = v === 'plank', handles = v === 'handles';
    const hand = [232, handles ? FY - 14 : FY], ank = [478, FY - 6];
    const sh = plank ? [240, 238] : [lerp(240, 252, u), lerp(handles ? 228 : 238, handles ? 288 : 294, u)];
    const along = 0.42;
    let hip = [lerp(sh[0], ank[0], along), lerp(sh[1], ank[1], along)];
    if (f && !plank) hip = [hip[0], hip[1] + 18 + 10 * u];
    if (f && plank) hip = [hip[0], hip[1] - 26 * Math.sin(u * Math.PI)];
    const dir = [sh[0] - hip[0], sh[1] - hip[1]]; const dl = Math.hypot(dir[0], dir[1]) || 1;
    const head = [sh[0] + (dir[0] / dl) * 30, sh[1] + (dir[1] / dl) * 30 + (f ? 12 : 0)];
    let armF;
    if (plank) {
      const lift = Math.sin(u * Math.PI);
      const handF = [lerp(hand[0] + 4, sh[0] + 26, lift), lerp(FY, sh[1] + 10, lift)];
      const e = solveIK(sh[0] + 4, sh[1] + 2, handF[0], handF[1], 48, 48, -1);
      armF = [[sh[0] + 4, sh[1] + 2], e, handF];
    } else {
      const e = solveIK(sh[0], sh[1], hand[0], hand[1], 48, 48, -1);
      armF = [sh, e, hand];
    }
    const eB = solveIK(sh[0] - 4, sh[1] + 2, hand[0] - 8, hand[1], 48, 48, -1);
    const knee = [lerp(hip[0], ank[0], 0.5), lerp(hip[1], ank[1], 0.5) + (f && !plank ? 6 : 0)];
    const r = athlete({
      hip, sh, ta: 0, head, face: -1, A, t,
      legF: [hip, knee, ank], footF: [[ank[0], ank[1]], [ank[0] + 6, FY]],
      armB: [[sh[0] - 4, sh[1] + 2], eB, [hand[0] - 8, hand[1]]], armF,
      faults: f ? [[hip[0], hip[1] + 4]] : [],
    });
    const lineCol = f ? RED : TEAL;
    return {
      back: handles ? dumbbell([224, FY - 11], A, 0) : '',
      guides: dash(sh, ank, lineCol, 0.6) + label(470, 222, f ? (plank ? 'HIPS ROCKING' : 'HIPS SAG') : 'STRAIGHT LINE', lineCol, 'end'),
      ath: r.ath, front: r.front + (handles ? dumbbell([232, FY - 11], A, 0) : ''), fx: r.fx,
      tele: plank ? (f ? 'FAULT: HIP SWAY ON EVERY TAP' : 'SQUARE HIPS · RIBS DOWN')
        : (f ? 'FAULT: SAGGING HIPS + HALF DEPTH' : (handles ? 'NEUTRAL WRISTS · DEEP STRETCH' : (v === 'diamond' ? 'ELBOWS BACK · CHEST TO HANDS' : 'RIGID PLANK · CHEST TO FLOOR'))),
    };
  };

  /* ---- CHEST-SUPPORTED ROW / REAR DELT ROW / PRONE Y-T-W / SINGLE-ARM DB ROW ---- */
  SCENES.row = (u, f, A, t, v) => {
    if (v === 'single') {
      const hip = [258, 212];
      const ta = f ? lerp(1.34, 0.86, u) : 1.34;
      const round = f ? 14 * u : 0;
      const sh = shFrom(hip, ta, 86);
      const footF = [220, FY];
      const kF = solveIK(hip[0], hip[1], footF[0], footF[1], 68, 66, 1);
      const post = [sh[0] + 6, 256];
      const eB = solveIK(sh[0] - 3, sh[1] + 2, post[0], post[1], 46, 44, -1);
      const db = f ? [lerp(sh[0] + 8, sh[0] + 6, u), lerp(296, 226, u)] : [lerp(sh[0] + 8, hip[0] + 30, u), lerp(296, 224, u)];
      const eF = solveIK(sh[0], sh[1], db[0], db[1], 48, 46, 1);
      const r = athlete({
        hip, sh, ta, round, A, t,
        legF: [hip, kF, footF], footF: [[footF[0] - 4, FY], [footF[0] + 18, FY]],
        legB: [[hip[0] + 4, hip[1]], [282, 254], [250, 256]], footB: [[250, 256], [244, 266]],
        armB: [[sh[0] - 3, sh[1] + 2], eB, post], armF: [sh, eF, db],
        faults: f && u > 0.35 ? [sh] : [],
      });
      return {
        back: rect(244, 258, 154, 11) + rect(260, 269, 8, FY - 269) + rect(374, 269, 8, FY - 269),
        guides: !f ? qpath([sh[0] + 8, 296], [316, 278], [hip[0] + 30, 224], TEAL, 0.82) + label(376, 214, 'SWEEP TO HIP', TEAL)
          : dash([sh[0] + 8, 296], db, RED, 0.82) + label(376, 214, 'TORSO TWIST + SHRUG', RED),
        ath: r.ath, front: r.front + dumbbell(db, A, 0), fx: r.fx,
        tele: f ? 'FAULT: TORSO YANK + BICEP CURL' : 'FLAT BACK · SWEEP DB TO HIP POCKET',
      };
    }
    const hip = [266, 244];
    const padAng = 1.0 - (f ? 0.24 * u : 0);
    const sh = shFrom(hip, padAng);
    const hAng = f ? padAng - 0.36 * u : padAng;
    const head = [sh[0] + Math.sin(hAng) * 28, sh[1] - Math.cos(hAng) * 28];
    const footX = 192;
    const kL = solveIK(hip[0], hip[1], footX, FY, 62, 60, 1);
    const bench = `<line x1="242" y1="268" x2="378" y2="182" stroke="#263038" stroke-width="14" stroke-linecap="round"/>`
      + `<line x1="264" y1="258" x2="250" y2="${FY}" stroke="#263038" stroke-width="8"/><line x1="346" y1="204" x2="366" y2="${FY}" stroke="#263038" stroke-width="8"/>`;
    if (v === 'ytw') {
      const ang = lerp(88, f ? 18 : -32, u);
      const elb = polar(sh, 46, ang + (f ? 14 * u : 4));
      const hnd = polar(elb, 44, ang - (f ? 28 * u : 4));
      const r = athlete({
        hip, sh, ta: padAng, head, A, t,
        legF: [hip, kL, [footX, FY]], footF: [[footX - 4, FY], [footX + 18, FY]],
        legB: [[hip[0] - 4, hip[1] + 2], [kL[0] - 4, kL[1]], [footX - 6, FY]], footB: [[footX - 10, FY], [footX + 12, FY]],
        armF: [sh, elb, hnd], faults: f && u > 0.35 ? [[sh[0], sh[1] - 6]] : [],
      });
      return {
        back: bench,
        guides: !f ? qpath([343, 286], [408, 224], [418, 148], TEAL, 0.8) + label(430, 152, 'LONG Y-ARC', TEAL)
          : dash([343, 286], hnd, RED, 0.8) + label(432, 174, 'SHRUG + BENT ARM', RED),
        ath: r.ath, front: r.front + plate(hnd, A, '5', 13), fx: r.fx,
        tele: f ? 'FAULT: CHEST LIFTS + TRAP SHRUG' : 'THUMBS UP · LONG ARMS IN TORSO LINE',
      };
    }
    const wide = v === 'reardelt';
    const db = f ? [lerp(342, 354, u), lerp(288, 214, u)] : [lerp(342, wide ? 318 : 296, u), lerp(288, wide ? 222 : 232, u)];
    const elb = solveIK(sh[0], sh[1], db[0], db[1], 48, 46, 1);
    const r = athlete({
      hip, sh, ta: padAng, head, A, t,
      legF: [hip, kL, [footX, FY]], footF: [[footX - 4, FY], [footX + 18, FY]],
      legB: [[hip[0] - 4, hip[1] + 2], [kL[0] - 4, kL[1]], [footX - 6, FY]], footB: [[footX - 10, FY], [footX + 12, FY]],
      armF: [sh, elb, db], faults: f && u > 0.35 ? [[sh[0], sh[1] - 6]] : [],
    });
    return {
      back: bench,
      guides: !f ? qpath([342, 288], [322, 276], wide ? [318, 222] : [296, 232], TEAL, 0.85) + label(382, 286, wide ? 'ELBOWS WIDE' : 'J-ARC TO HIP', TEAL)
        : dash([342, 288], [354, 212], RED, 0.85) + label(382, 248, 'SHRUG PATH', RED),
      ath: r.ath, front: r.front + dumbbell(db, A), fx: r.fx,
      tele: f ? 'FAULT: CHEST LIFT + TRAP SHRUG' : (wide ? 'ELBOWS OUT · REAR DELT SQUEEZE' : 'ARC TO HIP POCKET · CHEST GLUED'),
    };
  };

  /* ---- BENT-OVER BARBELL ROW ---- */
  SCENES.bentrow = (u, f, A, t) => {
    const hip = [270, 226];
    const ta = f ? lerp(1.05, 0.45, u) : 1.05;
    const sh = shFrom(hip, ta);
    const tv = [Math.sin(ta), -Math.cos(ta)], perp = [Math.cos(ta), Math.sin(ta)];
    const top = [hip[0] + tv[0] * 88 * (f ? 0.62 : 0.45) + perp[0] * 14, hip[1] + tv[1] * 88 * (f ? 0.62 : 0.45) + perp[1] * 14];
    const hang = [sh[0] + 4, sh[1] + 90];
    const bar = [lerp(hang[0], top[0], u), lerp(hang[1], top[1], u)];
    const legs = standLegs(hip, A);
    const e = solveIK(sh[0], sh[1], bar[0], bar[1], 48, 46, 1);
    const r = athlete({ hip, sh, ta, A, t, ...legs, armF: [sh, e, bar], faults: f && u > 0.3 ? [[(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2 - 8]] : [] });
    return {
      back: '', guides: dash([hang[0], hang[1]], [top[0], top[1]], A, 0.6) + label(400, 300, f ? 'TORSO SWINGS UP' : 'TORSO LOCKED 45 DEG', A),
      ath: r.ath, front: r.front + plate(bar, A, '45', 30), fx: r.fx,
      tele: f ? 'FAULT: BODY ENGLISH + SHORT PULL' : 'FIXED HINGE · BAR TO LOWER RIBS',
    };
  };

  /* ---- CABLE ROW (seated), machine chest-supported row, band row, face pull ---- */
  SCENES.cablerow = (u, f, A, t, v) => {
    if (v === 'machine') {
      const hip = [288, 254];
      const ta = f ? lerp(0.08, -0.26, u) : 0.08;
      const sh = shFrom(hip, ta, 84);
      const piv = [356, 44];
      const deg = lerp(82, f ? 96 : 105, u);
      const hnd = polar(piv, 164, deg);
      const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 48, 46, 1);
      const lift = u * 42;
      const r = athlete({
        hip, sh, ta, A, t,
        ...seatedLegs(hip, 356),
        armF: [sh, e, hnd],
        faults: f && u > 0.3 ? [sh] : [],
      });
      const back = rect(254, 262, 72, 10) + rect(284, 272, 8, FY - 272)
        + pad([316, 218], [312, 158], 12) + beam([316, 218], [344, FY], 7)
        + rect(424, 40, 10, FY - 40) + beam([352, 44], [434, 44], 8) + stackSvg(438, lift, A, 7)
        + cable([356, 40], [452, 40]) + cable([452, 40], [452, stackTop(lift, 7)]);
      return {
        back,
        guides: label(252, 102, f ? 'CHEST PEELS OFF PAD' : 'STERNUM PINNED TO PAD', A, 'middle'),
        ath: r.ath, front: r.front + beam(piv, hnd, 6) + hub(piv, 7) + gripV(hnd, A, 9), fx: r.fx,
        tele: f ? 'FAULT: LEANING OFF CHEST PAD' : 'CHEST GLUED · DRIVE ELBOWS PAST RIBS',
      };
    }
    if (v === 'facepull') {
      const hip = [300, 198];
      const ta = f ? lerp(0, -0.3, u) : -0.04;
      const sh = shFrom(hip, ta);
      const hnd = f ? [lerp(394, 330, u), lerp(124, 160, u)] : [lerp(394, 322, u), lerp(124, sh[1] + 2, u)];
      const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 48, 46, f ? 1 : -1);
      const legs = standLegs(hip, A, { footF: 310, footB: 290 });
      const r = athlete({ hip, sh, ta, A, t, ...legs, armF: [sh, e, hnd], faults: f && u > 0.3 ? [e] : [] });
      return {
        back: rect(468, 60, 10, FY - 60) + hub([470, 120], 7),
        guides: cable([470, 120], hnd) + label(470, 100, f ? 'ELBOWS DROP' : 'ELBOWS HIGH', A, 'end'),
        ath: r.ath, front: r.front + handle(hnd, A), fx: r.fx,
        tele: f ? 'FAULT: LOW ELBOWS + LEAN BACK' : 'PULL TO EYES · ELBOWS HIGH',
      };
    }
    const hip = [290, 270];
    const ta = f ? lerp(0.6, -0.45, u) : lerp(0.18, -0.05, u);
    const sh = shFrom(hip, ta, 84);
    const hnd = [lerp(386, 318 + (f ? -14 : 0), u), lerp(228, 238, u)];
    const foot = [410, 300];
    const k = solveIK(hip[0], hip[1], foot[0], foot[1], 68, 66, -1);
    const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 48, 46, 1);
    const r = athlete({ hip, sh, ta, A, t, legF: [hip, k, foot], footF: [[foot[0], foot[1] - 12], [foot[0] + 4, foot[1] + 12]], armF: [sh, e, hnd], faults: f && u > 0.3 ? [[(hip[0] + sh[0]) / 2 - 8, (hip[1] + sh[1]) / 2]] : [] });
    const isBand = v === 'band';
    return {
      back: rect(240, 278, 110, 10) + rect(290, 288, 10, FY - 288) + (isBand ? '' : rect(418, 280, 12, 40) + rect(470, 120, 10, FY - 120) + hub([470, 262], 6.5)),
      guides: (isBand ? band([foot[0] + 4, foot[1]], hnd, A) : cable([470, 262], hnd)) + label(300, 150, f ? 'TORSO ROCKING' : 'TALL TORSO', A),
      ath: r.ath, front: r.front + handle(hnd, A), fx: r.fx,
      tele: f ? 'FAULT: SWINGING ROW + SHRUG' : 'CHEST TALL · ELBOWS PAST RIBS',
    };
  };

  /* ---- LAT PULLDOWN ---- */
  SCENES.pulldown = (u, f, A, t, v) => {
    const hip = [294, 248];
    const ta = f ? lerp(0.04, -0.70, u) : lerp(-0.10, -0.22, u);
    const round = f ? -12 * u : 0;
    const sh = shFrom(hip, ta, 84);
    const head = [sh[0] + Math.sin(ta * 0.85) * 28, sh[1] - Math.cos(ta * 0.85) * 28];
    const bar = [f ? lerp(326, 286, u) : lerp(326, 306, u), f ? lerp(92, 204, u) : lerp(92, 158, u)];
    const e = solveIK(sh[0], sh[1], bar[0], bar[1], 49, 47, 1);
    const eB = solveIK(sh[0] - 4, sh[1] + 2, bar[0] - 3, bar[1], 49, 47, 1);
    const lift = u * 44;
    const isBand = v === 'band';
    const r = athlete({
      hip, sh, ta, round, head, A, t,
      legF: [hip, [346, 250], [350, FY]], footF: [[346, FY], [370, FY]],
      legB: [[hip[0] - 4, hip[1] + 1], [340, 251], [344, FY]], footB: [[340, FY], [362, FY]],
      armB: [[sh[0] - 4, sh[1] + 2], eB, [bar[0] - 3, bar[1]]], armF: [sh, e, bar],
      faults: f && u > 0.4 ? [[hip[0] - 8, hip[1] - 18], sh] : [],
    });
    const back = isBand
      ? `<line x1="250" y1="40" x2="400" y2="40" stroke="#252C34" stroke-width="8" stroke-linecap="round"/>` + rect(270, 256, 72, 10) + rect(300, 266, 10, FY - 266)
      : rect(412, 62, 9, FY - 62) + beam([324, 66], [421, 66], 8) + hub([328, 66], 7.5)
        + stackSvg(426, lift, A, 7) + rect(270, 256, 72, 10) + rect(300, 266, 10, FY - 266)
        + `<circle cx="342" cy="236" r="9" fill="url(#fhPadGID)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>`;
    const guides = isBand ? band([326, 40], bar, A)
      : cable([328, 66], bar) + cable([328, 60], [440, 60]) + cable([440, 60], [440, stackTop(lift, 7)]);
    return {
      back, guides, ath: r.ath, front: r.front + handle(bar, A), fx: r.fx,
      tele: f ? 'FAULT: 45 DEG SWING + LOW YANK' : '12 DEG PROUD CHEST · ELBOWS TO RIBS',
    };
  };

  /* ---- PULL-UP: bodyweight / band-assisted / weighted dip-belt ---- */
  SCENES.pullup = (u, f, A, t, v) => {
    const hand = [330, 70];
    const topY = f ? 122 : 84;
    const swing = f ? 30 * Math.sin(u * Math.PI * 2) : 0;
    const sh = [lerp(318, 312, u), lerp(160, topY, u)];
    const hip = [sh[0] - 6 + swing, sh[1] + 88];
    const ta = Math.atan2(sh[0] - hip[0], hip[1] - sh[1]);
    const knee = [hip[0] + 10 + swing * 0.6, hip[1] + 58];
    const foot = [knee[0] - 24 - swing * 0.4, knee[1] + 32];
    const e = solveIK(sh[0], sh[1], hand[0], hand[1], 48, 46, 1);
    const eB = solveIK(sh[0] - 4, sh[1] + 2, hand[0] - 6, hand[1], 48, 46, 1);
    const r = athlete({ hip, sh, ta, A, t, legF: [hip, knee, foot], legB: [[hip[0] - 4, hip[1]], [knee[0] - 4, knee[1]], [foot[0] - 6, foot[1] + 2]], armB: [[sh[0] - 4, sh[1] + 2], eB, [hand[0] - 6, hand[1]]], armF: [sh, e, hand], faults: f && u > 0.3 ? [hip] : [] });
    const wt = v === 'weighted' ? cable([hip[0] - 3, hip[1] + 2], [hip[0] + 2, hip[1] + 40]) + cable([hip[0] + 6, hip[1] + 2], [hip[0] + 2, hip[1] + 40]) + plate([hip[0] + 2, hip[1] + 44], A, '45', 19) : '';
    return {
      back: `<line x1="236" y1="${hand[1]}" x2="424" y2="${hand[1]}" stroke="#A7B2B8" stroke-width="5.5" stroke-linecap="round"/>` + rect(228, hand[1] - 6, 8, FY - hand[1] + 6) + rect(424, hand[1] - 6, 8, FY - hand[1] + 6)
        + (v === 'assisted' ? band([hand[0] - 10, hand[1]], knee, A) : ''),
      guides: `<line x1="250" y1="${hand[1] - 2}" x2="410" y2="${hand[1] - 2}" stroke="${f ? RED : OKC}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round" opacity="0.7"/>` + label(440, hand[1] + 4, f ? 'CHIN SHORT' : 'CHIN OVER BAR', f ? RED : OKC),
      ath: r.ath, front: r.front + wt, fx: r.fx,
      tele: f ? 'FAULT: HALF REP + KIP SWING' : (v === 'weighted' ? 'DEAD HANG TO CHIN · BELT STEADY' : 'DEAD HANG TO CHIN · NO SWING'),
    };
  };

  /* ---- HANGING KNEE RAISE ---- */
  SCENES.hang = (u, f, A, t) => {
    const hand = [330, 70];
    const swing = f ? 26 * Math.sin(u * Math.PI * 2) : 0;
    const sh = [322, 162];
    const hip = [316 + (f ? swing : 8 * u), 250];
    const ta = Math.atan2(sh[0] - hip[0], hip[1] - sh[1]);
    const th = lerp(92, f ? 40 : -6, u);
    const knee = polar(hip, 62, th);
    const foot = [knee[0] - 6 - (f ? swing * 0.5 : 0), knee[1] + 58];
    const e = solveIK(sh[0], sh[1], hand[0], hand[1], 48, 46, 1);
    const r = athlete({ hip, sh, ta, A, t, legF: [hip, knee, foot], legB: [[hip[0] - 4, hip[1]], [knee[0] - 4, knee[1]], [foot[0] - 4, foot[1]]], armF: [sh, e, hand], faults: f && u > 0.3 ? [hip] : [] });
    return {
      back: `<line x1="236" y1="${hand[1]}" x2="424" y2="${hand[1]}" stroke="#A7B2B8" stroke-width="5.5" stroke-linecap="round"/>` + rect(228, 64, 8, FY - 64) + rect(424, 64, 8, FY - 64),
      guides: `<line x1="330" y1="250" x2="420" y2="250" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.22)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(426, 254, 'HIP HEIGHT', !f && u > 0.8 ? OKC : '#8A96A0'),
      ath: r.ath, front: r.front, fx: r.fx,
      tele: f ? 'FAULT: SWINGING MOMENTUM' : 'PELVIS CURLS · KNEES TO HIPS',
    };
  };

  /* ---- OVERHEAD PRESS: standing BB / seated DB / band / seated machine ---- */
  SCENES.ohp = (u, f, A, t, v) => {
    if (v === 'machine') {
      const hip = [302, 250];
      const ta = f ? lerp(-0.09, -0.36, u) : -0.09;
      const round = f ? -15 * u : 0;
      const sh = shFrom(hip, ta, 84);
      const piv = [174, 126];
      const deg = lerp(16, f ? -12 : -22, u);
      const hnd = polar(piv, 140, deg);
      const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 48, 47, 1);
      const lift = u * 42;
      const r = athlete({
        hip, sh, ta, round, A, t,
        ...seatedLegs(hip, 368),
        armF: [sh, e, hnd],
        faults: f && u > 0.3 ? [[hip[0] - 6, hip[1] - 24]] : [],
      });
      const back = rect(154, FY - 6, 200, 6) + rect(170, 52, 10, FY - 52) + stackSvg(130, lift, A, 7)
        + cable([144, stackTop(lift, 7)], [144, 56]) + cable([144, 56], [174, 126])
        + rect(266, 258, 76, 10) + rect(298, 268, 8, FY - 268) + pad([282, 256], [270, 134], 13);
      const lever = beam(piv, hnd, 6) + hub(piv, 7) + handle(hnd, A);
      return {
        back,
        guides: dash([306, 62], [306, 180], A, 0.52) + label(344, 96, f ? 'LUMBAR ARCH OFF PAD' : 'BACK FLUSH ON PAD', A),
        ath: r.ath, front: r.front + lever, fx: r.fx,
        tele: f ? 'FAULT: RIBS FLARE + ARCH OFF PAD' : 'SPINE PINNED · DRIVE LEVERS OVERHEAD',
      };
    }
    const seated = v === 'seated';
    const hip = seated ? [300, 252] : [312, 198];
    const ta = f ? lerp(0, -0.38, u) : 0;
    const round = f ? -16 * u : 0;
    const sh = shFrom(hip, ta);
    const backX = sh[0] - (f ? 0 : 6 * Math.sin(u * Math.PI));
    const head = [backX + Math.sin(ta) * 31 + (u > 0.85 && !f ? 4 : 0), sh[1] - Math.cos(ta) * 31];
    const bar = [lerp(sh[0] + 16, sh[0] + 4, u) + (f ? 24 * u : 0), lerp(sh[1] + 6, sh[1] - 86, u)];
    const e = solveIK(sh[0], sh[1], bar[0], bar[1], 48, 47, 1);
    const legs = seated ? seatedLegs(hip, 370) : standLegs(hip, A);
    const r = athlete({ hip, sh, ta, round, head, A, t, ...legs, armF: [sh, e, bar], faults: f && u > 0.3 ? [[hip[0] - 6, hip[1] - 24]] : [] });
    let load = plate(bar, A, '45', 21);
    if (seated) load = dumbbell(bar, A, 0);
    if (v === 'band') load = band([316, FY], bar, A) + handle(bar, A);
    const benchSvg = seated ? rect(262, 258, 84, 10) + rect(296, 268, 8, FY - 268) + pad([270, 256], [262, 134], 12) : '';
    return {
      back: benchSvg,
      guides: dash([sh[0] + 10, sh[1] - 96], [sh[0] + 10, FY], A, 0.55) + label(sh[0] + 52, sh[1] - 40, f ? 'BAR DRIFTS FORWARD' : 'STACKED OVER MID-FOOT', A),
      ath: r.ath, front: r.front + load, fx: r.fx,
      tele: f ? 'FAULT: LEAN BACK + RIB FLARE' : 'RIBS DOWN · HEAD THROUGH AT TOP',
    };
  };

  /* ---- LUNGE / WALKING LUNGE / BULGARIAN SPLIT SQUAT ---- */
  SCENES.lunge = (u, f, A, t, v) => {
    const bss = v === 'bss';
    const ankF = [372, FY];
    const backFoot = bss ? [236, 262] : [254, FY];
    const heel = f ? 10 * u : 0;
    const hip = [312 + (f ? 18 * u : 0), lerp(212, f ? 246 : (bss ? 258 : 262), u)];
    const ta = f ? lerp(0.12, 0.7, u) : 0.12;
    const sh = shFrom(hip, ta);
    const ankFy = FY - heel;
    const kF = solveIK(hip[0] + 3, hip[1], ankF[0] + heel * 0.6, ankFy, 68, 66, -1);
    const kB = solveIK(hip[0] - 5, hip[1] + 1, backFoot[0], backFoot[1], 68, 66, -1);
    const hand = [sh[0] + 4, sh[1] + 92];
    const r = athlete({
      hip, sh, ta, A, t,
      legF: [[hip[0] + 3, hip[1]], kF, [ankF[0] + heel * 0.6, ankFy]], footF: [[ankF[0] - 2, ankFy], [ankF[0] + 23, FY]],
      legB: [[hip[0] - 5, hip[1] + 1], kB, backFoot], footB: bss ? [[backFoot[0], backFoot[1]], [backFoot[0] - 20, backFoot[1] - 4]] : [[backFoot[0], backFoot[1] - 4], [backFoot[0] - 20, FY]],
      armF: [sh, [sh[0] + 3, sh[1] + 48], hand], faults: f && u > 0.35 ? [kF] : [],
    });
    return {
      back: bss ? rect(186, 262, 80, 10) + rect(196, 272, 8, FY - 272) + rect(250, 272, 8, FY - 272) : '',
      guides: dash([ankF[0] + 22, 160], [ankF[0] + 22, FY], A, 0.55) + label(440, 200, f ? 'KNEE DRIVES PAST TOES' : 'SHIN STACKED', A),
      ath: r.ath, front: r.front + dumbbell(hand, A, 90), fx: r.fx,
      tele: f ? 'FAULT: TORSO DUMP + HEEL LIFT' : (bss ? 'FRONT HEEL ROOTED · HIPS DROP' : 'TALL TORSO · BACK KNEE KISSES FLOOR'),
    };
  };

  /* ---- HIP THRUST (bench + barbell) / FLOOR GLUTE BRIDGE ---- */
  SCENES.hipthrust = (u, f, A, t, v) => {
    if (v === 'bridge') {
      const sh = [230, FY - 13];
      const deg = lerp(4, f ? 44 : 33, u);
      const hip = [sh[0] + Math.cos(rad(deg)) * 88, sh[1] - Math.sin(rad(deg)) * 88];
      const foot = [398, FY];
      const k = solveIK(hip[0], hip[1], foot[0], foot[1], 68, 66, -1);
      const ta = Math.atan2(sh[0] - hip[0], hip[1] - sh[1]);
      const r = athlete({
        hip, sh, ta, round: f ? -14 * u : 0, head: [198, FY - 14], face: 1, A, t,
        legF: [hip, k, foot], footF: [[foot[0] - 4, FY], [foot[0] + 20, FY]],
        armF: [sh, [268, FY - 8], [312, FY - 5]],
        faults: f && u > 0.5 ? [[(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2 - 6]] : [],
      });
      return {
        back: rect(172, FY - 4, 260, 4),
        guides: dash([230, FY - 13], [362, 232], !f && u > 0.8 ? OKC : A, 0.55) + label(420, 240, f ? 'LUMBAR OVER-ARCH' : 'STRAIGHT BRIDGE LINE', A),
        ath: r.ath, front: r.front, fx: r.fx,
        tele: f ? 'FAULT: RIBS FLARE + LOW-BACK ARCH' : 'SHOULDERS ON FLOOR · RIBS DOWN · GLUTE SQUEEZE',
      };
    }
    const sh = [240, 254];
    const hip = [lerp(318, 330, u), lerp(304, f ? 226 : 246, u)];
    const foot = [420, FY];
    const k = solveIK(hip[0], hip[1], foot[0], foot[1], 72, 66, -1);
    const head = f ? [sh[0] - 30, sh[1] + 2 * u] : [sh[0] - 24, sh[1] - 16];
    const ta = Math.atan2(sh[0] - hip[0], hip[1] - sh[1]);
    const bar = [hip[0], hip[1] - 22];
    const e = solveIK(sh[0], sh[1], bar[0] - 6, bar[1], 48, 46, -1);
    const r = athlete({ hip, sh, ta, round: f ? -14 * u : 0, head, A, t, face: 1, legF: [hip, k, foot], footF: [[foot[0] - 4, FY], [foot[0] + 20, FY]], armF: [sh, e, [bar[0] - 6, bar[1]]], faults: f && u > 0.5 ? [[(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2 - 6]] : [] });
    return {
      back: rect(176, 262, 70, FY - 262),
      guides: `<line x1="200" y1="246" x2="440" y2="246" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.22)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(448, 250, f ? 'OVER-ARCH' : 'FLAT LOCKOUT', f ? RED : (u > 0.8 ? OKC : '#8A96A0')),
      ath: r.ath, front: r.front + plate(bar, A, '45', 30), fx: r.fx,
      tele: f ? 'FAULT: LOW-BACK ARCH + HEAD BACK' : 'CHIN TUCKED · RIBS DOWN · GLUTE SQUEEZE',
    };
  };

  /* ---- CURL: DB / hammer / incline / band / EZ-bar / cable / preacher / preacher machine ---- */
  SCENES.curl = (u, f, A, t, v) => {
    if (v === 'preacher' || v === 'preachermachine') {
      const mach = v === 'preachermachine';
      const liftUp = f ? 10 * u : 0;
      const hip = [280, 254 - liftUp];
      const ta = f ? lerp(0.22, 0.04, u) : 0.22;
      const sh = shFrom(hip, ta, 84);
      const elb = f ? [333 - 8 * u, 206 - 14 * u] : [333, 206];
      const fore = lerp(42, f ? -48 : -84, u);
      const hand = polar(elb, 46, fore);
      const lift = u * 38;
      const r = athlete({
        hip, sh, ta, A, t,
        ...seatedLegs(hip, 352),
        armF: [sh, elb, hand],
        faults: f && u > 0.35 ? [elb, sh] : [],
      });
      const back = rect(246, 262, 64, 10) + rect(272, 272, 8, FY - 272)
        + rect(334, 210, 8, FY - 210) + pad([314, 178], [362, 226], 14)
        + (mach ? rect(412, 88, 10, FY - 88) + stackSvg(426, lift, A, 6) + cable([335, 208], [414, 208]) : '');
      const load = mach ? beam([335, 208], hand, 5) + hub([335, 208], 6.5) + handle(hand, A) : plate(hand, A, 'EZ', 19);
      return {
        back,
        guides: label(376, 146, f ? 'ELBOWS PEEL OFF PAD' : 'TRICEPS FLUSH ON PAD', A),
        ath: r.ath, front: r.front + load, fx: r.fx,
        tele: f ? 'FAULT: BODY RISES + ELBOWS LIFT' : 'ARMPITS SEATED ON PAD · FULL EXTENSION',
      };
    }
    const incline = v === 'incline', isCable = v === 'cable';
    const hip = incline ? [300, 252] : [312, 198];
    const ta = incline ? -0.5 : (f ? lerp(0.04, -0.32, u) : 0.02);
    const sh = shFrom(hip, ta);
    const upper = f ? lerp(90, incline ? 55 : 50, u) : (incline ? 94 : 92);
    const elb = polar(sh, 50, upper);
    const fore = lerp(88, f ? -40 : -62, u);
    const hand = polar(elb, 46, fore);
    const legs = incline ? seatedLegs(hip, 370) : standLegs(hip, A);
    const r = athlete({ hip, sh, ta, A, t, ...legs, armF: [sh, elb, hand], faults: f && u > 0.3 ? (incline ? [sh] : [[hip[0] - 4, hip[1] - 24], elb]) : [] });
    let load = dumbbell(hand, A, v === 'hammer' ? fore + 90 : fore);
    if (v === 'band') load = band([316, FY], hand, A) + handle(hand, A);
    if (v === 'bb') load = plate(hand, A, 'EZ', 22);
    if (isCable) load = handle(hand, A);
    const back = incline ? rect(262, 258, 84, 10) + rect(296, 268, 8, FY - 268) + pad([292, 256], [246, 152], 12)
      : (isCable ? rect(436, 62, 10, FY - 62) + hub([432, FY - 16], 6.5) : '');
    return {
      back,
      guides: (isCable ? cable([432, FY - 16], hand) : '') + dash([elb[0], elb[1] - 70], [elb[0], elb[1] + 60], A, 0.5) + label(420, 150, f ? 'ELBOW DRIFTS' : 'ELBOW PINNED', A),
      ath: r.ath, front: r.front + load, fx: r.fx,
      tele: f ? 'FAULT: TORSO SWING + ELBOW DRIFT' : (v === 'hammer' ? 'NEUTRAL GRIP · ELBOW PINNED' : 'ELBOW PINNED · FULL STRETCH'),
    };
  };

  /* ---- FRONT VIEW: lateral raises (DB/band/machine/cable), shrugs (BB/DB), woodchops (band/cable) ---- */
  SCENES.front = (u, f, A, t, v) => {
    const cx = 320;
    if (v === 'shrug' || v === 'dbshrug') {
      const isDb = v === 'dbshrug';
      const lift = f ? 10 * u : 16 * u;
      const roll = f ? 10 * Math.sin(u * Math.PI * 2) : 0;
      const shL = [cx - 42 + roll, 124 - lift], shR = [cx + 42 + roll, 124 - lift];
      const bend = f ? 26 * u : 0;
      const hL = [shL[0] - (isDb ? 8 : 4), shL[1] + 94 - bend], hR = [shR[0] + (isDb ? 8 : 4), shR[1] + 94 - bend];
      const eL = [shL[0] - 6 - bend * 0.6, shL[1] + 48], eR = [shR[0] + 6 + bend * 0.6, shR[1] + 48];
      const load = isDb
        ? dumbbell(hL, A, 0) + dumbbell(hR, A, 0)
        : `<line x1="${f1(hL[0] - 40)}" y1="${f1(hL[1])}" x2="${f1(hR[0] + 40)}" y2="${f1(hR[1])}" stroke="#CBD5E1" stroke-width="6" stroke-linecap="round"/>` + plate([hL[0] - 46, hL[1]], A, '', 20) + plate([hR[0] + 46, hR[1]], A, '', 20);
      return {
        back: '', guides: `<line x1="${cx - 70}" y1="108" x2="${cx + 70}" y2="108" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.2)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(cx + 80, 112, 'EARS', '#8A96A0'),
        ath: athleteFront({ cx, shL, shR, hipY: 212, headY: 86 - lift * 0.15, A, arms: [[shL, eL, hL], [shR, eR, hR]] }),
        front: load,
        fx: f && u > 0.3 ? ring(eL, t) + ring(eR, t, 1) : '',
        tele: f ? 'FAULT: ROLLING + ELBOW PULL' : 'STRAIGHT UP · 1 SEC SQUEEZE',
      };
    }
    if (v === 'chop' || v === 'cablechop') {
      const isCab = v === 'cablechop';
      const s = u;
      const rot = f ? 0.15 * s : s;
      const shL = [cx - 42 + 10 * rot, lerp(112, 130, rot)], shR = [cx + 42 - 10 * rot, lerp(130, 112, rot)];
      const hands = [lerp(220, 410, s), lerp(70, f ? 210 : 250, s)];
      const nk = [(shL[0] + shR[0]) / 2, (shL[1] + shR[1]) / 2];
      const eL = [lerp(shL[0], hands[0], 0.5) - 6, lerp(shL[1], hands[1], 0.5) + 4];
      const eR = [lerp(shR[0], hands[0], 0.5) + 4, lerp(shR[1], hands[1], 0.5) - 4];
      const footR = [cx + 30, FY - (f ? 0 : 6 * s)];
      const back = isCab ? rect(148, 44, 10, FY - 44) + hub([160, 58], 6.5) + stackSvg(116, u * 38, A, 6) : rect(150, 40, 10, FY - 40);
      const line = isCab ? cable([160, 58], hands) : band([158, 56], hands, A);
      return {
        back,
        guides: line + qpath([220, 70], [300, 140], [410, f ? 210 : 250], A, 0.5) + label(420, 270, f ? 'ARMS ONLY' : 'HIPS + PIVOT', A),
        ath: athleteFront({ cx, shL, shR, hipY: 212, headY: f ? 92 + 8 * s : 80, headX: nk[0] + (f ? 0 : 10 * rot), A, footR, arms: [[shL, eL, hands], [shR, eR, hands]] }),
        front: handle(hands, A), fx: f && s > 0.4 ? ring([cx, 180], t) : '',
        tele: f ? 'FAULT: LOCKED HIPS + ROUNDING' : 'ROTATE HIPS · PIVOT BACK FOOT',
      };
    }
    if (v === 'machinelat') {
      const shrug = f ? 13 * u : 0;
      const shL = [cx - 42, 134 - shrug], shR = [cx + 42, 134 - shrug];
      const a = lerp(12, f ? 108 : 86, u);
      const mArm = s => {
        const o = s < 0 ? shL : shR;
        const e = [o[0] + s * Math.sin(rad(a)) * 46, o[1] + Math.cos(rad(a)) * 46];
        const h = [e[0] + s * Math.cos(rad(a)) * 8, e[1] + 34];
        return { o, e, h };
      };
      const L = mArm(-1), R = mArm(1);
      const back = rect(296, 68, 48, 182) + rect(282, 248, 76, 10) + rect(316, 258, 8, FY - 258);
      const levers = beam(shL, L.e, 5) + beam(shR, R.e, 5) + hub(shL, 6) + hub(shR, 6)
        + pad([L.e[0] - 8, L.e[1] + 5], [L.e[0] + 8, L.e[1] + 5], 8)
        + pad([R.e[0] - 8, R.e[1] + 5], [R.e[0] + 8, R.e[1] + 5], 8);
      return {
        back,
        guides: `<line x1="168" y1="134" x2="472" y2="134" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.2)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(478, 138, 'SHOULDER', '#8A96A0'),
        ath: athleteFront({ cx, shL, shR, hipY: 238, headY: 96 - shrug * 0.2, kneeL: [286, 258], kneeR: [354, 258], footL: [286, FY], footR: [354, FY], A, arms: [[shL, L.e, L.h], [shR, R.e, R.h]] }),
        front: levers,
        fx: f && u > 0.4 ? ring([cx - 28, 120], t) + ring([cx + 28, 120], t, 1) : '',
        tele: f ? 'FAULT: TRAP SHRUG ABOVE PIVOT' : 'DRIVE ELBOWS INTO PADS · STOP AT 90 DEG',
      };
    }
    if (v === 'cablelat') {
      const shrug = f ? 14 * u : 0;
      const lean = f ? 14 * u : 3;
      const shL = [cx - 40 + lean, 124], shR = [cx + 44 + lean, 124 - shrug];
      const a = lerp(-14, f ? 108 : 84, u);
      const eR = [shR[0] + Math.sin(rad(a)) * 46, shR[1] + Math.cos(rad(a)) * 46 - 2];
      const hR = [shR[0] + Math.sin(rad(a - 4)) * 90, shR[1] + Math.cos(rad(a - 4)) * 90];
      const armL = [shL, [232, 162], [190, 156]];
      return {
        back: rect(178, 56, 10, FY - 56) + hub([190, FY - 18], 6.5),
        guides: cable([190, FY - 18], hR) + `<line x1="290" y1="124" x2="492" y2="124" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.2)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(498, 128, 'SHOULDER', '#8A96A0'),
        ath: athleteFront({ cx: cx + lean * 0.5, shL, shR, hipY: 212, headY: 86, A, deltSide: 'R', arms: [armL, [shR, eR, hR]] }),
        front: handle(hR, A),
        fx: f && u > 0.4 ? ring([shR[0] - 10, shR[1] - 8], t) : '',
        tele: f ? 'FAULT: TORSO YANK + TRAP SHRUG' : 'BRACE ON TOWER · SWEEP ACROSS TO SHOULDER',
      };
    }
    const shrug = f ? 14 * u : 0;
    const bob = f ? 8 * Math.sin(u * Math.PI) : 0;
    const shL = [cx - 42, 122 - shrug + bob], shR = [cx + 42, 122 - shrug + bob];
    const a = lerp(8, f ? 108 : 84, u);
    const arm = side => {
      const s = side === 'L' ? -1 : 1;
      const o = side === 'L' ? shL : shR;
      const e = [o[0] + s * Math.sin(rad(a)) * 46, o[1] + Math.cos(rad(a)) * 46 - 3];
      const h = [o[0] + s * Math.sin(rad(a - 4)) * 90, o[1] + Math.cos(rad(a - 4)) * 90];
      return { e, h };
    };
    const L = arm('L'), R = arm('R');
    return {
      back: '',
      guides: `<line x1="150" y1="122" x2="490" y2="122" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.2)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(496, 126, 'SHOULDER', '#8A96A0'),
      ath: athleteFront({ cx, shL, shR, hipY: 212 + bob, headY: 84 - shrug * 0.2 + bob, A, arms: [[shL, L.e, L.h], [shR, R.e, R.h]] }),
      front: v === 'band' ? band([cx - 30, FY], L.h, A) + band([cx + 30, FY], R.h, A) : dumbbell(L.h, A, 90 - a) + dumbbell(R.h, A, a - 90),
      fx: f && u > 0.4 ? ring([cx - 30, 108], t) + ring([cx + 30, 108], t, 1) : '',
      tele: f ? 'FAULT: TRAP SHRUG + SWING' : 'LEAD WITH ELBOWS · STOP AT SHOULDER',
    };
  };

  /* ---- TRICEPS: pushdown / overhead DB / overhead cable / skull crusher / band ---- */
  SCENES.tricep = (u, f, A, t, v) => {
    if (v === 'skull') {
      const sh = [258, 238], hip = [368, 242];
      const ua = f ? lerp(-100, -138, u) : -100;
      const elb = polar(sh, 50, ua);
      const fa = lerp(ua, f ? ua - 70 : -196, u);
      const hand = polar(elb, 46, fa);
      const k = solveIK(hip[0], hip[1], 426, FY, 64, 62, -1);
      const sk = athlete({ hip, sh, head: [226, 233], mid: [314, 226], face: 1, A, t, legF: [hip, k, [426, FY]], footF: [[423, FY], [446, FY]], armF: [sh, elb, hand], faults: f && u > 0.4 ? [sh] : [] });
      return {
        back: rect(198, 250, 194, 12) + rect(224, 262, 8, FY - 262) + rect(364, 262, 8, FY - 262),
        guides: dash([elb[0], elb[1] - 50], [elb[0], 240], A, 0.5) + label(300, 150, f ? 'ELBOWS SWING' : 'ELBOWS FIXED', A),
        ath: sk.ath,
        front: sk.front + plate(hand, A, 'EZ', 20), fx: sk.fx,
        tele: f ? 'FAULT: PULLOVER ELBOW DRIFT' : 'UPPER ARM STILL · BAR TO FOREHEAD',
      };
    }
    if (v === 'ohcable') {
      const hip = [316, 202];
      const ta = f ? lerp(0.28, 0.54, u) : 0.28;
      const sh = shFrom(hip, ta, 86);
      const ua = f ? lerp(-54, -20, u) : -54;
      const elb = polar(sh, 49, ua);
      const fa = lerp(ua - 140, f ? ua - 26 : ua + 2, u);
      const hand = polar(elb, 46, fa);
      const legs = standLegs(hip, A, { footF: 352, footB: 280 });
      const r = athlete({ hip, sh, ta, round: f ? -12 * u : 0, A, t, ...legs, armF: [sh, elb, hand], faults: f && u > 0.3 ? [elb] : [] });
      return {
        back: rect(198, 54, 10, FY - 54) + hub([210, 232], 6.5),
        guides: cable([210, 232], hand) + label(424, 134, f ? 'ELBOWS DROP + ARCH' : 'ELBOWS HIGH + FIXED', A),
        ath: r.ath, front: r.front + handle(hand, A), fx: r.fx,
        tele: f ? 'FAULT: ELBOWS PULL DOWN + RIB FLARE' : 'SPLIT STANCE · EXTEND ROPE OVERHEAD',
      };
    }
    if (v === 'overhead') {
      const hip = [312, 198];
      const sh = shFrom(hip, 0, 88);
      const ua = f ? lerp(-86, -50, u) : -86;
      const elb = polar(sh, 50, ua);
      const fa = lerp(118, f ? 230 : 268, u);
      const hand = polar(elb, 46, fa);
      const r = athlete({ hip, sh, ta: 0, round: f ? -12 * u : 0, A, t, ...standLegs(hip, A), armF: [sh, elb, hand], faults: f && u > 0.3 ? [elb] : [] });
      return {
        back: '', guides: dash([elb[0], elb[1] - 60], [elb[0], elb[1] + 30], A, 0.5) + label(elb[0] + 20, elb[1] - 40, f ? 'ELBOWS FLARE' : 'ELBOWS BY EARS', A),
        ath: r.ath, front: r.front + dumbbell(hand, A, 0), fx: r.fx,
        tele: f ? 'FAULT: FLARED ELBOWS + RIB FLARE' : 'DEEP STRETCH · ELBOWS BY EARS',
      };
    }
    const hip = [312, 198];
    const ta = f ? lerp(0.14, 0.5, u) : 0.14;
    const sh = shFrom(hip, ta);
    const ua = f ? lerp(80, 40, u * 0.6) : 84;
    const elb = polar(sh, 50, ua);
    const fa = lerp(-25, 88, u);
    const hand = polar(elb, 46, fa);
    const r = athlete({ hip, sh, ta, A, t, ...standLegs(hip, A), armF: [sh, elb, hand], faults: f && u > 0.3 ? [elb] : [] });
    const isBand = v === 'band';
    return {
      back: isBand ? `<line x1="380" y1="40" x2="430" y2="40" stroke="#252C34" stroke-width="8"/>` : rect(410, 50, 10, FY - 50) + hub([404, 62], 7),
      guides: (isBand ? band([404, 40], hand, A) : cable([404, 62], hand)) + label(200, 170, f ? 'ELBOWS ROAM' : 'ELBOWS PINNED', A),
      ath: r.ath, front: r.front + handle(hand, A), fx: r.fx,
      tele: f ? 'FAULT: LEANING OVER + ELBOW DRIFT' : 'ELBOWS AT RIBS · FULL LOCKOUT',
    };
  };

  /* ---- DIPS: bodyweight bars / assisted kneeling pad machine ---- */
  SCENES.dip = (u, f, A, t, v) => {
    const asst = v === 'assisted';
    const hand = [330, 200];
    const sh = [lerp(322, f ? 300 : 306, u), lerp(106, f ? 182 : 150, u)];
    const ta = 0.25;
    const hip = [sh[0] - Math.sin(ta) * 84, sh[1] + Math.cos(ta) * 84];
    const knee = asst ? [hip[0] + 4, hip[1] + 62] : [hip[0] - 8, hip[1] + 54];
    const foot = asst ? [knee[0] - 46, knee[1] + 2] : [knee[0] - 36, knee[1] + 26];
    const e = solveIK(sh[0], sh[1], hand[0], hand[1], 48, 47, 1);
    const head = [sh[0] + 10, sh[1] - 28 + (f ? 10 * u : 0)];
    const r = athlete({ hip, sh, ta, head, A, t, legF: [hip, knee, foot], armF: [sh, e, hand], faults: f && u > 0.4 ? [sh] : [] });
    const back = `<line x1="280" y1="${hand[1]}" x2="426" y2="${hand[1]}" stroke="#A7B2B8" stroke-width="5.5" stroke-linecap="round"/>`
      + (asst
        ? rect(418, 62, 10, FY - 62) + stackSvg(432, (1 - u) * 38, A, 7) + beam([knee[0] + 14, knee[1] + 8], [420, knee[1] + 8], 7) + pad([knee[0] - 48, knee[1] + 8], [knee[0] + 14, knee[1] + 8], 11)
        : rect(414, 200, 8, FY - 200));
    return {
      back,
      guides: `<line x1="250" y1="150" x2="412" y2="150" stroke="${f ? RED : 'rgba(255,255,255,0.22)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(466, 154, f ? 'TOO DEEP' : 'ELBOW 90 DEG', f ? RED : '#8A96A0'),
      ath: r.ath, front: r.front, fx: r.fx,
      tele: f ? 'FAULT: SHOULDERS ROLL FORWARD' : (asst ? 'KNEES ON PAD · 90 DEG CONTROLLED DIP' : 'CHEST UP · ELBOWS BACK · 90 DEG DEPTH'),
    };
  };

  /* ---- CALF RAISE: standing DB / seated knee-pad / standing shoulder-pad machine ---- */
  SCENES.calf = (u, f, A, t, v) => {
    const uu = f ? lerp(0.35, 0.7, u) : u;
    if (v === 'seated') {
      const hip = [292, 238];
      const sh = shFrom(hip, 0.03, 84);
      const ball = [388, 314];
      const ank = [374, lerp(322, 290, uu)];
      const heel = [362, ank[1] + 8];
      const knee = solveIK(hip[0], hip[1], ank[0], ank[1], 68, 66, -1);
      const hnd = [knee[0] - 12, knee[1] - 18];
      const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 48, 46, 1);
      const r = athlete({ hip, sh, ta: 0.03, A, t, legF: [hip, knee, ank], footF: [heel, ank, ball], armF: [sh, e, hnd], faults: f ? [ank] : [] });
      const back = rect(258, 246, 68, 10) + rect(286, 256, 8, FY - 256) + rect(350, 230, 8, FY - 230) + rect(370, 314, 48, 18);
      const lever = beam([354, 246], [knee[0] + 34, knee[1] - 14], 6) + hub([354, 246], 6)
        + pad([knee[0] - 16, knee[1] - 11], [knee[0] + 10, knee[1] - 11], 10) + plate([knee[0] + 36, knee[1] - 18], A, '45', 20);
      return {
        back,
        guides: label(434, 294, f ? 'BOUNCY HALF REPS' : 'SOLEUS STRETCH TO PEAK', A),
        ath: r.ath, front: r.front + lever, fx: r.fx,
        tele: f ? 'FAULT: BOUNCING OUT OF BOTTOM' : '90 DEG KNEES · PAUSE IN DEEP STRETCH',
      };
    }
    const mach = v === 'machine';
    const ball = [324, 312];
    const ank = [314, lerp(318, 290, uu)];
    const heel = [ank[0] - 12, ank[1] + 10];
    const kneeX = ank[0] + (f ? 12 * Math.sin(u * Math.PI) : 2);
    const knee = [kneeX, ank[1] - 66];
    const hip = [ank[0], knee[1] - 66];
    const sh = [hip[0] + 2, hip[1] - 88];
    const armF = mach ? [sh, [sh[0] + 10, sh[1] + 38], [sh[0] + 26, sh[1] + 16]] : [sh, [sh[0] + 2, sh[1] + 48], [sh[0] + 4, sh[1] + 92]];
    const r = athlete({ hip, sh, ta: 0.02, A, t, legF: [hip, knee, ank], footF: [heel, ank, ball], armF, faults: f ? [knee] : [] });
    const back = rect(300, 312, 74, 20) + (mach ? rect(376, 54, 10, FY - 54) + stackSvg(392, uu * 40, A, 7) + beam([sh[0] - 8, sh[1] - 12], [380, sh[1] - 12], 8) : '');
    const front = r.front + (mach ? pad([sh[0] - 10, sh[1] - 8], [sh[0] + 18, sh[1] - 8], 12) : dumbbell([sh[0] + 4, sh[1] + 92], A, 90));
    return {
      back,
      guides: `<line x1="240" y1="312" x2="372" y2="312" stroke="rgba(255,255,255,0.18)" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(434, 300, f ? 'BOUNCY HALF REPS' : 'FULL STRETCH TO PEAK', A),
      ath: r.ath, front, fx: r.fx,
      tele: f ? 'FAULT: BOUNCE + BENT KNEES' : (mach ? 'LOCKED KNEES · DRIVE SHOULDER PADS HIGH' : 'PAUSE BOTTOM · SQUEEZE TOP'),
    };
  };

  /* ---- LEG MACHINES: extension / seated curl / lying curl ---- */
  SCENES.legmachine = (u, f, A, t, v) => {
    if (v === 'lying') {
      const hip = [330, 240 - (f ? 16 * u : 0)], sh = [230, 242], knee = [396, 244];
      const fa = lerp(0, f ? -60 : -108, u);
      const foot = polar(knee, 60, fa);
      const ly = athlete({ hip, sh, head: [202, 236], mid: [280, hip[1] - 4], face: -1, A, t, legF: [hip, knee, foot], armF: [sh, [214, 252], [192, 246]] });
      return {
        back: rect(190, 252, 230, 12) + rect(214, 264, 8, FY - 264) + rect(396, 264, 8, FY - 264),
        guides: label(440, 150, f ? 'HIPS PIKE UP' : 'HIPS PINNED', A),
        ath: ly.ath,
        front: ly.front + `<circle cx="${f1(foot[0])}" cy="${f1(foot[1])}" r="10" fill="url(#fhPadGID)" stroke="${A}" stroke-width="1.5"/>`,
        fx: f && u > 0.3 ? ring(hip, t) : '', tele: f ? 'FAULT: HIP PIKE + SHORT ROM' : 'HIPS DOWN · HEELS TO GLUTES',
      };
    }
    const hip = [300, 250 - (f ? 10 * u : 0)];
    const ta = f ? lerp(-0.08, -0.36, u) : -0.08;
    const sh = shFrom(hip, ta, 84);
    const knee = [366, 254];
    const fa = v === 'ext' ? lerp(95, f ? 25 : -4, u) : lerp(-2, f ? 60 : 110, u);
    const foot = polar(knee, 62, fa);
    const r = athlete({ hip, sh, ta, A, t, legF: [hip, knee, foot], armF: [sh, [sh[0] + 10, sh[1] + 46], [sh[0] + 40, hip[1] + 6]], faults: f && u > 0.3 ? [hip] : [] });
    return {
      back: rect(262, 258, 104, 10) + rect(296, 268, 8, FY - 268) + pad([276, 256], [262, 150], 11),
      guides: label(410, 160, f ? 'HIPS LIFT OFF SEAT' : 'HIPS PINNED', A),
      ath: r.ath, front: r.front + `<circle cx="${f1(foot[0])}" cy="${f1(foot[1])}" r="10" fill="url(#fhPadGID)" stroke="${A}" stroke-width="1.5"/>`, fx: r.fx,
      tele: f ? 'FAULT: SWING + PARTIAL ROM' : (v === 'ext' ? 'PAUSE AT LOCKOUT · SLOW LOWER' : 'FULL CURL · HIPS DOWN'),
    };
  };

  /* ---- LEG PRESS ---- */
  SCENES.legpress = (u, f, A, t) => {
    const hip = [290 + (f ? 10 * u : 0), 268 - (f ? 12 * u : 0)];
    const sh = [220, 214];
    const dir = [0.788, -0.616];
    const d = lerp(130, f ? 60 : 76, u);
    const foot = [290 + dir[0] * d, 268 + dir[1] * d];
    const k = solveIK(hip[0], hip[1], foot[0], foot[1], 72, 66, -1);
    const ta = Math.atan2(sh[0] - hip[0], hip[1] - sh[1]);
    const r = athlete({ hip, sh, ta, round: f ? 10 * u : 0, head: [196, 196], A, t, face: 1, legF: [hip, k, foot], armF: [sh, [sh[0] + 40, sh[1] + 34], [hip[0] - 8, hip[1] + 8]], faults: f && u > 0.4 ? [hip] : [] });
    const pl = [foot[0] + 8, foot[1] + 6];
    return {
      back: pad([200, 290], [300, FY - 50], 12) + pad([180, 200], [270, 276], 12)
        + `<line x1="330" y1="270" x2="500" y2="140" stroke="#252C34" stroke-width="6"/>`,
      guides: dash([290 + dir[0] * 140, 268 + dir[1] * 140], [290 + dir[0] * 56, 268 + dir[1] * 56], A, 0.5) + label(440, 250, f ? 'PELVIS TUCKS' : 'LOW BACK ON PAD', A),
      ath: r.ath, front: r.front + beam([pl[0] - 22, pl[1] - 28], [pl[0] + 22, pl[1] + 28], 9) + `<line x1="${f1(pl[0] - 18)}" y1="${f1(pl[1] - 23)}" x2="${f1(pl[0] + 18)}" y2="${f1(pl[1] + 23)}" stroke="${A}" stroke-width="1.5" stroke-linecap="round" opacity="0.8"/>`, fx: r.fx,
      tele: f ? 'FAULT: BUTT LIFT AT DEPTH' : 'KNEES TRACK TOES · HIPS ON PAD',
    };
  };

  /* ---- TOP-OBLIQUE FLIES & BAND PRESS: cable twin-pulley / pec deck / rear delt machine / band press ---- */
  SCENES.fly = (u, f, A, t, v) => {
    const isRear = v === 'reardelt', isDeck = v === 'pecdeck', isPress = v === 'press';
    const fwd = f ? (isRear ? -10 * u : 14 * u) : 0;
    const shY = isRear ? 162 : 150;
    const shL = [272 + Math.abs(fwd) * 0.3, shY + fwd], shR = [368 - Math.abs(fwd) * 0.3, shY + fwd];
    let hL, hR, eL, eR, back = '', guides = '', front = '', musGlow = '';
    if (isPress) {
      hR = [lerp(352, 338, u), lerp(172, 250, u)]; hL = [640 - hR[0], hR[1]];
      eR = [lerp(f ? 430 : 404, 352, u), lerp(f ? 156 : 186, 200, u)]; eL = [640 - eR[0], eR[1]];
      guides = band([200, 60], hL, A) + band([440, 60], hR, A) + label(320, 304, f ? 'ELBOWS FLARED' : 'ELBOWS 45 DEG', A, 'middle');
      front = handle(hL, A) + handle(hR, A);
      musGlow = glow(capsule([292, 172], [348, 172], 16, 16), capsule([296, 172], [344, 172], 9, 9));
    } else if (isRear) {
      const b = lerp(86, f ? 30 : -6, u);
      const bend = f ? lerp(18, 52, u) : 10;
      hR = polar(shR, f ? 72 : 90, b); hL = [640 - hR[0], hR[1]];
      eR = polar(shR, 48, b + bend); eL = [640 - eR[0], eR[1]];
      const pivL = [272, 162], pivR = [368, 162];
      back = rect(284, 186, 72, 14) + beam([320, 200], [320, 286], 10) + rect(296, 282, 48, 46) + beam([272, 162], [368, 162], 7);
      guides = label(320, 86, f ? 'TRAP SHRUG + BENT ARMS' : 'CHEST ON PAD · SWEEP WIDE', A, 'middle');
      front = beam(pivL, hL, 5) + beam(pivR, hR, 5) + hub(pivL, 6.5) + hub(pivR, 6.5) + dot(hL, '#D7E0E6', 5) + dot(hR, '#D7E0E6', 5);
      musGlow = glow(circPath(shL, 10) + circPath(shR, 10) + capsule([292, 156], [348, 156], 10, 10), circPath(shL, 5.6) + circPath(shR, 5.6));
    } else if (isDeck) {
      const b = lerp(6, f ? 76 : 96, u);
      const bend = f ? lerp(32, 62, u) : 12;
      hR = polar(shR, f ? 74 : 90, b); hL = [640 - hR[0], hR[1]];
      eR = polar(shR, 48, b - bend); eL = [640 - eR[0], eR[1]];
      const pivL = [272, 148], pivR = [368, 148];
      back = rect(298, 56, 44, 34) + beam([252, 92], [388, 92], 8) + rect(266, 128, 108, 16) + rect(282, 144, 76, 112);
      guides = label(320, 308, f ? 'SHOULDERS ROLL OFF PAD' : 'BACK PINNED · SQUEEZE HANDLES', A, 'middle');
      front = beam(pivL, hL, 5) + beam(pivR, hR, 5) + hub(pivL, 6.5) + hub(pivR, 6.5) + dot(hL, '#D7E0E6', 5) + dot(hR, '#D7E0E6', 5);
      musGlow = glow(capsule([292, 172], [348, 172], 16, 16), capsule([296, 172], [344, 172], 9, 9));
    } else {
      const b = lerp(10, 98, u);
      const bend = f ? lerp(40, 70, u) : 12;
      hR = polar(shR, f ? 70 : 90, b); hL = [640 - hR[0], hR[1]];
      eR = polar(shR, 48, b - bend); eL = [640 - eR[0], eR[1]];
      back = rect(74, 62, 10, 252) + rect(556, 62, 10, 252) + hub([86, 120], 6.5) + hub([554, 120], 6.5);
      guides = cable([86, 120], hL) + cable([554, 120], hR) + label(320, 304, f ? 'BENT-ARM PRESS' : 'TWIN PULLEYS · WIDE ARC', A, 'middle');
      front = handle(hL, A) + handle(hR, A);
      musGlow = glow(capsule([292, 172], [348, 172], 16, 16), capsule([296, 172], [344, 172], 9, 9));
    }
    const { body } = fills();
    return {
      back, guides,
      ath: topBody(320, shY + 2, A, { w: 50, len: 96, headY: shY - 38 })
        + limbSvg([shL, eL, hL], [7.6, 5.8, 4.6], body, true) + handSvg(hL, body, 5.2)
        + limbSvg([shR, eR, hR], [7.6, 5.8, 4.6], body, true) + handSvg(hR, body, 5.2)
        + jointMark(shL, A) + jointMark(shR, A) + jointMark(eL, A) + jointMark(eR, A)
        + (RS.musOn ? musGlow : ''),
      front,
      fx: f && u > 0.3 ? ring(shL, t) + ring(shR, t, 1) : '',
      tele: f ? (isRear ? 'FAULT: TRAP SHRUG + SHORT SWEEP' : 'FAULT: SHOULDERS ROLL FORWARD')
        : (isRear ? 'STERNUM ON PAD · LEAD WITH ELBOWS' : (isDeck ? 'BACK PINNED · CONVERGE PEC LEVERS' : (isPress ? 'PRESS FROM CHEST · RIBS DOWN' : 'TWIN CABLES · HUG WIDE ARC'))),
    };
  };

  /* ---- CRUNCH: seated ab crunch machine / kneeling cable crunch ---- */
  SCENES.crunch = (u, f, A, t, v) => {
    if (v === 'cable') {
      const hip = f ? [lerp(292, 256, u), lerp(250, 286, u)] : [292, 250];
      const ta = f ? lerp(0.32, 0.56, u) : lerp(0.30, 1.14, u);
      const round = f ? 2 * u : 24 * u;
      const sh = shFrom(hip, ta, 82);
      const head = [sh[0] + Math.sin(ta + round * 0.015) * 28, sh[1] - Math.cos(ta + round * 0.015) * 28];
      const hand = f ? [head[0] + 24 + 14 * u, head[1] + 20 * u] : [head[0] + 10, head[1] + 6];
      const e = solveIK(sh[0], sh[1], hand[0], hand[1], 46, 44, 1);
      const knee = [336, FY - 5], foot = [272, FY - 4];
      const r = athlete({
        hip, sh, ta, round, head, A, t,
        legF: [hip, knee, foot], footF: [foot, [foot[0] - 8, FY]],
        armF: [sh, e, hand],
        faults: f && u > 0.3 ? [hip] : [],
      });
      return {
        back: rect(446, 50, 10, FY - 50) + hub([440, 64], 6.5) + rect(258, FY - 4, 110, 4),
        guides: cable([440, 64], hand) + dash([292, 190], [292, FY], A, 0.45) + label(280, 184, f ? 'HIPS SIT BACK' : 'HIPS STAY HIGH', A, 'end'),
        ath: r.ath, front: r.front + handle(hand, A), fx: r.fx,
        tele: f ? 'FAULT: SITTING ON HEELS + ARM PULL' : 'HIPS FIXED · CURL RIBS TO PELVIS',
      };
    }
    const hip = [296, 250];
    const ta = f ? lerp(-0.04, 0.68, u) : lerp(-0.04, 0.54, u);
    const round = f ? -2 : 24 * u;
    const sh = shFrom(hip, ta, 82);
    const head = [sh[0] + Math.sin(ta + round * 0.014) * 28, sh[1] - Math.cos(ta + round * 0.014) * 28];
    const hnd = [sh[0] + 18 + (f ? 14 * u : 0), sh[1] + 8];
    const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 44, 42, 1);
    const lift = u * 40;
    const r = athlete({
      hip, sh, ta, round, head, A, t,
      ...seatedLegs(hip, 362),
      armF: [sh, e, hnd],
      faults: f && u > 0.3 ? [hip] : [],
    });
    const back = rect(212, 64, 10, FY - 64) + stackSvg(176, lift, A, 7)
      + rect(264, 258, 68, 10) + rect(292, 268, 8, FY - 268) + pad([276, 254], [270, 184], 12);
    const lever = beam([274, 214], hnd, 5) + hub([274, 214], 6.5) + gripV(hnd, A, 7);
    return {
      back,
      guides: label(376, 152, f ? 'FLAT-BACK HIP HINGE' : 'SPINAL FLEXION CURL', A),
      ath: r.ath, front: r.front + lever, fx: r.fx,
      tele: f ? 'FAULT: HIP FLEXOR HINGE + ARM YANK' : 'EXHALE · CURL RIBS DOWN TO PELVIS',
    };
  };

  /* ---- GLUTE KICKBACK: forearm-pad machine / standing low-pulley cable ---- */
  SCENES.kickback = (u, f, A, t, v) => {
    if (v === 'machine') {
      const hip = [298, 214];
      const ta = f ? lerp(1.05, 0.82, u) : 1.05;
      const round = f ? -16 * u : 0;
      const sh = shFrom(hip, ta, 84);
      const hnd = [386, 192];
      const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 46, 44, 1);
      const thDeg = lerp(66, f ? 174 : 152, u);
      const shDeg = lerp(132, f ? 186 : 160, u);
      const knee = polar(hip, 66, thDeg);
      const foot = polar(knee, 62, shDeg);
      const r = athlete({
        hip, sh, ta, round, A, t,
        legB: [[294, 215], [304, 272], [302, FY - 6]], footB: [[298, FY - 6], [320, FY - 6]],
        legF: [hip, knee, foot], footF: [[foot[0], foot[1] - 8], [foot[0] - 4, foot[1] + 10]],
        armF: [sh, e, hnd],
        faults: f && u > 0.35 ? [[(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2 - 6]] : [],
      });
      const back = rect(280, FY - 6, 114, 6) + rect(376, 184, 8, FY - 184) + pad([352, 168], [392, 198], 13);
      const lever = beam([282, 206], foot, 5) + hub([282, 206], 6.5) + beam([foot[0] - 3, foot[1] - 12], [foot[0] + 3, foot[1] + 12], 8);
      return {
        back,
        guides: label(286, 114, f ? 'LUMBAR ARCH + WHIP' : 'PELVIS SQUARE · DRIVE HEEL', A, 'middle'),
        ath: r.ath, front: r.front + lever, fx: r.fx,
        tele: f ? 'FAULT: LOW-BACK HYPEREXTENSION' : 'FOREARMS BRACED · SQUEEZE GLUTE AT TOP',
      };
    }
    const hip = [312, 206];
    const ta = f ? lerp(0.46, 0.22, u) : 0.46;
    const round = f ? -15 * u : 0;
    const sh = shFrom(hip, ta, 86);
    const hnd = [414, 174];
    const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 48, 46, 1);
    const thDeg = lerp(84, f ? 162 : 136, u);
    const shDeg = lerp(96, f ? 170 : 142, u);
    const knee = polar(hip, 66, thDeg);
    const foot = polar(knee, 62, shDeg);
    const kB = solveIK(308, 207, 322, FY, 68, 66, -1);
    const r = athlete({
      hip, sh, ta, round, A, t,
      legB: [[308, 207], kB, [322, FY]], footB: [[318, FY], [340, FY]],
      legF: [hip, knee, foot], footF: [[foot[0] - 2, foot[1]], [foot[0] + 14, foot[1] + 6]],
      armF: [sh, e, hnd],
      faults: f && u > 0.35 ? [[(hip[0] + sh[0]) / 2 - 4, (hip[1] + sh[1]) / 2]] : [],
    });
    return {
      back: rect(416, 56, 10, FY - 56) + hub([408, FY - 16], 6.5),
      guides: cable([408, FY - 16], foot) + label(256, 80, f ? 'LOW BACK SWINGS' : 'CONTROLLED 30 DEG EXTENSION', A, 'middle'),
      ath: r.ath, front: r.front + dot(foot, A, 4.5), fx: r.fx,
      tele: f ? 'FAULT: YANKING WITH LOWER BACK' : 'RIBS LOCKED · SWEEP ANKLE CUFF BACK',
    };
  };

  /* ---- HIP ABDUCTION & ADDUCTION MACHINES (front seated) ---- */
  SCENES.hipmachine = (u, f, A, t, v) => {
    const cx = 320, abd = v === 'abd';
    const sp = abd ? lerp(18, f ? 52 : 76, u) : lerp(78, f ? 38 : 16, u);
    const lean = f ? 10 * u : 0;
    const shL = [cx - 40, 136 + lean], shR = [cx + 40, 136 + lean];
    const kneeL = [cx - sp, 256], kneeR = [cx + sp, 256];
    const footL = [cx - sp * 0.72, 312], footR = [cx + sp * 0.72, 312];
    const extraGlow = abd
      ? glow(capsule([cx - 25, 228], [cx - 35, 246], 9, 8) + capsule([cx + 25, 228], [cx + 35, 246], 9, 8),
             capsule([cx - 25, 230], [cx - 34, 244], 5, 4.5) + capsule([cx + 25, 230], [cx + 34, 244], 5, 4.5))
      : glow(capsule([cx - 12, 242], [lerp(cx - 12, kneeL[0], 0.72), 252], 8, 6.5) + capsule([cx + 12, 242], [lerp(cx + 12, kneeR[0], 0.72), 252], 8, 6.5),
             capsule([cx - 12, 242], [lerp(cx - 12, kneeL[0], 0.68), 252], 4.5, 3.8) + capsule([cx + 12, 242], [lerp(cx + 12, kneeR[0], 0.68), 252], 4.5, 3.8));
    const padOff = abd ? -13 : 13;
    const pads = rect(kneeL[0] + padOff - 4, 242, 8, 28) + rect(kneeR[0] - padOff - 4, 242, 8, 28)
      + beam([cx - 18, 268], [kneeL[0] + padOff, 256], 5) + beam([cx + 18, 268], [kneeR[0] - padOff, 256], 5);
    return {
      back: rect(290, 98, 60, 152) + rect(276, 250, 88, 12) + rect(314, 262, 12, FY - 262) + beam([256, 314], [384, 314], 6),
      guides: label(cx, 76, f ? 'BOUNCING + SHORT RANGE' : (abd ? 'PRESS KNEES OUT · PAUSE WIDE' : 'SQUEEZE PADS IN · CONTROL STRETCH'), A, 'middle'),
      ath: athleteFront({
        cx, shL, shR, hipY: 238, headY: 98 + lean, kneeL, kneeR, footL, footR, A,
        noAutoMus: true, extraGlow, markKnees: true,
        arms: [[shL, [266, 194], [266, 244]], [shR, [374, 194], [374, 244]]],
      }),
      front: pads,
      fx: f && u > 0.35 ? ring([cx, 176], t) : '',
      tele: f ? 'FAULT: MOMENTUM BOUNCE + HIPS SHIFT' : (abd ? 'PELVIS LOCKED · OUTER GLUTE SQUEEZE' : 'TALL SPINE · FULL ADDUCTOR SQUEEZE'),
    };
  };

  /* ---- 45-DEG LOWER BACK EXTENSION ---- */
  SCENES.backext = (u, f, A, t) => {
    const hip = [322, 208];
    const ta = lerp(2.32, f ? 0.30 : 0.785, u);
    const round = f ? -16 * u : 0;
    const sh = shFrom(hip, ta, 84);
    const elb = [sh[0] + Math.cos(ta) * 16 + Math.sin(ta) * 14, sh[1] + Math.sin(ta) * 16 - Math.cos(ta) * 14];
    const hnd = [sh[0] + Math.cos(ta) * 8 - Math.sin(ta) * 8, sh[1] + Math.sin(ta) * 8 + Math.cos(ta) * 8];
    const r = athlete({
      hip, sh, ta, round, A, t,
      legF: [hip, [270, 260], [220, 310]], footF: [[220, 310], [206, 324]],
      armF: [sh, elb, hnd],
      faults: f && u > 0.5 ? [[(hip[0] + sh[0]) / 2 - 6, (hip[1] + sh[1]) / 2 - 6]] : [],
    });
    const back = beam([204, FY], [320, 216], 9) + beam([282, 254], [344, FY], 8) + beam([194, 314], [224, FY], 10)
      + hub([222, 302], 8) + pad([312, 200], [334, 220], 15);
    return {
      back,
      guides: dash([220, 310], [412, 118], !f && u > 0.8 ? OKC : A, 0.55) + label(418, 122, f ? 'HYPEREXTENDED' : 'NEUTRAL 45 DEG LINE', f ? RED : (!f && u > 0.8 ? OKC : A)),
      ath: r.ath, front: r.front, fx: r.fx,
      tele: f ? 'FAULT: CRANKING PAST NEUTRAL SPINE' : 'HINGE ON PAD · FINISH IN LINE WITH LEGS',
    };
  };

  /* ---- LOADED CARRIES: heavy DB farmer's carry (side) / single-arm suitcase carry (front) ---- */
  SCENES.carry = (u, f, A, t, v) => {
    const gp = RS.p || 0;
    const th = gp * Math.PI * 2;
    const bob = 3.2 * Math.abs(Math.sin(th));
    if (v === 'suitcase') {
      const cx = 320;
      const lean = f ? 14 + 4 * Math.sin(th) : 0;
      const tilt = f ? 13 : 0;
      const shL = [cx - 42 + lean, 122 - tilt * 0.4 + bob], shR = [cx + 42 + lean, 122 + tilt * 0.8 + bob];
      const liftL = Math.max(0, Math.sin(th)) * 10, liftR = Math.max(0, -Math.sin(th)) * 10;
      const footL = [cx - 26, FY - liftL], footR = [cx + 26, FY - liftR];
      const hL = [shL[0] - 18, shL[1] + 82], eL = [shL[0] - 12, shL[1] + 42];
      const hR = [shR[0] + 10, shR[1] + 92], eR = [shR[0] + 8, shR[1] + 46];
      return {
        back: '',
        guides: `<line x1="216" y1="122" x2="424" y2="122" stroke="${f ? RED : OKC}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round" opacity="0.7"/>` + label(432, 126, f ? 'LATERAL TILT' : 'LEVEL SHOULDERS', f ? RED : OKC),
        ath: athleteFront({ cx: cx + lean * 0.35, shL, shR, hipY: 212 + bob, headY: 84 + bob, headX: cx + lean * 0.8, footL, footR, A, arms: [[shL, eL, hL], [shR, eR, hR]] }),
        front: dumbbell(hR, A, 0),
        fx: f ? ring([cx - 22, 168], t) : '',
        tele: f ? 'FAULT: TRUNK COLLAPSES TOWARD LOAD' : 'OBLIQUES BRACED · SHOULDERS DEAD LEVEL',
      };
    }
    const hip = [316, 198 - bob];
    const ta = f ? 0.22 : 0.02;
    const round = f ? 13 : 0;
    const sh = shFrom(hip, ta, 88);
    const head = [sh[0] + (f ? 14 : 2), sh[1] - 30];
    const sF = Math.sin(th), sB = -sF;
    const liftF = Math.max(0, Math.cos(th)) * 13, liftB = Math.max(0, -Math.cos(th)) * 13;
    const ankF = [318 + sF * 32, FY - liftF], ankB = [318 + sB * 32, FY - liftB];
    const kF = solveIK(hip[0] + 2, hip[1], ankF[0], ankF[1], 68, 66, -1);
    const kB = solveIK(hip[0] - 4, hip[1] + 1, ankB[0], ankB[1], 68, 66, -1);
    const hF = [sh[0] + (f ? 10 : 2) - sF * 5, sh[1] + 90], hB = [sh[0] - 6 - sB * 5, sh[1] + 90];
    const r = athlete({
      hip, sh, ta, round, head, A, t,
      legF: [[hip[0] + 2, hip[1]], kF, ankF], footF: [ankF, [ankF[0] + 20, Math.min(FY, ankF[1] + 4)]],
      legB: [[hip[0] - 4, hip[1] + 1], kB, ankB], footB: [ankB, [ankB[0] + 18, Math.min(FY, ankB[1] + 4)]],
      armB: [[sh[0] - 4, sh[1] + 2], [sh[0] - 5, sh[1] + 46], hB],
      armF: [sh, [sh[0] + (f ? 6 : 1), sh[1] + 46], hF],
      faults: f ? [sh] : [],
    });
    return {
      back: dumbbell(hB, A, 0),
      guides: dash([318, 72], [318, FY], A, 0.5) + label(384, 114, f ? 'SLOUCHED SHOULDERS' : 'TALL POSTURE · CRISP STEPS', A),
      ath: r.ath, front: r.front + dumbbell(hF, A, 0), fx: r.fx,
      tele: f ? 'FAULT: FORWARD HEAD + ROUNDED TRAPS' : 'RIBS STACKED · PACKED SHOULDERS · CRISP GAIT',
    };
  };

  /* ---- CONTROLLED SPRAWL INTERVALS (faces left: stance -> hands down -> sprawl -> snap up) ---- */
  SCENES.sprawl = (u, f, A, t) => {
    const p = RS.p || 0;
    const sm = x => x * x * (3 - 2 * x);
    const STANCE = { hip: [332, 224], sh: [290, 152], hand: [242, 162], ank: [316, FY] };
    const CROUCH = { hip: [338, 258], sh: [252, 240], hand: [236, FY], ank: [328, FY] };
    const SPRAWL = f
      ? { hip: [356, 314], sh: [242, 242], hand: [236, FY], ank: [482, FY - 5] }
      : { hip: [356, 272], sh: [244, 232], hand: [236, FY], ank: [482, FY - 6] };
    const mixP = (a, b, k) => ({
      hip: mix(a.hip, b.hip, k), sh: mix(a.sh, b.sh, k), hand: mix(a.hand, b.hand, k), ank: mix(a.ank, b.ank, k),
    });
    let kf, inSprawl = false;
    if (p < 0.12) kf = STANCE;
    else if (p < 0.34) kf = mixP(STANCE, CROUCH, sm((p - 0.12) / 0.22));
    else if (p < 0.50) { kf = mixP(CROUCH, SPRAWL, sm((p - 0.34) / 0.16)); inSprawl = p > 0.42; }
    else if (p < 0.64) { kf = SPRAWL; inSprawl = true; }
    else if (p < 0.78) kf = mixP(SPRAWL, CROUCH, sm((p - 0.64) / 0.14));
    else if (p < 0.92) kf = mixP(CROUCH, STANCE, sm((p - 0.78) / 0.14));
    else kf = STANCE;
    const { hip, sh, hand, ank } = kf;
    const dir = unit([sh[0] - hip[0], sh[1] - hip[1]]);
    const head = [sh[0] + dir[0] * 29, sh[1] + dir[1] * 29 + (f && inSprawl ? 10 : 0)];
    const kF = solveIK(hip[0], hip[1], ank[0], ank[1], 68, 66, 1);
    const kB = solveIK(hip[0] - 4, hip[1] + 1, ank[0] - 8, ank[1], 68, 66, 1);
    const eF = solveIK(sh[0], sh[1], hand[0], hand[1], 48, 46, -1);
    const eB = solveIK(sh[0] - 4, sh[1] + 2, hand[0] - 8, hand[1] + 2, 48, 46, -1);
    const r = athlete({
      hip, sh, head, face: -1, A, t,
      legF: [hip, kF, ank], footF: [ank, [ank[0] - 16, FY]],
      legB: [[hip[0] - 4, hip[1] + 1], kB, [ank[0] - 8, ank[1]]], footB: [[ank[0] - 8, ank[1]], [ank[0] - 22, FY]],
      armB: [[sh[0] - 4, sh[1] + 2], eB, [hand[0] - 8, hand[1] + 2]], armF: [sh, eF, hand],
      faults: f && inSprawl ? [hip] : [],
    });
    return {
      back: rect(186, FY - 3, 326, 3),
      guides: (inSprawl ? dash(sh, ank, f ? RED : TEAL, 0.55) : '') + label(508, 134, f ? 'BELLY FLOP SAG' : 'BRACED SPRAWL · SNAP WIDE', f ? RED : A, 'end'),
      ath: r.ath, front: r.front, fx: r.fx,
      tele: f ? 'FAULT: LUMBAR COLLAPSE ON MAT' : 'ATHLETIC STANCE · POST HANDS · SNAP FEET WIDE',
    };
  };

  /* ======================================================================
   * TEMPO ENGINE: controlled eccentric, crisp concentric, brief transitions
   * ====================================================================== */
  const CYCLE_SEC = 4.2;
  const easeEcc = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
  const easeCon = x => {
    const c = clamp(x), s = c * c * (3 - 2 * c);
    return 0.56 * (1 - Math.pow(1 - c, 2.35)) + 0.44 * s;
  };
  const TEMPOS = {
    ecc1: {
      b: [0.10, 0.58, 0.67, 0.90],
      tags: ['BRACE', 'ECCENTRIC 2S', 'PAUSE', 'CONCENTRIC'],
      u(p) {
        if (p < 0.10) return 0;
        if (p < 0.58) return easeEcc((p - 0.10) / 0.48);
        if (p < 0.67) return 1;
        if (p < 0.90) return 1 - easeCon((p - 0.67) / 0.23);
        return 0;
      },
    },
    tempo3: {
      b: [0.08, 0.66, 0.75, 0.93],
      tags: ['BRACE', 'ECCENTRIC 3S', 'PAUSE', 'CONCENTRIC'],
      u(p) {
        if (p < 0.08) return 0;
        if (p < 0.66) return easeEcc((p - 0.08) / 0.58);
        if (p < 0.75) return 1;
        if (p < 0.93) return 1 - easeCon((p - 0.75) / 0.18);
        return 0;
      },
    },
    con1: {
      b: [0.10, 0.33, 0.43, 0.90],
      tags: ['SETUP', 'CONCENTRIC', 'SQUEEZE', 'ECCENTRIC 2S'],
      u(p) {
        if (p < 0.10) return 0;
        if (p < 0.33) return easeCon((p - 0.10) / 0.23);
        if (p < 0.43) return 1;
        if (p < 0.90) return 1 - easeEcc((p - 0.43) / 0.47);
        return 0;
      },
    },
    even: {
      b: [0.10, 0.44, 0.56, 0.90],
      tags: ['BRACE', 'DRIVE', 'HOLD', 'CONTROL'],
      u(p) {
        if (p < 0.10) return 0;
        if (p < 0.44) return easeEcc((p - 0.10) / 0.34);
        if (p < 0.56) return 1;
        if (p < 0.90) return 1 - easeEcc((p - 0.56) / 0.34);
        return 0;
      },
    },
    carry: {
      b: [0.001, 0.25, 0.50, 0.75],
      tags: ['BRACE', 'STRIDE L', 'STACKED', 'STRIDE R'],
      u(p) { return 0.5 - 0.5 * Math.cos(p * Math.PI * 4); },
    },
    sprawl: {
      b: [0.12, 0.34, 0.64, 0.90],
      tags: ['STANCE', 'HANDS DOWN', 'SPRAWL', 'SNAP UP'],
      u(p) {
        if (p < 0.12) return 0;
        if (p < 0.50) return easeCon((p - 0.12) / 0.38);
        if (p < 0.64) return 1;
        if (p < 0.92) return 1 - easeCon((p - 0.64) / 0.28);
        return 0;
      },
    },
  };
  function tempoFor(rig) {
    if (rig && rig.tempo && TEMPOS[rig.tempo]) return TEMPOS[rig.tempo];
    if (rig && rig.ph === PH.lower) return TEMPOS.ecc1;
    if (rig && (rig.ph === PH.plank || rig.ph === PH.chop)) return TEMPOS.even;
    return TEMPOS.con1;
  }
  function phaseState(p, T) {
    const [a, b, c, d] = T.b;
    const pi = p < a || p >= d ? 0 : p < b ? 1 : p < c ? 2 : 3;
    const bounds = [[d, 1 + a], [a, b], [b, c], [c, d]];
    const pp = pi === 0 && p < a ? p + 1 : p;
    const span = Math.max(0.001, bounds[pi][1] - bounds[pi][0]);
    return { pi, prog: clamp((pp - bounds[pi][0]) / span), tag: T.tags[pi] };
  }

  /* ======================================================================
   * RIG CONTENT: callouts, muscles, phase labels (zero em/en/double dashes)
   * ====================================================================== */
  const PH = {
    pull: ['SETUP AND BRACE', 'CONCENTRIC DRIVE', 'PEAK SQUEEZE', 'CONTROLLED ECCENTRIC'],
    push: ['SEATED BRACE', 'CONCENTRIC PRESS', 'LOCKOUT SQUEEZE', 'CONTROLLED ECCENTRIC'],
    lower: ['TOP BRACE', 'CONTROLLED ECCENTRIC', 'BOTTOM POSITION', 'CONCENTRIC DRIVE'],
    lift: ['STRETCH POSITION', 'CONCENTRIC', 'PEAK SQUEEZE', 'CONTROLLED ECCENTRIC'],
    plank: ['PLANK BRACE', 'LIFT HAND', 'SHOULDER TAP', 'HAND DOWN'],
    calf: ['BOTTOM STRETCH', 'CONCENTRIC DRIVE', 'PEAK SQUEEZE', 'SLOW ECCENTRIC'],
    chop: ['LOADED HIGH', 'ROTATE THROUGH HIPS', 'FINISH LOW', 'CONTROLLED RETURN'],
    carry: ['STACKED BRACE', 'LEFT STRIDE', 'TALL MID-STANCE', 'RIGHT STRIDE'],
    sprawl: ['FIGHT STANCE', 'POST HANDS TO MAT', 'CONTROLLED SPRAWL', 'SNAP FEET WIDE'],
  };
  const RIGS = {
    'hinge:dl': { title: 'Deadlift', ph: PH.pull, good: 'CLF Standard: Scapulae over mid-foot, neutral braced spine, vertical bar path shaving the shins.', bad: 'Common Fault: Hips shoot up early, lower back rounds, bar drifts forward away from mid-foot.', mus: ['Hamstrings', 'Glutes', 'Erectors', 'Lats'] },
    'hinge:trap': { title: 'Trap Bar Deadlift', ph: PH.pull, good: 'CLF Standard: Handles in line with mid-foot, chest proud, push the floor away and finish tall.', bad: 'Common Fault: Hips rise first and the spine rounds as the handles drift forward.', mus: ['Quads', 'Glutes', 'Hamstrings', 'Traps'] },
    'hinge:rdl': { title: 'Romanian Deadlift', ph: PH.lower, good: 'CLF Standard: Soft knees, hips push straight back, bar shaves the thighs to mid-shin with a flat back.', bad: 'Common Fault: Squatting the weight down, rounding the back, and letting the bar float off the legs.', mus: ['Hamstrings', 'Glutes', 'Erectors'] },
    'hinge:dbrdl': { title: 'DB Romanian Deadlift', ph: PH.lower, good: 'CLF Standard: Dumbbells ride the front of the thighs while hips travel back and the spine stays long.', bad: 'Common Fault: Dumbbells hang forward, knees bend too much, upper back rounds.', mus: ['Hamstrings', 'Glutes', 'Erectors'] },
    'hinge:band': { title: 'Banded Stiff-Leg Deadlift', ph: PH.lower, good: 'CLF Standard: Stand on the band, hinge from the hips, and snap the hips through at the top.', bad: 'Common Fault: Rounding over the band instead of pushing the hips back.', mus: ['Hamstrings', 'Glutes'] },
    'squat:back': { title: 'Back Squat', ph: PH.lower, good: 'CLF Standard: Ribcage stacked over pelvis, crease below the knee, bar tracking over mid-foot.', bad: 'Common Fault: Chest collapses forward, depth stops high, and heels peel off the floor.', mus: ['Quads', 'Glutes', 'Adductors', 'Core'] },
    'squat:front': { title: 'Front Squat', ph: PH.lower, good: 'CLF Standard: Elbows high, torso tall, knees travel forward over toes to full depth.', bad: 'Common Fault: Elbows drop, chest caves, and the load rolls forward onto the toes.', mus: ['Quads', 'Glutes', 'Upper Back'] },
    'squat:hack': { title: 'Hack Squat Machine', ph: PH.lower, good: 'CLF Standard: Hips and shoulders glued to the angled sled pad, lower to full knee flexion with flat feet.', bad: 'Common Fault: Cutting depth high while the pelvis tucks and heels peel off the platform.', mus: ['Quads', 'Glutes', 'Adductors'] },
    'squat:goblet': { title: 'Goblet Squat', ph: PH.lower, good: 'CLF Standard: Bell glued to the sternum, elbows inside the knees, sit straight down between the heels.', bad: 'Common Fault: Bell drifts off the chest and the torso folds forward.', mus: ['Quads', 'Glutes', 'Core'] },
    'squat:band': { title: 'Banded Goblet Squat', ph: PH.lower, good: 'CLF Standard: Band anchored under mid-foot, hands braced at the collarbones, sit tall into full depth.', bad: 'Common Fault: Letting the band pull the chest down and stopping above parallel.', mus: ['Quads', 'Glutes', 'Core'] },
    'press:machine': { title: 'Machine Chest Press', ph: PH.push, good: 'CLF Standard: Upper back and hips pinned to the upright pad, elbows tucked 45 degrees, drive handles forward.', bad: 'Common Fault: Rolling the shoulders off the back pad and shrugging the handles forward.', mus: ['Pecs', 'Front Delts', 'Triceps'] },
    'bench:bb': { title: 'Bench Press', ph: PH.lower, cams: true, good: 'CLF Standard: Shoulder blades locked back, 45 degree elbow tuck, leg drive, J-curve to the lower sternum.', bad: 'Common Fault: 90 degree elbow flare with the bar dropping over the neck, loading the front of the shoulder.', mus: ['Pecs', 'Front Delts', 'Triceps'] },
    'bench:db': { title: 'DB Bench Press', ph: PH.lower, cams: true, good: 'CLF Standard: Dumbbells lower to mid-chest with forearms vertical and elbows tucked 45 degrees.', bad: 'Common Fault: Elbows flare to a T and the dumbbells crash wide at the bottom.', mus: ['Pecs', 'Front Delts', 'Triceps'] },
    'bench:incline': { title: 'Incline Press', ph: PH.lower, cams: true, good: 'CLF Standard: 30 degree bench, bar to the upper chest, shoulder blades pinned the whole set.', bad: 'Common Fault: Elbows flare, shoulders roll forward, and the bar drifts toward the face.', mus: ['Upper Pecs', 'Front Delts', 'Triceps'] },
    'bench:dbincline': { title: 'Incline DB Press', ph: PH.lower, cams: true, good: 'CLF Standard: 30 degree bench, dumbbells to the upper chest, 45 degree elbows, press up and slightly in.', bad: 'Common Fault: Elbows flare to a T and the shoulders roll off the pad.', mus: ['Upper Pecs', 'Front Delts', 'Triceps'] },
    'pushup:std': { title: 'Push-Up', ph: PH.lower, good: 'CLF Standard: Rigid plank from head to heel, elbows about 45 degrees, chest touches the floor.', bad: 'Common Fault: Hips sag, head drops, and reps stop halfway down.', mus: ['Pecs', 'Triceps', 'Core'] },
    'pushup:diamond': { title: 'Diamond Push-Up', ph: PH.lower, good: 'CLF Standard: Hands together under the chest, elbows track back along the ribs, full lockout.', bad: 'Common Fault: Elbows flare wide and the hips sag toward the floor.', mus: ['Triceps', 'Inner Pecs', 'Core'] },
    'pushup:tempo': { title: 'Tempo Push-Up', ph: PH.lower, tempo: 'tempo3', good: 'CLF Standard: Controlled 3 second eccentric, brief pause above the floor, crisp press with a locked plank.', bad: 'Common Fault: Dropping fast and bouncing out of the bottom with sagging hips.', mus: ['Pecs', 'Triceps', 'Core'] },
    'pushup:handles': { title: 'Push-Ups on DB Handles', ph: PH.lower, good: 'CLF Standard: Neutral wrists on hex dumbbells, rigid body line, lower into a deeper pec stretch below hand height.', bad: 'Common Fault: Hips sag toward the mat and reps cut the bottom stretch short.', mus: ['Pecs', 'Triceps', 'Front Delts', 'Core'] },
    'pushup:plank': { title: 'Plank Shoulder Taps', ph: PH.plank, good: 'CLF Standard: Feet wide, hips square, tap slowly without the pelvis moving.', bad: 'Common Fault: Hips rock side to side on every tap.', mus: ['Core', 'Obliques', 'Shoulders'] },
    'row:cs': { title: 'Chest-Supported Row', ph: PH.pull, good: 'CLF Standard: Chest glued to the pad while dumbbells sweep in a low J-arc toward the hip pockets.', bad: 'Common Fault: Chest peels off the pad and the dumbbells get shrugged straight up into the traps.', mus: ['Lats', 'Mid-Back', 'Rear Delts'] },
    'row:reardelt': { title: 'Rear Delt Row', ph: PH.pull, good: 'CLF Standard: Chest on the pad, elbows flared wide, pull out and back to squeeze the rear delts.', bad: 'Common Fault: Lifting off the pad and shrugging the load with the traps.', mus: ['Rear Delts', 'Rhomboids', 'Mid Traps'] },
    'row:ytw': { title: 'Incline Prone Y-T-W Raise', ph: PH.lift, good: 'CLF Standard: Sternum pinned to the incline pad, thumbs up, sweep long arms into a clean Y in line with the torso.', bad: 'Common Fault: Peeling the chest up, bending the elbows, and shrugging with the upper traps.', mus: ['Mid Traps', 'Rear Delts', 'Rotator Cuff'] },
    'row:single': { title: 'Single-Arm DB Row', ph: PH.pull, good: 'CLF Standard: Support hand and knee rooted on the bench, flat spine, sweep the dumbbell in an arc to the hip.', bad: 'Common Fault: Yanking the torso open and curling the dumbbell high into the shoulder.', mus: ['Lats', 'Mid-Back', 'Rear Delts'] },
    'bentrow:bb': { title: 'Barbell Row', ph: PH.pull, good: 'CLF Standard: Locked 45 degree hinge, bar pulled to the lower ribs, torso stays still.', bad: 'Common Fault: Torso swings upright on every rep and the pull gets short.', mus: ['Lats', 'Mid-Back', 'Rear Delts', 'Erectors'] },
    'cablerow:seated': { title: 'Seated Cable Row', ph: PH.pull, good: 'CLF Standard: Tall chest, small forward reach, elbows drive past the ribs with no torso swing.', bad: 'Common Fault: Rocking the torso back and shrugging the handle up.', mus: ['Lats', 'Mid-Back', 'Biceps'] },
    'cablerow:machine': { title: 'Chest-Supported Machine Row', ph: PH.pull, good: 'CLF Standard: Sternum anchored against the chest pad, drive elbows back past the ribs and pause.', bad: 'Common Fault: Pulling the chest off the pad to heave the lever handles with momentum.', mus: ['Lats', 'Mid-Back', 'Rhomboids'] },
    'cablerow:band': { title: 'Banded Seated Row', ph: PH.pull, good: 'CLF Standard: Tall chest, band anchored at the feet, elbows drive back along the ribs.', bad: 'Common Fault: Leaning back to make up for the band tension.', mus: ['Lats', 'Mid-Back'] },
    'cablerow:facepull': { title: 'Face Pull', ph: PH.pull, good: 'CLF Standard: Rope pulled to the eyes, elbows high and wide, finish with thumbs pointing back.', bad: 'Common Fault: Elbows drop and the rope comes to the chest with a lean back.', mus: ['Rear Delts', 'Rotator Cuff', 'Mid Traps'] },
    'pulldown:cable': { title: 'Lat Pulldown', ph: PH.pull, good: 'CLF Standard: Thighs locked, steady 12 degree lean, shoulders down, bar to the upper chest.', bad: 'Common Fault: Yanking the torso back 45 degrees with lower-back momentum.', mus: ['Lats', 'Teres Major', 'Biceps'] },
    'pulldown:band': { title: 'Banded Pulldown', ph: PH.pull, good: 'CLF Standard: Sit tall, pull elbows down to the ribs and squeeze the lats.', bad: 'Common Fault: Leaning back and pulling with the arms only.', mus: ['Lats', 'Biceps'] },
    'pullup:std': { title: 'Pull-Up', ph: PH.pull, good: 'CLF Standard: Dead hang start, ribs down, chin clears the bar with no swing.', bad: 'Common Fault: Half reps and a kip swing to fake the top.', mus: ['Lats', 'Biceps', 'Core'] },
    'pullup:assisted': { title: 'Assisted Pull-Up', ph: PH.pull, good: 'CLF Standard: Full hang to chin over bar, let the band help but stay strict.', bad: 'Common Fault: Bouncing off the band and cutting the range short.', mus: ['Lats', 'Biceps'] },
    'pullup:weighted': { title: 'Weighted Pull-Up', ph: PH.pull, good: 'CLF Standard: Plate steady on the dip belt, full dead hang to chin over bar with braced ribs.', bad: 'Common Fault: Swinging the hanging plate to kip up and stopping short of the bar.', mus: ['Lats', 'Biceps', 'Upper Back', 'Core'] },
    'hang:knee': { title: 'Hanging Knee Raise', ph: PH.lift, good: 'CLF Standard: Curl the pelvis up and bring knees to hip height with zero swing.', bad: 'Common Fault: Swinging the whole body and using momentum.', mus: ['Lower Abs', 'Hip Flexors', 'Grip'] },
    'ohp:bb': { title: 'Overhead Press', ph: PH.push, good: 'CLF Standard: Glutes and ribs locked, bar travels straight up, head moves through at lockout.', bad: 'Common Fault: Leaning back with a rib flare and pressing the bar forward.', mus: ['Delts', 'Triceps', 'Upper Chest', 'Core'] },
    'ohp:seated': { title: 'Seated DB Shoulder Press', ph: PH.push, good: 'CLF Standard: Back on the pad, dumbbells start at ear level, press up and slightly in.', bad: 'Common Fault: Arching off the pad and flaring the ribs to finish reps.', mus: ['Delts', 'Triceps'] },
    'ohp:machine': { title: 'Machine Shoulder Press', ph: PH.push, good: 'CLF Standard: Spine flush against the back pad, forearms stacked under the lever grips, press to full lockout.', bad: 'Common Fault: Arching the lower back off the pad to turn the press into an incline push.', mus: ['Delts', 'Triceps'] },
    'ohp:band': { title: 'Banded Overhead Press', ph: PH.push, good: 'CLF Standard: Stand on the band, ribs down, press straight up to a full lockout.', bad: 'Common Fault: Arching the lower back to push through the band.', mus: ['Delts', 'Triceps'] },
    'lunge:lunge': { title: 'Lunge', ph: PH.lower, good: 'CLF Standard: Tall torso, front heel rooted, back knee drops straight down toward the floor.', bad: 'Common Fault: Torso dumps forward, front heel lifts, and depth stops short.', mus: ['Quads', 'Glutes', 'Adductors'] },
    'lunge:bss': { title: 'Bulgarian Split Squat', ph: PH.lower, good: 'CLF Standard: Rear foot on the bench, front heel planted, hips drop straight down.', bad: 'Common Fault: Front knee shoots forward with the heel up and the torso collapsing.', mus: ['Quads', 'Glutes'] },
    'hipthrust:bb': { title: 'Hip Thrust', ph: PH.pull, good: 'CLF Standard: Chin tucked, ribs down, shins vertical at the top, hard glute squeeze.', bad: 'Common Fault: Arching the lower back and throwing the head back at lockout.', mus: ['Glutes', 'Hamstrings'] },
    'hipthrust:bridge': { title: 'Glute Bridge', ph: PH.pull, good: 'CLF Standard: Upper back rooted on the floor, ribs down, drive through the heels to a straight hip lockout.', bad: 'Common Fault: Over-arching the lumbar spine instead of extending through the glutes.', mus: ['Glutes', 'Hamstrings'] },
    'curl:db': { title: 'DB Curl', ph: PH.lift, good: 'CLF Standard: Elbows pinned at the sides, full stretch at the bottom, slow lower.', bad: 'Common Fault: Torso swing and elbows drifting forward to cheat the weight up.', mus: ['Biceps', 'Brachialis'] },
    'curl:hammer': { title: 'Hammer Curl', ph: PH.lift, good: 'CLF Standard: Neutral grip, elbows pinned, thumbs lead the dumbbell up.', bad: 'Common Fault: Swinging the torso and letting the elbows roam forward.', mus: ['Brachialis', 'Brachioradialis', 'Biceps'] },
    'curl:incline': { title: 'Incline DB Curl', ph: PH.lift, good: 'CLF Standard: Back flat on the incline, arms hang behind the torso for a deep biceps stretch.', bad: 'Common Fault: Shoulders roll off the pad and the elbows swing forward.', mus: ['Biceps'] },
    'curl:band': { title: 'Banded Curl', ph: PH.lift, good: 'CLF Standard: Stand on the band, elbows pinned, squeeze hard at the top.', bad: 'Common Fault: Leaning back to finish the rep.', mus: ['Biceps'] },
    'curl:bb': { title: 'EZ-Bar Curl', ph: PH.lift, good: 'CLF Standard: Elbows pinned, full extension at the bottom, controlled 2 second lower.', bad: 'Common Fault: Hip drive and torso swing to heave the bar.', mus: ['Biceps', 'Forearms'] },
    'curl:cable': { title: 'Cable Curl', ph: PH.lift, good: 'CLF Standard: Constant cable tension from the low pulley, elbows locked at the ribs through peak squeeze.', bad: 'Common Fault: Leaning back and swinging the elbows forward.', mus: ['Biceps', 'Forearms'] },
    'curl:preacher': { title: 'Preacher Curl', ph: PH.lift, good: 'CLF Standard: Triceps flush on the angled pad, lower to full stretch and curl without lifting the elbows.', bad: 'Common Fault: Rising off the seat and peeling the elbows off the pad to heave the bar.', mus: ['Biceps', 'Brachialis'] },
    'curl:preachermachine': { title: 'Preacher Curl Machine', ph: PH.lift, good: 'CLF Standard: Elbows aligned with the machine cam pivot, triceps glued to the pad through full extension.', bad: 'Common Fault: Lifting the torso and cutting the bottom half of the range.', mus: ['Biceps', 'Brachialis'] },
    'front:lateral': { title: 'DB Lateral Raise', ph: PH.lift, good: 'CLF Standard: Lead with the elbows, soft bend, stop at shoulder height with the traps quiet.', bad: 'Common Fault: Shrugging the traps and swinging the weight above the shoulders.', mus: ['Side Delts'] },
    'front:band': { title: 'Banded Lateral Raise', ph: PH.lift, good: 'CLF Standard: Stand on the band, lead with elbows, pause at shoulder height.', bad: 'Common Fault: Shrugging and bouncing out of the bottom.', mus: ['Side Delts'] },
    'front:machinelat': { title: 'Machine Lateral Raise', ph: PH.lift, good: 'CLF Standard: Shoulders aligned with the machine pivots, drive outer elbows into the pads up to shoulder height.', bad: 'Common Fault: Shrugging the upper traps and swinging above 90 degrees.', mus: ['Side Delts'] },
    'front:cablelat': { title: 'Cable Lateral Raise', ph: PH.lift, good: 'CLF Standard: Anchor hand on the tower, sweep the low cable smoothly across the body to shoulder height.', bad: 'Common Fault: Yanking with torso lean and shrugging the working shoulder.', mus: ['Side Delts'] },
    'front:shrug': { title: 'Barbell Shrug', ph: PH.lift, good: 'CLF Standard: Straight up toward the ears, arms long, 1 second squeeze at the top.', bad: 'Common Fault: Rolling the shoulders and bending the elbows to pull.', mus: ['Upper Traps'] },
    'front:dbshrug': { title: 'DB / Machine Shrug', ph: PH.lift, good: 'CLF Standard: Dumbbells or handles at the sides, elevate straight toward the ears and hold 1 second.', bad: 'Common Fault: Rolling the shoulders and bending the elbows.', mus: ['Upper Traps'] },
    'front:chop': { title: 'Banded Woodchopper', ph: PH.chop, good: 'CLF Standard: Arms long, rotate through the hips, and pivot the back foot.', bad: 'Common Fault: Arms only with locked hips and a rounded back.', mus: ['Obliques', 'Core', 'Shoulders'] },
    'front:cablechop': { title: 'Cable Woodchop', ph: PH.chop, good: 'CLF Standard: Pull from the high pulley with long arms, rotating hips and pivoting the trail foot.', bad: 'Common Fault: Pulling with the arms only while the hips stay frozen.', mus: ['Obliques', 'Core', 'Shoulders'] },
    'tricep:pushdown': { title: 'Cable Tricep Pushdown', ph: PH.lift, good: 'CLF Standard: Elbows pinned to the ribs, full lockout, controlled return to 90 degrees.', bad: 'Common Fault: Leaning over the stack and letting the elbows drift.', mus: ['Triceps'] },
    'tricep:band': { title: 'Banded Tricep Extension', ph: PH.lift, good: 'CLF Standard: Elbows pinned, full lockout, control the band back up.', bad: 'Common Fault: Shoulders roll forward and elbows flare.', mus: ['Triceps'] },
    'tricep:overhead': { title: 'Overhead DB Tricep Extension', ph: PH.lift, good: 'CLF Standard: Elbows by the ears, deep stretch behind the head, full lockout.', bad: 'Common Fault: Elbows flare wide with the ribs popping up.', mus: ['Triceps'] },
    'tricep:ohcable': { title: 'Overhead Cable Tricep Extension', ph: PH.lift, good: 'CLF Standard: Braced split stance facing away from the pulley, upper arms fixed high, extend the rope to lockout.', bad: 'Common Fault: Dropping the elbows down into a press while arching the lower back.', mus: ['Triceps'] },
    'tricep:skull': { title: 'Skull Crusher', ph: PH.lower, good: 'CLF Standard: Upper arms stay still, lower the bar to the forehead, extend to lockout.', bad: 'Common Fault: Elbows swing back into a pullover and flare out.', mus: ['Triceps'] },
    'dip:std': { title: 'Tricep Dip', ph: PH.lower, good: 'CLF Standard: Chest up, elbows back, lower to 90 degrees and lock out tall.', bad: 'Common Fault: Shoulders roll forward and dive too deep.', mus: ['Triceps', 'Pecs', 'Front Delts'] },
    'dip:assisted': { title: 'Assisted / Machine Dip', ph: PH.lower, good: 'CLF Standard: Kneel tall on the counterbalance pad, elbows track back to 90 degrees, press to full lockout.', bad: 'Common Fault: Rolling the shoulders forward and bouncing off the bottom.', mus: ['Triceps', 'Pecs', 'Front Delts'] },
    'calf:std': { title: 'Standing Calf Raise', ph: PH.calf, good: 'CLF Standard: Full stretch at the bottom, pause, then drive to the peak and squeeze.', bad: 'Common Fault: Bouncing half reps with bent knees.', mus: ['Gastrocnemius', 'Soleus'] },
    'calf:seated': { title: 'Seated Calf Raise', ph: PH.calf, good: 'CLF Standard: Thigh pad snug over 90 degree knees, pause in the deep soleus stretch, drive high onto the toes.', bad: 'Common Fault: Bouncing rapid half reps out of the bottom.', mus: ['Soleus', 'Calves'] },
    'calf:machine': { title: 'Machine Calf Raise', ph: PH.calf, good: 'CLF Standard: Knees straight under the shoulder pads, full heel drop below the block, pause at peak height.', bad: 'Common Fault: Bending the knees to heave the carriage and rebounding at the bottom.', mus: ['Gastrocnemius', 'Soleus'] },
    'legmachine:ext': { title: 'Leg Extension Machine', ph: PH.lift, good: 'CLF Standard: Hips pinned, pause at lockout, controlled 2 second lower.', bad: 'Common Fault: Hips lift off the seat and the reps get swung.', mus: ['Quads'] },
    'legmachine:curl': { title: 'Seated Leg Curl', ph: PH.lift, good: 'CLF Standard: Thigh pad snug, hips down, curl fully under and control the return.', bad: 'Common Fault: Hips rise off the seat and the range gets cut short.', mus: ['Hamstrings'] },
    'legmachine:lying': { title: 'Lying Leg Curl', ph: PH.lift, good: 'CLF Standard: Hips pinned to the pad, heels to the glutes, slow lower.', bad: 'Common Fault: Hips pike up and the reps stop halfway.', mus: ['Hamstrings'] },
    'legpress:std': { title: 'Leg Press', ph: PH.lower, good: 'CLF Standard: Low back on the pad, knees track over toes, controlled depth.', bad: 'Common Fault: Going so deep the pelvis tucks and the low back peels off the pad.', mus: ['Quads', 'Glutes', 'Adductors'] },
    'fly:fly': { title: 'Cable Chest Fly', ph: PH.pull, good: 'CLF Standard: Twin cable pulleys, soft fixed elbows, chest tall, sweep a wide arc until the hands meet.', bad: 'Common Fault: Bending the elbows into a press and rolling the shoulders forward.', mus: ['Pecs', 'Front Delts'] },
    'fly:pecdeck': { title: 'Pec Deck Fly', ph: PH.pull, good: 'CLF Standard: Shoulder blades pinned to the seat back, soft elbows, converge the lever arms and squeeze.', bad: 'Common Fault: Protracting the shoulders off the pad and collapsing the elbows.', mus: ['Pecs', 'Front Delts'] },
    'fly:reardelt': { title: 'Rear Delt Machine Fly', ph: PH.pull, good: 'CLF Standard: Sternum anchored to the front pad, arms long, sweep wide to squeeze the rear delts.', bad: 'Common Fault: Shrugging the traps and bending the elbows into a narrow pull.', mus: ['Rear Delts', 'Mid Traps', 'Rhomboids'] },
    'fly:press': { title: 'Banded Chest Press', ph: PH.push, good: 'CLF Standard: Band behind the back, press straight out from the chest with 45 degree elbows.', bad: 'Common Fault: Elbows flare to a T and the shoulders shrug forward.', mus: ['Pecs', 'Triceps'] },
    'crunch:machine': { title: 'Ab Crunch Machine', ph: PH.lift, good: 'CLF Standard: Pelvis pinned, exhale and curl the ribcage down toward the hips through spinal flexion.', bad: 'Common Fault: Hinging with a stiff flat back and yanking the handles with the arms.', mus: ['Abs', 'Core'] },
    'crunch:cable': { title: 'Cable Crunch', ph: PH.lift, good: 'CLF Standard: Hips locked high over the knees, rope held at the temples, curl ribs down toward the pelvis.', bad: 'Common Fault: Sitting the hips back onto the heels while the spine stays flat.', mus: ['Abs', 'Obliques'] },
    'kickback:machine': { title: 'Glute Kickback Machine', ph: PH.lift, good: 'CLF Standard: Forearms braced on the pad, ribs down, drive the footplate back with a controlled glute squeeze.', bad: 'Common Fault: Whipping the leg high by hyperextending the lower back.', mus: ['Glutes', 'Hamstrings'] },
    'kickback:cable': { title: 'Cable Glute Kickback', ph: PH.lift, good: 'CLF Standard: Braced on the cable tower, core locked, sweep the ankle cuff back ~30 degrees without hip twist.', bad: 'Common Fault: Swinging the torso and arching the lumbar spine.', mus: ['Glutes'] },
    'hipmachine:abd': { title: 'Hip Abduction Machine', ph: PH.lift, good: 'CLF Standard: Spine against the pad, press knees wide into the outer pads and pause 1 second.', bad: 'Common Fault: Bouncing short reps with momentum and shifting the pelvis.', mus: ['Glutes'] },
    'hipmachine:add': { title: 'Hip Adduction Machine', ph: PH.lift, good: 'CLF Standard: Tall posture, control the wide stretch and squeeze the inner pads smoothly together.', bad: 'Common Fault: Slamming the weight stack with momentum and cutting the stretch.', mus: ['Adductors'] },
    'backext:std': { title: 'Lower Back Extension', ph: PH.lift, good: 'CLF Standard: Hinge cleanly over the 45 degree hip pad and extend until the torso finishes in line with the legs.', bad: 'Common Fault: Cranking way past neutral into aggressive lumbar hyperextension.', mus: ['Erectors', 'Glutes', 'Hamstrings'] },
    'carry:farmer': { title: "Heavy DB Farmer's Carry", ph: PH.carry, tempo: 'carry', good: 'CLF Standard: Tall ribcage, shoulders packed down and back, crisp controlled heel-to-toe steps.', bad: 'Common Fault: Letting the bells pull the shoulders into a rounded slouch with forward head posture.', mus: ['Grip', 'Traps', 'Core'] },
    'carry:suitcase': { title: 'Single-Arm Suitcase Carry', ph: PH.carry, tempo: 'carry', good: 'CLF Standard: Opposite obliques braced hard so the shoulders and pelvis stay dead level on every stride.', bad: 'Common Fault: Leaning or collapsing sideways toward the loaded dumbbell.', mus: ['Obliques', 'Core', 'Grip', 'Traps'] },
    'sprawl:std': { title: 'Controlled Sprawl Intervals', ph: PH.sprawl, tempo: 'sprawl', good: 'CLF Standard: Balanced stance, plant hands, shoot legs back into a braced sprawl, snap wide back to stance.', bad: 'Common Fault: Letting the lower back flop onto the mat with zero core tension.', mus: ['Core', 'Shoulders', 'Glutes', 'Quads'] },
  };

  /* ======================================================================
   * HARDENED EXERCISE RESOLVER: exact catalog pin + modality-first branching
   * Never silently maps unsupported modalities (Smith, KB, Step-Up, etc.)
   * ====================================================================== */
  const EXACT = {
    'ab crunch machine': 'crunch:machine',
    'assisted / machine dips': 'dip:assisted',
    'assisted dips': 'dip:assisted',
    'machine dips': 'dip:assisted',
    'assisted or bw pull-ups': 'pullup:assisted',
    'assisted pull-up': 'pullup:assisted',
    'assisted pull-ups': 'pullup:assisted',
    'banded bicep curls': 'curl:band',
    'banded curl': 'curl:band',
    'banded chest press': 'fly:press',
    'banded goblet squats': 'squat:band',
    'banded goblet squat': 'squat:band',
    'banded lat pulldowns': 'pulldown:band',
    'banded lateral raises': 'front:band',
    'banded lateral raise': 'front:band',
    'banded overhead press': 'ohp:band',
    'banded seated rows': 'cablerow:band',
    'banded stiff-leg deadlifts': 'hinge:band',
    'banded tricep extensions': 'tricep:band',
    'banded tricep extension': 'tricep:band',
    'banded woodchoppers': 'front:chop',
    'woodchopper': 'front:chop',
    'barbell back squat': 'squat:back',
    'barbell back squat (high bar)': 'squat:back',
    'back squat': 'squat:back',
    'barbell bench press': 'bench:bb',
    'bench press': 'bench:bb',
    'flat bench press': 'bench:bb',
    'flat bench press (air-brake)': 'bench:bb',
    'barbell bent over row': 'bentrow:bb',
    'barbell row': 'bentrow:bb',
    'barbell deadlift': 'hinge:dl',
    'deadlift': 'hinge:dl',
    'trap bar deadlift': 'hinge:trap',
    'trap bar or conv. deadlift': 'hinge:dl',
    'barbell hip thrust': 'hipthrust:bb',
    'hip thrust': 'hipthrust:bb',
    'glute bridge': 'hipthrust:bridge',
    'barbell overhead press': 'ohp:bb',
    'overhead press': 'ohp:bb',
    'barbell rdl': 'hinge:rdl',
    'barbell romanian deadlift': 'hinge:rdl',
    'barbell romanian deadlift (rdl)': 'hinge:rdl',
    'barbell stiff-legged deadlift': 'hinge:rdl',
    'romanian deadlift': 'hinge:rdl',
    'barbell shrugs': 'front:shrug',
    'bulgarian split squat': 'lunge:bss',
    'db bulgarian split squat': 'lunge:bss',
    'cable / machine tricep extensions': 'tricep:pushdown',
    'cable tricep pushdowns': 'tricep:pushdown',
    'tricep pushdown': 'tricep:pushdown',
    'cable chest fly': 'fly:fly',
    'cable crunch': 'crunch:cable',
    'cable curl': 'curl:cable',
    'cable curls': 'curl:cable',
    'cable face pull': 'cablerow:facepull',
    'cable face pulls': 'cablerow:facepull',
    'face pulls': 'cablerow:facepull',
    'cable glute kickbacks': 'kickback:cable',
    'glute kickbacks': 'kickback:cable',
    'glute kickback machine': 'kickback:machine',
    'cable lateral raise': 'front:cablelat',
    'cable lateral raises': 'front:cablelat',
    'cable woodchop': 'front:cablechop',
    'chest-supported db row': 'row:cs',
    'chest-supported row': 'row:cs',
    'db seal rows (chest supported)': 'row:cs',
    'single-arm db row': 'row:single',
    'combat round finisher (controlled sprawl intervals)': 'sprawl:std',
    'controlled sprawl intervals': 'sprawl:std',
    'db bicep curls': 'curl:db',
    'db curl': 'curl:db',
    'db calf raises': 'calf:std',
    'db goblet squat': 'squat:goblet',
    'db goblet squat (endurance tempo)': 'squat:goblet',
    'goblet squat': 'squat:goblet',
    'db hammer curls': 'curl:hammer',
    'db hammer curls (strict neutral)': 'curl:hammer',
    'hammer curl': 'curl:hammer',
    'db lateral raises': 'front:lateral',
    'db lateral raises (scapular plane)': 'front:lateral',
    'lateral raise': 'front:lateral',
    'db lunges': 'lunge:lunge',
    'db reverse lunges': 'lunge:lunge',
    'db walking lunges': 'lunge:lunge',
    'db romanian deadlift': 'hinge:dbrdl',
    'diamond push-ups': 'pushup:diamond',
    'diamond push-up': 'pushup:diamond',
    'dumbbell bench press': 'bench:db',
    'db bench press': 'bench:db',
    'flat db bench press': 'bench:db',
    'ez-bar curl': 'curl:bb',
    'barbell curl': 'curl:bb',
    'front squat': 'squat:front',
    'front squat or hack squat': 'squat:front',
    'hack squat': 'squat:hack',
    'hack squat machine': 'squat:hack',
    'hanging knee raises': 'hang:knee',
    "heavy db farmer's carry": 'carry:farmer',
    "farmer's carry": 'carry:farmer',
    'hip abduction': 'hipmachine:abd',
    'hip abduction machine': 'hipmachine:abd',
    'hip adduction': 'hipmachine:add',
    'hip adduction machine': 'hipmachine:add',
    'incline bench press': 'bench:incline',
    'incline db bench press': 'bench:dbincline',
    'incline db press': 'bench:dbincline',
    'incline dumbbell press': 'bench:dbincline',
    'neutral-grip incline db press': 'bench:dbincline',
    'incline db curls': 'curl:incline',
    'incline db curl': 'curl:incline',
    'incline prone y-t-w raises': 'row:ytw',
    'lat pulldown': 'pulldown:cable',
    'leg extension': 'legmachine:ext',
    'leg extension machine': 'legmachine:ext',
    'leg press': 'legpress:std',
    'leg press machine': 'legpress:std',
    'lower back extension': 'backext:std',
    'back extension': 'backext:std',
    'lying leg curl': 'legmachine:lying',
    'machine / db shrugs': 'front:dbshrug',
    'db shrugs': 'front:dbshrug',
    'machine calf raises': 'calf:machine',
    'machine calf raise': 'calf:machine',
    'seated calf raises': 'calf:seated',
    'seated calf raise': 'calf:seated',
    'standing calf raise': 'calf:std',
    'standing calf raises': 'calf:std',
    'calf raise': 'calf:std',
    'machine chest press': 'press:machine',
    'chest press machine': 'press:machine',
    'seated chest press': 'press:machine',
    'seated chest press machine': 'press:machine',
    'machine lateral raise': 'front:machinelat',
    'machine row': 'cablerow:machine',
    'chest-supported machine row': 'cablerow:machine',
    'machine shoulder press': 'ohp:machine',
    'shoulder press machine': 'ohp:machine',
    'neutral-grip pull-ups': 'pullup:std',
    'pull-ups': 'pullup:std',
    'overhead cable tricep ext.': 'tricep:ohcable',
    'overhead cable tricep extension': 'tricep:ohcable',
    'overhead tricep extension': 'tricep:overhead',
    'pec deck fly': 'fly:pecdeck',
    'pec deck': 'fly:pecdeck',
    'plank shoulder taps / hollow hold': 'pushup:plank',
    'plank w/ shoulder taps': 'pushup:plank',
    'plank shoulder taps': 'pushup:plank',
    'preacher curl machine': 'curl:preachermachine',
    'preacher curls': 'curl:preacher',
    'preacher curl': 'curl:preacher',
    'push-ups': 'pushup:std',
    'push-ups on db handles (neutral grip)': 'pushup:handles',
    'push-ups on db handles': 'pushup:handles',
    'rear delt machine fly': 'fly:reardelt',
    'reverse pec deck': 'fly:reardelt',
    'rear delt row': 'row:reardelt',
    'rear delt row (chest supported)': 'row:reardelt',
    'seated cable row': 'cablerow:seated',
    'seated machine / cable row': 'cablerow:seated',
    'seated db overhead press': 'ohp:seated',
    'seated db shoulder press': 'ohp:seated',
    'seated dumbbell shoulder press': 'ohp:seated',
    'seated leg curl': 'legmachine:curl',
    'seated leg curl machine': 'legmachine:curl',
    'single-arm db suitcase carry': 'carry:suitcase',
    'suitcase carry': 'carry:suitcase',
    'skull crushers': 'tricep:skull',
    'skull crusher': 'tricep:skull',
    'tempo push-ups': 'pushup:tempo',
    'tempo push-up': 'pushup:tempo',
    'tricep dips': 'dip:std',
    'dips': 'dip:std',
    'weighted pull-up': 'pullup:weighted',
    'weighted pull-ups': 'pullup:weighted',
    'weighted pull-ups (neutral grip)': 'pullup:weighted',
  };

  function normName(name) {
    return String(name || '').trim().toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, ' ');
  }

  function patternKey(k) {
    // Reject movements/modalities without a dedicated accurate rig so the UI shows video instead.
    if (/\bsmith\b|\bkettlebell\b|\bkb\b|\btrx\b|\bsled push\b|\bbattle rope/.test(k)) return null;
    if (/step[- ]?up|good morning|straight[- ]?arm\s*pull|pullover|decline|upright row|arnold|pistol|sissy|nordic|box jump|burpee|clean|snatch|jerk|thruster/.test(k)) return null;

    const isBand = /\bband(ed)?\b|resistance band/.test(k);
    const isCable = /\bcable\b|pulley|crossover|rope/.test(k);
    const isMach = /\bmachine\b|pec deck|selectorized|hammer strength|lever/.test(k);
    const isDb = /\bdb\b|dumbbell/.test(k);
    const isBb = /\bbarbell\b|\bbb\b/.test(k);
    const isEz = /\bez[- ]?bar\b|\bez\b/.test(k);
    const isTrap = /\btrap[- ]?bar\b|\bhex[- ]?bar\b/.test(k);

    if (/sprawl/.test(k)) return 'sprawl:std';
    if (/suitcase.*carry|single[- ]arm.*carry/.test(k)) return 'carry:suitcase';
    if (/farmer.*carry|farmers walk/.test(k)) return 'carry:farmer';
    if (/abduction/.test(k)) return 'hipmachine:abd';
    if (/adduction/.test(k)) return 'hipmachine:add';
    if (/kickback/.test(k) && /glute|cable|machine|hip/.test(k)) return isMach && !isCable ? 'kickback:machine' : 'kickback:cable';
    if (/back extension|hyperextension/.test(k)) return 'backext:std';
    if (/crunch/.test(k)) return isCable ? 'crunch:cable' : (isMach ? 'crunch:machine' : null);

    if (/woodchop|wood chop/.test(k)) return isCable ? 'front:cablechop' : (isBand ? 'front:chop' : null);
    if (/shrug/.test(k)) return (isDb || isMach) && !isBb ? 'front:dbshrug' : 'front:shrug';
    if (/lateral/.test(k) && /raise/.test(k)) {
      if (isMach) return 'front:machinelat';
      if (isCable) return 'front:cablelat';
      if (isBand) return 'front:band';
      return 'front:lateral';
    }
    if (/face pull/.test(k)) return 'cablerow:facepull';
    if (/y[- ]?t[- ]?w/.test(k)) return 'row:ytw';
    if (/pec deck/.test(k)) return /rear|reverse/.test(k) ? 'fly:reardelt' : 'fly:pecdeck';
    if (/rear delt/.test(k)) {
      if (/fly|machine|pec/.test(k)) return 'fly:reardelt';
      if (/row/.test(k)) return 'row:reardelt';
      return null;
    }
    if (/\bfly\b|flye|crossover/.test(k)) {
      if (isMach) return /rear|reverse/.test(k) ? 'fly:reardelt' : 'fly:pecdeck';
      if (isCable) return 'fly:fly';
      return null; // DB/BB flies intentionally fall back to video rather than showing cables
    }

    if (/pulldown|pull[- ]down/.test(k)) return isBand ? 'pulldown:band' : 'pulldown:cable';
    if (/pull[- ]?up|chin[- ]?up/.test(k)) {
      if (/weighted/.test(k)) return 'pullup:weighted';
      if (/assisted|machine|band/.test(k)) return 'pullup:assisted';
      return 'pullup:std';
    }
    if (/hanging.*raise|knee raise/.test(k)) return 'hang:knee';
    if (/shoulder tap|\bplank\b/.test(k)) return 'pushup:plank';
    if (/push[- ]?up/.test(k)) {
      if (/handle|dumbbell|\bdb\b/.test(k)) return 'pushup:handles';
      if (/diamond|close[- ]grip/.test(k)) return 'pushup:diamond';
      if (/tempo/.test(k)) return 'pushup:tempo';
      return 'pushup:std';
    }
    if (/\bdips?\b/.test(k)) return /assisted|machine/.test(k) ? 'dip:assisted' : 'dip:std';

    if (/skull\s*crusher/.test(k)) return 'tricep:skull';
    if (/overhead/.test(k) && /tricep|extension|ext\b/.test(k)) return isCable ? 'tricep:ohcable' : 'tricep:overhead';
    if (/pushdown|push[- ]down|tricep.*extension|tricep.*pressdown/.test(k)) return isBand ? 'tricep:band' : (isCable || isMach ? 'tricep:pushdown' : null);

    if (/leg curl|hamstring curl/.test(k)) return /lying|prone/.test(k) ? 'legmachine:lying' : 'legmachine:curl';
    if (/leg extension/.test(k)) return 'legmachine:ext';
    if (/leg press/.test(k)) return 'legpress:std';

    if (/preacher/.test(k) && /curl/.test(k)) return isMach ? 'curl:preachermachine' : 'curl:preacher';
    if (/curl/.test(k)) {
      if (isBand) return 'curl:band';
      if (isCable) return 'curl:cable';
      if (isMach) return 'curl:preachermachine';
      if (/hammer/.test(k)) return 'curl:hammer';
      if (/incline/.test(k)) return 'curl:incline';
      if (isBb || isEz) return 'curl:bb';
      return 'curl:db';
    }

    if (/calf/.test(k)) {
      if (/seated/.test(k)) return 'calf:seated';
      if (isMach) return 'calf:machine';
      return 'calf:std';
    }
    if (/glute bridge/.test(k)) return 'hipthrust:bridge';
    if (/hip thrust/.test(k)) return 'hipthrust:bb';
    if (/bulgarian|split squat/.test(k)) return 'lunge:bss';
    if (/\blunges?\b/.test(k)) return 'lunge:lunge';

    if (/stiff[- ]leg|romanian|\brdl\b/.test(k) || (isBand && /deadlift/.test(k))) return isBand ? 'hinge:band' : (isDb ? 'hinge:dbrdl' : 'hinge:rdl');
    if (/deadlift/.test(k)) return isTrap && !/conv/.test(k) ? 'hinge:trap' : 'hinge:dl';

    if (/hack squat/.test(k) && !/front squat/.test(k)) return 'squat:hack';
    if (/goblet/.test(k)) return isBand ? 'squat:band' : 'squat:goblet';
    if (/front squat/.test(k)) return 'squat:front';
    if (/\bsquats?\b/.test(k)) {
      if (isBand) return 'squat:band';
      if (isMach) return 'squat:hack';
      if (isDb) return 'squat:goblet';
      return 'squat:back';
    }

    if (/overhead press|\bohp\b|shoulder press|military press/.test(k)) {
      if (isMach) return 'ohp:machine';
      if (isBand) return 'ohp:band';
      if (isCable) return null;
      if (isDb || /seated/.test(k)) return 'ohp:seated';
      return 'ohp:bb';
    }
    if (/chest press/.test(k)) {
      if (isBand) return 'fly:press';
      if (isCable) return null;
      if (isMach || (!isDb && !isBb)) return 'press:machine';
      const inc = /incline/.test(k);
      return isDb ? (inc ? 'bench:dbincline' : 'bench:db') : (inc ? 'bench:incline' : 'bench:bb');
    }
    if (/bench press|\bdb press\b|dumbbell press|incline press/.test(k)) {
      if (isMach) return 'press:machine';
      if (isCable || isBand) return null;
      const inc = /incline/.test(k);
      if (isDb) return inc ? 'bench:dbincline' : 'bench:db';
      return inc ? 'bench:incline' : 'bench:bb';
    }

    if (/seal row|chest[- ]supported.*row/.test(k)) return isMach ? 'cablerow:machine' : 'row:cs';
    if (/single[- ]arm.*row|one[- ]arm.*row/.test(k) && isDb) return 'row:single';
    if (/cable row|seated.*row/.test(k)) return isBand ? 'cablerow:band' : (isMach && !isCable ? 'cablerow:machine' : 'cablerow:seated');
    if (/\brows?\b/.test(k)) {
      if (isBand) return 'cablerow:band';
      if (isCable) return 'cablerow:seated';
      if (isMach) return 'cablerow:machine';
      if (isDb) return 'row:cs';
      return 'bentrow:bb';
    }
    return null;
  }

  function rigKeyFor(name) {
    const k = normName(name);
    if (!k) return null;
    if (EXACT[k]) return EXACT[k];
    const stripped = k.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (stripped && EXACT[stripped]) return EXACT[stripped];
    return patternKey(k);
  }

  /* ======================================================================
   * STATE + 60FPS RENDERING (cached ghosts + IntersectionObserver + hairline grid)
   * ====================================================================== */
  function readOpenPref() {
    try { const v = localStorage.getItem(PREF_KEY); return v == null ? true : v !== '0'; } catch (_) { return true; }
  }
  function writeOpenPref(on) {
    try { localStorage.setItem(PREF_KEY, on ? '1' : '0'); } catch (_) {}
  }

  const ST = { open: '', prefOpen: readOpenPref(), fault: false, cam: 'side', playing: true, speed: RM ? 0.5 : 1, phase: 0, last: 0 };
  let raf = 0;
  let uid = 0;
  const GHOST_CACHE = {};

  const STAGE_GRID = (() => {
    let g = '<g stroke="rgba(255,255,255,0.032)" stroke-width="1">';
    for (let x = 64; x < 640; x += 64) g += `<line x1="${x}" y1="0" x2="${x}" y2="${FY}"/>`;
    for (let y = 56; y < FY; y += 56) g += `<line x1="0" y1="${y}" x2="640" y2="${y}"/>`;
    g += '</g>';
    return g;
  })();

  const FLOOR_GRID = (() => {
    let g = '<g stroke="rgba(255,255,255,0.035)" stroke-width="1">';
    for (let x = 20; x <= 620; x += 60) g += `<line x1="${x}" y1="${FY}" x2="${f1(320 + (x - 320) * 1.9)}" y2="380"/>`;
    [FY + 11, FY + 26].forEach(y => { g += `<line x1="0" y1="${y}" x2="640" y2="${y}"/>`; });
    return g + '</g>';
  })();

  function ghostSvg(rigKey, fn, variant, fault, cam, A) {
    const gk = `${rigKey}|${fault ? 1 : 0}|${cam}`;
    if (GHOST_CACHE[gk] !== undefined) return GHOST_CACHE[gk];
    RS.ghost = true; RS.musOn = false; RS.u = 1; RS.p = 0.5;
    const g = fn(1, fault, A, 0, variant, cam);
    RS.ghost = false;
    return (GHOST_CACHE[gk] = `<g opacity="0.075">${g.ath}${g.front}</g>`);
  }

  function sceneSvg(rigKey, p, fault, cam, t) {
    const [scene, variant] = rigKey.split(':');
    const fn = SCENES[scene];
    if (!fn) return { body: '', tele: '' };
    const rig = RIGS[rigKey] || {};
    const T = tempoFor(rig);
    const A = fault ? RED : TEAL;
    const u = T.u(p);
    const topCam = (scene === 'bench' && cam === 'top') || scene === 'fly';
    const noGhost = topCam || scene === 'front' || scene === 'hipmachine' || scene === 'carry' || scene === 'sprawl';
    RS.mus = musSpecs(rig.mus);
    const ghost = noGhost ? '' : ghostSvg(rigKey, fn, variant, fault, cam, A);
    RS.musOn = !fault; RS.u = u; RS.p = p;
    const out = fn(u, fault, A, t, variant, cam);
    RS.musOn = false;
    const floor = topCam
      ? STAGE_GRID
      : STAGE_GRID + `<rect x="0" y="${FY}" width="640" height="${380 - FY}" fill="url(#fhFloorGID)"/>${FLOOR_GRID}`
        + `<line x1="20" y1="${FY}" x2="620" y2="${FY}" stroke="url(#fhLineGID)" stroke-width="1"/>`
        + `<ellipse cx="322" cy="${FY + 3}" rx="116" ry="6" fill="url(#fhShadowGID)"/>`;
    return { body: floor + out.back + ghost + out.guides + out.ath + out.front + out.fx, tele: out.tele || '' };
  }

  function frameParts(rigKey, p, fault, cam, t, gid) {
    const rig = RIGS[rigKey] || {};
    const T = tempoFor(rig);
    const { body, tele } = sceneSvg(rigKey, p, fault, cam, t);
    const ps = phaseState(p, T);
    return { svg: body.replace(/GID/g, gid), tele, pi: ps.pi, name: (rig.ph || PH.lift)[ps.pi], tag: ps.tag, prog: ps.prog };
  }

  /* Full SVG frame with baked-in phase + telemetry text (static previews, QA, share cards). */
  function frameSvg(rigKey, p, fault, cam, t, gid) {
    const { svg, tele, pi, name, tag, prog } = frameParts(rigKey, p, fault, cam, t, gid);
    const A = fault ? RED : TEAL;
    let hud = '';
    for (let i = 0; i < 4; i++) {
      const x = 22 + i * 25;
      hud += `<rect x="${x}" y="21" width="21" height="3" rx="1.5" fill="rgba(255,255,255,0.12)"/>`;
      const w = i < pi ? 21 : i === pi ? 21 * prog : 0;
      if (w > 0.3) hud += `<rect x="${x}" y="21" width="${f1(w)}" height="3" rx="1.5" fill="${A}" opacity="${i < pi ? 0.5 : 1}"/>`;
    }
    hud += `<text x="126" y="25.5" fill="rgba(235,242,244,0.48)" font-family="${MONO}" font-size="9.5" font-weight="600" letter-spacing="0.08em">${esc(tag)}</text>`
      + `<text x="22" y="44" fill="#EEF3F4" font-family="${SANS}" font-size="12.5" font-weight="600" letter-spacing="0.06em">${esc(name)}</text>`
      + `<circle cx="613" cy="22" r="3" fill="${A}"/><text x="603" y="25.5" text-anchor="end" fill="${A}" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="0.14em">${fault ? 'COMMON FAULT' : 'CLF STANDARD'}</text>`
      + `<rect x="22" y="351" width="2" height="15" rx="1" fill="${A}"/><text x="32" y="362.5" fill="${fault ? '#F6C1BC' : '#C5D0D4'}" font-family="${MONO}" font-size="10.5" font-weight="500" letter-spacing="0.05em">${esc(tele)}</text>`;
    return svg + hud;
  }

  function staticDefs(gid) {
    const G = id => id + gid;
    const lin = (id, a, b, attrs) => `<linearGradient id="${G(id)}" ${attrs}><stop offset="0%" stop-color="${a}"/><stop offset="100%" stop-color="${b}"/></linearGradient>`;
    const glowG = (id, c, o) => `<radialGradient id="${G(id)}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${c}" stop-opacity="${o}"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
    const arrow = (id, c) => `<marker id="${G(id)}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M 1 1.5 L 8.5 5 L 1 8.5 Z" fill="${c}"/></marker>`;
    return `<defs>
      ${glowG('fhShadow', '#000000', 0.56)}
      ${lin('fhBody', '#F4F7FA', '#A7B4BE', 'gradientUnits="userSpaceOnUse" x1="200" y1="40" x2="440" y2="340"')}
      ${lin('fhFar', '#5A6670', '#353E47', 'gradientUnits="userSpaceOnUse" x1="200" y1="40" x2="440" y2="340"')}
      ${lin('fhPlate', '#2A313A', '#0E1115', 'x1="0" y1="0" x2="1" y2="1"')}
      ${lin('fhHub', '#EFF3F6', '#7A8590', 'x1="0" y1="0" x2="1" y2="1"')}
      <linearGradient id="${G('fhPost')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#323B45"/><stop offset="45%" stop-color="#1D232A"/><stop offset="100%" stop-color="#12161B"/></linearGradient>
      ${lin('fhPad', '#323B45', '#191F26', 'x1="0" y1="0" x2="0" y2="1"')}
      <linearGradient id="${G('fhFloor')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.032"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
      <linearGradient id="${G('fhLine')}" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="620" y2="0"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.18"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
      ${arrow('fhArrT', TEAL)}${arrow('fhArrR', RED)}
    </defs><rect width="640" height="380" fill="#0D0F12"/>`;
  }

  function injectCss() {
    if (document.getElementById('clf-fhud-css')) return;
    const css = `
.fhud{--fa:#2DD4BF;--fa-soft:rgba(45,212,191,0.14);margin-top:10px;border-radius:14px;border:1px solid rgba(255,255,255,0.08);background:#111317;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,0.06),0 10px 28px rgba(0,0,0,0.36);font-family:${SANS};color:#E6ECEF;-webkit-font-smoothing:antialiased;animation:fhudIn .18s cubic-bezier(.22,1,.36,1) both}
@keyframes fhudIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.fhud[data-fault="1"]{--fa:#F2706A;--fa-soft:rgba(242,112,106,0.16)}
.fhud-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:9px 11px}
.fhud-seg{display:inline-flex;padding:3px;border-radius:9px;background:#0D0F12;border:1px solid rgba(255,255,255,0.07)}
.fhud-seg button{appearance:none;-webkit-appearance:none;border:0;background:none;color:#8D98A1;font-family:inherit;font-size:12px;font-weight:600;line-height:1;letter-spacing:.01em;padding:7px 11px;border-radius:6px;cursor:pointer;min-height:30px;display:inline-flex;align-items:center;gap:7px;transition:background-color .16s ease,color .16s ease,transform .12s ease}
.fhud-seg button:hover{color:#E6ECEF}
.fhud-seg button:active{transform:scale(.97)}
.fhud-seg button[aria-pressed="true"]{background:#181B21;color:#F4F7FA;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 1px 2px rgba(0,0,0,.4)}
.fhud-dot{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.45;transition:background-color .16s ease,opacity .16s ease}
.fhud-seg [data-fhud="good"][aria-pressed="true"] .fhud-dot{background:#2DD4BF;opacity:1}
.fhud-seg [data-fhud="bad"][aria-pressed="true"] .fhud-dot{background:#F2706A;opacity:1}
.fhud-stage{position:relative;margin:0 11px;border-radius:11px;overflow:hidden;background:#0D0F12;border:1px solid rgba(255,255,255,0.07);box-shadow:inset 0 1px 0 rgba(255,255,255,0.04);contain:layout paint}
.fhud-sh{display:flex;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:8px;padding:9px 11px 0}
.fhud-phase{display:flex;align-items:center;gap:7px;min-width:0;flex:1 1 auto}
.fhud-steps{display:inline-flex;gap:3px;flex:none}
.fhud-steps i{display:block;width:14px;height:3px;border-radius:2px;background:rgba(255,255,255,0.12);overflow:hidden}
.fhud-steps b{display:block;height:100%;width:100%;background:var(--fa);border-radius:2px;transform-origin:left center;transform:scaleX(0);will-change:transform,opacity}
.fhud-ph{font-size:11px;font-weight:600;letter-spacing:.05em;color:#EEF3F6;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fhud-tempo{flex:none;display:inline-flex;align-items:center;gap:5px;height:20px;padding:0 7px;border-radius:5px;background:var(--fa-soft);border:1px solid rgba(255,255,255,0.08);font:600 10px/1 ${MONO};font-variant-numeric:tabular-nums;letter-spacing:.06em;color:var(--fa);text-transform:uppercase}
.fhud-tl{padding:0 11px 9px}
.fhud-tele{display:block;padding-left:8px;border-left:2px solid var(--fa);font:500 10.5px/1.35 ${MONO};letter-spacing:.03em;color:#C4CDD4}
.fhud[data-fault="1"] .fhud-tele{color:#F6C1BC}
@media (max-width:480px){.fhud-bar{padding:8px}.fhud-stage{margin:0 8px}.fhud-ctrl{padding:9px 8px 5px}.fhud-call{margin:4px 8px 0}.fhud-mus{padding:9px 8px 11px}}
.fhud-stage svg{display:block;width:100%;height:auto;user-select:none;-webkit-user-select:none}
.fhud-ctrl{display:flex;align-items:center;gap:10px;padding:9px 11px 5px}
.fhud-play{appearance:none;-webkit-appearance:none;flex:none;width:34px;height:34px;border-radius:9px;border:1px solid rgba(255,255,255,0.12);background:#181B21;color:#F4F7FA;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.06);transition:transform .12s ease,background-color .15s ease}
.fhud-play:hover{background:#20242C}
.fhud-play:active{transform:scale(.93)}
.fhud-play svg{width:13px;height:13px}
.fhud-track{position:relative;flex:1;min-width:60px;height:28px;display:flex;align-items:center}
.fhud-track i{position:absolute;top:50%;width:1px;height:9px;margin-top:-4.5px;background:rgba(255,255,255,0.18);pointer-events:none}
.fhud-range{-webkit-appearance:none;appearance:none;width:100%;height:28px;margin:0;background:transparent;cursor:pointer;position:relative;z-index:1}
.fhud-range:focus{outline:none}
.fhud-range::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(90deg,var(--fa) 0,var(--fa) calc(7px + (100% - 14px) * var(--pv,0)),rgba(255,255,255,0.1) calc(7px + (100% - 14px) * var(--pv,0)))}
.fhud-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;margin-top:-5px;border-radius:50%;background:#F4F7FA;border:0;box-shadow:0 0 0 3px rgba(0,0,0,.35),0 1px 4px rgba(0,0,0,.5)}
.fhud-range::-moz-range-track{height:4px;border-radius:2px;background:rgba(255,255,255,0.1)}
.fhud-range::-moz-range-progress{height:4px;border-radius:2px;background:var(--fa)}
.fhud-range::-moz-range-thumb{width:14px;height:14px;border:0;border-radius:50%;background:#F4F7FA}
.fhud-speed{appearance:none;-webkit-appearance:none;flex:none;border:1px solid rgba(255,255,255,0.1);background:#0D0F12;color:#DDE5EB;font:600 11.5px/1 ${MONO};font-variant-numeric:tabular-nums;padding:0 10px;height:32px;border-radius:8px;cursor:pointer;min-width:50px;transition:background-color .15s ease,transform .12s ease}
.fhud-speed:hover{background:#181B21}
.fhud-speed:active{transform:scale(.95)}
.fhud-call{display:flex;gap:9px;align-items:flex-start;margin:4px 11px 0;padding:10px 11px;border-radius:10px;background:#0D0F12;border:1px solid rgba(255,255,255,0.07);transition:border-color .2s ease}
.fhud[data-fault="1"] .fhud-call{border-color:rgba(242,112,106,0.24)}
.fhud-call svg{flex:none;width:15px;height:15px;margin-top:2px;color:var(--fa)}
.fhud-call-k{display:block;font-size:10px;font-weight:700;letter-spacing:.11em;text-transform:uppercase;color:var(--fa);margin-bottom:2px}
.fhud-call-t{margin:0;font-size:12.5px;line-height:1.48;color:#D6DFE6}
.fhud-mus{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:9px 11px 11px}
.fhud-mus span{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:500;padding:3px 8px;border-radius:6px;background:#0D0F12;border:1px solid rgba(255,255,255,0.07);color:#D6DFE6}
.fhud-mus span::before{content:"";width:5px;height:5px;border-radius:50%;background:#2DD4BF}
.fhud-mus .fhud-lbl{background:none;border:0;padding:0 3px 0 0;color:#737F8A;font-size:10px;font-weight:700;letter-spacing:.11em;text-transform:uppercase}
.fhud-mus .fhud-lbl::before{display:none}
.fhud-btn{display:inline-flex;align-items:center;gap:6px;appearance:none;-webkit-appearance:none;border:1px solid rgba(255,255,255,0.12);background:#111317;color:#E6ECEF;font:600 12px/1 ${SANS};padding:7px 11px 7px 9px;border-radius:8px;cursor:pointer;white-space:nowrap;min-height:32px;box-shadow:inset 0 1px 0 rgba(255,255,255,0.05);transition:background-color .15s ease,border-color .15s ease,transform .12s ease}
.fhud-btn:hover{background:#181B21}
.fhud-btn:active{transform:scale(.96)}
.fhud-btn svg{width:14px;height:14px;color:#2DD4BF}
.fhud-btn[aria-expanded="true"]{background:rgba(45,212,191,0.10);border-color:rgba(45,212,191,0.34);color:#F4F7FA}
.fhud-actions{display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.fhud-coach{font-size:12px;color:var(--accent,#2DD4BF);text-decoration:none;white-space:nowrap}
.fhud-modal{position:fixed;inset:0;z-index:9999;background:rgba(8,9,10,0.78);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
.fhud-modal-card{width:min(700px,100%);max-height:92vh;overflow:auto;background:#111317;border:1px solid rgba(255,255,255,0.1);border-radius:16px;padding:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,0.06),0 28px 72px rgba(0,0,0,.65)}
.fhud-modal-card .fhud{margin-top:8px}
.fhud-modal-head{display:flex;justify-content:space-between;align-items:center;gap:10px;color:#F4F7FA;font:600 15px/1.3 ${SANS}}
.fhud-modal-head small{display:block;margin-top:2px;color:#7D8994;font-weight:500;font-size:12px}
.fhud-modal-head button{appearance:none;-webkit-appearance:none;border:1px solid rgba(255,255,255,0.12);background:#181B21;color:#E6ECEF;border-radius:8px;padding:7px 12px;font:600 12px/1 ${SANS};cursor:pointer}
@media (prefers-reduced-motion: reduce){.fhud,.fhud *,.fhud-btn{transition:none!important;animation:none!important}}
`;
    const el = document.createElement('style');
    el.id = 'clf-fhud-css';
    el.textContent = css;
    document.head.appendChild(el);
  }

  const keyOf = name => normName(name);

  const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 2.9v10.2c0 .55.6.88 1.06.58l7.9-5.1a.7.7 0 0 0 0-1.16L5.66 2.32c-.46-.3-1.06.03-1.06.58z" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.6" y="2.6" width="3.1" height="10.8" rx="1" fill="currentColor"/><rect x="9.3" y="2.6" width="3.1" height="10.8" rx="1" fill="currentColor"/></svg>';
  const ICON_OK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><path d="M5.3 8.2l1.9 1.9 3.6-3.9"/></svg>';
  const ICON_WARN = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.3l6.1 10.9H1.9z"/><path d="M8 6.6v3M8 11.5v.1"/></svg>';
  const ICON_HUD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><path d="M12 7.5v6.5M12 14l-4 6M12 14l4 6M6 10.5h12"/></svg>';

  const speedTxt = () => (ST.speed === 1 ? '1x' : '0.5x');
  function callHtml(rig) {
    const txt = String((ST.fault ? rig.bad : rig.good) || '').replace(/^(CLF Standard|Common Fault):\s*/, '');
    return `${ST.fault ? ICON_WARN : ICON_OK}<div><span class="fhud-call-k">${ST.fault ? 'Common Fault' : 'CLF Standard'}</span><p class="fhud-call-t">${esc(txt)}</p></div>`;
  }

  let visObs = null;
  function observePanel(el) {
    if (!el || el._fhObserved || typeof IntersectionObserver === 'undefined') return;
    if (!visObs) {
      visObs = new IntersectionObserver(entries => {
        entries.forEach(en => { en.target._fhOff = !en.isIntersecting; });
      }, { rootMargin: '80px 0px' });
    }
    el._fhObserved = true;
    visObs.observe(el);
  }

  function panelHtml(name) {
    const rigKey = rigKeyFor(name);
    if (!rigKey) return '';
    const rig = RIGS[rigKey];
    const T = tempoFor(rig);
    const gid = 'g' + (++uid);
    const cam = rig.cams ? ST.cam : 'side';
    const fp = frameParts(rigKey, ST.phase, ST.fault, cam, typeof performance !== 'undefined' ? performance.now() : 0, gid);
    const ticks = T.b.filter(x => x > 0.02 && x < 0.98).map(x => `<i style="left:calc(7px + (100% - 14px) * ${x})"></i>`).join('');
    return `<div class="fhud" data-fhud-panel="${esc(keyOf(name))}" data-rig="${rigKey}" data-gid="${gid}" data-fault="${ST.fault ? 1 : 0}">
      <div class="fhud-bar">
        <div class="fhud-seg" role="group" aria-label="Form mode">
          <button type="button" data-fhud="good" aria-pressed="${!ST.fault}"><span class="fhud-dot"></span>CLF Form</button>
          <button type="button" data-fhud="bad" aria-pressed="${ST.fault}"><span class="fhud-dot"></span>Common Fault</button>
        </div>
        ${rig.cams ? `<div class="fhud-seg" role="group" aria-label="Camera">
          <button type="button" data-fhud="cam" data-cam="side" aria-pressed="${cam === 'side'}">Side</button>
          <button type="button" data-fhud="cam" data-cam="top" aria-pressed="${cam === 'top'}">Top 45 deg</button>
        </div>` : ''}
      </div>
      <div class="fhud-stage">
        <div class="fhud-sh">
          <div class="fhud-phase"><span class="fhud-steps"><i><b></b></i><i><b></b></i><i><b></b></i><i><b></b></i></span><span class="fhud-ph">${esc(fp.name)}</span></div>
          <span class="fhud-tempo">${esc(fp.tag)}</span>
        </div>
        <svg viewBox="0 0 640 380" role="img" aria-label="${esc(rig.title)} form animation" shape-rendering="geometricPrecision">${staticDefs(gid)}<g class="fhud-scene">${fp.svg}</g></svg>
        <div class="fhud-tl"><span class="fhud-tele">${esc(fp.tele)}</span></div>
      </div>
      <div class="fhud-ctrl">
        <button type="button" class="fhud-play" data-fhud="play" aria-label="${ST.playing ? 'Pause' : 'Play'}">${ST.playing ? ICON_PAUSE : ICON_PLAY}</button>
        <div class="fhud-track">${ticks}<input class="fhud-range" type="range" min="0" max="100" step="1" value="${Math.round(ST.phase * 100)}" data-fhud="scrub" aria-label="Scrub rep" style="--pv:${f1(ST.phase)}"></div>
        <button type="button" class="fhud-speed" data-fhud="speed" aria-label="Playback speed">${speedTxt()}</button>
      </div>
      <div class="fhud-call">${callHtml(rig)}</div>
      <div class="fhud-mus"><span class="fhud-lbl">Primary</span>${rig.mus.map(m => `<span>${esc(m)}</span>`).join('')}</div>
    </div>`;
  }

  /* Card integration: returns { has, button, slot } HTML for the open exercise card. */
  function cardParts(ex) {
    const name = ex && ex.name;
    if (!rigKeyFor(name)) return { has: false, button: '', slot: '' };
    const k = keyOf(name);
    if (ST.prefOpen) ST.open = k;
    else if (ST.open === k) ST.open = '';
    const open = ST.open === k;
    if (open) scheduleLoop();
    return {
      has: true,
      button: `<button type="button" class="fhud-btn" data-fhud="toggle" data-fhud-key="${esc(k)}" data-fhud-name="${esc(name)}" aria-expanded="${open}">${ICON_HUD}<span>${open ? 'Hide Demo' : 'Form Demo'}</span></button>`,
      slot: `<div data-fhud-slot="${esc(k)}">${open ? panelHtml(name) : ''}</div>`,
    };
  }

  function renderPanel(el, now) {
    observePanel(el);
    if (el._fhOff) return;
    const rigKey = el.dataset.rig;
    const rig = RIGS[rigKey];
    if (!rig) return;
    const cam = rig.cams ? ST.cam : 'side';
    const fp = frameParts(rigKey, ST.phase, ST.fault, cam, now, el.dataset.gid);
    const g = el.querySelector('.fhud-scene');
    if (g) g.innerHTML = fp.svg;
    const ov = el._fhOv || (el._fhOv = { ph: el.querySelector('.fhud-ph'), tp: el.querySelector('.fhud-tempo'), tele: el.querySelector('.fhud-tele'), bars: [...el.querySelectorAll('.fhud-steps b')] });
    const setTxt = (node, v) => { if (node && node.textContent !== v) node.textContent = v; };
    setTxt(ov.ph, fp.name); setTxt(ov.tp, fp.tag); setTxt(ov.tele, fp.tele);
    ov.bars.forEach((b, i) => {
      const sc = i < fp.pi ? 1 : i === fp.pi ? fp.prog : 0;
      b.style.transform = `scaleX(${sc.toFixed(3)})`;
      b.style.opacity = i < fp.pi ? '0.5' : '1';
    });
    const sc = el.querySelector('[data-fhud="scrub"]');
    if (sc) {
      if (document.activeElement !== sc) sc.value = String(Math.round(ST.phase * 100));
      sc.style.setProperty('--pv', ST.phase.toFixed(3));
    }
  }

  function syncPanelChrome(el) {
    const rig = RIGS[el.dataset.rig];
    if (!rig) return;
    el.dataset.fault = ST.fault ? '1' : '0';
    el.querySelectorAll('[data-fhud="good"]').forEach(b => b.setAttribute('aria-pressed', String(!ST.fault)));
    el.querySelectorAll('[data-fhud="bad"]').forEach(b => b.setAttribute('aria-pressed', String(ST.fault)));
    el.querySelectorAll('[data-cam]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === ST.cam)));
    const play = el.querySelector('[data-fhud="play"]');
    if (play) { play.innerHTML = ST.playing ? ICON_PAUSE : ICON_PLAY; play.setAttribute('aria-label', ST.playing ? 'Pause' : 'Play'); }
    const sp = el.querySelector('[data-fhud="speed"]'); if (sp) sp.textContent = speedTxt();
    const call = el.querySelector('.fhud-call'); if (call) call.innerHTML = callHtml(rig);
  }

  function tick(now) {
    raf = 0;
    const panels = document.querySelectorAll('.fhud[data-rig]');
    if (!panels.length) { ST.last = 0; return; }
    const dt = ST.last ? Math.min(0.05, (now - ST.last) / 1000) : 0;
    ST.last = now;
    if (!document.hidden) {
      if (ST.playing) ST.phase = (ST.phase + (dt * ST.speed) / CYCLE_SEC) % 1;
      panels.forEach(el => renderPanel(el, now));
    }
    raf = requestAnimationFrame(tick);
  }
  function scheduleLoop() {
    if (raf || typeof requestAnimationFrame === 'undefined') return;
    setTimeout(() => { if (!raf) raf = requestAnimationFrame(tick); }, 0);
  }

  function toggle(btn) {
    const k = btn.dataset.fhudKey;
    const name = btn.dataset.fhudName;
    const wasOpen = ST.open === k;
    document.querySelectorAll('[data-fhud="toggle"]').forEach(b => {
      b.setAttribute('aria-expanded', 'false');
      b.innerHTML = ICON_HUD + '<span>Form Demo</span>';
    });
    if (wasOpen) {
      ST.open = '';
      ST.prefOpen = false;
      writeOpenPref(false);
      document.querySelectorAll('[data-fhud-slot]').forEach(s => {
        const p = s.firstElementChild;
        if (p && p.animate && !RM) {
          const anim = p.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-4px)' }], { duration: 150, easing: 'cubic-bezier(.22,1,.36,1)' });
          anim.onfinish = () => { if (!ST.open) s.innerHTML = ''; };
        } else {
          s.innerHTML = '';
        }
      });
      return;
    }
    document.querySelectorAll('[data-fhud-slot]').forEach(s => { s.innerHTML = ''; });
    ST.open = k;
    ST.prefOpen = true;
    writeOpenPref(true);
    ST.phase = 0;
    ST.playing = true;
    const scope = btn.closest('.ex-body, .cue, .fhud-host') || document;
    const escK = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(k) : k;
    const slot = scope.querySelector(`[data-fhud-slot="${escK}"]`) || document.querySelector(`[data-fhud-slot="${escK}"]`);
    if (slot) slot.innerHTML = panelHtml(name);
    btn.setAttribute('aria-expanded', 'true');
    btn.innerHTML = ICON_HUD + '<span>Hide Demo</span>';
    scheduleLoop();
  }

  function openModal(name, sub) {
    if (!rigKeyFor(name)) return false;
    injectCss();
    closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'fhud-modal';
    wrap.id = 'fhud-modal';
    wrap.innerHTML = `<div class="fhud-modal-card fhud-host" role="dialog" aria-modal="true" aria-label="Form HUD preview">
      <div class="fhud-modal-head"><span>${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><button type="button" data-fhud="close">Close</button></div>
      ${panelHtml(name)}</div>`;
    wrap.addEventListener('click', e => { if (e.target === wrap) closeModal(); });
    document.body.appendChild(wrap);
    ST.phase = 0; ST.playing = true;
    scheduleLoop();
    return true;
  }
  function closeModal() { const m = document.getElementById('fhud-modal'); if (m) m.remove(); }

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-fhud]');
    if (!b || b.tagName === 'INPUT') return;
    const act = b.dataset.fhud;
    if (act === 'toggle') { e.preventDefault(); toggle(b); return; }
    if (act === 'preview') { e.preventDefault(); openModal(b.dataset.fhudName, b.dataset.fhudSub || ''); return; }
    if (act === 'close') { closeModal(); return; }
    const before = ST.fault + '|' + ST.cam;
    if (act === 'good') ST.fault = false;
    else if (act === 'bad') ST.fault = true;
    else if (act === 'cam') ST.cam = b.dataset.cam === 'top' ? 'top' : 'side';
    else if (act === 'play') ST.playing = !ST.playing;
    else if (act === 'speed') ST.speed = ST.speed === 1 ? 0.5 : 1;
    else return;
    const swapped = before !== ST.fault + '|' + ST.cam;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    document.querySelectorAll('.fhud[data-rig]').forEach(el => {
      el._fhOff = false;
      syncPanelChrome(el); renderPanel(el, now);
      const svg = swapped && !RM && el.querySelector('.fhud-stage svg');
      if (svg && svg.animate) svg.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' });
    });
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (!el || !el.dataset || el.dataset.fhud !== 'scrub') return;
    ST.playing = false;
    ST.phase = clamp(Number(el.value) / 100, 0, 0.999);
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    document.querySelectorAll('.fhud[data-rig]').forEach(p => { p._fhOff = false; syncPanelChrome(p); renderPanel(p, now); });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  if (document.head) injectCss(); else document.addEventListener('DOMContentLoaded', injectCss);

  window.CLFFormHUD = {
    version: 3,
    rigKeyFor,
    hasRig: name => !!rigKeyFor(name),
    rigTitle: name => (RIGS[rigKeyFor(name)] || {}).title || '',
    cardParts,
    openModal,
    closeModal,
    isOpen: name => ST.open === keyOf(name),
    /* Static SVG frame for QA screenshots and share cards */
    staticSvg(name, p = 0.5, fault = false, cam = 'side') {
      const rigKey = RIGS[name] ? name : rigKeyFor(name);
      if (!rigKey) return '';
      const gid = 's' + (++uid);
      return `<svg viewBox="0 0 640 380" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision" style="background:#0D0F12">${staticDefs(gid)}${frameSvg(rigKey, p, fault, cam, 0, gid)}</svg>`;
    },
    _rigs: RIGS,
  };
})();
