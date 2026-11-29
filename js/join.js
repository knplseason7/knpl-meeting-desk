/* KNPL Meeting – members' page: check in, raise hand, vote, quiz */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, ms = 3000) => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); };
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const P = new URLSearchParams(location.search), mid = P.get('m') || '', cParam = P.get('c') || '';
  if (P.get('b')) try { localStorage.setItem('knpl.md.backend', P.get('b')); } catch (e) {}
  const BACKEND = window.TD_BACKEND || P.get('b') || localStorage.getItem('knpl.md.backend') || '';
  let dev = localStorage.getItem('knpl.md.dev'); if (!dev) { dev = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('knpl.md.dev', dev); }
  const meKey = 'knpl.md.me.' + mid; let me = null; try { me = JSON.parse(localStorage.getItem(meKey)); } catch (e) {}
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  let voted = load('knpl.md.voted', {}), seen = load('knpl.md.seen.' + mid, {});
  const ICON = window.KNPL_ROLE_ICON || {}, RML = window.KNPL_ROLE_ML || {};

  async function api(action, extra) {
    if (!BACKEND) throw new Error('This page is not set up yet. Please tell the KNPL committee.');
    const r = await fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, meetingId: mid, deviceId: dev }, extra || {})) });
    const o = await r.json(); if (!o.ok) throw new Error(o.error || 'Something went wrong'); return o;
  }

  /* ---------- identify & check in ---------- */
  $('fRole').innerHTML = KNPL_ROLES.map(r => `<option value="${esc(r)}">${esc(r)}${RML[r] ? ' · ' + RML[r] : ''}</option>`).join('');
  $('fTeam').innerHTML = '<option value="">– Select team –</option>' + KNPL_TEAMS.map(t => `<option>${t}</option>`).join('') + '<option>Not in a team</option>';
  const teamNeeded = () => (window.KNPL_TEAM_ROLES || []).includes($('fRole').value);
  $('fRole').onchange = () => $('fTeamL').classList.toggle('hidden', !teamNeeded()); $('fRole').onchange();
  let found = null;
  const step = s => { $('jConfirm').classList.toggle('hidden', s !== 'confirm'); $('jPhoneStep').classList.toggle('hidden', s !== 'phone'); $('jNewStep').classList.toggle('hidden', s !== 'new'); $('fErr').textContent = ''; };
  function showConfirm(c) { found = c; $('jWhoPhoto').innerHTML = c.photo ? `<img src="${esc(c.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''; $('jWhoName').textContent = c.name; $('jWhoRole').textContent = [c.role, c.team].filter(Boolean).join(' · '); step('confirm'); }
  $('fNext').onclick = async () => {
    const ph = $('fPhone').value.replace(/\D/g, ''); if (ph.length < 10) { $('fErr').textContent = 'Please enter your 10-digit WhatsApp number. · 10 അക്ക നമ്പർ നൽകുക.'; return; }
    $('fNext').disabled = true;
    try { const o = await api('who', { phone: ph }); if (o.found) showConfirm(o.contact); else step('new'); }
    catch (e) { $('fErr').textContent = e.message; } finally { $('fNext').disabled = false; }
  };
  $('jNotMe').onclick = () => { found = null; step('phone'); };
  let pending = null;
  async function doCheckin(payload) {
    try {
      const o = await api('checkin', payload);
      if (o.needMail) { pending = { contactId: o.contact.id }; step(''); $('jMailStep').classList.remove('hidden'); $('jIdentName') && 0; setTimeout(() => $('fEmail').focus(), 50); return; }
      me = o.contact; me.status = o.status; store(meKey, me); showDone(); toast('Checked in ✓ · ഹാജർ രേഖപ്പെടുത്തി'); if (navigator.vibrate) navigator.vibrate(60); refresh();
    } catch (e) { $('fErr').textContent = e.message; }
  }
  $('fMailGo').onclick = async () => {
    const email = $('fEmail').value.trim(); $('fErr').textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { $('fErr').textContent = 'Please enter a valid mail ID. · ശരിയായ മെയിൽ ഐഡി നൽകുക.'; return; }
    if (!$('fAck').checked) { $('fErr').textContent = 'Please tick the confirmation. · ഉറപ്പ് ടിക്ക് ചെയ്യുക.'; return; }
    $('fMailGo').disabled = true; await doCheckin({ contactId: pending.contactId, email, ack: true }); $('fMailGo').disabled = false;
  };
  $('jYes').onclick = async () => { $('jYes').disabled = true; await doCheckin({ contactId: found.id }); $('jYes').disabled = false; };
  $('fGo').onclick = async () => {
    const name = $('fName').value.trim(); if (name.length < 2) { $('fErr').textContent = 'Please enter your name. · പേര് നൽകുക.'; return; }
    if (teamNeeded() && !$('fTeam').value) { $('fErr').textContent = 'Please choose your team. · ടീം തിരഞ്ഞെടുക്കുക.'; return; }
    $('fGo').disabled = true;
    await doCheckin({ phone: $('fPhone').value, name, role: $('fRole').value, team: teamNeeded() ? $('fTeam').value : '' });
    $('fGo').disabled = false;
  };
  function showDone() {
    $('jIdent').classList.add('hidden'); $('jDone').classList.remove('hidden');
    $('jHello').textContent = `Namaskaram, ${first(me.name)}!`;
    if (me.photo) $('jAv').innerHTML = `<img src="${esc(me.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.textContent='${ICON[me.role] || '🙂'}'">`; else $('jAv').textContent = ICON[me.role] || '🙂';
    $('jMail').innerHTML = `📧 Your meeting mail ID: <b>${esc(me.email || '')}</b>`;
  }

  /* ---------- live state ---------- */
  let last = null;
  async function refresh() {
    try {
      const o = await api('mstate'); const s = o.state;
      if (!s) { $('jWhen').textContent = 'Meeting not found. Please use the link from the KNPL group.'; return; }
      last = o;
      $('jHeading').textContent = s.heading || 'Kerala Namboodiris Premier League'; $('jTitle').textContent = s.title; document.title = 'KNPL – ' + s.title;
      if (/^\d{4}-\d\d-\d\d$/.test(s.date || '')) { const [y, mo, d] = s.date.split('-').map(Number); s.date = new Date(y, mo - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
      if (/^\d\d:\d\d$/.test(s.time || '')) { let [h, mi] = s.time.split(':').map(Number); s.time = `${h % 12 || 12}:${String(mi).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; }
      $('jWhen').textContent = [s.date, s.time].filter(Boolean).join(' · ');
      const my = o.me || {};
      if (me) {
        const st = my.status === 'none' ? 'waiting' : my.status || me.status || 'waiting';
        if (my.status === 'none') { api('checkin', { contactId: me.id }).catch(() => {}); }
        $('jStatus').className = 'j-status ' + st;
        $('jStatus').innerHTML = st === 'approved' ? '✅ <b>You are in.</b> Join Google Meet with your meeting mail ID – you will enter directly.<br><span class="ml">നിങ്ങൾക്ക് പ്രവേശനം ലഭിച്ചു. മീറ്റിംഗ് മെയിൽ ഐഡി ഉപയോഗിച്ച് Google Meet-ൽ ചേരുക.</span>'
          : st === 'denied' ? '🚫 The moderator has not admitted you to this meeting. Please contact the KNPL committee.<br><span class="ml">ഈ മീറ്റിംഗിൽ പ്രവേശനം അനുവദിച്ചിട്ടില്ല.</span>'
          : '⏳ <b>Waiting room.</b> The moderator will let you in shortly – keep this page open.<br><span class="ml">കാത്തിരിപ്പ് മുറി – മോഡറേറ്റർ ഉടൻ പ്രവേശിപ്പിക്കും. ഈ പേജ് തുറന്നുവെക്കുക.</span>';
        if (st === 'approved' && my.meet) { $('jMeet').href = my.meet; $('jMeet').classList.remove('hidden'); if (!seen.in) { seen.in = 1; store('knpl.md.seen.' + mid, seen); if (navigator.vibrate) navigator.vibrate([80, 60, 80]); toast('✅ You are in! Tap Join Google Meet.', 5000); } }
        else $('jMeet').classList.add('hidden');
        $('jHand').classList.toggle('hidden', st !== 'approved');
      }
      $('jAgenda').innerHTML = (s.agenda || []).map((a, i) => `<li class="${!s.notStarted && i === s.current ? 'now' : !s.notStarted && i < s.current ? 'done' : ''}">${esc(a)}${!s.notStarted && i === s.current ? ' <span class="live-tag">NOW</span>' : ''}</li>`).join('');
      renderNow(s); renderNotice(s, o.me || {}); renderHand((o.me || {}).hand);
      const tm = (s.scene && s.scene.data && s.scene.data.team) || { moderator: s.moderator, presenter: s.presenter };
      const person = (x, ic, lbl, cls) => x ? `<div class="jt ${cls}">${x.photo ? `<img src="${esc(x.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=jt-i>${ic}</span>'">` : `<span class="jt-i">${ic}</span>`}<div><small>${ic} ${lbl}</small><b>${esc(x.name)}</b></div>${cls === 'pres' ? '<span class="jt-live">● LIVE</span>' : ''}</div>` : '';
      const th = person(tm.presenter, '🎤', 'Presenting now · അവതരിപ്പിക്കുന്നത്', 'pres') + person(tm.moderator, '🛡', 'Moderator · മോഡറേറ്റർ', 'mod');
      $('jTeam').innerHTML = th; $('jTeam').classList.toggle('hidden', !th || s.notStarted);
      const tok = (o.me || {}).ptok; $('jPres').classList.toggle('hidden', !tok);
      if (tok) $('jPresGo').href = 'index.html?pt=' + encodeURIComponent(tok);
      const inMeet = !me || (o.me || {}).status === 'approved';
      renderPoll(inMeet ? s.poll : null, o.results); renderQuiz(inMeet ? s.quiz : null, (o.me || {}).quiz, o.quizStats);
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
      if (n.type === 'floor') { html = '🎤 <b>Your turn!</b> Unmute your mic in Google Meet and speak.<br><span class="ml">നിങ്ങളുടെ ഊഴം – Google Meet-ൽ മൈക്ക് ഓൺ ചെയ്ത് സംസാരിക്കുക.</span>'; cls = 'go'; }
      if (n.type === 'mute') { html = '🔇 <b>Please mute your mic</b> in Google Meet.<br><span class="ml">ദയവായി Google Meet-ൽ മൈക്ക് മ്യൂട്ട് ചെയ്യുക.</span>'; cls = 'stop'; }
      if (n.type === 'done') { html = '🙏 Thank you! Please mute your mic now.<br><span class="ml">നന്ദി! ഇനി മൈക്ക് മ്യൂട്ട് ചെയ്യുക.</span>'; cls = 'stop'; }
      if (n.type === 'presenter') { html = '🎤 <b>You are the presenter now!</b> Tap "Open presenter console" below.<br><span class="ml">നിങ്ങളാണ് ഇപ്പോൾ അവതാരകൻ – താഴെയുള്ള ബട്ടൺ അമർത്തുക.</span>'; cls = 'go'; }
      if (n.type === 'presenterOff') { html = '🙏 Thank you! Your presenter turn has ended.<br><span class="ml">നന്ദി! അവതരണം പൂർത്തിയായി.</span>'; cls = 'stop'; }
      if (n.type === 'unmute') { html = '🎤 You may unmute and speak.<br><span class="ml">മൈക്ക് ഓൺ ചെയ്ത് സംസാരിക്കാം.</span>'; cls = 'go'; }
      if (html && box.dataset.at !== String(n.at) && navigator.vibrate) navigator.vibrate([120, 80, 120]);
      box.dataset.at = n.at;
    } else if (s.muteAllAt && s.muteAllAt > (seen.all || 0)) { html = '🔇 <b>Please keep your mic muted</b> unless the presenter calls you.<br><span class="ml">അവതാരകൻ വിളിക്കുമ്പോഴല്ലാതെ മൈക്ക് മ്യൂട്ട് ചെയ്യുക.</span>'; cls = 'stop'; box.dataset.all = s.muteAllAt; }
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
  if (me && !me.email) { me = null; localStorage.removeItem(meKey); }
  if (me) showDone();
  else if (cParam) { api('who', { c: cParam }).then(o => { if (o.found) showConfirm(o.contact); else step('phone'); }).catch(e => { $('fErr').textContent = e.message; }); step(''); }
  else step('phone');
  refresh();
  setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 5000 + Math.floor(Math.random() * 1500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
})();
