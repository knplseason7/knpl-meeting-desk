/* KNPL Meeting Desk – meeting recorder (admin only).
   Every part opens with an 8-second KNPL intro card (session, part, date, presenter, agenda, attendees) and then
   fades into the meeting. Video is drawn on a 1280×720 canvas at 10 fps and encoded at a low bit rate (VP9 ~250 kbps);
   "Voices only" keeps a still title card on screen, which costs almost nothing. Audio = every voice in the call (Opus).
   Pieces go to Drive every few seconds while recording. pause() ends the current part (Break); resume() starts the next. */
const KRec = (() => {
  const CH = 4 * 1024 * 1024, W = 1280, H = 720, INTRO = 8000, FPS = 10;
  let o = null, display = null, vid = null, cv = null, cx = null, cvStream = null, actx = null, dest = null, srcs = {}, mixT = null;
  let rec = null, part = 0, state = 'off', up = null, ticker = null, introAt = 0, introData = null, logo = null;
  const saved = [];
  const emit = () => o && o.onState && o.onState(info());
  function info() { return { state, part, mode: o ? o.mode : '', secs: up ? Math.round((Date.now() - up.t0) / 1000) : 0, sentMB: up ? +(up.off / 1048576).toFixed(1) : 0, busy: !!(up && !up.done && (up.pending.size || up.sending)), saved: saved.slice() }; }

  /* ---------- audio: mix every voice in the call ---------- */
  function mix() {
    const live = {}; (o.tracks() || []).forEach(t => { live[t.id] = t; });
    Object.keys(srcs).forEach(id => { if (!live[id] || live[id].readyState === 'ended') { try { srcs[id].disconnect(); } catch (e) {} delete srcs[id]; } });
    Object.values(live).forEach(t => { if (!srcs[t.id] && t.readyState !== 'ended') { try { const s = actx.createMediaStreamSource(new MediaStream([t])); s.connect(dest); srcs[t.id] = s; } catch (e) {} } });
  }
  const pick = list => list.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';

  /* ---------- drawing ---------- */
  const NAVY = '#0b1f3a', NAVY2 = '#13305a', GOLD = '#c9a227', GOLD2 = '#e5c158';
  function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
  function fit(text, max, font) { cx.font = font; if (cx.measureText(text).width <= max) return text; let t = text; while (t.length > 1 && cx.measureText(t + '\u2026').width > max) t = t.slice(0, -1); return t + '\u2026'; }
  function bg() {
    const g = cx.createLinearGradient(0, 0, W, H); g.addColorStop(0, NAVY); g.addColorStop(.65, NAVY2); g.addColorStop(1, '#1d4277');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.save(); cx.strokeStyle = 'rgba(201,162,39,.16)'; cx.lineWidth = 46; cx.beginPath(); cx.arc(W - 40, -30, 230, 0, Math.PI * 2); cx.stroke();
    cx.strokeStyle = 'rgba(255,255,255,.06)'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(W - 160, H - 40, 330, 210, 0, 0, Math.PI * 2); cx.stroke();
    cx.setLineDash([8, 10]); cx.beginPath(); cx.ellipse(W - 160, H - 40, 170, 110, 0, 0, Math.PI * 2); cx.stroke(); cx.restore();
    cx.fillStyle = GOLD; cx.fillRect(0, H - 8, W, 8);
  }
  function brand(y) {
    if (logo && logo.complete && logo.naturalWidth) { cx.save(); cx.beginPath(); cx.arc(92, y, 38, 0, Math.PI * 2); cx.fillStyle = '#fff'; cx.fill(); cx.clip(); cx.drawImage(logo, 54, y - 38, 76, 76); cx.restore(); cx.strokeStyle = GOLD; cx.lineWidth = 3; cx.beginPath(); cx.arc(92, y, 39, 0, Math.PI * 2); cx.stroke(); }
    cx.fillStyle = GOLD2; cx.font = '700 17px Montserrat, Inter, sans-serif'; cx.fillText((introData.series || 'KNPL MEETINGS').toUpperCase(), 148, y - 6);
    cx.fillStyle = '#c9d4e8'; cx.font = '500 16px Inter, sans-serif'; cx.fillText('Kerala Namboodiris Premier League', 148, y + 18);
  }
  function drawIntro(alpha) {
    const d = introData; cx.save(); cx.globalAlpha = alpha; bg(); brand(78);
    // part pill
    const pt = `PART ${part}`; cx.font = '800 18px Montserrat, sans-serif'; const pw = cx.measureText(pt).width + 36;
    rr(W - 60 - pw, 56, pw, 42, 21); cx.fillStyle = GOLD; cx.fill(); cx.fillStyle = NAVY; cx.fillText(pt, W - 60 - pw + 18, 84);
    // title
    cx.fillStyle = '#fff'; cx.font = '800 50px Montserrat, Inter, sans-serif'; cx.fillText(fit(d.title || 'KNPL Meeting', W - 120, cx.font), 60, 200);
    if (d.subtitle) { cx.fillStyle = GOLD2; cx.font = '600 22px Inter, sans-serif'; cx.fillText(fit(d.subtitle, W - 120, cx.font), 60, 240); }
    // facts row
    const facts = [['DATE', d.date], ['TIME', d.time], ['PRESENTER', d.presenter], ['HOST', d.host]].filter(f => f[1]);
    let x = 60;
    facts.forEach(([k, t]) => { cx.font = '700 12px Montserrat, sans-serif'; const kw = cx.measureText(k).width; cx.font = '600 18px Inter, sans-serif'; const w = kw + cx.measureText(t).width + 44; if (x + w > W - 60) return;
      rr(x, 268, w, 40, 20); cx.fillStyle = 'rgba(255,255,255,.09)'; cx.fill(); cx.font = '700 12px Montserrat, sans-serif'; cx.fillStyle = GOLD2; cx.fillText(k, x + 16, 293); cx.font = '600 18px Inter, sans-serif'; cx.fillStyle = '#eef2f8'; cx.fillText(t, x + 28 + kw, 294); x += w + 10; });
    // agenda (left) and attendees (right)
    const top = 340, colL = 60, colR = 520;
    cx.fillStyle = GOLD2; cx.font = '700 15px Montserrat, sans-serif'; cx.fillText('AGENDA', colL, top); cx.fillText(`ATTENDEES \u00b7 ${d.people.length}`, colR, top);
    cx.font = '500 18px Inter, sans-serif'; (d.agenda || []).slice(0, 7).forEach((a, i) => { cx.fillStyle = GOLD; cx.fillText(String(i + 1).padStart(2, '0'), colL, top + 36 + i * 34); cx.fillStyle = '#fff'; cx.fillText(fit(a, 380, cx.font), colL + 36, top + 36 + i * 34); });
    if (!(d.agenda || []).length) { cx.fillStyle = '#9fb0cc'; cx.fillText('\u2014', colL, top + 36); }
    // attendees grouped by team, as compact lines
    const teams = {}; d.people.forEach(p => { const k = p.team || 'KNPL'; (teams[k] = teams[k] || []).push(p.name.trim()); });
    let yy = top + 34, shown = 0; const maxY = H - 70, tn = Object.keys(teams).sort();
    tn.some(t => {
      if (yy > maxY) { const rest = d.people.length - shown; cx.font = '600 15px Inter, sans-serif'; cx.fillStyle = GOLD2; cx.fillText(`+ ${rest} more`, colR, yy); return true; }
      shown += teams[t].length;
      cx.font = '700 15px Inter, sans-serif'; cx.fillStyle = GOLD2; const tl = t + ': '; cx.fillText(tl, colR, yy);
      const tw = cx.measureText(tl).width; cx.font = '500 15px Inter, sans-serif'; cx.fillStyle = '#dbe3f0';
      let line = '', lx = colR + tw; const words = teams[t].map((n, i) => n + (i < teams[t].length - 1 ? ', ' : ''));
      words.forEach(wd => { if (cx.measureText(line + wd).width > W - 60 - lx) { cx.fillText(line, lx, yy); yy += 22; lx = colR + 14; line = ''; } line += wd; });
      cx.fillText(line, lx, yy); yy += 28; return false;
    });
    if (!d.people.length) { cx.font = '500 16px Inter, sans-serif'; cx.fillStyle = '#9fb0cc'; cx.fillText('Joining\u2026', colR, top + 34); }
    cx.font = '500 14px Inter, sans-serif'; cx.fillStyle = '#9fb0cc'; cx.fillText('Recorded on the KNPL Meeting Desk  \u00b7  For KNPL members', 60, H - 30);
    cx.restore();
  }
  function drawAudioCard() {
    const d = introData; bg(); brand(78);
    cx.fillStyle = '#fff'; cx.font = '800 46px Montserrat, Inter, sans-serif'; cx.fillText(fit(d.title || 'KNPL Meeting', W - 120, cx.font), 60, 300);
    cx.fillStyle = GOLD2; cx.font = '600 22px Inter, sans-serif'; cx.fillText(`Part ${part} \u00b7 ${d.date || ''}${d.presenter ? ' \u00b7 Presenter: ' + d.presenter : ''}`, 60, 345);
    cx.fillStyle = '#c9d4e8'; cx.font = '500 20px Inter, sans-serif'; cx.fillText('Audio recording', 60, 400);
  }
  function drawIdle() {
    const d = introData || {}, i = (o.idle && o.idle()) || {}; bg(); brand(78);
    cx.fillStyle = '#fff'; cx.font = '800 44px Montserrat, Inter, sans-serif'; cx.fillText(fit(d.title || 'KNPL Meeting', W - 120, cx.font), 60, 300);
    if (i.line1) { cx.fillStyle = GOLD2; cx.font = '700 26px Inter, sans-serif'; cx.fillText(fit(i.line1, W - 120, cx.font), 60, 360); }
    if (i.line2) { cx.fillStyle = '#c9d4e8'; cx.font = '500 22px Inter, sans-serif'; cx.fillText(fit(i.line2, W - 120, cx.font), 60, 404); }
    cx.save(); cx.globalAlpha = .82; rr(16, 16, 210, 30, 15); cx.fillStyle = NAVY; cx.fill(); cx.fillStyle = GOLD2; cx.font = '700 14px Montserrat, sans-serif'; cx.fillText(`KNPL \u00b7 Part ${part}`, 32, 37); cx.restore();
  }
  function drawLive() {
    if (o.source) { const s = o.source(), t = s && s.track;
      if (t && t.readyState === 'live') { if (vid._tid !== t.id) { vid.srcObject = new MediaStream([t]); vid._tid = t.id; vid.play().catch(() => {}); } }
      else { if (vid && vid._tid) { vid.srcObject = null; vid._tid = ''; } drawIdle(); return; } }
    cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
    if (vid && vid.videoWidth) { const s = Math.min(W / vid.videoWidth, H / vid.videoHeight), w = vid.videoWidth * s, h = vid.videoHeight * s; cx.drawImage(vid, (W - w) / 2, (H - h) / 2, w, h); }
    // small corner tag so shared clips stay identifiable
    cx.save(); cx.globalAlpha = .82; rr(16, 16, 210, 30, 15); cx.fillStyle = NAVY; cx.fill(); cx.fillStyle = GOLD2; cx.font = '700 14px Montserrat, sans-serif'; cx.fillText(`KNPL \u00b7 Part ${part}`, 32, 37); cx.restore();
  }
  let audioDrawn = 0;
  function tick() {
    if (!cx) return; const t = Date.now() - introAt;
    if (o.mode === 'audio') { if (t < 1200 || Date.now() - audioDrawn > 4000) { if (t < INTRO) drawIntro(1); else drawAudioCard(); audioDrawn = Date.now(); } if (t >= INTRO && t < INTRO + 700) drawAudioCard(); return; }
    if (t < INTRO - 600) drawIntro(Math.min(1, t / 500));
    else if (t < INTRO) { drawLive(); drawIntro(Math.max(0, (INTRO - t) / 600)); } // cross-fade into the meeting
    else drawLive();
  }
  function startTicker() {
    // a worker clock keeps drawing even when the admin is looking at another window
    const src = `setInterval(()=>postMessage(0),${Math.round(1000 / FPS)})`;
    ticker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); ticker.onmessage = tick;
  }

  /* ---------- start / parts ---------- */
  async function start(opts) {
    if (state !== 'off') return;
    o = opts; part = 0; saved.length = 0;
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('Recording needs Chrome or Edge on a laptop.');
    if (o.mode === 'video' && o.source) { vid = document.createElement('video'); vid.muted = true; vid.playsInline = true; }
    else if (o.mode === 'video') {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) throw new Error('Screen recording needs Chrome or Edge on a laptop. Choose “Voices only” instead.');
      display = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 10, max: 12 }, width: { max: 1920 }, height: { max: 1080 } }, audio: false, selfBrowserSurface: 'include', surfaceSwitching: 'include' });
      display.getVideoTracks()[0].addEventListener('ended', () => { if (state !== 'off') { stop(); o.onEndedByBrowser && o.onEndedByBrowser(); } });
      vid = document.createElement('video'); vid.muted = true; vid.playsInline = true; vid.srcObject = display; try { await vid.play(); } catch (e) {}
    }
    logo = new Image(); logo.src = 'img/knpl-logo-512.png';
    cv = document.createElement('canvas'); cv.width = W; cv.height = H; cx = cv.getContext('2d'); cvStream = cv.captureStream(FPS);
    actx = new (window.AudioContext || window.webkitAudioContext)(); dest = actx.createMediaStreamDestination(); try { await actx.resume(); } catch (e) {}
    const g = actx.createGain(); g.gain.value = 0; const osc = actx.createOscillator(); osc.connect(g); g.connect(dest); osc.start(); // keeps the audio clock running in silence
    mix(); mixT = setInterval(mix, 1500);
    try { await document.fonts.load('800 50px Montserrat'); } catch (e) {}
    startTicker();
    await next();
  }
  async function next() {
    part++; introData = Object.assign({ people: [], agenda: [] }, (o.intro && o.intro()) || {}); introAt = Date.now(); audioDrawn = 0; tick();
    const stream = new MediaStream([...cvStream.getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const mime = pick(['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm']); // VP8 is much lighter on the laptop that is also sharing the screen
    const s = await o.api('recStart', { meetingId: o.meetingId, title: o.title, part, mime: 'video/webm' });
    up = { id: s.upId, name: s.name, off: 0, pending: new Blob([]), sending: false, final: false, t0: Date.now(), done: null, all: [] };
    const u = up;
    rec = new MediaRecorder(stream, { mimeType: mime || undefined, audioBitsPerSecond: o.mode === 'audio' ? 32000 : 40000, videoBitsPerSecond: o.mode === 'audio' ? 60000 : 300000 });
    rec.ondataavailable = e => { if (e.data && e.data.size) { u.pending = new Blob([u.pending, e.data]); u.all.push(e.data); pump(u); } };
    rec.onstop = () => { u.final = true; pump(u); };
    rec.start(4000); state = 'rec'; emit();
  }
  async function pump(u) {
    if (u.sending) return;
    while (u.pending.size >= CH || (u.final && !u.done)) {
      const last = u.final && u.pending.size <= CH;
      const piece = last ? u.pending : u.pending.slice(0, CH);
      u.sending = true; emit();
      let ok = false, err = null;
      for (let a = 0; a < 4 && !ok; a++) {
        try {
          const r = await o.api('recChunk', { upId: u.id, off: u.off, b64: await toB64(piece), final: last });
          if (r.done) { u.done = r; ok = true; u.off += piece.size; }
          else { const took = r.off - u.off; u.off = r.off; u.pending = u.pending.slice(took); ok = true; }
        } catch (e) { err = e; await new Promise(z => setTimeout(z, 1500 * (a + 1))); }
      }
      u.sending = false;
      if (!ok) { u.failed = true; o.onError && o.onError(err, () => download(u)); emit(); return; }
      if (u.done) { u.all = []; saved.push({ part: saved.length + 1, name: u.done.name, link: u.done.link, sizeMB: u.done.sizeMB }); o.onSaved && o.onSaved(u.done); emit(); return; }
      emit();
    }
  }
  const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
  function download(u) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(u.all, { type: 'video/webm' })); a.download = u.name || 'KNPL recording.webm'; a.click(); }

  /* Break: save this part now; the same capture continues as the next part on resume() */
  function pause() { if (state !== 'rec') return; state = 'paused'; try { rec.stop(); } catch (e) {} emit(); }
  async function resume() { if (state !== 'paused') return; await next(); }
  function stop() {
    if (state === 'off') return;
    const was = state; state = 'off';
    if (was === 'rec') try { rec.stop(); } catch (e) {}
    clearInterval(mixT); Object.values(srcs).forEach(s => { try { s.disconnect(); } catch (e) {} }); srcs = {};
    if (display) display.getTracks().forEach(t => t.stop()); display = null;
    const tk = ticker, ac = actx; setTimeout(() => { try { tk && tk.terminate(); } catch (e) {} try { ac && ac.close(); } catch (e) {} }, 6000);
    emit();
  }
  return { start, pause, resume, stop, info, get state() { return state; }, get uploading() { return !!(up && !up.done && !up.failed && (up.final || up.pending.size)); }, _draw: (d, p, m) => { /* preview helper for tests */ o = o || { mode: m || 'video' }; introData = Object.assign({ people: [], agenda: [] }, d); part = p || 1; cv = cv || Object.assign(document.createElement('canvas'), { width: W, height: H }); cx = cv.getContext('2d'); logo = logo || Object.assign(new Image(), { src: 'img/knpl-logo-512.png' }); return new Promise(r => setTimeout(() => { drawIntro(1); r(cv.toDataURL('image/png')); }, 400)); } };
})();
