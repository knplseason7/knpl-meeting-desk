/* KNPL Meeting Desk – floating admin controls.
   A small always-on-top window (Chrome / Edge "Picture-in-Picture" window) that stays above the slides or anything
   you are presenting, even in full screen. Record, view recordings, subtitles, my subtitles, break, presenter, mic
   and present – without going back to the console. Falls back to a small popup window in other browsers. */
const KCtl = (() => {
  let w = null, api = null, t = null, open = { recs: false, pres: false, cc: false }, q = '', armed = '', armT = null, lastHTML = '';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CSS = `
  *{box-sizing:border-box} html,body{margin:0;height:100%}
  body{font:13.5px/1.4 Inter,'Noto Sans Malayalam',system-ui,sans-serif;background:#0b1f3a;color:#e8eef8;display:flex;flex-direction:column;user-select:none}
  .ml{font-family:'Noto Sans Malayalam',Inter,sans-serif}
  header{display:flex;align-items:center;gap:8px;padding:9px 12px;background:linear-gradient(135deg,#0b1f3a,#13305a);border-bottom:2px solid #c9a227}
  header img{width:26px;height:26px;border-radius:50%;background:#fff}
  header b{font:800 13px Montserrat,Inter,sans-serif;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .clock{font:800 14px Montserrat,monospace;color:#e5c158}
  .rec{display:inline-flex;align-items:center;gap:5px;background:#b91c1c;color:#fff;border-radius:12px;padding:2px 9px;font:800 11px Inter;letter-spacing:.05em;animation:bl 1.4s infinite}
  .rec.brk{background:#a16207;animation:none}
  @keyframes bl{50%{opacity:.5}}
  main{flex:1;overflow:auto;padding:10px 10px 6px;display:flex;flex-direction:column;gap:8px}
  .status{background:#13305a;border-radius:12px;padding:8px 10px;font-size:12.5px;color:#c9d4e8}
  .status b{color:#fff}
  .cap{background:#000;border-radius:12px;padding:8px 10px;min-height:44px;font-size:14px;color:#fff}
  .cap i{font-style:normal;color:#e5c158;font-weight:700;margin-right:4px}
  .cap.off{background:#13305a;color:#8ea2c4;font-size:12px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:7px}
  button{font:inherit;cursor:pointer;border:0;border-radius:12px;padding:10px 8px;font-weight:700;background:#1d3a66;color:#fff;display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;text-align:center;line-height:1.15}
  button:hover{filter:brightness(1.15)} button:disabled{opacity:.45;cursor:default}
  button.red{background:#dc2626} button.on-red{background:#fff;color:#b91c1c}
  button.gold{background:#c9a227;color:#0b1f3a} button.on{background:#e5c158;color:#0b1f3a}
  button.ghost{background:transparent;border:1px solid #2a4a78;min-height:34px;padding:6px 10px;font-weight:600}
  button.sm{min-height:30px;padding:5px 10px;font-size:12px;border-radius:10px}
  .panel{background:#13305a;border-radius:12px;padding:9px 10px;display:flex;flex-direction:column;gap:7px}
  .panel h4{margin:0;font:800 12px Montserrat,Inter;color:#e5c158;letter-spacing:.04em;text-transform:uppercase}
  .chips{display:flex;flex-wrap:wrap;gap:5px}
  .chips button{min-height:30px;padding:5px 11px;border-radius:16px;font-size:12.5px;font-weight:600;background:#1d3a66}
  .chips button.sel{background:#e5c158;color:#0b1f3a}
  input{width:100%;border:1px solid #2a4a78;background:#0b1f3a;color:#fff;border-radius:10px;padding:8px 10px;font:13.5px Inter;outline:none}
  input:focus{border-color:#c9a227}
  .list{display:flex;flex-direction:column;gap:5px;max-height:220px;overflow:auto}
  .row{display:flex;align-items:center;gap:8px;background:#0b1f3a;border-radius:10px;padding:6px 8px}
  .row span{flex:1;min-width:0} .row small{display:block;color:#8ea2c4;font-size:11.5px}
  .row a{color:#e5c158;font-weight:700;text-decoration:none}
  .muted{color:#8ea2c4;font-size:12px}
  footer{display:flex;gap:6px;padding:7px 10px 10px}
  footer button{flex:1}
  .arm{background:#e5c158!important;color:#0b1f3a!important}`;
  const LANG = { off: 'Off', en: 'English', ml: 'മലയാളം', orig: 'As spoken' };
  const mmss = s => { s = Math.max(0, s | 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

  function html() {
    const s = api.state(), r = s.rec, cc = s.cc, sub = cc.show !== 'off';
    const recOn = r.state === 'rec', brk = s.scene === 'break';
    const recChip = recOn ? `<span class="rec">● REC</span>` : r.state === 'paused' ? `<span class="rec brk">❚❚ BREAK</span>` : '';
    const recLine = recOn ? `<b>● Recording</b> · Part ${r.part} · ${mmss(r.secs)} · ${r.sentMB} MB in Drive${r.busy ? ' · saving…' : ''}`
      : r.state === 'paused' ? `<b>☕ Break</b> – Part ${r.part} ${r.busy ? 'saving…' : 'saved'} · next part starts after the break`
      : s.uploading ? 'Saving the last recording part…' : 'Not recording';
    const caps = s.captions || [];
    const capBox = sub ? (caps.length ? `<div class="cap">${caps.map(c => `<div class="${c.ml ? 'ml' : ''}"><i>${esc(c.name)}</i>${esc(c.text)}</div>`).join('')}</div>` : `<div class="cap off">Subtitles on (${LANG[cc.show]}) – they appear here when someone with "My subtitles" speaks.</div>`) : '';
    const ppl = (s.people || []).filter(p => !q || (p.name + ' ' + (p.team || '')).toLowerCase().includes(q.toLowerCase()));
    return `<header><img src="${esc(s.logo)}" alt=""><b>${esc(s.title)}</b>${recChip}<span class="clock">${esc(s.clock)}</span></header>
    <main>
      <div class="status">${recLine}<br>Subtitles: <b>${LANG[cc.show]}</b> · My subtitles: <b>${cc.share && cc.supported ? 'ON (' + (cc.speak === 'en-IN' ? 'English' : 'മലയാളം') + ')' : 'off'}</b>${s.presenter ? ` · 🎤 <b>${esc(s.presenter)}</b>` : ''}</div>
      ${capBox}
      <div class="grid">
        <button class="${recOn || r.state === 'paused' ? 'on-red' : 'red'}" data-k="rec" ${s.inCall ? '' : 'disabled'}>${recOn || r.state === 'paused' ? '⏹ Stop recording' : '⏺ Record'}</button>
        <button class="${brk ? 'on' : 'gold'}" data-k="break">${brk ? '▶ End break' : '☕ Meeting break'}</button>
        <button class="${s.sharing ? 'on' : ''}" data-k="share" ${s.inCall ? '' : 'disabled'}>${s.sharing ? '⏹ Stop presenting' : '🖥 Present screen'}</button>
        <button class="${s.mic ? 'on' : ''}" data-k="mic" ${s.inCall ? '' : 'disabled'}>${s.mic ? '🎙 Mic on' : '🔇 Mic off'}</button>
        <button class="${sub ? 'on' : ''}" data-k="cc">CC Subtitles${sub ? ' · ' + LANG[cc.show] : ''}</button>
        <button class="${cc.share && cc.supported ? 'on' : ''}" data-k="mycc" ${cc.supported ? '' : 'disabled title="Use Chrome or Edge"'}>🗣 My subtitles ${cc.share && cc.supported ? 'ON' : 'off'}</button>
        <button data-k="recs">📼 Recordings${(r.saved || []).length ? ' (' + r.saved.length + ')' : ''}</button>
        <button data-k="pres">🎤 Switch presenter</button>
      </div>
      ${open.cc ? `<div class="panel"><h4>Show subtitles in</h4><div class="chips">${['off', 'en', 'ml', 'orig'].map(k => `<button class="${cc.show === k ? 'sel' : ''}" data-cc="show:${k}">${LANG[k]}</button>`).join('')}</div>
        ${cc.supported ? `<h4>I speak in</h4><div class="chips"><button class="${cc.speak !== 'en-IN' ? 'sel' : ''}" data-cc="speak:ml-IN">മലയാളം</button><button class="${cc.speak === 'en-IN' ? 'sel' : ''}" data-cc="speak:en-IN">English</button></div>` : ''}</div>` : ''}
      ${open.recs ? `<div class="panel"><h4>Recordings of this meeting</h4><div class="list">${(s.recordings || []).length ? s.recordings.map(x => `<div class="row"><span>▶ Part ${esc(x.part)}<small>${esc(x.sizeMB)} MB${x.minutes ? ' · ' + esc(x.minutes) + ' min' : ''}</small></span><a href="${esc(x.link)}" target="_blank" rel="noopener">Open ↗</a></div>`).join('') : '<span class="muted">No saved parts yet. Parts appear here after a ☕ Break or Stop.</span>'}</div>
        <div class="muted">All parts are in Drive → KNPL Meeting Desk Files → Recordings → ${esc(s.title)}</div></div>` : ''}
      ${open.pres ? `<div class="panel"><h4>Switch presenter</h4><input id="pq" placeholder="Search name or team…" value="${esc(q)}">
        <div class="list">${ppl.length ? ppl.slice(0, 40).map(p => `<div class="row"><span>${esc(p.name)}<small>${esc(p.team || p.role || '')}</small></span>${s.presenterId === p.contactId ? '<small>🎤 Presenter</small>' : `<button class="sm ${armed === p.contactId ? 'arm' : 'ghost'}" data-p="${esc(p.contactId)}">${armed === p.contactId ? 'Tap to confirm' : 'Make presenter'}</button>`}</div>`).join('') : '<span class="muted">No one found. People appear here once they have joined.</span>'}</div>
        ${s.presenter ? '<button class="ghost sm" data-k="presoff">Remove presenter</button>' : ''}</div>` : ''}
    </main>
    <footer><button class="ghost" data-k="desk">↩ Back to Desk</button><button class="ghost" data-k="hide">✕ Close</button></footer>`;
  }
  function draw(force) {
    if (!w || w.closed) { stop(); return; }
    const d = w.document, h = html();
    if (!force && h === lastHTML) return;
    const pq = d.getElementById('pq'), focus = pq && d.activeElement === pq, caret = pq ? pq.selectionStart : 0, scroll = d.querySelector('main') ? d.querySelector('main').scrollTop : 0;
    d.body.innerHTML = h; lastHTML = h;
    const m = d.querySelector('main'); if (m) m.scrollTop = scroll;
    const np = d.getElementById('pq'); if (np) { np.oninput = () => { q = np.value; draw(true); }; if (focus) { np.focus(); np.setSelectionRange(caret, caret); } }
  }
  async function click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const k = b.dataset.k;
    if (k === 'rec') await api.recToggle();
    if (k === 'break') api.breakToggle();
    if (k === 'share') api.shareToggle();
    if (k === 'mic') api.micToggle();
    if (k === 'cc') { open.cc = !open.cc; if (api.state().cc.show === 'off') api.ccSet('show', 'en'); }
    if (k === 'mycc') { const c = api.state().cc; api.ccSet('share', !(c.share && c.supported)); }
    if (k === 'recs') { open.recs = !open.recs; if (open.recs) api.loadRecordings(); }
    if (k === 'pres') { open.pres = !open.pres; armed = ''; }
    if (k === 'presoff') api.setPresenter(null);
    if (k === 'desk') api.focusDesk();
    if (k === 'hide') { close(); return; }
    if (b.dataset.cc) { const [a, v] = b.dataset.cc.split(':'); api.ccSet(a, v); }
    if (b.dataset.p) {
      if (armed === b.dataset.p) { const p = (api.state().people || []).find(x => x.contactId === b.dataset.p); armed = ''; if (p) api.setPresenter(p); }
      else { armed = b.dataset.p; clearTimeout(armT); armT = setTimeout(() => { armed = ''; draw(true); }, 5000); }
    }
    draw(true);
  }
  async function show(a) {
    api = a || api;
    if (w && !w.closed) { try { w.focus(); } catch (e) {} draw(true); return true; }
    try {
      if (window.documentPictureInPicture) w = await documentPictureInPicture.requestWindow({ width: 380, height: 620 });
      else w = window.open('', 'knpl-controls', 'popup,width=390,height=660');
    } catch (e) { w = window.open('', 'knpl-controls', 'popup,width=390,height=660'); }
    if (!w) return false;
    const d = w.document; d.title = 'KNPL controls';
    const st = d.createElement('style'); st.textContent = CSS; d.head.appendChild(st);
    const fl = d.createElement('link'); fl.rel = 'stylesheet'; fl.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Montserrat:wght@700;800&family=Noto+Sans+Malayalam:wght@400;600&display=swap'; d.head.appendChild(fl);
    d.addEventListener('click', click);
    w.addEventListener('pagehide', stop);
    lastHTML = ''; draw(true); clearInterval(t); t = setInterval(() => draw(false), 700);
    return true;
  }
  function stop() { clearInterval(t); t = null; w = null; lastHTML = ''; }
  function close() { try { w && w.close(); } catch (e) {} stop(); }
  return { show, close, get isOpen() { return !!(w && !w.closed); }, supported: !!window.documentPictureInPicture };
})();
