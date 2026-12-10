/* ==========================================================================
   CLF Share Card: 1-tap 9:16 (1080x1920) Workout / PR story image
   window.CLFShareCard.open(data) renders the card on a canvas, then shows a
   preview sheet with native share (Web Share API with files), download, and
   long-press-to-save fallback for in-app WebViews.
   data = { title, week, day, date, lifts:[{name,best,pr}], more, sets, volume, prs }
   ========================================================================== */
(function () {
  'use strict';
  const W = 1080, H = 1920;
  const TEAL = '#25D6B2', TEAL_D = '#10B998', BG = '#050807', INK = '#F4F7F6', SUB = '#9FB3AF', DIM = '#55706A';
  let logoImg = null;

  function loadLogo() {
    return new Promise(res => {
      if (logoImg) return res(logoImg);
      const im = new Image();
      im.onload = () => { logoImg = im; res(im); };
      im.onerror = () => res(null);
      im.src = 'email-logo.png';
    });
  }

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function fit(c, text, maxW, font) {
    c.font = font;
    let t = String(text);
    if (c.measureText(t).width <= maxW) return t;
    while (t.length > 1 && c.measureText(t + '...').width > maxW) t = t.slice(0, -1);
    return t.trimEnd() + '...';
  }

  async function draw(d) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const sans = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    const mono = '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

    /* background + lab grid */
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    const glow = c.createRadialGradient(W * 0.8, 260, 40, W * 0.8, 260, 900);
    glow.addColorStop(0, 'rgba(37,214,178,.22)'); glow.addColorStop(1, 'rgba(37,214,178,0)');
    c.fillStyle = glow; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(37,214,178,.06)'; c.lineWidth = 2;
    for (let x = 0; x <= W; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y <= H; y += 60) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    const bar = c.createLinearGradient(0, 0, W, 0);
    bar.addColorStop(0, TEAL_D); bar.addColorStop(1, TEAL);
    c.fillStyle = bar; c.fillRect(0, 0, W, 14);

    /* header */
    const logo = await loadLogo();
    if (logo) {
      c.save(); rr(c, 80, 100, 112, 112, 26); c.clip(); c.drawImage(logo, 80, 100, 112, 112); c.restore();
      c.strokeStyle = 'rgba(37,214,178,.5)'; c.lineWidth = 3; rr(c, 80, 100, 112, 112, 26); c.stroke();
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = INK; c.font = `800 46px ${sans}`; c.fillText('CLASH LAB', 222, 150);
    c.fillStyle = TEAL; c.font = `700 30px ${mono}`; c.fillText('CLF PROTOCOL', 224, 196);
    c.textAlign = 'right'; c.fillStyle = SUB; c.font = `600 30px ${mono}`;
    c.fillText(String(d.date || '').toUpperCase(), W - 80, 150);
    c.fillText(`WEEK ${d.week || 1}`, W - 80, 196);

    /* title */
    c.textAlign = 'left';
    const isPR = (d.prs || 0) > 0;
    c.fillStyle = TEAL; c.font = `700 34px ${mono}`;
    c.fillText(fit(c, String(d.day || 'Training Day').toUpperCase(), W - 160, `700 34px ${mono}`), 80, 380);
    c.fillStyle = INK;
    const title = String(d.title || (isPR ? 'NEW PR' : 'WORKOUT COMPLETE'));
    const words = title.split(' ');
    let size = 150;
    c.font = `900 ${size}px ${sans}`;
    const lines = words.length > 1 && c.measureText(title).width > W - 160 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [title];
    while (lines.some(l => { c.font = `900 ${size}px ${sans}`; return c.measureText(l).width > W - 160; }) && size > 80) size -= 6;
    c.font = `900 ${size}px ${sans}`;
    let ty = 380 + size + 10;
    lines.forEach(l => { c.fillText(l, 76, ty); ty += size * 0.98; });

    /* stat tiles */
    const tilesY = ty + 30;
    const tiles = [
      { k: 'SETS', v: String(d.sets || 0) },
      { k: 'VOLUME', v: d.volume ? `${Number(d.volume).toLocaleString('en-US')}` : 'BW', u: d.volume ? 'lb' : '' },
      { k: 'PRS', v: String(d.prs || 0) },
    ];
    const tw = (W - 160 - 2 * 24) / 3;
    tiles.forEach((t, i) => {
      const x = 80 + i * (tw + 24);
      c.fillStyle = i === 2 && isPR ? 'rgba(37,214,178,.16)' : 'rgba(255,255,255,.04)';
      rr(c, x, tilesY, tw, 170, 26); c.fill();
      c.strokeStyle = i === 2 && isPR ? 'rgba(37,214,178,.65)' : 'rgba(255,255,255,.1)'; c.lineWidth = 2; rr(c, x, tilesY, tw, 170, 26); c.stroke();
      c.fillStyle = SUB; c.font = `700 26px ${mono}`; c.fillText(t.k, x + 28, tilesY + 50);
      c.fillStyle = i === 2 && isPR ? TEAL : INK; c.font = `800 64px ${sans}`;
      const vTxt = fit(c, t.v, tw - 56, `800 64px ${sans}`);
      c.fillText(vTxt, x + 28, tilesY + 132);
      if (t.u) { const vw = c.measureText(vTxt).width; c.fillStyle = SUB; c.font = `600 28px ${sans}`; c.fillText(t.u, x + 34 + vw, tilesY + 132); }
    });

    /* lift list */
    let ly = tilesY + 250;
    c.fillStyle = DIM; c.font = `700 26px ${mono}`; c.fillText('TOP SETS', 80, ly); ly += 30;
    const lifts = (d.lifts || []).slice(0, 6);
    const rowH = Math.min(132, Math.floor((H - 330 - ly) / Math.max(lifts.length, 1)));
    lifts.forEach(l => {
      c.fillStyle = l.pr ? 'rgba(37,214,178,.10)' : 'rgba(255,255,255,.03)';
      rr(c, 80, ly, W - 160, rowH - 18, 22); c.fill();
      if (l.pr) { c.fillStyle = TEAL; rr(c, 80, ly, 8, rowH - 18, 4); c.fill(); }
      const mid = ly + (rowH - 18) / 2 + 13;
      c.textAlign = 'right'; c.fillStyle = l.pr ? TEAL : INK; c.font = `800 40px ${sans}`;
      const bestW = c.measureText(l.best).width;
      c.fillText(l.best, W - 116, mid);
      let nameMax = W - 160 - 70 - bestW - 40;
      if (l.pr) {
        c.font = `800 22px ${mono}`;
        const bw = c.measureText('PR').width + 26;
        c.fillStyle = TEAL; rr(c, W - 116 - bestW - 20 - bw, mid - 30, bw, 40, 10); c.fill();
        c.fillStyle = '#03221C'; c.textAlign = 'center'; c.fillText('PR', W - 116 - bestW - 20 - bw / 2, mid - 2);
        nameMax -= bw + 20;
      }
      c.textAlign = 'left'; c.fillStyle = INK;
      c.fillText(fit(c, l.name, nameMax, `600 38px ${sans}`), 116, mid);
      ly += rowH;
    });
    if (d.more) { c.fillStyle = SUB; c.font = `600 28px ${sans}`; c.fillText(`+ ${d.more} more exercise${d.more === 1 ? '' : 's'}`, 84, ly + 20); }

    /* footer */
    c.textAlign = 'center';
    c.strokeStyle = 'rgba(37,214,178,.25)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(80, H - 230); c.lineTo(W - 80, H - 230); c.stroke();
    c.fillStyle = INK; c.font = `700 40px ${sans}`; c.fillText('Coached by Kyle de Vroede', W / 2, H - 160);
    c.fillStyle = TEAL; c.font = `700 32px ${mono}`; c.fillText('CLASHLABFITNESS.COM', W / 2, H - 104);
    return cv;
  }

  function injectCss() {
    if (document.getElementById('clf-share-css')) return;
    const st = document.createElement('style');
    st.id = 'clf-share-css';
    st.textContent = `
      .clfsc-back{position:fixed;inset:0;z-index:9999;background:rgba(2,5,4,.86);display:flex;align-items:center;justify-content:center;padding:calc(18px + env(safe-area-inset-top)) 16px calc(18px + env(safe-area-inset-bottom));-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
      .clfsc{width:min(400px,100%);max-height:100%;display:flex;flex-direction:column;gap:12px;align-items:stretch}
      .clfsc img{display:block;width:auto;max-width:100%;max-height:calc(100vh - 210px);max-height:calc(100dvh - 210px);aspect-ratio:9/16;margin:0 auto;border-radius:18px;border:1px solid rgba(37,214,178,.35);box-shadow:0 18px 50px rgba(0,0,0,.6);-webkit-touch-callout:default}
      .clfsc-row{display:flex;gap:10px}
      .clfsc-btn{flex:1;min-height:46px;border-radius:12px;border:1px solid #25D6B2;background:#25D6B2;color:#03221C;font:700 14.5px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;text-decoration:none}
      .clfsc-btn.ghost{background:transparent;color:#25D6B2}
      .clfsc-hint{font:500 12px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#8DA39F;text-align:center}
    `;
    document.head.appendChild(st);
  }

  function close() {
    document.querySelector('.clfsc-back')?.remove();
  }

  async function open(data) {
    injectCss();
    close();
    const cv = await draw(data || {});
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const url = cv.toDataURL('image/png');
    const fname = `clf-${String(data?.day || 'workout').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-wk${data?.week || 1}.png`;
    const file = blob ? new File([blob], fname, { type: 'image/png' }) : null;
    const canShareFile = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    const plat = (window.Capacitor && typeof window.Capacitor.getPlatform === 'function') ? window.Capacitor.getPlatform() : 'web';
    const androidApp = plat === 'android';
    const hint = androidApp && !canShareFile ? 'Tip: take a screenshot of the card to save it.' : 'Tip: press and hold the image to save it to your photos.';
    const back = document.createElement('div');
    back.className = 'clfsc-back';
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-label', 'Share your session card');
    back.innerHTML = `<div class="clfsc">
      <img alt="Your Clash Lab session card" src="${url}">
      <div class="clfsc-row">
        ${canShareFile ? '<button type="button" class="clfsc-btn" data-sc="share">Share to Story</button>' : ''}
        ${androidApp ? '' : `<a class="clfsc-btn ${canShareFile ? 'ghost' : ''}" data-sc="save" href="${url}" download="${fname}">Save Image</a>`}
      </div>
      <button type="button" class="clfsc-btn ghost" data-sc="close">Close</button>
      <div class="clfsc-hint">${hint}</div>
    </div>`;
    back.addEventListener('click', async e => {
      const act = e.target.closest('[data-sc]')?.dataset.sc;
      if (e.target === back || act === 'close') { close(); return; }
      if (act === 'share') {
        try { await navigator.share({ files: [file], title: 'Clash Lab session', text: 'Logged in CLF Protocol. clashlabfitness.com' }); } catch (_) {}
      }
    });
    document.body.appendChild(back);
  }

  window.CLFShareCard = { open, close, _draw: draw };
})();
