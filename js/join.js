/* KNPL Meeting – members' page: check in, raise hand, vote, quiz */
(async () => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, ms = 3000) => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); };
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const P = new URLSearchParams(location.search), mid = P.get('m') || '', cParam = ''; // personal links are retired – one common link, everyone identifies with mail ID + last 4 digits
  if (P.get('b')) try { localStorage.setItem('knpl.md.backend', P.get('b')); } catch (e) {}
  const BACKEND = window.TD_BACKEND || P.get('b') || localStorage.getItem('knpl.md.backend') || '';
  let dev = localStorage.getItem('knpl.md.dev'); if (!dev) { dev = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('knpl.md.dev', dev); }
  const meKey = 'knpl.md.me.' + mid; let me = null; try { me = JSON.parse(localStorage.getItem(meKey)); } catch (e) {}
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  let voted = load('knpl.md.voted', {}), seen = load('knpl.md.seen.' + mid, {});
  const ICON = window.KNPL_ROLE_ICON || {}, RML = window.KNPL_ROLE_ML || {};

  const canZ = !!window.DecompressionStream; // big replies come gzip-compressed
  async function api(action, extra) {
    if (!BACKEND) throw new Error('This page is not set up yet. Please tell the KNPL committee.');
    const r = await fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, meetingId: mid, deviceId: dev, az: canZ ? 1 : 0 }, extra || {})) });
    let o = await r.json();
    if (o.z) o = JSON.parse(await new Response(new Blob([Uint8Array.from(atob(o.z), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    if (!o.ok) throw new Error(o.error || 'Something went wrong'); return o;
  }

  /* ---------- identify (mail ID, given once) & Ask to join ---------- */
  $('fRole').innerHTML = KNPL_ROLES.map(r => `<option value="${esc(r)}">${esc(r)}${RML[r] ? ' · ' + RML[r] : ''}</option>`).join('');
  $('fTeam').innerHTML = '<option value="">– Select team –</option>' + KNPL_TEAMS.map(t => `<option>${t}</option>`).join('') + '<option>Not in a team</option>';
  const teamNeeded = () => (window.KNPL_TEAM_ROLES || []).includes($('fRole').value);
  $('fRole').onchange = () => $('fTeamL').classList.toggle('hidden', !teamNeeded()); $('fRole').onchange();
  const okMail = e => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e);
  let found = null, newMail = '', gesture = false, pass = null, lastStatus = '';
  let who = load('knpl.md.who', null); // the person on this device (any KNPL meeting)
  const step = s => { ['jMailStep', 'jPhoneStep', 'jNewStep', 'jConfirm'].forEach(id => $(id).classList.toggle('hidden', id !== s)); $('fErr').textContent = ''; };
  function showConfirm(c, mail) {
    found = c; newMail = mail || '';
    $('jWhoPhoto').innerHTML = c.photo ? `<img src="${esc(c.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span>${ICON[c.role] || '🙂'}</span>`;
    $('jWhoName').textContent = `Namaskaram, ${c.name}`; $('jWhoRole').textContent = [c.role, c.team].filter(Boolean).join(' · ');
    const needMail = !c.email && !newMail, register = !!newMail && !c.emailAck;
    $('jCMail').classList.toggle('hidden', !needMail);
    $('jCMailShow').innerHTML = newMail ? `📧 ${esc(newMail)}` : c.email ? `📧 ${esc(c.email)}` : '';
    $('fAckL').classList.toggle('hidden', !(needMail || register || (newMail && c.email && !sameMail(c.email, newMail))));
    // a personal link forwarded to someone else: say clearly whose link this is, so attendance and questions go to the right person
    const fn = String(c.name || '').split(' ')[0];
    $('jOwnWarn').innerHTML = cParam ? `⚠️ This is <b>${esc(c.name)}</b>'s personal link. If you are not ${esc(fn)}, tap <b>Not me</b> below and enter your own mail ID – otherwise your attendance and questions will go in ${esc(fn)}'s name.<br><span class="ml">ഇത് ${esc(c.name)} ന്റെ ലിങ്ക് ആണ്. നിങ്ങൾ ${esc(fn)} അല്ലെങ്കിൽ <b>Not me</b> അമർത്തി നിങ്ങളുടെ മെയിൽ ഐഡി നൽകുക.</span>` : '';
    $('jOwnWarn').classList.toggle('hidden', !cParam);
    const known = who && who.vk && who.id === c.id; $('jPinL').classList.toggle('hidden', !!known); $('fPin').value = '';
    step('jConfirm');
  }
  const sameMail = (masked, typed) => { const m = String(masked || '').toLowerCase(), t = String(typed || '').toLowerCase(); return m === t || (m[0] === t[0] && m.split('@')[1] === t.split('@')[1]); };
  $('fMailNext').onclick = async () => {
    const email = $('fEmail').value.trim().toLowerCase(); if (!okMail(email)) { $('fErr').textContent = 'Please enter a valid mail ID. · ശരിയായ മെയിൽ ഐഡി നൽകുക.'; return; }
    $('fMailNext').disabled = true;
    try { const o = await api('who', { email }); if (o.found) showConfirm(o.contact, email); else { newMail = email; step('jPhoneStep'); setTimeout(() => $('fPhone').focus(), 50); } }
    catch (e) { $('fErr').textContent = e.message; } finally { $('fMailNext').disabled = false; }
  };
  $('fEmail').onkeydown = e => { if (e.key === 'Enter') $('fMailNext').click(); };
  $('fBack1').onclick = () => step('jMailStep');
  $('fNext').onclick = async () => {
    const ph = $('fPhone').value.replace(/\D/g, ''); if (ph.length < 10) { $('fErr').textContent = 'Please enter your 10-digit WhatsApp number. · 10 അക്ക നമ്പർ നൽകുക.'; return; }
    $('fNext').disabled = true; const mail = newMail;
    try { const o = await api('who', { phone: ph, email: mail }); if (o.found) showConfirm(o.contact, mail); else $('fErr').innerHTML = 'This number is not in the KNPL meeting directory. Only franchise owners, committee members, drafted players and approved team meeting attendees can join. Please contact your franchise owner.<br><span class="ml">ഈ നമ്പർ KNPL മീറ്റിംഗ് ഡയറക്ടറിയിൽ ഇല്ല. ദയവായി നിങ്ങളുടെ ടീം ഉടമയെ ബന്ധപ്പെടുക.</span>'; }
    catch (e) { $('fErr').textContent = e.message; } finally { $('fNext').disabled = false; }
  };
  $('jNotMe').onclick = () => { found = null; who = null; localStorage.removeItem('knpl.md.who'); $('fEmail').value = ''; step('jMailStep'); };
  $('jAsk').onclick = async () => {
    const p = { contactId: found.id };
    if (!$('jPinL').classList.contains('hidden')) { const pin = $('fPin').value.replace(/\D/g, ''); if (pin.length !== 4) { $('fErr').textContent = 'Please enter the last 4 digits of your WhatsApp number. · WhatsApp നമ്പറിന്റെ അവസാന 4 അക്കങ്ങൾ നൽകുക.'; return; } p.last4 = pin; }
    else if (who && who.vk) p.vk = who.vk;
    if (!$('jCMail').classList.contains('hidden')) { const e = $('fEmail2').value.trim().toLowerCase(); if (!okMail(e)) { $('fErr').textContent = 'Please enter a valid mail ID. · ശരിയായ മെയിൽ ഐഡി നൽകുക.'; return; } newMail = e; }
    if (!$('fAckL').classList.contains('hidden') && !$('fAck').checked) { $('fErr').textContent = 'Please tick the confirmation. · ഉറപ്പ് ടിക്ക് ചെയ്യുക.'; return; }
    if (newMail) { p.email = newMail; p.ack = true; }
    $('jAsk').disabled = true; await doCheckin(p); $('jAsk').disabled = false;
  };
  $('fGo').onclick = async () => {
    const name = $('fName').value.trim(); if (name.length < 2) { $('fErr').textContent = 'Please enter your name. · പേര് നൽകുക.'; return; }
    if (teamNeeded() && !$('fTeam').value) { $('fErr').textContent = 'Please choose your team. · ടീം തിരഞ്ഞെടുക്കുക.'; return; }
    if (!$('fAckNew').checked) { $('fErr').textContent = 'Please tick the confirmation. · ഉറപ്പ് ടിക്ക് ചെയ്യുക.'; return; }
    $('fGo').disabled = true;
    await doCheckin({ phone: $('fPhone').value, name, role: $('fRole').value, team: teamNeeded() ? $('fTeam').value : '', email: newMail, ack: true });
    $('fGo').disabled = false;
  };
  async function doCheckin(payload) {
    try {
      const o = await api('checkin', payload);
      if (o.needPin) { showConfirm(o.contact, newMail); $('jPinL').classList.remove('hidden'); $('fErr').textContent = 'Please enter the last 4 digits of your WhatsApp number. · WhatsApp നമ്പറിന്റെ അവസാന 4 അക്കങ്ങൾ നൽകുക.'; return; }
      if (o.needMail) { showConfirm(o.contact, ''); $('fErr').textContent = 'Please add your mail ID once. · ഒരിക്കൽ മെയിൽ ഐഡി ചേർക്കുക.'; return; }
      gesture = true;
      const vk = o.vk || (who && who.vk) || '';
      me = Object.assign({}, o.contact, { status: o.status, vk, mail: payload.email || (who && who.mail) || o.contact.email }); store(meKey, me);
      who = { vk, id: me.id, name: me.name, role: me.role, team: me.team, photo: me.photo, email: me.email, emailAck: true, mail: me.mail }; store('knpl.md.who', who);
      showDone(); if (navigator.vibrate) navigator.vibrate(60); refresh();
    } catch (e) { $('fErr').textContent = e.message; }
  }
  function showDone() {
    $('jIdent').classList.add('hidden'); $('jDone').classList.remove('hidden');
    $('jHello').textContent = `Namaskaram, ${first(me.name)}!`;
    if (me.photo) $('jAv').innerHTML = `<img src="${esc(me.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.textContent='${ICON[me.role] || '🙂'}'">`; else $('jAv').textContent = ICON[me.role] || '🙂';
    $('jMail').textContent = `📧 ${me.mail || me.email || ''}`;
  }
  /* the presenter moves to the presenter console in this same tab (the meeting goes with them) */
  $('jPresGo').onclick = async e => { e.preventDefault(); const h = $('jPresGo').href; if (KRoom.inCall) await KRoom.leave(); try { sessionStorage.setItem('knpl.md.back', location.href); } catch (err) {} location.href = h; };
  $('jJoin').onclick = () => { gesture = true; if (pass) enterRoom(pass); };
  $('jAgain').onclick = async () => { gesture = true; try { const o = await api('checkin', { contactId: me.id, vk: me.vk || (who && who.vk), again: true }); me.status = o.status; refresh(); } catch (e) { toast(e.message, 4000); } };

  /* ---------- the meeting room ---------- */
  let roster = {}, entering = false, roomErr = 0;
  async function enterRoom(p) {
    if (entering || KRoom.inCall) return; entering = true;
    document.body.classList.add('incall'); $('jRoom').classList.remove('hidden'); $('jJoin').classList.add('hidden');
    KRoom.mount($('jRoom'), { title: (last && last.state && last.state.title) || 'KNPL Meeting', name: me.name, toast,
      info: uid => roster[uid] || (String(uid) === String(me.id) ? me : {}),
      onHand: up => api('hand', up ? { up: true, q: '', name: me.name, role: me.role, team: me.team } : { up: false }).catch(() => {}),
      ask: text => api('askQ', { text, who: me && me.id }),
      translate: (text, from) => api('cc', { text, from, name: me.name }),
      onSync: () => setTimeout(refresh, 300 + Math.floor(Math.random() * 6000)), // spread out: 40+ phones must not hit the backend in the same second
      onLeft: why => { if (why === 'left') inCallMark(false); exitRoom(); lastStatus = ''; if (why === 'left') setStatus('left'); refresh(); } });
    try { await KRoom.join(p); inCallMark(true); backTrap(); KRoom.setLock(!!(last && last.state && last.state.micLock)); api('joined').catch(() => {}); toast('✅ You are in the meeting · നിങ്ങൾ മീറ്റിംഗിലാണ്', 4000); }
    catch (e) { exitRoom(); setStatus('error', e.message); }
    entering = false;
  }
  /* like Google Meet on a phone: the back button does not throw you out, and a dropped call can be rejoined with one tap */
  const icKey = 'knpl.md.incall.' + mid;
  function inCallMark(on) { try { if (on) localStorage.setItem(icKey, String(Date.now())); else localStorage.removeItem(icKey); } catch (e) {} }
  setInterval(() => { if (KRoom.inCall) inCallMark(true); }, 15000);
  const wasInCall = () => { const t = +localStorage.getItem(icKey) || 0; return t && Date.now() - t < 3 * 3600 * 1000; };
  let trapped = false;
  function backTrap() { if (trapped) return; trapped = true; try { history.pushState({ knplCall: 1 }, ''); } catch (e) {} }
  window.addEventListener('popstate', () => {
    if (!KRoom.inCall) { trapped = false; return; }
    trapped = false; backTrap();
    let sh = $('jBackSheet');
    if (!sh) { sh = document.createElement('div'); sh.id = 'jBackSheet'; sh.className = 'j-sheet'; document.body.appendChild(sh); }
    sh.innerHTML = `<div class="j-sheet-c"><b>Leave the meeting?</b><span class="ml">മീറ്റിംഗിൽ നിന്ന് പുറത്തുപോകണോ?</span><div class="j-sheet-b"><button class="btn gold" data-s="stay">Stay · തുടരുക</button><button class="btn danger" data-s="leave">Leave · പുറത്തുപോകുക</button></div></div>`;
    sh.classList.add('show');
    sh.onclick = async e => { const b = e.target.closest('button'); if (!b && e.target !== sh) return; sh.classList.remove('show');
      if (b && b.dataset.s === 'leave') { inCallMark(false); await KRoom.leave(); exitRoom(); lastStatus = 'left'; setStatus('left'); } };
  });
  function exitRoom() { document.body.classList.remove('incall'); $('jRoom').classList.add('hidden'); }
  function setStatus(st, extra) {
    const box = $('jStatus'); box.className = 'j-status ' + st;
    const T = {
      waiting: '⏳ <b>Asking to join…</b> The admin will let you in soon. Keep this page open.<br><span class="ml">ചേരാൻ അനുമതി ചോദിച്ചു… അഡ്മിൻ ഉടൻ പ്രവേശിപ്പിക്കും. ഈ പേജ് തുറന്നുവെക്കുക.</span>',
      notstarted: '⏳ <b>You are on the list.</b> The meeting room opens when the admin starts the meeting.<br><span class="ml">അഡ്മിൻ മീറ്റിംഗ് തുടങ്ങുമ്പോൾ മീറ്റിംഗ് റൂം തുറക്കും.</span>',
      approved: '✅ <b>You can join now.</b> Tap <b>Join now</b>.<br><span class="ml">ഇപ്പോൾ ചേരാം – Join now അമർത്തുക.</span>',
      dropped: '📶 <b>You were disconnected</b> (phone call, network or the page closed). Tap <b>Rejoin</b> – you go straight back in.<br><span class="ml">കണക്ഷൻ പോയി. Rejoin അമർത്തിയാൽ നേരെ മീറ്റിംഗിലേക്ക് തിരികെ കയറാം.</span>',
      left: '👋 <b>You left the meeting.</b> Tap <b>Join now</b> to rejoin.<br><span class="ml">നിങ്ങൾ മീറ്റിംഗിൽ നിന്ന് പുറത്തുപോയി. വീണ്ടും ചേരാൻ Join now അമർത്തുക.</span>',
      removed: '🚪 <b>You were removed from the call.</b> You may ask to join again.<br><span class="ml">നിങ്ങളെ മീറ്റിംഗിൽ നിന്ന് നീക്കി. വീണ്ടും അനുമതി ചോദിക്കാം.</span>',
      denied: '🚫 The admin has not let you into this meeting. Please contact the KNPL committee.<br><span class="ml">ഈ മീറ്റിംഗിൽ പ്രവേശനം അനുവദിച്ചിട്ടില്ല.</span>',
      ended: '🙏 <b>The meeting has ended.</b> Thank you for attending! Minutes will be shared in the group.<br><span class="ml">മീറ്റിംഗ് അവസാനിച്ചു. പങ്കെടുത്തതിന് നന്ദി!</span>',
      error: '⚠️ <b>Could not open the meeting room.</b> ' + esc(extra || '') + '<br><span class="ml">മീറ്റിംഗ് റൂം തുറക്കാനായില്ല – പേജ് റീലോഡ് ചെയ്യുക.</span>'
    };
    box.innerHTML = T[st] || '';
    $('jJoin').classList.toggle('hidden', !(['approved', 'left', 'dropped'].includes(st) && pass)); $('jJoin').textContent = st === 'left' || st === 'dropped' ? '▶ Rejoin · വീണ്ടും ചേരുക' : '▶ Join now · ഇപ്പോൾ ചേരുക';
    $('jAgain').classList.toggle('hidden', st !== 'removed');
  }

  /* ---------- live state ---------- */
  let last = null;
  async function refresh() {
    if (closedNow) return;
    try {
      const o = await api('mstate'); const s = o.state;
      if (!s) { $('jWhen').textContent = 'Meeting not found. Please use the link from the KNPL group.'; return; }
      last = o; (o.roster || []).forEach(r => roster[r.id] = r);
      $('jHeading').textContent = s.heading || 'Kerala Namboodiris Premier League'; $('jTitle').textContent = s.title; document.title = 'KNPL – ' + s.title;
      if (/^\d{4}-\d\d-\d\d$/.test(s.date || '')) { const [y, mo, d] = s.date.split('-').map(Number); s.date = new Date(y, mo - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
      if (/^\d\d:\d\d$/.test(s.time || '')) { let [h, mi] = s.time.split(':').map(Number); s.time = `${h % 12 || 12}:${String(mi).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; }
      $('jWhen').textContent = [s.date, s.time].filter(Boolean).join(' · ');
      const my = o.me || {};
      if (me) {
        let st = my.status === 'none' ? 'waiting' : my.status || me.status || 'waiting';
        if (my.status === 'none') api('checkin', { contactId: me.id, vk: me.vk || (who && who.vk) }).catch(() => {});
        if (my.room) { pass = my.room; roomErr = 0; }
        const todayIST = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
        if (s.date && s.date < todayIST && !KRoom.inCall) { inCallMark(false); showClosed((s.title || 'an earlier meeting') + ' · ' + s.date); return; }
        if (s.ended) { inCallMark(false); if (KRoom.inCall) { await KRoom.leave(); exitRoom(); } st = 'ended'; }
        else if (st === 'removed' || st === 'denied') { inCallMark(false); if (KRoom.inCall) { await KRoom.leave(); exitRoom(); } }
        else if (st === 'approved') {
          if (KRoom.inCall) st = 'incall';
          else if (my.roomError) { roomErr++; st = roomErr > 4 ? 'error' : 'notstarted'; }
          else if (s.notStarted || !my.room) st = 'notstarted';
          else if (gesture && lastStatus !== 'left') { st = 'incall'; enterRoom(my.room); }
        }
        if (lastStatus === 'left' && st === 'approved') st = 'left';
        else if (st === 'approved' && wasInCall()) st = 'dropped';
        if (st !== 'incall' && st !== lastStatus) setStatus(st, my.roomError);
        if (st !== 'incall') lastStatus = st;
        if (KRoom.inCall) { KRoom.setHand(!!my.hand); KRoom.setLock(!!s.micLock); }
        $('jHand').classList.add('hidden');
      }
      $('jAgenda').innerHTML = (s.agenda || []).map((a, i) => `<li class="${!s.notStarted && i === s.current ? 'now' : !s.notStarted && i < s.current ? 'done' : ''}">${esc(a)}${!s.notStarted && i === s.current ? ' <span class="live-tag">NOW</span>' : ''}</li>`).join('');
      renderNow(s); renderNotice(s, my);
      const tm = (s.scene && s.scene.data && s.scene.data.team) || { moderator: s.moderator, presenter: s.presenter };
      const person = (x, ic, lbl, cls) => x ? `<div class="jt ${cls}">${x.photo ? `<img src="${esc(x.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=jt-i>${ic}</span>'">` : `<span class="jt-i">${ic}</span>`}<div><small>${ic} ${lbl}</small><b>${esc(x.name)}</b></div>${cls === 'pres' ? '<span class="jt-live">● LIVE</span>' : ''}</div>` : '';
      const th = person(tm.presenter, '🎤', 'Presenting now · അവതരിപ്പിക്കുന്നത്', 'pres') + person(tm.moderator, '🛡', 'Admin · അഡ്മിൻ', 'mod');
      $('jTeam').innerHTML = th; $('jTeam').classList.toggle('hidden', !th || s.notStarted);
      const tok = my.ptok; $('jPres').classList.toggle('hidden', !tok);
      if (tok) { $('jPresGo').href = 'index.html?pt=' + encodeURIComponent(tok); $('jPresGo').removeAttribute('target'); }
      const inMeet = !!me && my.status === 'approved' && !s.ended;
      // results stay only while that slide is on screen; open polls/quizzes always show; members can close a card
      const sc = (s.scene && s.scene.name) || '';
      const pq = s.poll, zq = s.quiz;
      const pollOn = pq && (pq.state === 'open' || sc === 'poll') && seen.xp !== pq.id + ':' + pq.state + ':' + (pq.showResults ? 1 : 0);
      const quizOn = zq && (zq.state !== 'closed' || ['quiz', 'quizres', 'explain'].includes(sc)) && seen.xq !== zq.id + ':' + zq.state;
      renderPoll(inMeet && pollOn ? pq : null, o.results); renderQuiz(inMeet && quizOn ? zq : null, my.quiz, o.quizStats);
    } catch (e) { $('jWhen').textContent = e.message; }
  }
  function renderNow(s) {
    const card = $('jNowCard');
    if (s.notStarted) { card.classList.remove('hidden'); $('jNowLbl').textContent = 'Starts at · തുടങ്ങുന്നത്'; $('jNow').textContent = [s.date, s.time].filter(Boolean).join(' · '); $('jShown').innerHTML = ''; return; }
    card.classList.remove('hidden');
    $('jNowLbl').textContent = 'Now · ഇപ്പോൾ'; $('jNow').textContent = (s.agenda || [])[s.current] || '';
    const sc = s.scene || {}, d = sc.data || {};
    if (sc.name === 'answer' && d.qa) $('jShown').innerHTML = `<div class="j-ans"><div class="k-eyebrow">Question raised</div><b>${esc(d.qa.q)}</b><p>${esc(d.qa.a)}</p>${d.qa.why ? `<p class="small"><b>Why:</b> ${esc(d.qa.why)}</p>` : ''}${d.qa.ml ? `<p class="ml">${esc(d.qa.ml)}</p>` : ''}</div>`;
    else if (sc.name === 'explain' && d.ex) $('jShown').innerHTML = `<div class="j-ans"><div class="k-eyebrow">Q${d.ex.n} explained</div><b>${esc(d.ex.q)}</b><p class="ok">✔ ${esc(d.ex.correct)}</p><p>${esc(d.ex.en)}</p>${d.ex.ml ? `<p class="ml">${esc(d.ex.ml)}</p>` : ''}</div>`;
    else if (sc.name === 'break') $('jShown').innerHTML = '<div class="j-ans">☕ Short break – we\'ll be right back. · ചെറിയ ഇടവേള.</div>';
    else $('jShown').innerHTML = '';
  }
  function renderNotice(s, m) {
    const n = m.notice, box = $('jNotice'); let html = '', cls = '';
    if (n && n.at > (seen.n || 0)) {
      if (n.type === 'floor') { if (KRoom.inCall && box.dataset.at !== String(n.at)) { box.dataset.at = n.at; seen.n = n.at; store('knpl.md.seen.' + mid, seen); KRoom.askUnmute('🎤 <b>Your turn!</b> Tap Unmute and speak.<br><span class="ml">നിങ്ങളുടെ ഊഴം – Unmute അമർത്തി സംസാരിക്കുക.</span>'); return; } html = '🎤 <b>Your turn!</b> Tap <b>Mic</b> and speak.<br><span class="ml">നിങ്ങളുടെ ഊഴം – മൈക്ക് ഓൺ ചെയ്ത് സംസാരിക്കുക.</span>'; cls = 'go'; }
      if (n.type === 'mute') { html = '🔇 <b>Please mute your mic.</b><br><span class="ml">ദയവായി മൈക്ക് മ്യൂട്ട് ചെയ്യുക.</span>'; cls = 'stop'; }
      if (n.type === 'done') { html = '🙏 Thank you! Please mute your mic now.<br><span class="ml">നന്ദി! ഇനി മൈക്ക് മ്യൂട്ട് ചെയ്യുക.</span>'; cls = 'stop'; }
      if (n.type === 'presenter') { html = '🎤 <b>You are the presenter now!</b> Tap "Open presenter console" below.<br><span class="ml">നിങ്ങളാണ് ഇപ്പോൾ അവതാരകൻ – താഴെയുള്ള ബട്ടൺ അമർത്തുക.</span>'; cls = 'go'; }
      if (n.type === 'presenterOff') { html = '🙏 Thank you! Your presenter turn has ended.<br><span class="ml">നന്ദി! അവതരണം പൂർത്തിയായി.</span>'; cls = 'stop'; }
      if (n.type === 'unmute') { html = '🎤 You may unmute and speak.<br><span class="ml">മൈക്ക് ഓൺ ചെയ്ത് സംസാരിക്കാം.</span>'; cls = 'go'; }
      if (html && box.dataset.at !== String(n.at) && navigator.vibrate) navigator.vibrate([120, 80, 120]);
      box.dataset.at = n.at;
    } else if (s.muteAllAt && s.muteAllAt > (seen.all || 0)) { html = '🔇 <b>Please keep your mic muted</b> unless the admin calls you.<br><span class="ml">അഡ്മിൻ വിളിക്കുമ്പോഴല്ലാതെ മൈക്ക് മ്യൂട്ട് ചെയ്യുക.</span>'; cls = 'stop'; box.dataset.all = s.muteAllAt; }
    if (!html) { box.classList.add('hidden'); return; }
    box.className = 'j-notice ' + cls; box.innerHTML = html + '<button class="j-ok-btn" id="jNoticeOk">OK</button>';
    $('jNoticeOk').onclick = () => { if (box.dataset.at) seen.n = +box.dataset.at; if (box.dataset.all) seen.all = +box.dataset.all; store('knpl.md.seen.' + mid, seen); box.classList.add('hidden'); };
  }

  /* ---------- raise hand ---------- */
  let handState = '';
  function renderHand(h) {
    handState = h || ''; const b = $('jHand');
    b.classList.toggle('up', handState === 'up'); b.classList.toggle('floor', handState === 'floor');
    $('jHandTxt').textContent = handState === 'floor' ? 'Speaking · lower hand' : handState === 'up' ? 'Hand raised · lower' : 'Raise hand';
  }
  $('jHand').onclick = async () => {
    if (!me) return;
    if (handState) { try { await api('hand', { up: false }); renderHand(''); toast('Hand lowered.'); } catch (e) { toast(e.message, 4000); } return; }
    $('handQ').value = ''; $('handDlg').showModal();
  };
  $('handCancel').onclick = () => $('handDlg').close();
  $('handGo').onclick = async () => {
    try { await api('hand', { up: true, q: $('handQ').value.trim(), name: me.name, role: me.role, team: me.team }); $('handDlg').close(); renderHand('up'); toast('✋ Hand raised – the presenter will call you. · കൈ ഉയർത്തി'); if (navigator.vibrate) navigator.vibrate(40); }
    catch (e) { toast(e.message, 4000); }
  };

  /* members can close a poll / quiz card (it comes back if a new one starts) */
  ['jPoll', 'jQuiz'].forEach(id => { const x = document.createElement('button'); x.className = 'j-x'; x.title = 'Close'; x.textContent = '✕'; $(id).prepend(x);
    x.onclick = () => { const st = last && last.state; if (!st) return; if (id === 'jPoll' && st.poll) seen.xp = st.poll.id + ':' + st.poll.state + ':' + (st.poll.showResults ? 1 : 0); if (id === 'jQuiz' && st.quiz) seen.xq = st.quiz.id + ':' + st.quiz.state; store('knpl.md.seen.' + mid, seen); $(id).classList.add('hidden'); }; });

  /* ---------- poll ---------- */
  function renderPoll(p, res) {
    const box = $('jPoll'); if (!p) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden'); $('jPollQ').textContent = p.q;
    const mine = voted[p.id];
    $('jPollState').textContent = p.state === 'open' ? '● Live poll – tap to vote · വോട്ട് ചെയ്യുക' : 'Poll result · ഫലം';
    if (p.state === 'open' && !mine) {
      if (!me) { $('jOpts').innerHTML = '<p class="small">Check in first to vote. · വോട്ട് ചെയ്യാൻ ആദ്യം ചെക്ക്-ഇൻ ചെയ്യുക.</p>'; $('jPollMsg').textContent = ''; return; }
      if (!$('jOpts').querySelector('.j-opt') || $('jOpts').dataset.p !== p.id) $('jOpts').innerHTML = p.options.map(o => `<button class="j-opt" data-o="${esc(o)}">${esc(o)}</button>`).join('');
      $('jOpts').dataset.p = p.id; $('jPollMsg').textContent = 'One vote per person. · ഒരാൾക്ക് ഒരു വോട്ട്.';
    } else if (res && p.showResults) {
      const tot = res.total || 0; $('jOpts').dataset.p = '';
      $('jOpts').innerHTML = p.options.map(o => { const c = (res.counts || {})[o] || 0, pc = tot ? Math.round(c * 100 / tot) : 0; return `<div class="pbar ${mine === o ? 'mine' : ''}"><div class="pbar-t"><span>${esc(o)}${mine === o ? ' ✓' : ''}</span><b>${pc}%</b></div><div class="pbar-b"><i style="width:${pc}%"></i></div></div>`; }).join('');
      $('jPollMsg').textContent = `${tot} votes`;
    } else { $('jOpts').dataset.p = ''; $('jOpts').innerHTML = `<div class="j-voted">✓ You voted: <b>${esc(mine || '')}</b></div>`; $('jPollMsg').textContent = 'Results will be shown by the presenter. · ഫലം അവതാരകൻ കാണിക്കും.'; }
  }
  $('jOpts').onclick = async e => {
    const b = e.target.closest('[data-o]'); if (!b || !last || !last.state.poll) return;
    const p = last.state.poll; document.querySelectorAll('.j-opt').forEach(x => x.disabled = true);
    try { await api('vote', { pollId: p.id, option: b.dataset.o, name: me.name }); voted[p.id] = b.dataset.o; store('knpl.md.voted', voted); toast('Vote recorded ✓'); renderPoll(p, null); }
    catch (err) { toast(err.message, 4000); document.querySelectorAll('.j-opt').forEach(x => x.disabled = false); }
  };

  /* ---------- quiz ---------- */
  let qa = { id: '', i: 0, ans: [] };
  function renderQuiz(q, mine, stats) {
    const box = $('jQuiz'), body = $('jQuizBody'); if (!q) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden'); $('jQuizLbl').textContent = `${q.title || 'Quick quiz'} · ക്വിസ്`;
    if (!me) { body.innerHTML = '<p class="small">Check in first to take the quiz. · ക്വിസിൽ പങ്കെടുക്കാൻ ആദ്യം ചെക്ക്-ഇൻ ചെയ്യുക.</p>'; return; }
    if (q.state === 'closed') {
      const ans = (mine && mine.answers) || [];
      body.innerHTML = (mine ? `<div class="j-score"><b>${mine.score}/${mine.total}</b><span>Your score · നിങ്ങളുടെ സ്കോർ</span></div>` : '<p class="small muted">You did not answer this quiz.</p>') +
        q.questions.map((x, i) => { const ok = ans[i] === (q.answers || [])[i];
          return `<div class="j-qr ${mine ? ok ? 'ok' : 'bad' : ''}"><b>Q${i + 1}. ${esc(x.q)}</b>${x.qm ? `<div class="ml small">${esc(x.qm)}</div>` : ''}<div class="small">✔ ${esc(x.options[(q.answers || [])[i]] || '')}${mine && !ok && ans[i] >= 0 ? ` · <span class="err">your answer: ${esc(x.options[ans[i]] || '–')}</span>` : ''}${stats ? ` · <span class="muted">${stats[i]}% got it right</span>` : ''}</div></div>`; }).join('');
      return;
    }
    if (mine) { body.innerHTML = '<div class="j-voted">✓ Answers submitted. Your score appears when the presenter closes the quiz. · ഉത്തരങ്ങൾ സമർപ്പിച്ചു.</div>'; return; }
    if (qa.id !== q.id) qa = load('knpl.md.qz.' + q.id, { id: q.id, i: 0, ans: [] });
    const n = q.questions.length, i = Math.min(qa.i, n - 1), x = q.questions[i];
    if (body.dataset.k === q.id + ':' + i + ':' + (qa.ans[i] ?? '')) return;
    body.dataset.k = q.id + ':' + i + ':' + (qa.ans[i] ?? '');
    body.innerHTML = `<div class="j-qprog"><span>Question ${i + 1} of ${n}</span><div class="q-bar"><i style="width:${Math.round(i * 100 / n)}%"></i></div></div>
      <h2 class="j-qq">${esc(x.q)}</h2>${x.qm ? `<p class="ml j-qm">${esc(x.qm)}</p>` : ''}
      <div class="j-opts">${x.options.map((o, j) => `<button class="j-opt ${qa.ans[i] === j ? 'sel' : ''}" data-qo="${j}">${esc(o)}${(x.optionsMl || [])[j] ? `<small class="ml">${esc(x.optionsMl[j])}</small>` : ''}</button>`).join('')}</div>
      <div class="j-qnav">${i > 0 ? '<button class="btn" data-qback>‹ Back</button>' : '<span></span>'}${i < n - 1 ? `<button class="btn primary" data-qnext ${qa.ans[i] == null ? 'disabled' : ''}>Next ›</button>` : `<button class="btn gold" data-qsubmit ${qa.ans.filter(a => a != null).length < n ? 'disabled' : ''}>✅ Submit answers</button>`}</div>`;
  }
  $('jQuizBody').onclick = async e => {
    const q = last && last.state.quiz; if (!q) return; const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.qo != null) { qa.ans[Math.min(qa.i, q.questions.length - 1)] = +t.dataset.qo; if (qa.i < q.questions.length - 1) setTimeout(() => { qa.i++; save(); }, 250); save(); }
    if (t.dataset.qnext != null) { qa.i++; save(); }
    if (t.dataset.qback != null) { qa.i = Math.max(0, qa.i - 1); save(); }
    if (t.dataset.qsubmit != null) {
      t.disabled = true;
      try { await api('quizSubmit', { quizId: q.id, answers: qa.ans, name: me.name, contactId: me.id }); toast('Submitted ✓ · സമർപ്പിച്ചു'); refresh(); }
      catch (err) { toast(err.message, 4000); t.disabled = false; }
    }
    function save() { store('knpl.md.qz.' + qa.id, qa); renderQuiz(q, null, null); }
  };

  /* ---------- start ---------- */
  if (!mid) { $('jWhen').textContent = 'This link is incomplete. Please use the link shared in the KNPL group.'; $('jIdent').classList.add('hidden'); return; }
  /* old meeting links are closed: nobody can check in or join through them, they are pointed to today's link */
  let closedNow = false;
  function showClosed(label) {
    closedNow = true;
    document.querySelectorAll('.j-card').forEach(x => x.classList.add('hidden'));
    let c = $('jClosed'); if (!c) { c = document.createElement('section'); c.id = 'jClosed'; c.className = 'card j-card j-closed'; $('jIdent').parentNode.insertBefore(c, $('jIdent')); }
    c.classList.remove('hidden');
    c.innerHTML = `<div class="j-closed-ic">🔒</div><h2>This meeting link is closed.</h2>
      <p>${label ? `This link was for <b>${esc(label)}</b>, which is over. ` : ''}Please use the <b>latest meeting link</b> shared in the KNPL group / Check your mail.</p>
      <p class="ml">ഈ ലിങ്ക് ${label ? esc(label) + ' ന്റേതാണ്, അത് കഴിഞ്ഞു. ' : 'ഇപ്പോൾ ഉപയോഗത്തിലില്ല. '}KNPL ഗ്രൂപ്പിൽ പങ്കുവെച്ച / മെയിലിൽ വന്ന <b>പുതിയ മീറ്റിംഗ് ലിങ്ക്</b> ഉപയോഗിക്കുക.</p>`;
  }
  let closedLabel = null;
  try { const cj = await (await fetch('closed.json?t=' + Date.now(), { cache: 'no-store' })).json(); if (cj && cj[mid]) closedLabel = cj[mid]; } catch (e) {}
  if (closedLabel != null) { inCallMark(false); showClosed(closedLabel); return; }
  if (me && !me.email && !me.mail) { me = null; localStorage.removeItem(meKey); }
  if (me) showDone();
  else if (cParam) { step(''); api('who', { c: cParam }).then(o => { if (o.found) showConfirm(o.contact, ''); else step('jMailStep'); }).catch(e => { step('jMailStep'); $('fErr').textContent = e.message; }); }
  else if (who && who.id) showConfirm(who, '');
  else step('jMailStep');
  refresh();
  // light on the backend with 60 people: in the room, changes arrive as a nudge from the admin, so we check rarely
  (function loop() {
    const ms = KRoom.inCall ? 12000 : lastStatus === 'waiting' ? 4000 : 7000;
    setTimeout(async () => { if (document.visibilityState === 'visible' || KRoom.inCall) { try { await refresh(); } catch (e) {} } loop(); }, ms + Math.floor(Math.random() * 2000));
  })();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
  window.addEventListener('beforeunload', e => { if (KRoom.inCall) { e.preventDefault(); e.returnValue = ''; } });
})();
