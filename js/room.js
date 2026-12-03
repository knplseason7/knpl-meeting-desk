/* KNPL Meeting room – the call (Daily) runs behind this page; every view and control is KNPL's own.
   Used by the members' page (join.html) and the admin console (index.html). */
window.KRoom = (() => {
  const I = {
    mic: 'M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
    micOff: 'M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.54-.9L19.73 21 21 19.73 4.27 3z',
    cam: 'M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z',
    camOff: 'M21 6.5l-4 4V7c0-.55-.45-1-1-1H9.82L21 17.18V6.5zM3.27 2L2 3.27 4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.54-.18L19.73 21 21 19.73 3.27 2z',
    hand: 'M23 5.5V20c0 2.2-1.8 4-4 4h-7.3c-1.08 0-2.1-.43-2.85-1.19L1 14.83s1.26-1.23 1.3-1.25c.22-.19.49-.29.79-.29.22 0 .42.06.6.16.04.01 4.31 2.46 4.31 2.46V4c0-.83.67-1.5 1.5-1.5S11 3.17 11 4v7h1V1.5c0-.83.67-1.5 1.5-1.5S15 .67 15 1.5V11h1V2.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5V11h1V5.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5z',
    present: 'M21 3H3c-1.11 0-2 .89-2 2v14c0 1.11.89 2 2 2h18c1.11 0 2-.89 2-2V5c0-1.11-.89-2-2-2zm0 16.02H3V4.98h18v14.04zM10 12H8l4-4 4 4h-2v4h-4v-4z',
    chat: 'M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z',
    people: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
    end: 'M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z',
    cc: 'M19 4H5c-1.11 0-2 .9-2 2v12c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1c0 .55-.45 1-1 1H7c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1zm7 0h-1.5v-.5h-2v3h2V13H18v1c0 .55-.45 1-1 1h-3c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1z',
    muteAll: 'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z'
  };
  const svg = (k, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const first = n => String(n || '').replace(/\s*\((Admin|Presenter)\)$/, '').trim().split(/\s+/)[0] || '';
  const initials = n => String(n || '?').replace(/\s*\((Admin|Presenter)\)$/, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
  const lab = (l, sh) => `<span class="lg">${l}</span><span class="sh">${sh || l}</span>`;
  const canShare = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !/Android|iPhone|iPad/i.test(navigator.userAgent);

  let spoke = {}, subs = {}, rafT = 0, layer = -1, myQs = 0, locked = false, allowed = false;
  let call = null, el = null, opt = {}, tiles = {}, audios = {}, speaker = '', chat = [], unread = 0, side = '', hands = {}, leaving = false, selfMuting = 0, wasAudio = false, bannerT = null;
  const q = s => el.querySelector(s);
  const ctl = () => !!(opt.admin || opt.presenter); // the presenter gets the admin's meeting controls, except Remove and End call

  function mount(container, o) {
    el = container; opt = o || {};
    el.innerHTML = `<div class="kr ${ctl() ? 'kr-admin' : ''}">
      <div class="kr-top"><span class="kr-live">● LIVE</span><b class="kr-title">${esc(opt.title || 'KNPL Meeting')}</b><span class="grow"></span><span class="kr-count" title="People in the call">${svg('people')} <b>0</b></span></div>
      <div class="kr-banner hidden"></div>
      <div class="kr-main">
        <div class="kr-stage"><div class="kr-spot hidden"><video autoplay playsinline muted></video><span class="kr-spot-n"></span></div><div class="kr-grid"></div><div class="kr-cc hidden" aria-live="polite"></div><div class="kr-recb hidden" title="This meeting is being recorded">● REC</div><div class="kr-empty">Connecting to the meeting… · ബന്ധിപ്പിക്കുന്നു…</div></div>
        <aside class="kr-side hidden">
          <div class="kr-side-h"><b class="kr-side-t"></b><button class="kr-x" data-a="close" title="Close">✕</button></div>
          <div class="kr-people"></div>
          <div class="kr-chat"><div class="kr-msgs"><p class="kr-note">Messages can be seen by everyone in the call. · എല്ലാവർക്കും കാണാം.</p></div><form class="kr-send"><input maxlength="500" placeholder="Send a message to everyone"><button title="Send">➤</button></form></div>
        </aside>
      </div>
      ${opt.ask ? `<form class="kr-ask"><span class="kr-ask-i">❓</span><input maxlength="500" enterkeyhint="send" placeholder="Type your question… · ചോദ്യം ടൈപ്പ് ചെയ്യുക"><button title="Send question">Send</button></form>` : ''}
      <div class="kr-bar">
        <button class="kr-b" data-a="mic" title="Turn on microphone">${svg('micOff')}<span>${lab('Mic')}</span></button>
        <button class="kr-b" data-a="cam" title="Turn on camera">${svg('camOff')}<span>${lab('Camera')}</span></button>
        <button class="kr-b" data-a="hand" title="Raise hand">${svg('hand')}<span>${lab('Raise hand', 'Hand')}</span></button>
        <button class="kr-b" data-a="cc" title="Subtitles">${svg('cc')}<span>${lab('Subtitles', 'CC')}</span></button>
        ${canShare ? `<button class="kr-b" data-a="share" title="Present now">${svg('present')}<span>${lab('Present now', 'Present')}</span></button>` : ''}
        <button class="kr-b" data-a="chat" title="Chat with everyone">${svg('chat')}<span>${lab('Chat')}</span><b class="kr-dot hidden"></b></button>
        <button class="kr-b" data-a="people" title="People">${svg('people')}<span>${lab('People')}</span><b class="kr-dot hidden"></b></button>
        ${ctl() ? `<button class="kr-b" data-a="muteall" title="Mute for everyone">${svg('muteAll')}<span>${lab('Mute all')}</span></button>` : ''}
        <button class="kr-b kr-leave" data-a="leave" title="Leave call">${svg('end')}<span>${lab('Leave')}</span></button>
        ${opt.admin ? `<button class="kr-b kr-endall" data-a="endask" title="End call for everyone">${svg('end')}<span>${lab('End for all', 'End all')}</span></button>` : ''}
      </div>
      <div class="kr-pop hidden"></div>
      <div class="kr-audio" aria-hidden="true"></div>
    </div>`;
    q('.kr-bar').onclick = e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); };
    q('.kr-x').onclick = () => openSide('');
    if (opt.ask) q('.kr-ask').onsubmit = async e => {
      e.preventDefault(); const i = q('.kr-ask input'), b = q('.kr-ask button'), t = i.value.trim(); if (t.length < 3) { i.focus(); return; }
      b.disabled = true; b.textContent = '…';
      try { await opt.ask(t); i.value = ''; myQs++; i.placeholder = `✅ Sent (${myQs}) · ask another…`; toast('✅ Question sent – the presenter will answer after the presentation. · ചോദ്യം അയച്ചു'); }
      catch (err) { toast(err.message); }
      b.disabled = false; b.textContent = 'Send';
    };
    q('.kr-send').onsubmit = e => { e.preventDefault(); const i = q('.kr-send input'); const t = i.value.trim(); if (!t || !call) return; i.value = ''; const m = { t: 'chat', text: t, name: myName(), at: Date.now() }; call.sendAppMessage(m, '*'); addChat(m, true); };
    q('.kr-people').onclick = e => { const b = e.target.closest('[data-p]'); if (b) personAct(b.dataset.p, b.dataset.sid, b.dataset.uid); };
    q('.kr-grid').onclick = e => { const b = e.target.closest('[data-p]'); if (b) personAct(b.dataset.p, b.dataset.sid, b.dataset.uid); };
    new ResizeObserver(() => { if (call) render(); }).observe(q('.kr-stage'));
    q('.kr-pop').onclick = e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); else if (e.target === q('.kr-pop')) q('.kr-pop').classList.add('hidden'); };
  }

  /* ---------- join / leave ---------- */
  async function join(pass) {
    // the call engine loads in the background (so the page opens fast); wait for it here if needed
    for (let i = 0; !window.Daily && i < 100; i++) await new Promise(r => setTimeout(r, 150));
    if (!window.Daily) throw new Error('The meeting room could not load. Check the internet and reload the page.');
    if (call) return;
    leaving = false; tiles = {}; audios = {}; hands = {}; chat = []; unread = 0;
    spoke = {}; subs = {}; layer = -1;
    // big meetings: we choose which cameras to receive (only the tiles on screen) – audio and presentations always
    call = window.Daily.createCallObject({ subscribeToTracksAutomatically: false });
    ['joined-meeting', 'participant-joined', 'participant-updated', 'participant-left', 'track-started', 'track-stopped'].forEach(ev => call.on(ev, render));
    call.on('active-speaker-change', e => { speaker = (e && e.activeSpeaker && e.activeSpeaker.peerId) || ''; if (speaker) spoke[speaker] = Date.now(); render(); });
    call.on('app-message', onMsg);
    call.on('camera-error', () => banner('🎤 Please allow the <b>microphone and camera</b> for this page (🔒 in the address bar), then try again.<br><span class="ml">ബ്രൗസറിൽ മൈക്കും ക്യാമറയും അനുവദിക്കുക (അഡ്രസ് ബാറിലെ 🔒).</span>', 'stop', 12000));
    call.on('left-meeting', () => ended(leaving ? 'left' : 'removed'));
    call.on('error', e => { const msg = (e && (e.errorMsg || (e.error && e.error.msg))) || ''; ended(/eject/i.test(msg) ? 'removed' : 'error', msg); });
    await call.join({ url: pass.url, token: pass.token, startVideoOff: true, startAudioOff: true });
    try { if (call.updateSendSettings) call.updateSendSettings({ video: 'bandwidth-optimized' }); } catch (e) {}
    wasAudio = false; render(); wake(true);
    banner('🎤 You are in the meeting. Your mic is <b>off</b> – tap <b>Mic</b> when you want to speak.<br><span class="ml">നിങ്ങൾ മീറ്റിംഗിലാണ്. മൈക്ക് ഓഫാണ് – സംസാരിക്കാൻ Mic അമർത്തുക.</span>', 'go', 7000);
  }
  async function leave() { if (!call) return; leaving = true; try { await call.leave(); } catch (e) {} cleanup(); }
  /* phones: keep the screen awake during the call (a locked screen pauses the browser and drops the call) */
  let wlock = null;
  async function wake(on) {
    try { if (on && call && 'wakeLock' in navigator && document.visibilityState === 'visible' && !wlock) { wlock = await navigator.wakeLock.request('screen'); wlock.addEventListener('release', () => { wlock = null; }); }
      if (!on && wlock) { const w = wlock; wlock = null; await w.release(); } } catch (e) {}
  }
  /* back in the page after a phone call / switching apps: restart the sound, keep the screen awake, check the mic */
  function resume() {
    if (!call) return; wake(true);
    Object.values(audios).forEach(a => { try { const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} });
    try {
      const me = call.participants().local, t = me && me.tracks && me.tracks.audio;
      if (me && me.audio && t && /interrupted|off|blocked/.test(t.state)) { selfMuting = Date.now(); call.setLocalAudio(false); banner('📞 <b>Your mic was switched off after the phone call.</b> Tap <b>Mic</b> when you want to speak.<br><span class="ml">ഫോൺ കോളിന് ശേഷം മൈക്ക് ഓഫാക്കി. സംസാരിക്കാൻ Mic അമർത്തുക.</span>', '', 7000); }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resume(); });
  window.addEventListener('focus', resume);
  function cleanup() { wake(false); ccStop(); capt = {}; if (!call) return; try { call.destroy(); } catch (e) {} call = null; Object.values(audios).forEach(a => a.remove()); audios = {}; tiles = {}; if (el) { q('.kr-grid').innerHTML = ''; q('.kr-spot').classList.add('hidden'); } }
  function ended(why, msg) { const was = !!call; cleanup(); if (was && opt.onLeft) opt.onLeft(why, msg); }

  /* ---------- controls (same words as Google Meet) ---------- */
  function act(a) {
    if (!call && a !== 'close') return;
    const me = call && call.participants().local; if (call && !me) return;
    if (a === 'mic') { const on = !me.audio;
      if (on && locked && !allowed && !ctl()) { banner('🔒 <b>Mics are off during the presentation.</b> Please type your question in the box below – the presenter will answer it. ✋ Raise hand if it is urgent.<br><span class="ml">അവതരണ സമയത്ത് മൈക്ക് ഓഫാണ്. ചോദ്യം താഴെ ടൈപ്പ് ചെയ്യുക.</span>', 'stop', 7000); const i = q('.kr-ask input'); if (i) i.focus(); return; }
      if (!on) selfMuting = Date.now(); call.setLocalAudio(on); if (on) hideBanner(); }
    if (a === 'cam') call.setLocalVideo(!me.video);
    if (a === 'hand') setHand(!hands[me.session_id], true);
    if (a === 'share') { if (me.tracks && me.tracks.screenVideo && /playable|loading/.test(me.tracks.screenVideo.state)) call.stopScreenShare(); else { if (opt.beforeShare) try { opt.beforeShare(); } catch (e) {} call.startScreenShare(); } }
    if (a === 'chat' || a === 'people') openSide(side === a ? '' : a);
    if (a === 'close') openSide('');
    if (a === 'muteall') { const n = others().filter(p => p.audio).length; call.updateParticipants({ '*': { setAudio: false } }); toast(n ? `🔇 Muted ${n} ${n > 1 ? 'people' : 'person'}.` : 'Everyone is already muted.'); }
    if (a === 'leave') {
      if (!opt.admin) { if (confirm('Leave the meeting? You can rejoin from the same link. · മീറ്റിംഗിൽ നിന്ന് പുറത്തുപോകണോ?')) leave(); return; }
      const p = q('.kr-pop'); p.innerHTML = `<div class="kr-pop-c"><b>Leave the meeting?</b><button class="btn" data-a="leaveme">Just leave the call</button><button class="btn danger" data-a="endall">📞 End call for everyone</button><button class="btn ghost" data-a="popclose">Cancel</button></div>`; p.classList.remove('hidden');
    }
    if (a === 'cc') { ccMenu(); return; }
    if (a === 'endask') { const p = q('.kr-pop'); p.innerHTML = `<div class="kr-pop-c"><b>📞 End the call for everyone?</b><small style="color:#64748b">Everyone leaves the meeting room and sees "The meeting has ended". The meeting and all its details stay saved – you can still make the minutes and the summary.</small><button class="btn danger" data-a="endall">End call for everyone</button><button class="btn ghost" data-a="popclose">Cancel</button></div>`; p.classList.remove('hidden'); return; }
    if (a === 'popclose') q('.kr-pop').classList.add('hidden');
    if (a === 'leaveme') { q('.kr-pop').classList.add('hidden'); leave(); }
    if (a === 'endall') { q('.kr-pop').classList.add('hidden'); endForAll(); }
    render();
  }
  async function endForAll() {
    if (!call) return;
    try { call.sendAppMessage({ t: 'ended' }, '*'); call.updateParticipants({ '*': { eject: true } }); } catch (e) {}
    if (opt.onEnd) try { await opt.onEnd(); } catch (e) {}
    setTimeout(leave, 600);
  }
  function setHand(up, mine) {
    if (!call) return; const me = call.participants().local;
    hands[me.session_id] = up ? Date.now() : 0;
    try { if (call.setUserData) call.setUserData({ hand: up ? hands[me.session_id] : 0 }); } catch (e) {}
    call.sendAppMessage({ t: 'hand', up: !!up, at: Date.now() }, '*');
    if (mine && opt.onHand) opt.onHand(!!up);
    render();
  }
  function personAct(a, sid, uid) {
    if (a === 'lock') { const on = !locked; setLock(on); try { call.sendAppMessage({ t: 'lock', on }, '*'); if (on) call.updateParticipants({ '*': { setAudio: false } }); } catch (e) {} if (opt.onLock) opt.onLock(on); toast(on ? '🔒 Mics locked – members type their questions. Use Ask to unmute to give someone the floor.' : '🔓 Mics unlocked.'); return; }
    if (a === 'admit' || a === 'deny') { if (opt.onAdmit) opt.onAdmit(uid === '*' ? null : [uid], a === 'deny' ? 'denied' : 'approved'); return; }
    if (!call) return;
    const p = call.participants()[sid] || Object.values(call.participants()).find(x => x.session_id === sid); if (!p) return;
    if (a === 'mute') { call.updateParticipant(sid, { setAudio: false }); toast(`🔇 ${first(p.user_name)} muted.`); }
    if (a === 'askunmute') { call.sendAppMessage({ t: 'askUnmute', from: myName() }, sid); toast(`Asked ${first(p.user_name)} to unmute.`); }
    if (a === 'camoff') call.updateParticipant(sid, { setVideo: false });
    if (a === 'stopshare') call.updateParticipant(sid, { setScreenShare: false });
    if (a === 'lower') { call.sendAppMessage({ t: 'lowerHand' }, sid); hands[sid] = 0; if (opt.onLower) opt.onLower(p.user_id); render(); }
    if (a === 'remove') { if (!confirm(`Remove ${p.user_name} from the call?`)) return; call.updateParticipant(sid, { eject: true }); if (opt.onRemove) opt.onRemove(p.user_id); toast(`${first(p.user_name)} removed from the call.`); }
  }
  function onMsg(e) {
    const d = (e && e.data) || {}, from = e && e.fromId;
    if (d.t === 'chat') addChat(d);
    if (d.t === 'hand') { hands[from] = d.up ? d.at || Date.now() : 0; if (d.up && ctl()) toast(`✋ ${first(nameOf(from))} raised a hand.`); render(); }
    if (d.t === 'lowerHand') { setHand(false, true); banner('✋ The admin lowered your hand. · അഡ്മിൻ നിങ്ങളുടെ കൈ താഴ്ത്തി.', '', 5000); }
    if (d.t === 'askUnmute') { allowed = true; askUnmute('🎤 <b>The admin is asking you to unmute.</b><br><span class="ml">മൈക്ക് ഓൺ ചെയ്യാൻ അഡ്മിൻ ആവശ്യപ്പെടുന്നു.</span>'); }
    if (d.t === 'sync' && opt.onSync) opt.onSync();
    if (d.t === 'lock') setLock(!!d.on);
    if (d.t === 'cc') ccIn(from, d);
    if (d.t === 'rec') { recSeen = d.on ? Date.now() : 0; recBadge(); }
    if (d.t === 'ended') banner('🙏 The admin ended the call for everyone. · മീറ്റിംഗ് അവസാനിച്ചു.', 'stop', 8000);
  }
  let recSeen = 0, recBT = null;
  function recBadge() { if (!el) return; const b = q('.kr-recb'); const on = recSeen && Date.now() - recSeen < 45000; b.classList.toggle('hidden', !on); clearTimeout(recBT); if (on) recBT = setTimeout(recBadge, 46000); }
  function askUnmute(html) {
    banner(html + '<div class="kr-banner-a"><button class="btn gold sm" data-b="unmute">🎤 Unmute</button><button class="btn sm ghost" data-b="no">Not now</button></div>', 'go', 0);
    q('.kr-banner').onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; if (b.dataset.b === 'unmute' && call) call.setLocalAudio(true); hideBanner(); };
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
  }

  /* ---------- subtitles (CC): each speaker's own browser turns speech into text; finished sentences are
     translated once (English ⇄ Malayalam) and shared with everyone; each person picks the language to read ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  let cc = (() => { try { return JSON.parse(localStorage.getItem('knpl.cc')) || {}; } catch (e) { return {}; } })();
  let capt = {}, rec = null, recOn = false, segN = 0, lastSend = 0, ccT = null;
  const ccSave = () => { try { localStorage.setItem('knpl.cc', JSON.stringify(cc)); } catch (e) {} };
  const ccShow = () => cc.show || 'off';
  const ccShare = () => cc.share != null ? cc.share : (ctl() && !mobile);
  function ccMenu() {
    const p = q('.kr-pop'), opt2 = (k, v, l) => `<button class="kr-opt ${cc[k] === v || (k === 'show' && v === 'off' && !cc.show) ? 'on' : ''}" data-cc="${k}:${v}">${l}</button>`;
    p.innerHTML = `<div class="kr-pop-c kr-ccm"><b>Subtitles · സബ്‌ടൈറ്റിൽ</b>
      <small>Show subtitles in</small><div class="kr-opts">${opt2('show', 'off', 'Off')}${opt2('show', 'orig', 'As spoken')}${opt2('show', 'en', 'English')}${opt2('show', 'ml', 'മലയാളം')}</div>
      ${SR ? `<small>When I speak</small><div class="kr-opts">${opt2('share', true, 'Make my subtitles')}${opt2('share', false, 'Don\'t')}</div>
      <small>I speak in</small><div class="kr-opts">${opt2('speak', 'ml-IN', 'മലയാളം')}${opt2('speak', 'en-IN', 'English')}</div>` : '<small class="kr-note2">This browser cannot make subtitles from your voice (use Chrome). You can still read others\' subtitles.</small>'}
      ${mobile && SR ? '<small class="kr-note2">On phones, making subtitles can disturb your mic – keep it off unless needed.</small>' : ''}
      <button class="btn gold" data-a="popclose">Done</button></div>`;
    if (cc.share == null) cc.share = ccShare(); if (!cc.speak) cc.speak = 'ml-IN';
    p.querySelectorAll('[data-cc]').forEach(b => b.dataset.cc.endsWith(':' + cc[b.dataset.cc.split(':')[0]]) && b.classList.add('on'));
    p.onclick = e => { const b = e.target.closest('[data-cc]'); if (b) { const [k, v] = b.dataset.cc.split(':'); cc[k] = v === 'true' ? true : v === 'false' ? false : v; ccSave(); ccStop(); ccMenu(); render(); return; } const a = e.target.closest('[data-a]'); if (a || e.target === p) { p.classList.add('hidden'); p.onclick = ev => { const x = ev.target.closest('[data-a]'); if (x) act(x.dataset.a); else if (ev.target === p) p.classList.add('hidden'); }; } };
    p.classList.remove('hidden');
  }
  function ccRun(micOn) {
    const want = !!(SR && call && micOn && ccShare());
    if (want && !recOn) {
      try {
        rec = new SR(); rec.lang = cc.speak || 'ml-IN'; rec.continuous = true; rec.interimResults = true; recOn = true;
        rec.onresult = e => {
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i], text = r[0].transcript.trim(); if (!text) continue;
            const id = (call && call.participants().local.session_id) + ':' + segN;
            if (r.isFinal) { segN++; send({ t: 'cc', id, text, fin: true, lang: rec.lang }); if (opt.translate) opt.translate(text, rec.lang).then(o => { if (o && (o.en || o.ml)) send({ t: 'cc', id, text, fin: true, lang: rec.lang, en: o.en, ml: o.ml }); }).catch(() => {}); }
            else if (Date.now() - lastSend > 350) { lastSend = Date.now(); send({ t: 'cc', id, text, fin: false, lang: rec.lang }); }
          }
        };
        rec.onend = () => { if (recOn) setTimeout(() => { try { if (recOn) rec.start(); } catch (e) {} }, 250); };
        rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { recOn = false; } };
        rec.start();
      } catch (e) { recOn = false; }
    } else if (!want && recOn) ccStop();
  }
  function ccStop() { recOn = false; if (rec) { try { rec.onend = null; rec.stop(); } catch (e) {} rec = null; } }
  function send(d) { if (!call) return; d.name = myName(); try { call.sendAppMessage(d, '*'); } catch (e) {} ccIn(call.participants().local.session_id, d); }
  function ccIn(sid, d) {
    const c = capt[sid] = capt[sid] && capt[sid].id === d.id ? Object.assign(capt[sid], d) : Object.assign({}, d);
    c.at = Date.now(); drawCC(); clearTimeout(ccT); ccT = setTimeout(drawCC, 7200);
  }
  function drawCC() {
    if (!el) return; const box = q('.kr-cc'), show = ccShow();
    const lines = Object.entries(capt).filter(([, c]) => Date.now() - c.at < 7000).sort((a, b) => a[1].at - b[1].at).slice(-2);
    if (show === 'off' || !lines.length) { box.classList.add('hidden'); return; }
    box.innerHTML = lines.map(([sid, c]) => {
      const same = (show === 'en' && /^en/.test(c.lang)) || (show === 'ml' && /^ml/.test(c.lang)) || show === 'orig';
      const t = same ? c.text : (c[show] || c.text), wait = !same && !c[show];
      return `<div class="kr-ccl ${wait ? 'pending' : ''} ${show === 'ml' || (same && /^ml/.test(c.lang)) ? 'ml' : ''}"><b>${esc(first(c.name))}</b> ${esc(t)}</div>`; }).join('');
    box.classList.remove('hidden');
  }
  /* ---------- view ---------- */
  const others = () => call ? Object.values(call.participants()).filter(p => !p.local) : [];
  const nameOf = sid => { const p = call && Object.values(call.participants()).find(x => x.session_id === sid); return p ? p.user_name : ''; };
  const myName = () => { const p = call && call.participants().local; return (p && p.user_name) || opt.name || 'Me'; };
  const info = p => (opt.info && opt.info(p.user_id)) || {};
  const handOf = p => hands[p.session_id] || (p.userData && p.userData.hand) || 0;
  const track = (p, k) => { const t = p.tracks && p.tracks[k]; return t && t.state === 'playable' ? t.persistentTrack || t.track : null; };
  function setStream(v, t) { if (!t) { if (v.srcObject) v.srcObject = null; v._tid = ''; return; } if (v._tid !== t.id) { v.srcObject = new MediaStream([t]); v._tid = t.id; v.play().catch(() => {}); } }

  function render() { if (!rafT) rafT = requestAnimationFrame(() => { rafT = 0; draw(); }); }
  function draw() {
    if (!call || !el) return;
    const ps = call.participants(), list = Object.values(ps);
    const me = ps.local; if (!me) return;
    // my muted-by-admin notice
    if (wasAudio && !me.audio && Date.now() - selfMuting > 1500) allowed = false;
    if (wasAudio && !me.audio && Date.now() - selfMuting > 1500) banner('🔇 <b>The admin muted you.</b> Tap Mic when you are asked to speak.<br><span class="ml">അഡ്മിൻ നിങ്ങളെ മ്യൂട്ട് ചെയ്തു.</span>', 'stop', 6000);
    wasAudio = !!me.audio; ccRun(!!me.audio);
    // remote audio
    const want = {};
    list.filter(p => !p.local).forEach(p => ['audio', 'screenAudio'].forEach(k => { const t = track(p, k); if (!t) return; const key = p.session_id + k; want[key] = 1; let a = audios[key]; if (!a) { a = document.createElement('audio'); a.autoplay = true; q('.kr-audio').appendChild(a); audios[key] = a; } setStream(a, t); }));
    Object.keys(audios).forEach(k => { if (!want[k]) { audios[k].remove(); delete audios[k]; } });
    // spotlight: someone presenting
    const sharer = list.find(p => track(p, 'screenVideo'));
    const spot = q('.kr-spot'); spot.classList.toggle('hidden', !sharer); q('.kr-stage').classList.toggle('has-spot', !!sharer);
    setStream(spot.querySelector('video'), sharer ? track(sharer, 'screenVideo') : null);
    if (sharer) q('.kr-spot-n').innerHTML = `${svg('present')} ${esc(sharer.local ? 'You are presenting' : first(sharer.user_name) + ' is presenting')}${!sharer.local && ctl() ? ` <button class="kr-mini" data-p="stopshare" data-sid="${sharer.session_id}">Stop</button>` : sharer.local ? ' <button class="kr-mini" data-a2="stopmine">Stop presenting</button>' : ''}`;
    const sm = q('[data-a2="stopmine"]'); if (sm) sm.onclick = () => call && call.stopScreenShare();
    // tiles: admin first, then raised hands, then by name
    const now = Date.now(), recent = p => (spoke[p.session_id] && now - spoke[p.session_id] < 45000 ? spoke[p.session_id] : 0);
    const ordered = list.slice().sort((a, b) => (b.local - a.local) || ((b.owner ? 1 : 0) - (a.owner ? 1 : 0)) || (recent(b) - recent(a)) || ((handOf(a) || 9e15) - (handOf(b) || 9e15)) || ((b.video ? 1 : 0) - (a.video ? 1 : 0)) || String(a.user_name).localeCompare(String(b.user_name)));
    // show the most relevant tiles; the rest are one tap away in People (keeps 60-person meetings light)
    const cap = sharer ? (window.innerWidth < 700 ? 6 : 12) : (window.innerWidth < 700 ? 8 : 20);
    const shown = ordered.length > cap ? ordered.slice(0, cap - 1) : ordered, extra = ordered.length - shown.length;
    const grid = q('.kr-grid'); const seen = {};
    // receive cameras only for tiles on screen; smaller video when many are showing
    const onScr = {}; shown.forEach(p => { if (!p.local) onScr[p.session_id] = 1; });
    const upd = {}; list.forEach(p => { if (p.local) return; const v = !!(onScr[p.session_id] && p.video); if (subs[p.session_id] !== v) { subs[p.session_id] = v; upd[p.session_id] = { setSubscribedTracks: { audio: true, video: v, screenVideo: true, screenAudio: true } }; } });
    if (Object.keys(upd).length) try { call.updateParticipants(upd); } catch (e) {}
    const nv = shown.filter(p => p.video).length, ly = nv > 4 ? 0 : nv > 1 ? 1 : 2;
    if (ly !== layer && call.updateReceiveSettings) { layer = ly; try { call.updateReceiveSettings({ '*': { video: { layer: ly } } }); } catch (e) {} }
    shown.forEach((p, i) => {
      const sid = p.session_id; seen[sid] = 1; let t = tiles[sid];
      if (!t) { t = document.createElement('div'); t.className = 'kr-tile'; t.innerHTML = '<video autoplay playsinline muted></video><div class="kr-av"></div><div class="kr-n"></div><span class="kr-h">✋</span><div class="kr-tools"></div>'; tiles[sid] = t; }
      if (grid.children[i] !== t) grid.insertBefore(t, grid.children[i] || null);
      const inf = info(p), v = track(p, 'video');
      setStream(t.querySelector('video'), v); t.classList.toggle('vid', !!v); t.classList.toggle('me', !!p.local);
      t.classList.toggle('talk', speaker === sid && !!p.audio); t.classList.toggle('hand', !!handOf(p)); t.classList.toggle('owner', !!p.owner);
      const avk = (inf.photo || '') + '|' + p.user_name;
      if (t._av !== avk) { t._av = avk; t.querySelector('.kr-av').innerHTML = inf.photo ? `<img src="${esc(inf.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<b>${esc(initials(p.user_name))}</b>'">` : `<b>${esc(initials(p.user_name))}</b>`; }
      t.querySelector('.kr-n').innerHTML = `${p.audio ? '' : svg('micOff', 'kr-mo')}<span>${esc(p.local ? 'You' : String(p.user_name || 'Guest').replace(/\s*\((Admin|Presenter)\)$/, ''))}</span>${p.owner ? `<i class="kr-tag">${/\(Presenter\)$/.test(p.user_name) ? 'Presenter' : 'Admin'}</i>` : ''}${inf.team && !p.owner ? `<small>${esc(inf.team)}</small>` : ''}`;
      t.querySelector('.kr-tools').innerHTML = ctl() && !p.local && !p.owner ? `${p.audio ? `<button data-p="mute" data-sid="${sid}" title="Mute">${svg('micOff')}</button>` : `<button data-p="askunmute" data-sid="${sid}" title="Ask to unmute">${svg('mic')}</button>`}${handOf(p) ? `<button data-p="lower" data-sid="${sid}" title="Lower hand">✋</button>` : ''}${opt.admin ? `<button data-p="remove" data-sid="${sid}" title="Remove from call">✕</button>` : ''}` : '';
    });
    Object.keys(tiles).forEach(sid => { if (!seen[sid]) { tiles[sid].remove(); delete tiles[sid]; } });
    Object.keys(subs).forEach(sid => { if (!ps[sid]) { delete subs[sid]; delete hands[sid]; delete spoke[sid]; } });
    let more = q('.kr-more');
    if (extra > 0) { if (!more) { more = document.createElement('button'); more.className = 'kr-tile kr-more'; more.onclick = () => openSide('people'); } more.innerHTML = `<b>+${extra}</b><span>more in the meeting</span>`; grid.appendChild(more); }
    else if (more) more.remove();
    q('.kr-empty').classList.toggle('hidden', list.length > 1);
    q('.kr-empty').textContent = list.length > 1 ? '' : ctl() ? 'You are the only one here. Let people in from People → Waiting to join.' : 'You are in. Others will appear here. · മറ്റുള്ളവർ ഇവിടെ കാണാം.';
    const nt = shown.length + (extra > 0 ? 1 : 0); grid.dataset.n = Math.min(nt, 9); fit(grid, nt, !!sharer);
    q('.kr-count b').textContent = list.length;
    // bar state
    const bar = q('.kr-bar'); const b = k => bar.querySelector(`[data-a="${k}"]`);
    b('mic').classList.toggle('off', !me.audio); b('mic').classList.toggle('lock', locked && !allowed && !ctl() && !me.audio); b('mic').innerHTML = `${svg(me.audio ? 'mic' : 'micOff')}<span>${me.audio ? lab('Mic on', 'Mic') : locked && !allowed && !ctl() ? lab('Mic locked', '🔒 Mic') : lab('Mic off', 'Mic')}</span>`; b('mic').title = me.audio ? 'Turn off microphone' : 'Turn on microphone';
    b('cam').classList.toggle('off', !me.video); b('cam').innerHTML = `${svg(me.video ? 'cam' : 'camOff')}<span>${me.video ? lab('Camera on', 'Camera') : lab('Camera off', 'Camera')}</span>`; b('cam').title = me.video ? 'Turn off camera' : 'Turn on camera';
    const up = !!hands[me.session_id]; b('hand').classList.toggle('on', up); b('hand').querySelector('span').innerHTML = up ? lab('Lower hand', 'Lower') : lab('Raise hand', 'Hand');
    if (b('share')) { const sh = !!track(me, 'screenVideo'); b('share').classList.toggle('on', sh); b('share').querySelector('span').innerHTML = sh ? lab('Stop presenting', 'Stop') : lab('Present now', 'Present'); }
    const nh = list.filter(p => handOf(p)).length;
    const wait = ctl() && opt.waiting ? opt.waiting() : [];
    b('people').querySelector('.kr-dot').classList.toggle('hidden', !(wait.length || (ctl() && nh)));
    b('people').querySelector('.kr-dot').textContent = wait.length || nh || '';
    b('chat').querySelector('.kr-dot').classList.toggle('hidden', !unread); b('chat').querySelector('.kr-dot').textContent = unread || '';
    if (side === 'people') renderPeople();
  }
  /* biggest tiles that fit the stage without scrolling (like Meet's auto layout) */
  function fit(grid, n, spot) {
    const st = q('.kr-stage'); if (spot || !st.clientWidth) { grid.style.gridTemplateColumns = ''; grid.style.justifyContent = ''; return; }
    const W = st.clientWidth - 20, H = st.clientHeight - 20, gap = 8, ar = 16 / 10; let best = 0, bc = 1;
    for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c); const w = Math.min((W - gap * (c - 1)) / c, ((H - gap * (r - 1)) / r) * ar); if (w > best) { best = w; bc = c; } }
    best = Math.max(best, Math.min(150, W)); bc = Math.max(1, Math.min(bc, Math.floor((W + gap) / (best + gap)) || 1));
    grid.style.gridTemplateColumns = `repeat(${bc}, ${Math.floor(best)}px)`; grid.style.justifyContent = 'center';
    grid.classList.toggle('small', best < 200);
  }
  function renderPeople() {
    if (!call) return;
    const list = Object.values(call.participants()).sort((a, b) => (b.local - a.local) || ((handOf(a) || 9e15) - (handOf(b) || 9e15)) || String(a.user_name).localeCompare(String(b.user_name)));
    const wait = ctl() && opt.waiting ? opt.waiting() : [];
    const avh = (photo, name) => `<span class="kr-pav">${photo ? `<img src="${esc(photo)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<b>${esc(initials(name))}</b>'">` : `<b>${esc(initials(name))}</b>`}</span>`;
    q('.kr-people').innerHTML = (ctl() ? `<div class="kr-lockrow"><span>${locked ? '🔒 Members\' mics are locked – questions come by text' : '🔓 Members can unmute themselves'}</span><button class="btn sm ${locked ? '' : 'primary'}" data-p="lock">${locked ? 'Unlock mics' : 'Lock mics'}</button></div><div class="kr-sec"><b>Waiting to join (${wait.length})</b>${wait.length > 1 ? '<button class="btn sm primary" data-p="admit" data-uid="*">Admit all</button>' : ''}</div>` +
      (wait.length ? wait.map(w => `<div class="kr-pp wait">${avh(w.photo, w.name)}<span class="grow"><b>${esc(w.name)}</b><small>${esc([w.role, w.team].filter(Boolean).join(' · '))}</small></span><button class="btn sm primary" data-p="admit" data-uid="${esc(w.contactId)}">Admit</button><button class="btn sm" data-p="deny" data-uid="${esc(w.contactId)}" title="Deny entry">Deny</button></div>`).join('') : '<p class="kr-note">No one is waiting.</p>') : '') +
      `<div class="kr-sec"><b>In the meeting (${list.length})</b></div>` +
      list.map(p => { const inf = info(p); return `<div class="kr-pp">${avh(inf.photo, p.user_name)}<span class="grow"><b>${esc(String(p.user_name || 'Guest').replace(/\s*\((Admin|Presenter)\)$/, ''))}${p.local ? ' (You)' : ''}</b><small>${p.owner ? (/\(Presenter\)$/.test(p.user_name) ? 'Presenter' : 'Admin') : esc([inf.role, inf.team].filter(Boolean).join(' · '))}</small></span>${handOf(p) ? '<span class="kr-ph">✋</span>' : ''}${p.audio ? svg('mic', 'kr-pm on') : svg('micOff', 'kr-pm')}` +
        (ctl() && !p.local && !p.owner ? `<span class="kr-pa">${p.audio ? `<button class="btn sm" data-p="mute" data-sid="${p.session_id}">Mute</button>` : `<button class="btn sm" data-p="askunmute" data-sid="${p.session_id}">Ask to unmute</button>`}${p.video ? `<button class="btn sm" data-p="camoff" data-sid="${p.session_id}" title="Turn off camera">${svg('camOff')}</button>` : ''}${handOf(p) ? `<button class="btn sm" data-p="lower" data-sid="${p.session_id}">Lower hand</button>` : ''}${opt.admin ? `<button class="btn sm danger" data-p="remove" data-sid="${p.session_id}" title="Remove from call">Remove</button>` : ''}</span>` : '') + '</div>'; }).join('');
  }
  function openSide(s) {
    side = s; q('.kr-side').classList.toggle('hidden', !s); q('.kr').classList.toggle('side-open', !!s);
    q('.kr-people').classList.toggle('hidden', s !== 'people'); q('.kr-chat').classList.toggle('hidden', s !== 'chat');
    q('.kr-side-t').textContent = s === 'people' ? 'People' : 'In-call messages';
    if (s === 'chat') { unread = 0; const m = q('.kr-msgs'); m.scrollTop = m.scrollHeight; setTimeout(() => q('.kr-send input').focus(), 50); }
    render();
  }
  function addChat(m, mine) {
    chat.push(m); if (opt.onChat) try { opt.onChat(m); } catch (e) {} const box = q('.kr-msgs');
    const d = new Date(m.at || Date.now()); const tm = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    box.insertAdjacentHTML('beforeend', `<div class="kr-msg ${mine ? 'mine' : ''}"><small><b>${esc(mine ? 'You' : String(m.name || '').replace(/\s*\((Admin|Presenter)\)$/, ''))}</b> ${tm}</small><p>${esc(m.text)}</p></div>`);
    box.scrollTop = box.scrollHeight;
    if (side !== 'chat' && !mine) { unread++; toast(`💬 ${first(m.name)}: ${String(m.text).slice(0, 60)}`); }
    render();
  }
  function banner(html, cls, ms) {
    if (!el) return; const b = q('.kr-banner'); b.className = 'kr-banner ' + (cls || ''); b.innerHTML = html + (ms === 0 ? '' : '<button class="kr-bx" title="Close">✕</button>'); b.onclick = e => { if (e.target.closest('.kr-bx')) hideBanner(); };
    clearTimeout(bannerT); if (ms) bannerT = setTimeout(hideBanner, ms);
  }
  function setLock(on) { if (locked !== on) { locked = on; allowed = false; render(); if (on && !ctl()) banner('🔒 <b>Mics are off during the presentation.</b> Type your questions in the box below – the presenter will answer them.<br><span class="ml">ചോദ്യങ്ങൾ താഴെയുള്ള ബോക്സിൽ ടൈപ്പ് ചെയ്യുക.</span>', '', 8000); } }
  function hideBanner() { if (el) q('.kr-banner').classList.add('hidden'); }
  function toast(m) { (opt.toast || (() => {}))(m); }

  return {
    mount, join, leave, endForAll, resume,
    get inCall() { return !!call; },
    refresh: render,
    send: d => { if (call) try { call.sendAppMessage(d, '*'); } catch (e) {} },
    muteAll: () => act('muteall'),
    setHand: up => { if (call && !!hands[call.participants().local.session_id] !== !!up) setHand(up, false); },
    /* the admin's console buttons, by member id */
    byUser: (uid, a) => { if (!call) return false; const p = others().find(x => String(x.user_id) === String(uid)); if (!p) return false; personAct(a, p.session_id); return true; },
    askUnmute: h => { allowed = true; askUnmute(h); }, banner, hideBanner,
    setLock: on => setLock(on), get locked() { return locked; },
    count: () => call ? Object.keys(call.participants()).length : 0,
    /* every voice in the call (mine included) – for the admin's recording */
    audioTracks: () => call ? Object.values(call.participants()).flatMap(p => ['audio', 'screenAudio'].map(k => track(p, k))).filter(Boolean) : [],
    /* for the admin's floating controls */
    micOn: () => { const me = call && call.participants().local; return !!(me && me.audio); },
    toggleMic: () => act('mic'),
    sharing: () => { const me = call && call.participants().local; return !!(me && me.tracks && me.tracks.screenVideo && /playable|loading/.test(me.tracks.screenVideo.state)); },
    toggleShare: () => act('share'),
    /* whatever is being presented right now (mine first, then anyone's), else null */
    screenTrack: () => { if (!call) return null; const ps = Object.values(call.participants()); const p = ps.find(x => x.local && track(x, 'screenVideo')) || ps.find(x => track(x, 'screenVideo')); return p ? { track: track(p, 'screenVideo'), name: p.user_name } : null; },
    speaker: () => nameOf(speaker) || '',
    ccGet: () => ({ show: ccShow(), share: ccShare(), speak: cc.speak || 'ml-IN', running: recOn, supported: !!SR }),
    ccSet: (k, v) => { cc[k] = v; ccSave(); ccStop(); render(); drawCC(); },
    captions: () => { const show = ccShow() === 'off' ? 'orig' : ccShow(); return Object.entries(capt).filter(([, c]) => Date.now() - c.at < 9000).sort((a, b) => a[1].at - b[1].at).slice(-2).map(([, c]) => { const same = (show === 'en' && /^en/.test(c.lang)) || (show === 'ml' && /^ml/.test(c.lang)) || show === 'orig'; return { name: first(c.name), text: same ? c.text : (c[show] || c.text), ml: show === 'ml' || (same && /^ml/.test(c.lang)) }; }); }
  };
})();
