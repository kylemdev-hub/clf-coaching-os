/* ==========================================================================
 * Clash Lab Biomechanics Form HUD  (shared by client.html + coach.html)
 * Live SVG inverse-kinematics rigs for every programmed movement pattern.
 * CLF Form vs Common Fault toggle, scrub, 0.5x, dual-camera bench.
 * No external assets, no video downloads, runs only while a HUD is open.
 * ========================================================================== */
(function () {
  'use strict';
  if (window.CLFFormHUD) return;

  const FY = 332; // floor line
  const TEAL = '#2DD4BF';
  const RED = '#F2706A';
  const OKC = '#5EE3A1';
  const INK = '#0A0F11';
  const MONO = "'SF Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  const SANS = "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const RM = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  const RS = { mus: [], musOn: false, u: 0, ghost: false };

  function solveIK(ax, ay, bx, by, L1, L2, bendDir = 1) {
    const dx = bx - ax, dy = by - ay;
    const d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 0.4, L1 + L2 - 0.4);
    const base = Math.atan2(dy, dx);
    const ang = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const th = base + bendDir * ang;
    return [ax + Math.cos(th) * L1, ay + Math.sin(th) * L1];
  }
  const polar = (o, len, deg) => [o[0] + Math.cos(rad(deg)) * len, o[1] + Math.sin(rad(deg)) * len];
  const D = (...pts) => 'M ' + pts.map(p => `${f1(p[0])} ${f1(p[1])}`).join(' L ');
  const stroke = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot = (p, c, r = 4.2) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="${c}"/>`;
  const label = (x, y, txt, c, anchor = 'start') => `<text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" fill="${c}" font-family="${SANS}" font-size="13" font-weight="600" letter-spacing="0.07em" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round" paint-order="stroke">${esc(txt)}</text>`;
  const dash = (a, b, c, op = 0.75) => `<g opacity="${op}"><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${c}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/><circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="2.1" fill="${c}"/><circle cx="${f1(b[0])}" cy="${f1(b[1])}" r="2.1" fill="${c}"/></g>`;
  const qpath = (a, m, b, c, op = 0.8) => `<path d="M ${f1(a[0])} ${f1(a[1])} Q ${f1(m[0])} ${f1(m[1])} ${f1(b[0])} ${f1(b[1])}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" opacity="${op}" marker-end="url(#fhArr${c === RED ? 'R' : 'T'}GID)"/>`;
  /* Fault marker: crisp ring + center pip + one expanding pulse. */
  function ring(p, t, i = 0) {
    const ph = RM ? 0.35 : (t * 0.0009 + i * 0.37) % 1;
    const x = f1(p[0]), y = f1(p[1]);
    return `<g><circle cx="${x}" cy="${y}" r="${f1(9 + ph * 15)}" fill="none" stroke="${RED}" stroke-width="1.2" opacity="${f1((1 - ph) * 0.75)}"/>`
      + `<circle cx="${x}" cy="${y}" r="8.5" fill="rgba(242,112,106,0.14)" stroke="${RED}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="2.2" fill="${RED}"/></g>`;
  }
  /* Equipment frame: uprights get a brushed-steel gradient, pads get a soft top-lit gradient. */
  const rect = (x, y, w, h) => {
    const upright = h > w * 2.2;
    return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${upright ? 2 : 4}" fill="url(#${upright ? 'fhPost' : 'fhPad'}GID)" stroke="rgba(255,255,255,0.07)" stroke-width="1"/>`
      + (upright ? '' : `<line x1="${f1(x + 3)}" y1="${f1(y + 0.8)}" x2="${f1(x + w - 3)}" y2="${f1(y + 0.8)}" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>`);
  };
  const beam = (a, b, w = 10) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="#263136" stroke-width="${w}" stroke-linecap="round"/><line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="rgba(255,255,255,0.07)" stroke-width="1" stroke-linecap="round" transform="translate(0 ${f1(-w * 0.32)})"/>`;

  function plate(p, A, lbl = '45', r = 32) {
    const x = f1(p[0]), y = f1(p[1]);
    const txt = lbl && r >= 20 ? `<text x="${x}" y="${f1(p[1] + r * 0.62 + 3)}" text-anchor="middle" fill="rgba(235,242,244,0.55)" font-family="${SANS}" font-size="${f1(clamp(r * 0.27, 6.5, 9))}" font-weight="700" letter-spacing="0.06em">${lbl}</text>` : '';
    return `<g><circle cx="${x}" cy="${y}" r="${f1(r)}" fill="url(#fhPlateGID)" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>`
      + `<circle cx="${x}" cy="${y}" r="${f1(r - 2.4)}" fill="none" stroke="${A}" stroke-width="1.5" opacity="0.7"/>`
      + `<circle cx="${x}" cy="${y}" r="${f1(r * 0.66)}" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="${f1(r * 0.16)}"/>`
      + `<circle cx="${x}" cy="${y}" r="${f1(Math.max(4.5, r * 0.27))}" fill="url(#fhHubGID)"/><circle cx="${x}" cy="${y}" r="${f1(Math.max(1.8, r * 0.1))}" fill="${INK}"/>${txt}</g>`;
  }
  function dumbbell(p, A, ang = 0) {
    return `<g transform="translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(ang)})">
      <rect x="-13" y="-2.6" width="26" height="5.2" rx="2.6" fill="url(#fhHubGID)"/>
      <rect x="-22" y="-11.5" width="10" height="23" rx="3" fill="url(#fhPlateGID)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <rect x="12" y="-11.5" width="10" height="23" rx="3" fill="url(#fhPlateGID)" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <line x1="-17" y1="-7.5" x2="-17" y2="7.5" stroke="${A}" stroke-width="1.4" stroke-linecap="round" opacity="0.75"/>
      <line x1="17" y1="-7.5" x2="17" y2="7.5" stroke="${A}" stroke-width="1.4" stroke-linecap="round" opacity="0.75"/></g>`;
  }
  const handle = (p, A) => `<g transform="translate(${f1(p[0])} ${f1(p[1])})"><line x1="-15" y1="-3" x2="15" y2="3" stroke="#B9C4C9" stroke-width="5" stroke-linecap="round"/><line x1="-7" y1="-1.4" x2="7" y2="1.4" stroke="#2A3337" stroke-width="6.4" stroke-linecap="round"/><circle r="3.4" fill="none" stroke="${A}" stroke-width="1.5"/></g>`;
  const band = (a, b, A) => { const d = `M ${f1(a[0])} ${f1(a[1])} Q ${f1((a[0] + b[0]) / 2 + 8)} ${f1((a[1] + b[1]) / 2)} ${f1(b[0])} ${f1(b[1])}`; return `<path d="${d}" fill="none" stroke="${A}" stroke-width="3" stroke-linecap="round" opacity="0.55"/><path d="${d}" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="0.9" stroke-linecap="round"/>`; };
  const cable = (a, b) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="#9AA7AD" stroke-width="1.3" opacity="0.85"/>`;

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
  const fills = () => (RS.ghost ? { body: '#A3B3B9', far: '#A3B3B9' } : { body: 'url(#fhBodyGID)', far: 'url(#fhFarGID)' });
  /* Outlined limb: ink halo first, then a clean fill on top so overlaps read as one silhouette. */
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
    const hair = `<path d="M ${P(pts[0])} L ${pts.slice(1).map(P).join(' L ')} Q ${P(ctrl)} ${P(pts[0])} Z" fill="#34404A"/>`;
    const ear = `<ellipse cx="${f1(c[0] - fr[0] * 1.5)}" cy="${f1(c[1] - fr[1] * 1.5)}" rx="2.4" ry="3.2" transform="rotate(${f1((au * 180) / Math.PI + 90)} ${f1(c[0] - fr[0] * 1.5)} ${f1(c[1] - fr[1] * 1.5)})" fill="rgba(10,15,17,0.22)"/>`;
    return head + hair + ear;
  }

  /* Muscle activation overlays keyed off RIGS[].mus. */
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
  const musOp = () => 0.2 + 0.4 * RS.u;
  function glow(d0, d1) { const o = musOp(); return `<path d="${d0}" fill="${TEAL}" opacity="${f1(o * 0.5)}"/><path d="${d1}" fill="${TEAL}" opacity="${f1(o)}"/>`; }
  function segGlow(a, b, ra, rb, side, face) {
    const dir = unit([b[0] - a[0], b[1] - a[1]]);
    const fr = [dir[1] * face, -dir[0] * face];
    const p0 = add(mix(a, b, 0.2), fr, side * ra * 0.36), p1 = add(mix(a, b, 0.78), fr, side * rb * 0.36);
    const r0 = lerp(ra, rb, 0.2), r1 = lerp(ra, rb, 0.78);
    return glow(capsule(p0, p1, r0 * 0.62, r1 * 0.62), capsule(p0, p1, r0 * 0.36, r1 * 0.36));
  }
  function torsoGlow(geo, sp) {
    const pts = [], rr = [];
    for (let i = 0; i <= 3; i++) {
      const g = geo.at(lerp(sp.s0, sp.s1, i / 3));
      const w = sp.side > 0 ? g.wf : sp.side < 0 ? g.wb : (g.wf + g.wb) / 2;
      pts.push(add(g.c, g.n, sp.side * w * 0.42)); rr.push(w * 0.55);
    }
    return glow(chainD(pts, rr.map(r => r)), chainD(pts, rr.map(r => r * 0.55)));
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
    if (!RS.ghost) ath += `<path d="M ${P(geo.spine[0])}${smoothThrough(geo.spine)}" fill="none" stroke="${A}" stroke-width="1.6" stroke-linecap="round" opacity="0.9"/>`;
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
      front += glow(circPath(c, 8), circPath(c, 4.8));
    });
    front += jointMark(sh, A);
    const fx = (o.faults || []).map((p, i) => ring(p, t, i)).join('');
    return { ath, front, fx, mid, head };
  }
  /* Front-view athlete for raises, shrugs, chops. */
  function athleteFront(o) {
    const { cx = 320, shL, shR, hipY, A, headY } = o;
    const { body } = fills();
    const hipL = [cx - 20, hipY], hipR = [cx + 20, hipY];
    const footL = o.footL || [cx - 30, FY], footR = o.footR || [cx + 30, FY];
    const kneeL = [lerp(hipL[0], footL[0], 0.5) - 2, lerp(hipY, FY, 0.5)];
    const kneeR = [lerp(hipR[0], footR[0], 0.5) + 2, lerp(hipY, FY, 0.5)];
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
    const mus = RS.musOn ? RS.mus : [];
    let g = limbSvg([hipL, kneeL, footL], LEG_F, body, true) + limbSvg([hipR, kneeR, footR], LEG_F, body, true)
      + limbSvg([[footL[0] - 2, footL[1]], [footL[0] - 9, footL[1] + 1]], [4.4, 3.4], body, false)
      + limbSvg([[footR[0] + 2, footR[1]], [footR[0] + 9, footR[1] + 1]], [4.4, 3.4], body, false)
      + `<path d="${capsule([neck[0], neck[1] + 4], [hx, headY + 8], 6.4, 5.4)}" fill="${body}"/>`
      + `<path d="${tor}" fill="${body}" stroke="${RS.ghost ? 'none' : INK}" stroke-width="2" stroke-linejoin="round"/>`;
    let top = '';
    mus.forEach(m => {
      if (m.seg === 'delt') top += glow(circPath(shL, 9), circPath(shL, 5.4)) + glow(circPath(shR, 9), circPath(shR, 5.4));
      if (m.seg === 'torso' && m.s0 >= 0.86) g += glow(capsule([neck[0] - 26, neck[1] + 2], [neck[0] - 8, neck[1] - 4], 6, 5) + capsule([neck[0] + 26, neck[1] + 2], [neck[0] + 8, neck[1] - 4], 6, 5), capsule([neck[0] - 22, neck[1] + 1], [neck[0] - 10, neck[1] - 3], 3.4, 3) + capsule([neck[0] + 22, neck[1] + 1], [neck[0] + 10, neck[1] - 3], 3.4, 3));
      if (m.seg === 'torso' && m.side > 0 && m.s1 <= 0.6) g += glow(capsule([cx, waistY - 26], [cx, hipY - 8], 13, 11), capsule([cx, waistY - 22], [cx, hipY - 12], 7, 6));
    });
    if (!RS.ghost) g += `<line x1="${f1(neck[0])}" y1="${f1(neck[1] + 10)}" x2="${cx}" y2="${f1(hipY - 6)}" stroke="${A}" stroke-width="1.6" stroke-linecap="round" opacity="0.9"/>`;
    g += `<circle cx="${f1(hx)}" cy="${f1(headY)}" r="16" fill="${body}" stroke="${RS.ghost ? 'none' : INK}" stroke-width="2"/>`;
    if (!RS.ghost) g += `<path d="M ${P([hx - 16.6, headY - 1])} A 16.6 16.6 0 0 1 ${P([hx + 16.6, headY - 1])} Q ${P([hx, headY - 9])} ${P([hx - 16.6, headY - 1])} Z" fill="#283135"/>`;
    (o.arms || []).forEach(a => { g += armLimb(a); });
    return g + top + jointMark(shL, A) + jointMark(shR, A) + (o.arms || []).map(a => jointMark(a[1], A)).join('');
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
  const shFrom = (hip, ta, len = 88) => [hip[0] + Math.sin(ta) * len, hip[1] - Math.cos(ta) * len];

  /* Top-down figure pieces (bench top camera, chest fly). */
  function topBody(cx, shY, A, opts = {}) {
    const { body } = fills();
    const w = opts.w || 52, len = opts.len || 130, hy = opts.headY || shY - 44;
    const tor = `M ${P([cx - w, shY])} Q ${P([cx, shY - 14])} ${P([cx + w, shY])} C ${P([cx + w + 4, shY + 30])} ${P([cx + w - 14, shY + len * 0.55])} ${P([cx + w - 18, shY + len])}`
      + ` Q ${P([cx, shY + len + 10])} ${P([cx - w + 18, shY + len])} C ${P([cx - w + 14, shY + len * 0.55])} ${P([cx - w - 4, shY + 30])} ${P([cx - w, shY])} Z`;
    return `<path d="${capsule([cx, shY - 4], [cx, hy + 10], 9, 8)}" fill="${body}"/>`
      + `<path d="${tor}" fill="${body}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
      + `<line x1="${cx}" y1="${f1(shY + 6)}" x2="${cx}" y2="${f1(shY + len - 8)}" stroke="${A}" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>`
      + `<circle cx="${cx}" cy="${f1(hy)}" r="19" fill="${body}" stroke="${INK}" stroke-width="2"/>`
      + `<path d="M ${P([cx - 19.6, hy + 2])} A 19.6 19.6 0 0 1 ${P([cx + 19.6, hy + 2])} Q ${P([cx, hy - 8])} ${P([cx - 19.6, hy + 2])} Z" fill="#283135"/>`;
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
      if (!f) { hip = [lerp(264, 315, u), lerp(244, 198, u)]; ta = lerp(1.04, 0.04, u); round = 0; bar = [335, lerp(296, 203, u)]; tele = 'SPINE: NEUTRAL · BAR OVER MID-FOOT'; }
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

  /* ---- SQUAT: back / front / goblet ---- */
  SCENES.squat = (u, f, A, t, v) => {
    const footFX = 316, footBX = 302;
    let hip, ta, round = 0, heel = 0, tele;
    const upright = v === 'front' || v === 'goblet';
    if (!f) { hip = [lerp(314, upright ? 280 : 274, u), lerp(198, 270, u)]; ta = lerp(0.08, upright ? 0.4 : 0.56, u); tele = u > 0.72 ? 'DEPTH: BELOW PARALLEL' : 'TORSO: BRACED · MID-FOOT'; }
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
    } else if (v === 'front') {
      const bar = [sh[0] + Math.cos(ta) * 14, sh[1] + Math.sin(ta) * 14 - 2];
      armF = [sh, [sh[0] + 30, sh[1] + 16], bar];
      load = plate(bar, A, '45', 30);
    } else {
      const bar = [sh[0] - 4, sh[1] + 5];
      armF = [sh, [sh[0] - 16, sh[1] + 34], bar];
      load = plate(bar, A, '45', 31);
    }
    if (v !== 'goblet') back = rect(248, 64, 8, FY - 64) + rect(386, 64, 8, FY - 64) + rect(244, 60, 154, 8, '#1E292E');
    const r = athlete({
      hip, sh, ta, round, head, A, t,
      legF: [[hip[0] + 3, hip[1]], kF, [footFX + heel * 0.6, ankY]], footF: [[footFX - 2, ankY], [footFX + 23, FY]],
      legB: [[hip[0] - 6, hip[1] + 1], kB, [footBX + heel * 0.6, ankY]], footB: [[footBX - 2, ankY], [footBX + 21, FY]],
      armF, faults: f && u > 0.35 ? [kF, [(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2]] : [],
    });
    const ok = !f && u > 0.72;
    return {
      back,
      guides: `<line x1="256" y1="264" x2="386" y2="264" stroke="${ok ? OKC : 'rgba(255,255,255,0.22)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(236, 268, 'PARALLEL', ok ? OKC : '#8A989E', 'end') + dash([318, 82], [318, FY], A, 0.5),
      ath: r.ath, front: r.front + load, fx: r.fx, tele,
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
      const gap = f ? 24 : 9;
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
        tele: f ? 'ELBOWS: 90° T-FLARE (IMPINGEMENT)' : 'ELBOWS: 45° ARROW TUCK (SAFE)',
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
    const pad = incline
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
      back: pad,
      guides: incline ? `<g transform="${pivot}">${guides}</g>` : guides,
      ath: r.ath,
      front: r.front + (isDb ? plate(bar, A, 'DB', 22) : plate(bar, A, '45', 30)),
      fx: r.fx,
      tele: f ? 'FAULT: HIGH NECK PATH + 90° FLARE' : (incline ? 'INCLINE 30° · BAR TO UPPER CHEST' : 'J-CURVE TO STERNUM · 45° TUCK'),
    };
  };

  /* ---- PUSH-UP / PLANK (faces left) ---- */
  SCENES.pushup = (u, f, A, t, v) => {
    const plank = v === 'plank';
    const hand = [232, FY], ank = [478, FY - 6];
    const sh = plank ? [240, 238] : [lerp(240, 252, u), lerp(238, 294, u)];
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
      back: '',
      guides: dash(sh, ank, lineCol, 0.6) + label(470, 222, f ? (plank ? 'HIPS ROCKING' : 'HIPS SAG') : 'STRAIGHT LINE', lineCol, 'end'),
      ath: r.ath, front: r.front, fx: r.fx,
      tele: plank ? (f ? 'FAULT: HIP SWAY ON EVERY TAP' : 'SQUARE HIPS · RIBS DOWN') : (f ? 'FAULT: SAGGING HIPS + HALF DEPTH' : (v === 'diamond' ? 'ELBOWS BACK · CHEST TO HANDS' : 'RIGID PLANK · CHEST TO FLOOR')),
    };
  };

  /* ---- CHEST-SUPPORTED ROW (incline pad) ---- */
  SCENES.row = (u, f, A, t, v) => {
    const hip = [266, 244];
    const pad = 1.0 - (f ? 0.24 * u : 0);
    const sh = shFrom(hip, pad);
    const hAng = f ? pad - 0.36 * u : pad;
    const head = [sh[0] + Math.sin(hAng) * 28, sh[1] - Math.cos(hAng) * 28];
    const wide = v === 'reardelt';
    const db = f ? [lerp(342, 354, u), lerp(288, 214, u)] : [lerp(342, wide ? 318 : 296, u), lerp(288, wide ? 222 : 232, u)];
    const elb = solveIK(sh[0], sh[1], db[0], db[1], 48, 46, 1);
    const footX = 192;
    const kL = solveIK(hip[0], hip[1], footX, FY, 62, 60, 1);
    const r = athlete({
      hip, sh, ta: pad, head, A, t,
      legF: [hip, kL, [footX, FY]], footF: [[footX - 4, FY], [footX + 18, FY]],
      legB: [[hip[0] - 4, hip[1] + 2], [kL[0] - 4, kL[1]], [footX - 6, FY]], footB: [[footX - 10, FY], [footX + 12, FY]],
      armF: [sh, elb, db], faults: f && u > 0.35 ? [[sh[0], sh[1] - 6]] : [],
    });
    return {
      back: `<line x1="242" y1="268" x2="378" y2="182" stroke="#263136" stroke-width="14" stroke-linecap="round"/>
        <line x1="264" y1="258" x2="250" y2="${FY}" stroke="#263136" stroke-width="8"/><line x1="346" y1="204" x2="366" y2="${FY}" stroke="#263136" stroke-width="8"/>`,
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
      back: '', guides: dash([hang[0], hang[1]], [top[0], top[1]], A, 0.6) + label(400, 300, f ? 'TORSO SWINGS UP' : 'TORSO LOCKED 45°', A),
      ath: r.ath, front: r.front + plate(bar, A, '45', 30), fx: r.fx,
      tele: f ? 'FAULT: BODY ENGLISH + SHORT PULL' : 'FIXED HINGE · BAR TO LOWER RIBS',
    };
  };

  /* ---- CABLE ROW (seated), band row, face pull ---- */
  SCENES.cablerow = (u, f, A, t, v) => {
    if (v === 'facepull') {
      const hip = [300, 198];
      const ta = f ? lerp(0, -0.3, u) : -0.04;
      const sh = shFrom(hip, ta);
      const hnd = f ? [lerp(394, 330, u), lerp(124, 160, u)] : [lerp(394, 322, u), lerp(124, sh[1] + 2, u)];
      const e = solveIK(sh[0], sh[1], hnd[0], hnd[1], 48, 46, f ? 1 : -1);
      const legs = standLegs(hip, A, { footF: 310, footB: 290 });
      const r = athlete({ hip, sh, ta, A, t, ...legs, armF: [sh, e, hnd], faults: f && u > 0.3 ? [e] : [] });
      return {
        back: rect(468, 60, 10, FY - 60) + `<circle cx="470" cy="120" r="7" fill="url(#fhHubGID)" stroke="#0A0F11" stroke-width="2"/>`,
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
      back: rect(240, 278, 110, 10, '#1B252A') + rect(290, 288, 10, FY - 288, '#141C20') + (isBand ? '' : rect(418, 280, 12, 40, '#1B252A') + rect(470, 120, 10, FY - 120)),
      guides: (isBand ? band([foot[0] + 4, foot[1]], hnd, A) : cable([474, 262], hnd)) + label(300, 150, f ? 'TORSO ROCKING' : 'TALL TORSO', A),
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
    const stack = u * 50;
    const isBand = v === 'band';
    const r = athlete({
      hip, sh, ta, round, head, A, t,
      legF: [hip, [346, 250], [350, FY]], footF: [[346, FY], [370, FY]],
      legB: [[hip[0] - 4, hip[1] + 1], [340, 251], [344, FY]], footB: [[340, FY], [362, FY]],
      armB: [[sh[0] - 4, sh[1] + 2], eB, [bar[0] - 3, bar[1]]], armF: [sh, e, bar],
      faults: f && u > 0.4 ? [[hip[0] - 8, hip[1] - 18], sh] : [],
    });
    const back = isBand
      ? `<line x1="250" y1="40" x2="400" y2="40" stroke="#263136" stroke-width="8" stroke-linecap="round"/>` + rect(270, 256, 72, 10, '#1B252A') + rect(300, 266, 10, FY - 266, '#141C20')
      : rect(412, 62, 9, FY - 62, '#192227') + `<line x1="324" y1="66" x2="421" y2="66" stroke="#263136" stroke-width="8" stroke-linecap="round"/><circle cx="328" cy="66" r="7.5" fill="url(#fhHubGID)" stroke="#0A0F11" stroke-width="2"/>
        <rect x="425" y="${f1(268 - stack)}" width="26" height="34" rx="3" fill="url(#fhPlateGID)" stroke="${A}" stroke-width="1.3"/>
        <rect x="425" y="304" width="26" height="26" rx="2" fill="url(#fhPlateGID)" stroke="rgba(255,255,255,0.10)"/>` + rect(270, 256, 72, 10, '#1B252A') + rect(300, 266, 10, FY - 266, '#141C20') + `<circle cx="342" cy="236" r="9" fill="url(#fhPadGID)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>`;
    const guides = isBand ? band([326, 40], bar, A)
      : cable([328, 66], bar) + `<line x1="328" y1="58" x2="438" y2="58" stroke="#9AA7AD" stroke-width="1.3"/><line x1="438" y1="58" x2="438" y2="${f1(268 - stack)}" stroke="#9AA7AD" stroke-width="1.3"/>`;
    return {
      back, guides, ath: r.ath, front: r.front + handle(bar, A), fx: r.fx,
      tele: f ? 'FAULT: 45° SWING + LOW YANK' : '12° PROUD CHEST · ELBOWS TO RIBS',
    };
  };

  /* ---- PULL-UP ---- */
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
    return {
      back: `<line x1="236" y1="${hand[1]}" x2="424" y2="${hand[1]}" stroke="#A7B2B8" stroke-width="5.5" stroke-linecap="round"/>` + rect(228, hand[1] - 6, 8, FY - hand[1] + 6, '#192227') + rect(424, hand[1] - 6, 8, FY - hand[1] + 6, '#192227')
        + (v === 'assisted' ? band([hand[0] - 10, hand[1]], knee, A) : ''),
      guides: `<line x1="250" y1="${hand[1] - 2}" x2="410" y2="${hand[1] - 2}" stroke="${f ? RED : OKC}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round" opacity="0.7"/>` + label(440, hand[1] + 4, f ? 'CHIN SHORT' : 'CHIN OVER BAR', f ? RED : OKC),
      ath: r.ath, front: r.front, fx: r.fx,
      tele: f ? 'FAULT: HALF REP + KIP SWING' : 'DEAD HANG TO CHIN · NO SWING',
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
      back: `<line x1="236" y1="${hand[1]}" x2="424" y2="${hand[1]}" stroke="#A7B2B8" stroke-width="5.5" stroke-linecap="round"/>` + rect(228, 64, 8, FY - 64, '#192227') + rect(424, 64, 8, FY - 64, '#192227'),
      guides: `<line x1="330" y1="250" x2="420" y2="250" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.22)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(426, 254, 'HIP HEIGHT', !f && u > 0.8 ? OKC : '#8A989E'),
      ath: r.ath, front: r.front, fx: r.fx,
      tele: f ? 'FAULT: SWINGING MOMENTUM' : 'PELVIS CURLS · KNEES TO HIPS',
    };
  };

  /* ---- OVERHEAD PRESS: barbell standing / seated DB / band ---- */
  SCENES.ohp = (u, f, A, t, v) => {
    const seated = v === 'seated';
    const hip = seated ? [300, 252] : [312, 198];
    const ta = f ? lerp(0, -0.38, u) : 0;
    const round = f ? -16 * u : 0;
    const sh = shFrom(hip, ta);
    const back = sh[0] - (f ? 0 : 6 * Math.sin(u * Math.PI));
    const head = [back + Math.sin(ta) * 31 + (u > 0.85 && !f ? 4 : 0), sh[1] - Math.cos(ta) * 31];
    const bar = [lerp(sh[0] + 16, sh[0] + 4, u) + (f ? 24 * u : 0), lerp(sh[1] + 6, sh[1] - 86, u)];
    const e = solveIK(sh[0], sh[1], bar[0], bar[1], 48, 47, 1);
    let legs;
    if (seated) legs = { legF: [hip, [366, 254], [370, FY]], footF: [[366, FY], [390, FY]], legB: [[hip[0] - 4, hip[1]], [360, 256], [362, FY]], footB: [[358, FY], [380, FY]] };
    else legs = standLegs(hip, A);
    const r = athlete({ hip, sh, ta, round, head, A, t, ...legs, armF: [sh, e, bar], faults: f && u > 0.3 ? [[hip[0] - 6, hip[1] - 24]] : [] });
    let load = plate(bar, A, '45', 21);
    if (seated) load = dumbbell(bar, A, 0);
    if (v === 'band') load = band([316, FY], bar, A) + handle(bar, A);
    const benchSvg = seated ? rect(262, 258, 84, 10, '#1B252A') + rect(296, 268, 8, FY - 268, '#141C20') + `<line x1="270" y1="258" x2="262" y2="130" stroke="#263136" stroke-width="10" stroke-linecap="round"/>` : '';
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
      back: bss ? rect(186, 262, 80, 10, '#1B252A') + rect(196, 272, 8, FY - 272, '#141C20') + rect(250, 272, 8, FY - 272, '#141C20') : '',
      guides: dash([ankF[0] + 22, 160], [ankF[0] + 22, FY], A, 0.55) + label(440, 200, f ? 'KNEE DRIVES PAST TOES' : 'SHIN STACKED', A),
      ath: r.ath, front: r.front + dumbbell(hand, A, 90), fx: r.fx,
      tele: f ? 'FAULT: TORSO DUMP + HEEL LIFT' : (bss ? 'FRONT HEEL ROOTED · HIPS DROP' : 'TALL TORSO · BACK KNEE KISSES FLOOR'),
    };
  };

  /* ---- HIP THRUST ---- */
  SCENES.hipthrust = (u, f, A, t) => {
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
      back: rect(176, 262, 70, FY - 262, '#1A2328'),
      guides: `<line x1="200" y1="246" x2="440" y2="246" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.22)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(448, 250, f ? 'OVER-ARCH' : 'FLAT LOCKOUT', f ? RED : (u > 0.8 ? OKC : '#8A989E')),
      ath: r.ath, front: r.front + plate(bar, A, '45', 30), fx: r.fx,
      tele: f ? 'FAULT: LOW-BACK ARCH + HEAD BACK' : 'CHIN TUCKED · RIBS DOWN · GLUTE SQUEEZE',
    };
  };

  /* ---- CURL: DB / hammer / incline / band / barbell ---- */
  SCENES.curl = (u, f, A, t, v) => {
    const incline = v === 'incline';
    const hip = incline ? [300, 252] : [312, 198];
    const ta = incline ? -0.5 : (f ? lerp(0.04, -0.32, u) : 0.02);
    const sh = shFrom(hip, ta);
    const upper = f ? lerp(90, incline ? 55 : 50, u) : (incline ? 94 : 92);
    const elb = polar(sh, 50, upper);
    const fore = lerp(88, f ? -40 : -62, u);
    const hand = polar(elb, 46, fore);
    const legs = incline
      ? { legF: [hip, [366, 254], [370, FY]], footF: [[366, FY], [390, FY]] }
      : standLegs(hip, A);
    const r = athlete({ hip, sh, ta, A, t, ...legs, armF: [sh, elb, hand], faults: f && u > 0.3 ? (incline ? [sh] : [[hip[0] - 4, hip[1] - 24], elb]) : [] });
    let load = dumbbell(hand, A, v === 'hammer' ? fore + 90 : fore);
    if (v === 'band') load = band([316, FY], hand, A) + handle(hand, A);
    if (v === 'bb') load = plate(hand, A, 'EZ', 22);
    return {
      back: incline ? rect(262, 258, 84, 10, '#1B252A') + rect(296, 268, 8, FY - 268, '#141C20') + `<line x1="292" y1="258" x2="246" y2="150" stroke="#263136" stroke-width="10" stroke-linecap="round"/>` : '',
      guides: dash([elb[0], elb[1] - 70], [elb[0], elb[1] + 60], A, 0.5) + label(420, 150, f ? 'ELBOW DRIFTS' : 'ELBOW PINNED', A),
      ath: r.ath, front: r.front + load, fx: r.fx,
      tele: f ? 'FAULT: TORSO SWING + ELBOW DRIFT' : (v === 'hammer' ? 'NEUTRAL GRIP · ELBOW PINNED' : 'ELBOW PINNED · FULL STRETCH'),
    };
  };

  /* ---- FRONT VIEW: lateral raise, shrug, woodchopper ---- */
  SCENES.front = (u, f, A, t, v) => {
    const cx = 320;
    if (v === 'shrug') {
      const lift = f ? 10 * u : 16 * u;
      const roll = f ? 10 * Math.sin(u * Math.PI * 2) : 0;
      const shL = [cx - 42 + roll, 124 - lift], shR = [cx + 42 + roll, 124 - lift];
      const bend = f ? 26 * u : 0;
      const hL = [shL[0] - 4, shL[1] + 94 - bend], hR = [shR[0] + 4, shR[1] + 94 - bend];
      const eL = [shL[0] - 6 - bend * 0.6, shL[1] + 48], eR = [shR[0] + 6 + bend * 0.6, shR[1] + 48];
      return {
        back: '', guides: `<line x1="${cx - 70}" y1="108" x2="${cx + 70}" y2="108" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.2)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(cx + 80, 112, 'EARS', '#8A989E'),
        ath: athleteFront({ cx, shL, shR, hipY: 212, headY: 86 - lift * 0.15, A, arms: [[shL, eL, hL], [shR, eR, hR]] }),
        front: `<line x1="${f1(hL[0] - 40)}" y1="${f1(hL[1])}" x2="${f1(hR[0] + 40)}" y2="${f1(hR[1])}" stroke="#CBD5E1" stroke-width="6" stroke-linecap="round"/>` + plate([hL[0] - 46, hL[1]], A, '', 20) + plate([hR[0] + 46, hR[1]], A, '', 20),
        fx: f && u > 0.3 ? ring(eL, t) + ring(eR, t, 1) : '',
        tele: f ? 'FAULT: ROLLING + ARM PULL' : 'STRAIGHT UP · 1 SEC SQUEEZE',
      };
    }
    if (v === 'chop') {
      const s = u;
      const rot = f ? 0.15 * s : s;
      const shL = [cx - 42 + 10 * rot, lerp(112, 130, rot)], shR = [cx + 42 - 10 * rot, lerp(130, 112, rot)];
      const hands = [lerp(220, 410, s), lerp(70, f ? 210 : 250, s)];
      const nk = [(shL[0] + shR[0]) / 2, (shL[1] + shR[1]) / 2];
      const eL = [lerp(shL[0], hands[0], 0.5) - 6, lerp(shL[1], hands[1], 0.5) + 4];
      const eR = [lerp(shR[0], hands[0], 0.5) + 4, lerp(shR[1], hands[1], 0.5) - 4];
      const footR = [cx + 30, FY - (f ? 0 : 6 * s)];
      return {
        back: rect(150, 40, 10, FY - 40),
        guides: band([158, 56], hands, A) + qpath([220, 70], [300, 140], [410, f ? 210 : 250], A, 0.5) + label(420, 270, f ? 'ARMS ONLY' : 'HIPS + PIVOT', A),
        ath: athleteFront({ cx, shL, shR, hipY: 212, headY: f ? 92 + 8 * s : 80, headX: nk[0] + (f ? 0 : 10 * rot), A, footR, arms: [[shL, eL, hands], [shR, eR, hands]] }),
        front: handle(hands, A), fx: f && s > 0.4 ? ring([cx, 180], t) : '',
        tele: f ? 'FAULT: LOCKED HIPS + ROUNDING' : 'ROTATE HIPS · PIVOT BACK FOOT',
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
      guides: `<line x1="150" y1="122" x2="490" y2="122" stroke="${!f && u > 0.8 ? OKC : 'rgba(255,255,255,0.2)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(496, 126, 'SHOULDER', '#8A989E'),
      ath: athleteFront({ cx, shL, shR, hipY: 212 + bob, headY: 84 - shrug * 0.2 + bob, A, arms: [[shL, L.e, L.h], [shR, R.e, R.h]] }),
      front: v === 'band' ? band([cx - 30, FY], L.h, A) + band([cx + 30, FY], R.h, A) : dumbbell(L.h, A, 90 - a) + dumbbell(R.h, A, a - 90),
      fx: f && u > 0.4 ? ring([cx - 30, 108], t) + ring([cx + 30, 108], t, 1) : '',
      tele: f ? 'FAULT: TRAP SHRUG + SWING' : 'LEAD WITH ELBOWS · STOP AT SHOULDER',
    };
  };

  /* ---- TRICEPS: pushdown / overhead / skull crusher / band ---- */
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
        back: rect(198, 250, 194, 12, '#1A2328') + rect(224, 262, 8, FY - 262, '#141B1F') + rect(364, 262, 8, FY - 262, '#141B1F'),
        guides: dash([elb[0], elb[1] - 50], [elb[0], 240], A, 0.5) + label(300, 150, f ? 'ELBOWS SWING' : 'ELBOWS FIXED', A),
        ath: sk.ath,
        front: sk.front + plate(hand, A, 'EZ', 20), fx: sk.fx,
        tele: f ? 'FAULT: PULLOVER ELBOW DRIFT' : 'UPPER ARM STILL · BAR TO FOREHEAD',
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
      back: isBand ? `<line x1="380" y1="40" x2="430" y2="40" stroke="#263136" stroke-width="8"/>` : rect(410, 50, 10, FY - 50) + `<circle cx="404" cy="62" r="7" fill="url(#fhHubGID)" stroke="#0A0F11" stroke-width="2"/>`,
      guides: (isBand ? band([404, 40], hand, A) : cable([404, 62], hand)) + label(200, 170, f ? 'ELBOWS ROAM' : 'ELBOWS PINNED', A),
      ath: r.ath, front: r.front + handle(hand, A), fx: r.fx,
      tele: f ? 'FAULT: LEANING OVER + ELBOW DRIFT' : 'ELBOWS AT RIBS · FULL LOCKOUT',
    };
  };

  /* ---- DIPS ---- */
  SCENES.dip = (u, f, A, t) => {
    const hand = [330, 200];
    const sh = [lerp(322, f ? 300 : 306, u), lerp(106, f ? 182 : 150, u)];
    const ta = 0.25;
    const hip = [sh[0] - Math.sin(ta) * 84, sh[1] + Math.cos(ta) * 84];
    const knee = [hip[0] - 8, hip[1] + 54];
    const foot = [knee[0] - 36, knee[1] + 26];
    const e = solveIK(sh[0], sh[1], hand[0], hand[1], 48, 47, 1);
    const head = [sh[0] + 10, sh[1] - 28 + (f ? 10 * u : 0)];
    const r = athlete({ hip, sh, ta, head, A, t, legF: [hip, knee, foot], armF: [sh, e, hand], faults: f && u > 0.4 ? [sh] : [] });
    return {
      back: `<line x1="280" y1="${hand[1]}" x2="430" y2="${hand[1]}" stroke="#A7B2B8" stroke-width="5.5" stroke-linecap="round"/>` + rect(414, 200, 8, FY - 200, '#192227'),
      guides: `<line x1="250" y1="150" x2="420" y2="150" stroke="${f ? RED : 'rgba(255,255,255,0.22)'}" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(426, 154, f ? 'TOO DEEP' : 'ELBOW 90°', f ? RED : '#8A989E'),
      ath: r.ath, front: r.front, fx: r.fx,
      tele: f ? 'FAULT: SHOULDERS ROLL FORWARD' : 'CHEST UP · ELBOWS BACK · 90° DEPTH',
    };
  };

  /* ---- CALF RAISE ---- */
  SCENES.calf = (u, f, A, t) => {
    const uu = f ? lerp(0.35, 0.7, u) : u;
    const ball = [324, 312];
    const ank = [314, lerp(318, 290, uu)];
    const heel = [ank[0] - 12, ank[1] + 10];
    const kneeX = ank[0] + (f ? 12 * Math.sin(u * Math.PI) : 2);
    const knee = [kneeX, ank[1] - 66];
    const hip = [ank[0], knee[1] - 66];
    const sh = [hip[0] + 2, hip[1] - 88];
    const r = athlete({ hip, sh, ta: 0.02, A, t, legF: [hip, knee, ank], footF: [heel, ank, ball], armF: [sh, [sh[0] + 2, sh[1] + 48], [sh[0] + 4, sh[1] + 92]], faults: f ? [knee] : [] });
    return {
      back: rect(300, 312, 80, 20, '#1A2328'),
      guides: `<line x1="240" y1="312" x2="420" y2="312" stroke="rgba(255,255,255,0.18)" stroke-width="1.3" stroke-dasharray="1.5 5" stroke-linecap="round"/>` + label(430, 300, f ? 'BOUNCY HALF REPS' : 'FULL STRETCH TO PEAK', A),
      ath: r.ath, front: r.front + dumbbell([sh[0] + 4, sh[1] + 92], A, 90), fx: r.fx,
      tele: f ? 'FAULT: BOUNCE + BENT KNEES' : 'PAUSE BOTTOM · SQUEEZE TOP',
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
        back: rect(190, 252, 230, 12, '#1A2328') + rect(214, 264, 8, FY - 264, '#141B1F') + rect(396, 264, 8, FY - 264, '#141B1F'),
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
      back: rect(262, 258, 104, 10, '#1B252A') + rect(296, 268, 8, FY - 268, '#141C20') + `<line x1="276" y1="258" x2="262" y2="150" stroke="#263136" stroke-width="10" stroke-linecap="round"/>`,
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
      back: `<line x1="200" y1="290" x2="300" y2="${FY - 50}" stroke="#263136" stroke-width="12" stroke-linecap="round"/><line x1="180" y1="200" x2="270" y2="276" stroke="#263136" stroke-width="12" stroke-linecap="round"/>
        <line x1="330" y1="270" x2="500" y2="140" stroke="#263136" stroke-width="6"/>`,
      guides: dash([290 + dir[0] * 140, 268 + dir[1] * 140], [290 + dir[0] * 56, 268 + dir[1] * 56], A, 0.5) + label(440, 250, f ? 'PELVIS TUCKS' : 'LOW BACK ON PAD', A),
      ath: r.ath, front: r.front + beam([pl[0] - 22, pl[1] - 28], [pl[0] + 22, pl[1] + 28], 9) + `<line x1="${f1(pl[0] - 18)}" y1="${f1(pl[1] - 23)}" x2="${f1(pl[0] + 18)}" y2="${f1(pl[1] + 23)}" stroke="${A}" stroke-width="1.5" stroke-linecap="round" opacity="0.8"/>`, fx: r.fx,
      tele: f ? 'FAULT: BUTT LIFT AT DEPTH' : 'KNEES TRACK TOES · HIPS ON PAD',
    };
  };

  /* ---- CHEST FLY / STANDING BAND PRESS (top-down camera) ---- */
  SCENES.fly = (u, f, A, t, v) => {
    const fwd = f ? 14 * u : 0;
    const shL = [272 + fwd * 0.4, 150 + fwd], shR = [368 - fwd * 0.4, 150 + fwd];
    let hL, hR, eL, eR;
    if (v === 'press') {
      hR = [lerp(352, 338, u), lerp(172, 250, u)]; hL = [640 - hR[0], hR[1]];
      eR = [lerp(f ? 430 : 404, 352, u), lerp(f ? 156 : 186, 200, u)]; eL = [640 - eR[0], eR[1]];
    } else {
      const b = lerp(10, 98, u);
      const bend = f ? lerp(40, 70, u) : 12;
      hR = polar(shR, f ? 70 : 90, b); hL = [640 - hR[0], hR[1]];
      eR = polar(shR, 48, b - bend); eL = [640 - eR[0], eR[1]];
    }
    const anchor = v === 'press' ? [[200, 60], [440, 60]] : [[90, 120], [550, 120]];
    return {
      back: '',
      guides: band(anchor[0], hL, A) + band(anchor[1], hR, A) + label(320, 300, f ? (v === 'press' ? 'ELBOWS FLARED' : 'BENT-ARM PRESS') : (v === 'press' ? 'ELBOWS 45°' : 'SOFT ELBOWS · WIDE ARC'), A, 'middle'),
      ath: topBody(320, 152, A, { w: 50, len: 96, headY: 112 }) + limbSvg([shL, eL, hL], [7.6, 5.8, 4.6], fills().body, true) + handSvg(hL, fills().body, 5.2)
        + limbSvg([shR, eR, hR], [7.6, 5.8, 4.6], fills().body, true) + handSvg(hR, fills().body, 5.2) + jointMark(shL, A) + jointMark(shR, A) + jointMark(eL, A) + jointMark(eR, A)
        + (RS.musOn ? glow(capsule([292, 172], [348, 172], 16, 16), capsule([296, 172], [344, 172], 9, 9)) : ''),
      front: handle(hL, A) + handle(hR, A),
      fx: f && u > 0.3 ? ring(shL, t) + ring(shR, t, 1) : '',
      tele: f ? 'FAULT: SHOULDERS ROLL FORWARD' : (v === 'press' ? 'PRESS FROM CHEST · RIBS DOWN' : 'HUG THE TREE · CHEST UP'),
    };
  };

  /* ======================================================================
   * RIG CONTENT: callouts, muscles, phase labels
   * ====================================================================== */
  const PH = {
    pull: ['SETUP AND BRACE', 'CONCENTRIC DRIVE', 'PEAK LOCKOUT', 'CONTROLLED RETURN'],
    lower: ['TOP BRACE', 'CONTROLLED LOWER', 'BOTTOM POSITION', 'CONCENTRIC DRIVE'],
    lift: ['START POSITION', 'CONCENTRIC', 'PEAK SQUEEZE', 'CONTROLLED RETURN'],
    plank: ['PLANK BRACE', 'LIFT HAND', 'SHOULDER TAP', 'HAND DOWN'],
    calf: ['BOTTOM STRETCH', 'DRIVE UP', 'PEAK SQUEEZE', 'SLOW LOWER'],
    chop: ['LOADED HIGH', 'ROTATE DOWN', 'FINISH LOW', 'CONTROL BACK'],
  };
  const RIGS = {
    'hinge:dl': { title: 'Deadlift', ph: PH.pull, good: 'CLF Standard: Scapulae over mid-foot, neutral braced spine, vertical bar path shaving the shins.', bad: 'Common Fault: Hips shoot up early, lower back rounds, bar drifts forward away from mid-foot.', mus: ['Hamstrings', 'Glutes', 'Erectors', 'Lats'] },
    'hinge:trap': { title: 'Trap Bar Deadlift', ph: PH.pull, good: 'CLF Standard: Handles in line with mid-foot, chest proud, push the floor away and finish tall.', bad: 'Common Fault: Hips rise first and the spine rounds as the handles drift forward.', mus: ['Quads', 'Glutes', 'Hamstrings', 'Traps'] },
    'hinge:rdl': { title: 'Romanian Deadlift', ph: PH.lower, good: 'CLF Standard: Soft knees, hips push straight back, bar shaves the thighs to mid-shin with a flat back.', bad: 'Common Fault: Squatting the weight down, rounding the back, and letting the bar float off the legs.', mus: ['Hamstrings', 'Glutes', 'Erectors'] },
    'hinge:dbrdl': { title: 'DB Romanian Deadlift', ph: PH.lower, good: 'CLF Standard: Dumbbells ride the front of the thighs while hips travel back and the spine stays long.', bad: 'Common Fault: Dumbbells hang forward, knees bend too much, upper back rounds.', mus: ['Hamstrings', 'Glutes', 'Erectors'] },
    'hinge:band': { title: 'Banded Stiff-Leg Deadlift', ph: PH.lower, good: 'CLF Standard: Stand on the band, hinge from the hips, and snap the hips through at the top.', bad: 'Common Fault: Rounding over the band instead of pushing the hips back.', mus: ['Hamstrings', 'Glutes'] },
    'squat:back': { title: 'Back Squat', ph: PH.lower, good: 'CLF Standard: Ribcage stacked over pelvis, crease below the knee, bar tracking over mid-foot.', bad: 'Common Fault: Chest collapses forward, depth stops high, and heels peel off the floor.', mus: ['Quads', 'Glutes', 'Adductors', 'Core'] },
    'squat:front': { title: 'Front / Hack Squat', ph: PH.lower, good: 'CLF Standard: Elbows high, torso tall, knees travel forward over toes to full depth.', bad: 'Common Fault: Elbows drop, chest caves, and the load rolls forward onto the toes.', mus: ['Quads', 'Glutes', 'Upper Back'] },
    'squat:goblet': { title: 'Goblet Squat', ph: PH.lower, good: 'CLF Standard: Bell glued to the sternum, elbows inside the knees, sit straight down between the heels.', bad: 'Common Fault: Bell drifts off the chest and the torso folds forward.', mus: ['Quads', 'Glutes', 'Core'] },
    'bench:bb': { title: 'Bench Press', ph: PH.lower, cams: true, good: 'CLF Standard: Shoulder blades locked back, 45 degree elbow tuck, leg drive, J-curve to the lower sternum.', bad: 'Common Fault: 90 degree elbow flare with the bar dropping over the neck, loading the front of the shoulder.', mus: ['Pecs', 'Front Delts', 'Triceps'] },
    'bench:db': { title: 'DB Bench Press', ph: PH.lower, cams: true, good: 'CLF Standard: Dumbbells lower to mid-chest with forearms vertical and elbows tucked 45 degrees.', bad: 'Common Fault: Elbows flare to a T and the dumbbells crash wide at the bottom.', mus: ['Pecs', 'Front Delts', 'Triceps'] },
    'bench:incline': { title: 'Incline Press', ph: PH.lower, cams: true, good: 'CLF Standard: 30 degree bench, bar to the upper chest, shoulder blades pinned the whole set.', bad: 'Common Fault: Elbows flare, shoulders roll forward, and the bar drifts toward the face.', mus: ['Upper Pecs', 'Front Delts', 'Triceps'] },
    'bench:dbincline': { title: 'Incline DB Press', ph: PH.lower, cams: true, good: 'CLF Standard: 30 degree bench, dumbbells to the upper chest, 45 degree elbows, press up and slightly in.', bad: 'Common Fault: Elbows flare to a T and the shoulders roll off the pad.', mus: ['Upper Pecs', 'Front Delts', 'Triceps'] },
    'pushup:std': { title: 'Push-Up', ph: PH.lower, good: 'CLF Standard: Rigid plank from head to heel, elbows about 45 degrees, chest touches the floor.', bad: 'Common Fault: Hips sag, head drops, and reps stop halfway down.', mus: ['Pecs', 'Triceps', 'Core'] },
    'pushup:diamond': { title: 'Diamond Push-Up', ph: PH.lower, good: 'CLF Standard: Hands together under the chest, elbows track back along the ribs, full lockout.', bad: 'Common Fault: Elbows flare wide and the hips sag toward the floor.', mus: ['Triceps', 'Inner Pecs', 'Core'] },
    'pushup:tempo': { title: 'Tempo Push-Up', ph: PH.lower, good: 'CLF Standard: Slow 3 second lower, brief pause on the floor, strong press with a locked plank.', bad: 'Common Fault: Dropping fast and bouncing with sagging hips.', mus: ['Pecs', 'Triceps', 'Core'] },
    'pushup:plank': { title: 'Plank Shoulder Taps', ph: PH.plank, good: 'CLF Standard: Feet wide, hips square, tap slowly without the pelvis moving.', bad: 'Common Fault: Hips rock side to side on every tap.', mus: ['Core', 'Obliques', 'Shoulders'] },
    'row:cs': { title: 'Chest-Supported Row', ph: PH.pull, good: 'CLF Standard: Chest glued to the pad while dumbbells sweep in a low J-arc toward the hip pockets.', bad: 'Common Fault: Chest peels off the pad and the dumbbells get shrugged straight up into the traps.', mus: ['Lats', 'Mid-Back', 'Rear Delts'] },
    'row:reardelt': { title: 'Rear Delt Row', ph: PH.pull, good: 'CLF Standard: Chest on the pad, elbows flared wide, pull out and back to squeeze the rear delts.', bad: 'Common Fault: Lifting off the pad and shrugging the load with the traps.', mus: ['Rear Delts', 'Rhomboids', 'Mid Traps'] },
    'bentrow:bb': { title: 'Barbell Row', ph: PH.pull, good: 'CLF Standard: Locked 45 degree hinge, bar pulled to the lower ribs, torso stays still.', bad: 'Common Fault: Torso swings upright on every rep and the pull gets short.', mus: ['Lats', 'Mid-Back', 'Rear Delts', 'Erectors'] },
    'cablerow:seated': { title: 'Seated Cable Row', ph: PH.pull, good: 'CLF Standard: Tall chest, small forward reach, elbows drive past the ribs with no torso swing.', bad: 'Common Fault: Rocking the torso back and shrugging the handle up.', mus: ['Lats', 'Mid-Back', 'Biceps'] },
    'cablerow:band': { title: 'Banded Seated Row', ph: PH.pull, good: 'CLF Standard: Tall chest, band anchored at the feet, elbows drive back along the ribs.', bad: 'Common Fault: Leaning back to make up for the band tension.', mus: ['Lats', 'Mid-Back'] },
    'cablerow:facepull': { title: 'Face Pull', ph: PH.pull, good: 'CLF Standard: Rope pulled to the eyes, elbows high and wide, finish with thumbs pointing back.', bad: 'Common Fault: Elbows drop and the rope comes to the chest with a lean back.', mus: ['Rear Delts', 'Rotator Cuff', 'Mid Traps'] },
    'pulldown:cable': { title: 'Lat Pulldown', ph: PH.pull, good: 'CLF Standard: Thighs locked, steady 12 degree lean, shoulders down, bar to the upper chest.', bad: 'Common Fault: Yanking the torso back 45 degrees with lower-back momentum.', mus: ['Lats', 'Teres Major', 'Biceps'] },
    'pulldown:band': { title: 'Banded Pulldown', ph: PH.pull, good: 'CLF Standard: Kneel tall, pull elbows down to the ribs and squeeze the lats.', bad: 'Common Fault: Leaning back and pulling with the arms only.', mus: ['Lats', 'Biceps'] },
    'pullup:std': { title: 'Pull-Up', ph: PH.pull, good: 'CLF Standard: Dead hang start, ribs down, chin clears the bar with no swing.', bad: 'Common Fault: Half reps and a kip swing to fake the top.', mus: ['Lats', 'Biceps', 'Core'] },
    'pullup:assisted': { title: 'Assisted Pull-Up', ph: PH.pull, good: 'CLF Standard: Full hang to chin over bar, let the band help but stay strict.', bad: 'Common Fault: Bouncing off the band and cutting the range short.', mus: ['Lats', 'Biceps'] },
    'hang:knee': { title: 'Hanging Knee Raise', ph: PH.lift, good: 'CLF Standard: Curl the pelvis up and bring knees to hip height with zero swing.', bad: 'Common Fault: Swinging the whole body and using momentum.', mus: ['Lower Abs', 'Hip Flexors', 'Grip'] },
    'ohp:bb': { title: 'Overhead Press', ph: PH.pull, good: 'CLF Standard: Glutes and ribs locked, bar travels straight up, head moves through at lockout.', bad: 'Common Fault: Leaning back with a rib flare and pressing the bar forward.', mus: ['Delts', 'Triceps', 'Upper Chest', 'Core'] },
    'ohp:seated': { title: 'Seated DB Shoulder Press', ph: PH.pull, good: 'CLF Standard: Back on the pad, dumbbells start at ear level, press up and slightly in.', bad: 'Common Fault: Arching off the pad and flaring the ribs to finish reps.', mus: ['Delts', 'Triceps'] },
    'ohp:band': { title: 'Banded Overhead Press', ph: PH.pull, good: 'CLF Standard: Stand on the band, ribs down, press straight up to a full lockout.', bad: 'Common Fault: Arching the lower back to push through the band.', mus: ['Delts', 'Triceps'] },
    'lunge:lunge': { title: 'Lunge', ph: PH.lower, good: 'CLF Standard: Tall torso, front heel rooted, back knee drops straight down toward the floor.', bad: 'Common Fault: Torso dumps forward, front heel lifts, and depth stops short.', mus: ['Quads', 'Glutes', 'Adductors'] },
    'lunge:bss': { title: 'Bulgarian Split Squat', ph: PH.lower, good: 'CLF Standard: Rear foot on the bench, front heel planted, hips drop straight down.', bad: 'Common Fault: Front knee shoots forward with the heel up and the torso collapsing.', mus: ['Quads', 'Glutes'] },
    'hipthrust:bb': { title: 'Hip Thrust', ph: PH.pull, good: 'CLF Standard: Chin tucked, ribs down, shins vertical at the top, hard glute squeeze.', bad: 'Common Fault: Arching the lower back and throwing the head back at lockout.', mus: ['Glutes', 'Hamstrings'] },
    'curl:db': { title: 'DB Curl', ph: PH.lift, good: 'CLF Standard: Elbows pinned at the sides, full stretch at the bottom, slow lower.', bad: 'Common Fault: Torso swing and elbows drifting forward to cheat the weight up.', mus: ['Biceps', 'Brachialis'] },
    'curl:hammer': { title: 'Hammer Curl', ph: PH.lift, good: 'CLF Standard: Neutral grip, elbows pinned, thumbs lead the dumbbell up.', bad: 'Common Fault: Swinging the torso and letting the elbows roam forward.', mus: ['Brachialis', 'Brachioradialis', 'Biceps'] },
    'curl:incline': { title: 'Incline DB Curl', ph: PH.lift, good: 'CLF Standard: Back flat on the incline, arms hang behind the torso for a deep biceps stretch.', bad: 'Common Fault: Shoulders roll off the pad and the elbows swing forward.', mus: ['Biceps Long Head'] },
    'curl:band': { title: 'Banded Curl', ph: PH.lift, good: 'CLF Standard: Stand on the band, elbows pinned, squeeze hard at the top.', bad: 'Common Fault: Leaning back to finish the rep.', mus: ['Biceps'] },
    'curl:bb': { title: 'Barbell Curl', ph: PH.lift, good: 'CLF Standard: Elbows pinned, full lockout at the bottom, slow controlled lower.', bad: 'Common Fault: Hip drive and torso swing to heave the bar.', mus: ['Biceps', 'Forearms'] },
    'front:lateral': { title: 'Lateral Raise', ph: PH.lift, good: 'CLF Standard: Lead with the elbows, soft bend, stop at shoulder height with the traps quiet.', bad: 'Common Fault: Shrugging the traps and swinging the weight above the shoulders.', mus: ['Side Delts'] },
    'front:band': { title: 'Banded Lateral Raise', ph: PH.lift, good: 'CLF Standard: Stand on the band, lead with elbows, pause at shoulder height.', bad: 'Common Fault: Shrugging and bouncing out of the bottom.', mus: ['Side Delts'] },
    'front:shrug': { title: 'Shrug', ph: PH.lift, good: 'CLF Standard: Straight up toward the ears, arms long, 1 second squeeze at the top.', bad: 'Common Fault: Rolling the shoulders and bending the elbows to pull.', mus: ['Upper Traps'] },
    'front:chop': { title: 'Woodchopper', ph: PH.chop, good: 'CLF Standard: Arms long, rotate through the hips, and pivot the back foot.', bad: 'Common Fault: Arms only with locked hips and a rounded back.', mus: ['Obliques', 'Core', 'Shoulders'] },
    'tricep:pushdown': { title: 'Tricep Pushdown', ph: PH.lift, good: 'CLF Standard: Elbows pinned to the ribs, full lockout, slow return to 90 degrees.', bad: 'Common Fault: Leaning over the stack and letting the elbows drift.', mus: ['Triceps'] },
    'tricep:band': { title: 'Banded Tricep Extension', ph: PH.lift, good: 'CLF Standard: Elbows pinned, full lockout, control the band back up.', bad: 'Common Fault: Shoulders roll forward and elbows flare.', mus: ['Triceps'] },
    'tricep:overhead': { title: 'Overhead Tricep Extension', ph: PH.lift, good: 'CLF Standard: Elbows by the ears, deep stretch behind the head, full lockout.', bad: 'Common Fault: Elbows flare wide with the ribs popping up.', mus: ['Triceps Long Head'] },
    'tricep:skull': { title: 'Skull Crusher', ph: PH.lower, good: 'CLF Standard: Upper arms stay still, lower the bar to the forehead, extend to lockout.', bad: 'Common Fault: Elbows swing back into a pullover and flare out.', mus: ['Triceps'] },
    'dip:std': { title: 'Dip', ph: PH.lower, good: 'CLF Standard: Chest up, elbows back, lower to 90 degrees and lock out tall.', bad: 'Common Fault: Shoulders roll forward and dive too deep.', mus: ['Triceps', 'Lower Pecs', 'Front Delts'] },
    'calf:std': { title: 'Calf Raise', ph: PH.calf, good: 'CLF Standard: Full stretch at the bottom, pause, then drive to the peak and squeeze.', bad: 'Common Fault: Bouncing half reps with bent knees.', mus: ['Gastrocnemius', 'Soleus'] },
    'legmachine:ext': { title: 'Leg Extension', ph: PH.lift, good: 'CLF Standard: Hips pinned, pause at lockout, 3 second lower.', bad: 'Common Fault: Hips lift off the seat and the reps get swung.', mus: ['Quads'] },
    'legmachine:curl': { title: 'Seated Leg Curl', ph: PH.lift, good: 'CLF Standard: Thigh pad snug, hips down, curl fully under and control the return.', bad: 'Common Fault: Hips rise off the seat and the range gets cut short.', mus: ['Hamstrings'] },
    'legmachine:lying': { title: 'Lying Leg Curl', ph: PH.lift, good: 'CLF Standard: Hips pinned to the pad, heels to the glutes, slow lower.', bad: 'Common Fault: Hips pike up and the reps stop halfway.', mus: ['Hamstrings'] },
    'legpress:std': { title: 'Leg Press', ph: PH.lower, good: 'CLF Standard: Low back on the pad, knees track over toes, controlled depth.', bad: 'Common Fault: Going so deep the pelvis tucks and the low back peels off the pad.', mus: ['Quads', 'Glutes', 'Adductors'] },
    'fly:fly': { title: 'Cable Chest Fly', ph: PH.pull, good: 'CLF Standard: Soft fixed elbows, chest up, hug a wide arc until the hands meet.', bad: 'Common Fault: Bending the elbows into a press and rolling the shoulders forward.', mus: ['Pecs', 'Front Delts'] },
    'fly:press': { title: 'Banded Chest Press', ph: PH.pull, good: 'CLF Standard: Band behind the back, press straight out from the chest with 45 degree elbows.', bad: 'Common Fault: Elbows flare to a T and the shoulders shrug forward.', mus: ['Pecs', 'Triceps'] },
  };

  /* ======================================================================
   * NAME MAPPER: mirrors curatedVideoUrl regex fallbacks
   * ====================================================================== */
  function rigKeyFor(name) {
    const k = String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!k) return null;
    const isBand = /\bband(ed)?\b|resistance band/.test(k);
    const isDb = /\bdb\b|dumbbell/.test(k);
    if (/woodchop|wood chop/.test(k)) return 'front:chop';
    if (/shrug/.test(k)) return 'front:shrug';
    if (/lateral/.test(k) && /raise/.test(k)) return isBand ? 'front:band' : 'front:lateral';
    if (/face pull/.test(k)) return 'cablerow:facepull';
    if (/rear delt/.test(k) && /row|fly|raise/.test(k)) return 'row:reardelt';
    if (/y[- ]?t[- ]?w|reverse fly|prone.*raise/.test(k)) return 'row:reardelt';
    if (/seal row/.test(k) || (/chest[- ]supported/.test(k) && /row/.test(k))) return 'row:cs';
    if (/pulldown|pull[- ]down/.test(k)) return isBand ? 'pulldown:band' : 'pulldown:cable';
    if (/pull[- ]?up|chin[- ]?up/.test(k)) return /assisted/.test(k) ? 'pullup:assisted' : 'pullup:std';
    if (/knee raise|leg raise/.test(k)) return 'hang:knee';
    if (/plank|shoulder tap/.test(k)) return 'pushup:plank';
    if (/push[- ]?up/.test(k)) return /diamond/.test(k) ? 'pushup:diamond' : (/tempo/.test(k) ? 'pushup:tempo' : 'pushup:std');
    if (/\bdips?\b/.test(k)) return 'dip:std';
    if (/skull/.test(k)) return 'tricep:skull';
    if (/overhead/.test(k) && /tricep|extension|ext\b/.test(k)) return 'tricep:overhead';
    if (/pushdown|push[- ]down|tricep/.test(k)) return isBand ? 'tricep:band' : 'tricep:pushdown';
    if (/leg curl|hamstring curl/.test(k)) return /lying|prone/.test(k) ? 'legmachine:lying' : 'legmachine:curl';
    if (/leg extension/.test(k)) return 'legmachine:ext';
    if (/leg press/.test(k)) return 'legpress:std';
    if (/curl/.test(k)) {
      if (isBand) return 'curl:band';
      if (/hammer/.test(k)) return 'curl:hammer';
      if (/incline/.test(k)) return 'curl:incline';
      if (/barbell|\bez\b/.test(k)) return 'curl:bb';
      return 'curl:db';
    }
    if (/calf/.test(k)) return 'calf:std';
    if (/hip thrust|glute bridge/.test(k)) return 'hipthrust:bb';
    if (/bulgarian|split squat/.test(k)) return 'lunge:bss';
    if (/lunge|step[- ]?up/.test(k)) return 'lunge:lunge';
    if (/stiff|romanian|\brdl\b|good morning/.test(k) || (isBand && /deadlift/.test(k))) return isBand ? 'hinge:band' : (isDb ? 'hinge:dbrdl' : 'hinge:rdl');
    if (/deadlift/.test(k)) return /trap bar/.test(k) && !/conv/.test(k) ? 'hinge:trap' : 'hinge:dl';
    if (/goblet/.test(k)) return 'squat:goblet';
    if (/front squat|hack squat/.test(k)) return 'squat:front';
    if (/squat/.test(k)) return 'squat:back';
    if (/\bfly\b|flye|pec deck|crossover/.test(k)) return 'fly:fly';
    if (isBand && /chest|press/.test(k) && !/overhead|shoulder/.test(k)) return 'fly:press';
    if (/overhead press|\bohp\b|shoulder press|military|arnold/.test(k) || (/overhead/.test(k) && /press/.test(k))) return isBand ? 'ohp:band' : (isDb || /seated/.test(k) ? 'ohp:seated' : 'ohp:bb');
    if (/bench|chest press|incline.*press|decline|\bdb press\b|dumbbell press/.test(k)) {
      const inc = /incline/.test(k);
      if (isDb) return inc ? 'bench:dbincline' : 'bench:db';
      return inc ? 'bench:incline' : 'bench:bb';
    }
    if (/cable row|seated row/.test(k)) return isBand ? 'cablerow:band' : 'cablerow:seated';
    if (/\brows?\b/.test(k)) return isBand ? 'cablerow:band' : (isDb ? 'row:cs' : 'bentrow:bb');
    return null;
  }

  /* ======================================================================
   * STATE + RENDERING
   * ====================================================================== */
  const ST = { open: '', fault: false, cam: 'side', playing: true, speed: RM ? 0.5 : 1, phase: 0, last: 0 };
  let raf = 0;
  let uid = 0;

  function repCurve(p) {
    const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    if (p < 0.12) return 0;
    if (p < 0.48) return ease((p - 0.12) / 0.36);
    if (p < 0.60) return 1;
    if (p < 0.92) return 1 - ease((p - 0.60) / 0.32);
    return 0;
  }
  function phaseIdx(p) { return p < 0.12 || p >= 0.92 ? 0 : p < 0.48 ? 1 : p < 0.60 ? 2 : 3; }

  function sceneSvg(rigKey, p, fault, cam, t) {
    const [scene, variant] = rigKey.split(':');
    const fn = SCENES[scene];
    if (!fn) return { body: '', tele: '' };
    const A = fault ? RED : TEAL;
    const u = repCurve(p);
    const topCam = (scene === 'bench' && cam === 'top') || scene === 'fly';
    RS.mus = musSpecs((RIGS[rigKey] || {}).mus);
    // end-range ghost: a faint silhouette of where this rep is headed
    let ghost = '';
    if (!topCam && scene !== 'front') {
      RS.ghost = true; RS.musOn = false; RS.u = 1;
      const g = fn(1, fault, A, t, variant, cam);
      ghost = `<g opacity="0.085">${g.ath}${g.front}</g>`;
      RS.ghost = false;
    }
    RS.musOn = !fault; RS.u = u;
    const out = fn(u, fault, A, t, variant, cam);
    RS.musOn = false;
    const floor = topCam
      ? `<ellipse cx="320" cy="200" rx="210" ry="150" fill="url(#fh${fault ? 'R' : 'T'}GID)" opacity="0.6"/>`
      : `<rect x="0" y="${FY}" width="640" height="${380 - FY}" fill="url(#fhFloorGID)"/>${FLOOR_GRID}`
        + `<ellipse cx="320" cy="${FY}" rx="230" ry="22" fill="url(#fh${fault ? 'R' : 'T'}GID)" opacity="0.45"/>`
        + `<line x1="24" y1="${FY}" x2="616" y2="${FY}" stroke="url(#fhLineGID)" stroke-width="1"/>`
        + `<ellipse cx="322" cy="${FY + 3}" rx="118" ry="6.5" fill="url(#fhShadowGID)"/>`;
    return { body: floor + out.back + ghost + out.guides + out.ath + out.front + out.fx, tele: out.tele || '' };
  }
  const FLOOR_GRID = (() => {
    let g = '<g stroke="rgba(255,255,255,0.035)" stroke-width="1">';
    for (let x = 20; x <= 620; x += 60) g += `<line x1="${x}" y1="${FY}" x2="${f1(320 + (x - 320) * 1.9)}" y2="380"/>`;
    [FY + 9, FY + 22, FY + 40].forEach(y => { g += `<line x1="0" y1="${y}" x2="640" y2="${y}"/>`; });
    return g + '</g>';
  })();

  const PH_BOUNDS = [[0.92, 1.12], [0.12, 0.48], [0.48, 0.60], [0.60, 0.92]];
  function frameParts(rigKey, p, fault, cam, t, gid) {
    const rig = RIGS[rigKey] || {};
    const { body, tele } = sceneSvg(rigKey, p, fault, cam, t);
    const pi = phaseIdx(p);
    const pp = pi === 0 && p < 0.5 ? p + 1 : p;
    return { svg: body.replace(/GID/g, gid), tele, pi, name: (rig.ph || PH.lift)[pi], prog: clamp((pp - PH_BOUNDS[pi][0]) / (PH_BOUNDS[pi][1] - PH_BOUNDS[pi][0])) };
  }
  /* Full SVG frame with baked-in phase + telemetry text (static previews, QA, share cards). */
  function frameSvg(rigKey, p, fault, cam, t, gid) {
    const { svg, tele, pi, name, prog } = frameParts(rigKey, p, fault, cam, t, gid);
    const A = fault ? RED : TEAL;
    let hud = '';
    for (let i = 0; i < 4; i++) {
      const x = 22 + i * 25;
      hud += `<rect x="${x}" y="21" width="21" height="3" rx="1.5" fill="rgba(255,255,255,0.12)"/>`;
      const w = i < pi ? 21 : i === pi ? 21 * prog : 0;
      if (w > 0.3) hud += `<rect x="${x}" y="21" width="${f1(w)}" height="3" rx="1.5" fill="${A}" opacity="${i < pi ? 0.5 : 1}"/>`;
    }
    hud += `<text x="126" y="25.5" fill="rgba(235,242,244,0.42)" font-family="${MONO}" font-size="9.5" font-weight="500" letter-spacing="0.08em">PHASE ${pi + 1}/4</text>`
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
      <radialGradient id="${G('fhBg')}" cx="50%" cy="40%" r="75%"><stop offset="0%" stop-color="#141C1F"/><stop offset="100%" stop-color="#090D0F"/></radialGradient>
      ${glowG('fhT', TEAL, 0.2)}${glowG('fhR', RED, 0.22)}${glowG('fhShadow', '#000000', 0.6)}
      ${lin('fhBody', '#F4F7F8', '#A9B6BC', 'gradientUnits="userSpaceOnUse" x1="200" y1="40" x2="440" y2="340"')}
      ${lin('fhFar', '#5C6A71', '#36424A', 'gradientUnits="userSpaceOnUse" x1="200" y1="40" x2="440" y2="340"')}
      ${lin('fhPlate', '#2E383D', '#0D1214', 'x1="0" y1="0" x2="1" y2="1"')}
      ${lin('fhHub', '#F0F4F5', '#7B878D', 'x1="0" y1="0" x2="1" y2="1"')}
      <linearGradient id="${G('fhPost')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#344046"/><stop offset="45%" stop-color="#1E272C"/><stop offset="100%" stop-color="#12181B"/></linearGradient>
      ${lin('fhPad', '#35414A', '#1A2227', 'x1="0" y1="0" x2="0" y2="1"')}
      <linearGradient id="${G('fhFloor')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.04"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
      <linearGradient id="${G('fhLine')}" gradientUnits="userSpaceOnUse" x1="24" y1="0" x2="616" y2="0"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.22"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
      ${arrow('fhArrT', TEAL)}${arrow('fhArrR', RED)}
    </defs><rect width="640" height="380" fill="url(#${G('fhBg')})"/>`;
  }

  function injectCss() {
    if (document.getElementById('clf-fhud-css')) return;
    const SF = "Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
    const css = `
.fhud{--fa:#2DD4BF;--fa-soft:rgba(45,212,191,0.18);margin-top:10px;border-radius:16px;border:1px solid rgba(255,255,255,0.08);background:linear-gradient(180deg,#0F1517,#0A0F11);overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,0.04),0 12px 32px rgba(0,0,0,0.32);font-family:${SF};color:#DDE5E8;-webkit-font-smoothing:antialiased}
.fhud[data-fault="1"]{--fa:#F2706A;--fa-soft:rgba(242,112,106,0.2)}
.fhud-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px 12px}
.fhud-seg{display:inline-flex;padding:3px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06)}
.fhud-seg button{appearance:none;-webkit-appearance:none;border:0;background:none;color:#8C9A9F;font-family:inherit;font-size:12px;font-weight:600;line-height:1;letter-spacing:.01em;padding:7px 11px;border-radius:7px;cursor:pointer;min-height:30px;display:inline-flex;align-items:center;gap:7px;transition:background .2s ease,color .2s ease,box-shadow .2s ease}
.fhud-seg button:hover{color:#DDE5E8}
.fhud-seg button[aria-pressed="true"]{background:#1B2428;color:#F4F7F8;box-shadow:0 1px 2px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.07)}
.fhud-dot{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.45;transition:all .2s ease}
.fhud-seg [data-fhud="good"][aria-pressed="true"] .fhud-dot{background:#2DD4BF;opacity:1;box-shadow:0 0 0 3px rgba(45,212,191,.18)}
.fhud-seg [data-fhud="bad"][aria-pressed="true"] .fhud-dot{background:#F2706A;opacity:1;box-shadow:0 0 0 3px rgba(242,112,106,.18)}
.fhud-stage{position:relative;margin:0 12px;border-radius:12px;overflow:hidden;background:#090D0F;border:1px solid rgba(255,255,255,0.06)}
.fhud-sh{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px;padding:10px 12px 0}
.fhud-phase{display:flex;align-items:center;gap:8px;min-width:0}
.fhud-steps{display:inline-flex;gap:3px;flex:none}
.fhud-steps i{display:block;width:14px;height:3px;border-radius:2px;background:rgba(255,255,255,0.14);overflow:hidden}
.fhud-steps b{display:block;height:100%;width:0;background:var(--fa);border-radius:2px}
.fhud-pn{flex:none;font:500 10px/1 'SF Mono',ui-monospace,Menlo,monospace;letter-spacing:.06em;color:rgba(235,242,244,0.45);text-transform:uppercase}
.fhud-ph{font-size:11.5px;font-weight:600;letter-spacing:.06em;color:#EEF3F4;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fhud-mode{display:inline-flex;align-items:center;gap:6px;font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--fa)}
.fhud-mode::after{content:"";width:6px;height:6px;border-radius:50%;background:var(--fa);box-shadow:0 0 0 3px var(--fa-soft)}
.fhud-tl{padding:0 12px 10px}
.fhud-tele{display:block;padding-left:8px;border-left:2px solid var(--fa);font:500 10.5px/1.35 'SF Mono',ui-monospace,Menlo,monospace;letter-spacing:.03em;color:#C5D0D4}
.fhud[data-fault="1"] .fhud-tele{color:#F6C1BC}
@media (max-width:480px){.fhud-bar{padding:8px}.fhud-stage{margin:0 8px}.fhud-ctrl{padding:10px 8px 6px}.fhud-call{margin:4px 8px 0}.fhud-mus{padding:10px 8px 12px}}
.fhud-stage svg{display:block;width:100%;height:auto;user-select:none;-webkit-user-select:none}
.fhud-ctrl{display:flex;align-items:center;gap:10px;padding:10px 12px 6px}
.fhud-play{appearance:none;-webkit-appearance:none;flex:none;width:34px;height:34px;border-radius:50%;border:0;background:#F4F7F8;color:#0A0F11;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35);transition:transform .15s ease}
.fhud-play:active{transform:scale(.93)}
.fhud-play svg{width:14px;height:14px}
.fhud-track{position:relative;flex:1;min-width:60px;height:26px;display:flex;align-items:center}
.fhud-track i{position:absolute;top:50%;width:1px;height:10px;margin-top:-5px;background:rgba(255,255,255,0.2);pointer-events:none}
.fhud-range{-webkit-appearance:none;appearance:none;width:100%;height:26px;margin:0;background:transparent;cursor:pointer;position:relative;z-index:1}
.fhud-range:focus{outline:none}
.fhud-range::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(90deg,var(--fa) 0,var(--fa) calc(7px + (100% - 14px) * var(--pv,0)),rgba(255,255,255,0.1) calc(7px + (100% - 14px) * var(--pv,0)))}
.fhud-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;margin-top:-5px;border-radius:50%;background:#F4F7F8;border:0;box-shadow:0 0 0 4px rgba(0,0,0,.3),0 1px 4px rgba(0,0,0,.5)}
.fhud-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px var(--fa-soft)}
.fhud-range::-moz-range-track{height:4px;border-radius:2px;background:rgba(255,255,255,0.1)}
.fhud-range::-moz-range-progress{height:4px;border-radius:2px;background:var(--fa)}
.fhud-range::-moz-range-thumb{width:14px;height:14px;border:0;border-radius:50%;background:#F4F7F8;box-shadow:0 0 0 4px rgba(0,0,0,.3)}
.fhud-speed{appearance:none;-webkit-appearance:none;flex:none;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.04);color:#DDE5E8;font:600 11.5px/1 'SF Mono',ui-monospace,Menlo,monospace;padding:0 10px;height:30px;border-radius:8px;cursor:pointer;min-width:50px;transition:background .2s ease}
.fhud-speed:hover{background:rgba(255,255,255,0.08)}
.fhud-call{display:flex;gap:10px;align-items:flex-start;margin:4px 12px 0;padding:11px 12px;border-radius:12px;background:rgba(45,212,191,0.06);border:1px solid rgba(45,212,191,0.15);transition:background .25s ease,border-color .25s ease}
.fhud[data-fault="1"] .fhud-call{background:rgba(242,112,106,0.07);border-color:rgba(242,112,106,0.2)}
.fhud-call svg{flex:none;width:16px;height:16px;margin-top:1px;color:var(--fa)}
.fhud-call-k{display:block;font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--fa);margin-bottom:3px}
.fhud-call-t{margin:0;font-size:13px;line-height:1.5;color:#DDE5E8}
.fhud-mus{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 12px 12px}
.fhud-mus span{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:500;padding:4px 9px;border-radius:999px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);color:#DDE5E8}
.fhud-mus span::before{content:"";width:5px;height:5px;border-radius:50%;background:#2DD4BF}
.fhud-mus .fhud-lbl{background:none;border:0;padding:0 4px 0 0;color:#76858B;font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
.fhud-mus .fhud-lbl::before{display:none}
.fhud-btn{display:inline-flex;align-items:center;gap:6px;appearance:none;-webkit-appearance:none;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:#E6EDEF;font:600 12px/1 ${SF};padding:7px 12px 7px 10px;border-radius:999px;cursor:pointer;white-space:nowrap;min-height:30px;transition:background .2s ease,border-color .2s ease}
.fhud-btn:hover{background:rgba(255,255,255,0.07)}
.fhud-btn svg{width:14px;height:14px;color:#2DD4BF}
.fhud-btn[aria-expanded="true"]{background:rgba(45,212,191,0.12);border-color:rgba(45,212,191,0.35)}
.fhud-actions{display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.fhud-coach{font-size:12px;color:var(--accent,#2DD4BF);text-decoration:none;white-space:nowrap}
.fhud-modal{position:fixed;inset:0;z-index:9999;background:rgba(3,6,7,0.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}
.fhud-modal-card{width:min(700px,100%);max-height:92vh;overflow:auto;background:#0B1012;border:1px solid rgba(255,255,255,0.08);border-radius:18px;padding:14px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.fhud-modal-card .fhud{margin-top:8px}
.fhud-modal-head{display:flex;justify-content:space-between;align-items:center;gap:10px;color:#F4F7F8;font:600 15px/1.3 ${SF}}
.fhud-modal-head small{display:block;margin-top:2px;color:#76858B;font-weight:500;font-size:12px}
.fhud-modal-head button{appearance:none;-webkit-appearance:none;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:#DDE5E8;border-radius:8px;padding:7px 12px;font:600 12px/1 ${SF};cursor:pointer}
@media (prefers-reduced-motion: reduce){.fhud *,.fhud-btn{transition:none!important}}
`;
    const el = document.createElement('style');
    el.id = 'clf-fhud-css';
    el.textContent = css;
    document.head.appendChild(el);
  }

  const keyOf = name => String(name || '').trim().toLowerCase();

  const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 2.9v10.2c0 .55.6.88 1.06.58l7.9-5.1a.7.7 0 0 0 0-1.16L5.66 2.32c-.46-.3-1.06.03-1.06.58z" fill="currentColor"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.6" y="2.6" width="3.1" height="10.8" rx="1" fill="currentColor"/><rect x="9.3" y="2.6" width="3.1" height="10.8" rx="1" fill="currentColor"/></svg>';
  const ICON_OK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><path d="M5.3 8.2l1.9 1.9 3.6-3.9"/></svg>';
  const ICON_WARN = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.3l6.1 10.9H1.9z"/><path d="M8 6.6v3M8 11.5v.1"/></svg>';
  const speedTxt = () => (ST.speed === 1 ? '1x' : '0.5x');
  function callHtml(rig) {
    const txt = String((ST.fault ? rig.bad : rig.good) || '').replace(/^(CLF Standard|Common Fault):\s*/, '');
    return `${ST.fault ? ICON_WARN : ICON_OK}<div><span class="fhud-call-k">${ST.fault ? 'Common Fault' : 'CLF Standard'}</span><p class="fhud-call-t">${esc(txt)}</p></div>`;
  }

  function panelHtml(name) {
    const rigKey = rigKeyFor(name);
    if (!rigKey) return '';
    const rig = RIGS[rigKey];
    const gid = 'g' + (++uid);
    const cam = rig.cams ? ST.cam : 'side';
    const fp = frameParts(rigKey, ST.phase, ST.fault, cam, performance.now(), gid);
    const ticks = [0.12, 0.48, 0.6, 0.92].map(x => `<i style="left:calc(7px + (100% - 14px) * ${x})"></i>`).join('');
    return `<div class="fhud" data-fhud-panel="${esc(keyOf(name))}" data-rig="${rigKey}" data-gid="${gid}" data-fault="${ST.fault ? 1 : 0}">
      <div class="fhud-bar">
        <div class="fhud-seg" role="group" aria-label="Form mode">
          <button type="button" data-fhud="good" aria-pressed="${!ST.fault}"><span class="fhud-dot"></span>CLF Form</button>
          <button type="button" data-fhud="bad" aria-pressed="${ST.fault}"><span class="fhud-dot"></span>Common Fault</button>
        </div>
        ${rig.cams ? `<div class="fhud-seg" role="group" aria-label="Camera">
          <button type="button" data-fhud="cam" data-cam="side" aria-pressed="${cam === 'side'}">Side</button>
          <button type="button" data-fhud="cam" data-cam="top" aria-pressed="${cam === 'top'}">Top 45°</button>
        </div>` : ''}
      </div>
      <div class="fhud-stage">
        <div class="fhud-sh"><div class="fhud-phase"><span class="fhud-steps"><i><b></b></i><i><b></b></i><i><b></b></i><i><b></b></i></span><span class="fhud-pn">Phase ${fp.pi + 1}/4</span><span class="fhud-ph">${esc(fp.name)}</span></div><span class="fhud-mode">${ST.fault ? 'Common Fault' : 'CLF Standard'}</span></div>
        <svg viewBox="0 0 640 380" role="img" aria-label="${esc(rig.title)} form animation" shape-rendering="geometricPrecision">${staticDefs(gid)}<g class="fhud-scene">${fp.svg}</g></svg>
        <div class="fhud-tl"><span class="fhud-tele">${esc(fp.tele)}</span></div>
      </div>
      <div class="fhud-ctrl">
        <button type="button" class="fhud-play" data-fhud="play" aria-label="${ST.playing ? 'Pause' : 'Play'}">${ST.playing ? ICON_PAUSE : ICON_PLAY}</button>
        <div class="fhud-track">${ticks}<input class="fhud-range" type="range" min="0" max="100" step="1" value="${Math.round(ST.phase * 100)}" data-fhud="scrub" aria-label="Scrub rep" style="--pv:${f1(ST.phase)}"></div>
        <button type="button" class="fhud-speed" data-fhud="speed" aria-label="Playback speed">${speedTxt()}</button>
      </div>
      <div class="fhud-call">${callHtml(rig)}</div>
      <div class="fhud-mus"><span class="fhud-lbl">Targets</span>${rig.mus.map(m => `<span>${esc(m)}</span>`).join('')}</div>
    </div>`;
  }

  const ICON_HUD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><path d="M12 7.5v6.5M12 14l-4 6M12 14l4 6M6 10.5h12"/></svg>';

  /* Card integration: returns { button, slot } HTML for an exercise. */
  function cardParts(ex) {
    const name = ex && ex.name;
    if (!rigKeyFor(name)) return { has: false, button: '', slot: '' };
    const k = keyOf(name);
    const open = ST.open === k;
    if (open) scheduleLoop();
    return {
      has: true,
      button: `<button type="button" class="fhud-btn" data-fhud="toggle" data-fhud-key="${esc(k)}" data-fhud-name="${esc(name)}" aria-expanded="${open}">${ICON_HUD}${open ? 'Hide Form HUD' : 'Form HUD'}</button>`,
      slot: `<div data-fhud-slot="${esc(k)}">${open ? panelHtml(name) : ''}</div>`,
    };
  }

  function renderPanel(el, now) {
    const rigKey = el.dataset.rig;
    const rig = RIGS[rigKey];
    if (!rig) return;
    const cam = rig.cams ? ST.cam : 'side';
    const fp = frameParts(rigKey, ST.phase, ST.fault, cam, now, el.dataset.gid);
    const g = el.querySelector('.fhud-scene');
    if (g) g.innerHTML = fp.svg;
    const ov = el._fhOv || (el._fhOv = { ph: el.querySelector('.fhud-ph'), pn: el.querySelector('.fhud-pn'), tele: el.querySelector('.fhud-tele'), bars: [...el.querySelectorAll('.fhud-steps b')] });
    const setTxt = (node, v) => { if (node && node.textContent !== v) node.textContent = v; };
    setTxt(ov.ph, fp.name); setTxt(ov.pn, `Phase ${fp.pi + 1}/4`); setTxt(ov.tele, fp.tele);
    ov.bars.forEach((b, i) => { b.style.width = (i < fp.pi ? 100 : i === fp.pi ? fp.prog * 100 : 0).toFixed(1) + '%'; b.style.opacity = i < fp.pi ? '0.5' : '1'; });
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
    const mode = el.querySelector('.fhud-mode'); if (mode) mode.textContent = ST.fault ? 'Common Fault' : 'CLF Standard';
  }

  function tick(now) {
    raf = 0;
    const panels = document.querySelectorAll('.fhud[data-rig]');
    if (!panels.length) { ST.last = 0; return; }
    const dt = ST.last ? Math.min(0.05, (now - ST.last) / 1000) : 0;
    ST.last = now;
    if (!document.hidden) {
      if (ST.playing) ST.phase = (ST.phase + (dt * ST.speed) / 3.4) % 1;
      panels.forEach(el => renderPanel(el, now));
    }
    raf = requestAnimationFrame(tick);
  }
  function scheduleLoop() {
    if (raf) return;
    setTimeout(() => { if (!raf) raf = requestAnimationFrame(tick); }, 0);
  }

  function toggle(btn) {
    const k = btn.dataset.fhudKey;
    const name = btn.dataset.fhudName;
    const wasOpen = ST.open === k;
    // close any other open slot (one live HUD at a time keeps battery use low)
    document.querySelectorAll('[data-fhud-slot]').forEach(s => { s.innerHTML = ''; });
    document.querySelectorAll('[data-fhud="toggle"]').forEach(b => { b.setAttribute('aria-expanded', 'false'); b.innerHTML = ICON_HUD + 'Form HUD'; });
    if (wasOpen) { ST.open = ''; return; }
    ST.open = k;
    ST.phase = 0;
    ST.playing = true;
    const scope = btn.closest('.ex-body, .cue, .fhud-host') || document;
    const slot = scope.querySelector(`[data-fhud-slot="${CSS.escape(k)}"]`) || document.querySelector(`[data-fhud-slot="${CSS.escape(k)}"]`);
    if (slot) slot.innerHTML = panelHtml(name);
    btn.setAttribute('aria-expanded', 'true');
    btn.innerHTML = ICON_HUD + 'Hide Form HUD';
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
  function closeModal() { document.getElementById('fhud-modal')?.remove(); }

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
    document.querySelectorAll('.fhud[data-rig]').forEach(el => {
      syncPanelChrome(el); renderPanel(el, performance.now());
      // soft crossfade when the scene itself changes (form/fault or camera)
      const svg = swapped && !RM && el.querySelector('.fhud-stage svg');
      if (svg && svg.animate) svg.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.7,.3,1)' });
    });
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (!el || el.dataset?.fhud !== 'scrub') return;
    ST.playing = false;
    ST.phase = clamp(Number(el.value) / 100, 0, 0.999);
    document.querySelectorAll('.fhud[data-rig]').forEach(p => { syncPanelChrome(p); renderPanel(p, performance.now()); });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  if (document.head) injectCss(); else document.addEventListener('DOMContentLoaded', injectCss);

  window.CLFFormHUD = {
    version: 2,
    rigKeyFor,
    hasRig: name => !!rigKeyFor(name),
    rigTitle: name => (RIGS[rigKeyFor(name)] || {}).title || '',
    cardParts,
    openModal,
    closeModal,
    isOpen: name => ST.open === keyOf(name),
    /* static SVG frame for QA screenshots and share cards */
    staticSvg(name, p = 0.5, fault = false, cam = 'side') {
      const rigKey = rigKeyFor(name);
      if (!rigKey) return '';
      const gid = 's' + (++uid);
      return `<svg viewBox="0 0 640 380" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision" style="background:#070B0C">${staticDefs(gid)}${frameSvg(rigKey, p, fault, cam, 0, gid)}</svg>`;
    },
    _rigs: RIGS,
  };
})();
