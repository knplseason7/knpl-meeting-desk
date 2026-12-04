/* KNPL Meeting Desk – presenter / moderator console */
(() => {
  const $ = id => document.getElementById(id);
  const S = () => Store.s;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtD = s => s ? parseD(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const fmtT = t => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${pad(m)} ${ap}`; };
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const digits = s => String(s || '').replace(/\D/g, '');
  const last10 = s => digits(s).slice(-10);
  const base = () => location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  const joinUrl = m => base() + 'join.html?m=' + encodeURIComponent(m.id); // one common link for everyone
  const ROLES = window.KNPL_ROLES, ICON = window.KNPL_ROLE_ICON || {};
  const initials = n => String(n || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const driveThumb = u => { const m = String(u || '').match(/[-\w]{25,}/); return m ? 'https://lh3.googleusercontent.com/d/' + m[0] + '=w200' : ''; };
  window.avFail = img => { const s = document.createElement('span'); s.className = img.className + ' ini'; s.textContent = img.dataset.i; img.replaceWith(s); };
  const av = (c, cls) => { const src = c && (c.photo || driveThumb(c.photoSrc)); const i = esc(initials(c && c.name)); return src ? `<img class="av ${cls || ''}" src="${esc(src)}" data-i="${i}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="avFail(this)">` : `<span class="av ini ${cls || ''}">${i}</span>`; };
  const titleCase = n => String(n || '').trim().replace(/\s+/g, ' ').split(' ').map(w => w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  const myId = (() => { let v = sessionStorage.getItem('knpl.md.cid'); if (!v) { v = Math.random().toString(36).slice(2, 9); sessionStorage.setItem('knpl.md.cid', v); } return v; })();
  let ME = null; // presenter signed in with a code: {name, role, code}
  const meRole = () => { const r = ME ? ME.role : $('meRole').value; return r === 'Moderator' ? 'Admin' : r; };
  const pmode = () => !!ME;
  let PT = null; // presenter pass for one meeting
  const mine = m => !ME || ME.role === 'Moderator' || m.ownerCode === ME.code || [m.presenter, m.moderator].some(n => n && n.trim().toLowerCase() === ME.name.trim().toLowerCase());
  function ensure() {
    const s = S(); s.meetings = s.meetings || []; s.contacts = s.contacts || [];
    s.settings = Object.assign({ brand: 'KNPL · Kerala Namboodiris Premier League', presenter: '', heading: 'KNPL-7 Playbook Series', cc: '91', secret: window.KNPL_SECRET_DEFAULT || '' }, s.settings);
  }
  const mt = id => S().meetings.find(m => m.id === id);
  const fixedMod = () => S().settings && S().settings.moderatorId ? S().contacts.find(c => c.id === S().settings.moderatorId) : null;
  const contact = id => S().contacts.find(c => c.id === id);
  let cur = null;
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('knpl-md') : null;
  let lastTyping = 0; document.addEventListener('input', () => { lastTyping = Date.now(); }, true);
  /* stamp each changed meeting so the server keeps the newest copy of every meeting */
  const snap = {};
  const _save = Store.save;
  Store.save = () => { (S().meetings || []).forEach(m => { const { u, ...rest } = m; const j = JSON.stringify(rest); if (snap[m.id] !== j) { if (snap[m.id] !== undefined) m.u = Date.now(); snap[m.id] = j; } }); _save(); };
  const ai = (action, p) => Store.call(action, Object.assign({ secret: S().settings.secret || '' }, p));

  /* ---------- navigation ---------- */
  function show(v) {
    document.querySelectorAll('.view').forEach(x => x.classList.toggle('active', x.id === 'view-' + v));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    document.body.dataset.view = v;
    ({ meetings: renderMeetings, live: renderLive, people: renderPeople, kb: () => { if (Store.conn.url && !kbLoaded) refreshKb(); }, settings: renderSettings }[v] || (() => {}))();
    try { sessionStorage.setItem('knpl.md.view', v); } catch (e) {}
    window.scrollTo(0, 0);
  }
  $('nav').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.view); };
  try { $('meRole').value = localStorage.getItem('knpl.md.me') || 'Presenter'; } catch (e) {}
  $('meRole').onchange = () => { try { localStorage.setItem('knpl.md.me', meRole()); } catch (e) {} greet(); };
  function greet() { const h = new Date().getHours(); const n = first(ME ? ME.name : S().settings.presenter); $('greet').textContent = `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}${n ? ', ' + n : ''} 🙏`; }

  /* ================= MEETINGS ================= */
  function renderMeetings() {
    greet();
    const list = S().meetings.filter(mine).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const up = list.filter(m => m.date >= today()).reverse(), past = list.filter(m => m.date < today());
    const card = m => {
      const inv = (m.invitees || []).length;
      return `<div class="card m-card ${m.id === cur ? 'is-live' : ''}">
        <div class="m-top"><span class="m-type">${esc(m.type)}</span>${m.id === cur ? '<span class="badge absent">● LIVE</span>' : m.date === today() ? '<span class="badge present">Today</span>' : ''}</div>
        ${m.heading ? `<div class="m-heading">${esc(m.heading)}</div>` : ''}
        <h3>${esc(m.title)}</h3>
        <div class="muted small">📅 ${fmtD(m.date)} · ⏰ ${fmtT(m.time)} · ${m.dur || 60} min${m.presenter ? ' · 🎤 ' + esc(m.presenter) : ''}${m.moderator ? ' · 🛡 Admin ' + esc(m.moderator) : ''}</div>
        ${(m.timeHistory || []).length ? `<div class="small m-resched">⏰ Rescheduled from ${fmtD(m.timeHistory.slice(-1)[0].date)} ${fmtT(m.timeHistory.slice(-1)[0].time)}</div>` : ''}
        <ol class="m-agenda">${(m.agenda || []).slice(0, 6).map(a => `<li>${esc(a.t)}</li>`).join('')}</ol>
        <div class="small muted">👥 ${inv ? inv + ' invited' : 'No invitees yet'}${m.attCount ? ' · ✅ ' + m.attCount + ' attended' : ''}</div>
        <div class="row-gap wrap">
          <button class="btn primary sm" data-open="${m.id}">▶ Open console</button>
          <button class="btn sm gold" data-share="${m.id}">📲 Share</button>
          <button class="btn sm" data-edit="${m.id}">✏️ Edit / timing</button>
          ${m.mom ? `<button class="btn sm" data-mom="${m.id}">📄 Minutes</button>` : ''}
          ${m.guide ? `<button class="btn sm" data-guide="${m.id}">📘 Guide</button>` : ''}
        </div></div>`;
    };
    $('meetingList').innerHTML = (ME ? `<div class="p-hello">${ME.role === 'Moderator' ? '🛡' : '🎤'} Your meetings as <b>${esc(ME.role === 'Moderator' ? 'Admin' : ME.role)}</b> – ${esc(ME.name)}. Press <b>+ New meeting</b> to plan one; the meeting room opens on this page when you start the meeting.</div>` : '') + (up.length ? `<h2 class="sec">Upcoming</h2><div class="m-grid">${up.map(card).join('')}</div>` : `<div class="empty welcome">No upcoming meetings yet.<br>Press <b>+ New meeting</b> to plan one – heading, agenda and invitees.</div>`) +
      (past.length ? `<h2 class="sec">Past meetings</h2><div class="m-grid">${past.map(card).join('')}</div>` : '');
  }
  $('meetingList').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.open) openLive(b.dataset.open);
    if (b.dataset.edit) openMeeting(b.dataset.edit);
    if (b.dataset.share) openShare(mt(b.dataset.share), 'invite');
    if (b.dataset.joinmeet) window.open(mt(b.dataset.joinmeet).meet, '_blank', 'noopener');
    if (b.dataset.mkmeet) { await createMeet(mt(b.dataset.mkmeet)); renderMeetings(); }
    if (b.dataset.mom) { cur = b.dataset.mom; openMom(); }
    if (b.dataset.guide) { cur = b.dataset.guide; openGuide(); }
  };

  const mDlg = $('mDlg'), mForm = $('mForm'); let editing = null;
  function agRow(a = {}) {
    const d = document.createElement('div'); d.className = 'ag-row';
    d.innerHTML = `<input class="ag-t" placeholder="Agenda item / topic" value="${esc(a.t || '')}"><input class="ag-w" placeholder="Presented by" value="${esc(a.who || '')}"><input class="ag-m" type="number" min="0" placeholder="min" value="${esc(a.mins || '')}"><button type="button" class="btn sm" title="Remove">✕</button>`;
    d.querySelector('button').onclick = () => d.remove(); $('agRows').appendChild(d);
  }
  $('agAddRow').onclick = () => agRow();
  function openMeeting(id) {
    editing = id ? mt(id) : null;
    const m = editing || { heading: S().settings.heading, type: 'Franchise Owners', date: today(), time: '20:30', dur: 60, presenter: ME && ME.role === 'Presenter' ? ME.name : S().settings.presenter, moderator: fixedMod() ? fixedMod().name : ME && ME.role === 'Moderator' ? ME.name : '', agenda: [{ t: 'Welcome & opening remarks' }] };
    ['heading', 'title', 'subheading', 'type', 'presenter', 'moderator', 'date', 'time', 'dur', 'meet'].forEach(k => mForm[k].value = m[k] ?? '');
    mForm.autoAdmit.checked = m.autoAdmit !== false;
    $('agRows').innerHTML = ''; (m.agenda || []).forEach(agRow); if (!(m.agenda || []).length) agRow();
    if (fixedMod()) { mForm.moderator.value = fixedMod().name; } mForm.moderator.readOnly = !!fixedMod(); mForm.moderator.title = fixedMod() ? 'Fixed in Settings → Admin for all meetings' : '';
    $('mDlgTitle').textContent = id ? 'Edit meeting / change timing' : 'New meeting'; $('mDelete').classList.toggle('hidden', !id || pmode());
    mDlg.showModal();
  }
  $('btnNewMeeting').onclick = () => openMeeting(null);
  $('mCancel').onclick = () => mDlg.close();
  mForm.onsubmit = async e => {
    e.preventDefault();
    const o = {}; ['heading', 'title', 'subheading', 'type', 'presenter', 'moderator', 'date', 'time', 'meet'].forEach(k => o[k] = mForm[k].value.trim()); o.dur = +mForm.dur.value || 60; o.autoAdmit = mForm.autoAdmit.checked;
    const old = editing ? editing.agenda || [] : [];
    o.agenda = [...$('agRows').querySelectorAll('.ag-row')].map((r, i) => {
      const t = r.querySelector('.ag-t').value.trim(); if (!t) return null;
      const prev = old.find(a => a.t === t) || old[i] || {};
      return Object.assign({ id: prev.id || Store.uid(), notes: '', decisions: '', actions: '' }, prev, { t, who: r.querySelector('.ag-w').value.trim(), mins: +r.querySelector('.ag-m').value || '' });
    }).filter(Boolean);
    let m, retimed = false;
    if (editing) {
      retimed = editing.date !== o.date || editing.time !== o.time || (editing.dur || 60) !== o.dur;
      if (retimed) (editing.timeHistory = editing.timeHistory || []).push({ date: editing.date, time: editing.time, dur: editing.dur, at: Date.now() });
      m = Object.assign(editing, o);
    } else { m = Object.assign({ id: Store.uid(), ownerCode: ME ? ME.code : '', current: 0, polls: [], qa: [], quizzes: [], invitees: [], present: [], sent: {} }, o); S().meetings.push(m); }
    Store.save(); mDlg.close(); renderMeetings();
    if (cur === m.id) { renderLive(); pushLive(); }
    if (retimed) {
      if (m.eventId && Store.conn.url) { try { await Store.call('createMeet', { title: 'KNPL – ' + m.title, heading: m.heading, date: m.date, time: m.time, dur: m.dur, eventId: m.eventId, guests: guestsOf(m) }); toast('Calendar event updated – invitees get the new time by mail.'); } catch (err) { toast('Calendar not updated: ' + err.message, 5000); } }
      openShare(m, 'update', true);
    } else toast(editing ? 'Meeting saved.' : 'Meeting created. Next: 📲 Share the invitation.', 4500);
  };
  $('mDelete').onclick = () => { if (!editing) return;
    if (!confirm(`⚠️ Delete "${editing.title}"?\n\nThis PERMANENTLY deletes all details of this meeting from the Meeting Desk:\n• agenda, notes, decisions and action items\n• minutes (MoM) and meeting summary\n• polls, quiz and their results\n• questions and answers shown\n\nThis cannot be undone.\nTo just finish a meeting, use "End call for everyone" in the meeting room instead – nothing is deleted.`)) return;
    if ((prompt('To confirm, type DELETE') || '').trim().toUpperCase() !== 'DELETE') { toast('Not deleted.'); return; } (S().deleted = S().deleted || []).push(editing.id); S().meetings = S().meetings.filter(m => m !== editing); if (cur === editing.id) cur = null; Store.save(); mDlg.close(); renderMeetings(); };

  async function createMeet(m) {
    if (!Store.conn.url) { window.open('https://meet.google.com/new', '_blank', 'noopener'); const u = prompt('A new Google Meet opened. Paste its link here:'); if (u && /meet\.google\.com\//.test(u)) { m.meet = u.trim(); Store.save(); } return; }
    toast('Creating the Google Meet in the knplone calendar…');
    try { const g = guestsOf(m); const o = await Store.call('createMeet', { title: 'KNPL – ' + m.title, heading: m.heading, date: m.date, time: m.time, dur: m.dur, eventId: m.eventId, guests: g }); m.meet = o.meet; m.eventId = o.eventId; Store.save(); toast(`Meet link created ✓${g.length ? ` · invite mailed to ${g.length}` : ''}`); }
    catch (e) { toast('Could not create Meet: ' + e.message, 5000); }
  }

  /* ================= PEOPLE ================= */
  let pFilter = 'All';
  const roleChips = (el, active, counts, extra) => { el.innerHTML = ['All', ...(extra || []), ...ROLES].map(r => `<button type="button" class="chip-b ${r === active ? 'on' : ''}" data-r="${esc(r)}">${ICON[r] ? ICON[r] + ' ' : ''}${esc(r)}${counts && counts[r] != null ? ` <i>${counts[r]}</i>` : ''}</button>`).join(''); };
  function renderPeople() {
    const all = S().contacts, counts = { All: all.length, 'Mail ID pending': all.filter(c => !c.emailAck).length }; all.forEach(c => counts[c.role] = (counts[c.role] || 0) + 1);
    roleChips($('pRoles'), pFilter, counts, ['Mail ID pending']);
    const done = all.filter(c => c.emailAck).length, ph = all.filter(c => c.photo).length;
    $('pStats').innerHTML = all.length ? `<div class="stat"><b>${all.length}</b><span>people</span></div><div class="stat ok"><b>${done}</b><span>mail ID confirmed</span></div><div class="stat warn"><b>${all.length - done}</b><span>mail ID pending</span></div><div class="stat"><b>${ph}</b><span>photos ready</span></div>` : '';
    const q = $('pSearch').value.trim().toLowerCase();
    const list = all.filter(c => (pFilter === 'All' || (pFilter === 'Mail ID pending' ? !c.emailAck : c.role === pFilter)) && (!q || `${c.name} ${c.regId} ${c.whatsapp} ${c.team} ${c.role} ${c.email}`.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
    $('pList').innerHTML = list.length ? `<table class="p-table"><thead><tr><th></th><th>Name</th><th>WhatsApp</th><th>Role · Team</th><th>Meeting mail ID</th><th></th></tr></thead><tbody>${list.map(c => `<tr data-id="${c.id}"><td>${av(c)}</td><td><b>${esc(c.name)}</b>${c.regId ? `<small class="muted"> ${esc(c.regId)}</small>` : ''}${c.source === 'Self check-in' ? ' <span class="badge">self check-in</span>' : ''}</td><td>${esc(c.whatsapp)}</td><td>${ICON[c.role] || ''} ${esc(c.role)}${c.team ? `<small class="muted"><br>${esc(c.team)}</small>` : ''}</td><td>${c.emailAck ? `✅ ${esc(c.email)}<small class="muted"><br>confirmed ${new Date(c.emailAck).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>` : c.email ? `${esc(c.email)} <small class="muted">· not confirmed</small>` : '<span class="pend">⏳ pending</span>'}</td><td><button class="btn sm" data-pedit="${c.id}">Edit</button></td></tr>`).join('')}</tbody></table>`
      : `<div class="empty">${all.length ? 'No one matches.' : 'No people yet. Press <b>⬆ Import Excel</b>, <b>+ Add person</b> or <b>Paste a list</b>.'}</div>`;
  }
  $('pRoles').onclick = e => { const b = e.target.closest('[data-r]'); if (b) { pFilter = b.dataset.r; renderPeople(); } };
  $('pSearch').oninput = renderPeople;
  $('pList').onclick = e => { const b = e.target.closest('[data-pedit]'); if (b) openPerson(b.dataset.pedit); };
  const pDlg = $('pDlg'), pForm = $('pForm'); let pEditing = null;
  $('pRole').innerHTML = ROLES.map(r => `<option>${r}</option>`).join('');
  $('pTeam').innerHTML = '<option value="">–</option>' + KNPL_TEAMS.map(t => `<option>${t}</option>`).join('');
  $('impRole').innerHTML = ROLES.map(r => `<option ${r === 'Player' ? 'selected' : ''}>${r}</option>`).join('');
  function openPerson(id) {
    pEditing = id ? contact(id) : null; const c = pEditing || { role: 'Owner' };
    ['name', 'whatsapp', 'role', 'team', 'notes', 'regId', 'email', 'photoSrc'].forEach(k => pForm[k].value = c[k] || '');
    $('pAck').textContent = c.emailAck ? `✅ Confirmed by the member on ${new Date(c.emailAck).toLocaleString('en-IN')}` : c.id ? 'Not confirmed yet – send the 📧 Mail ID update message.' : '';
    $('pDlgTitle').textContent = id ? 'Edit person' : 'Add person'; $('pDelete').classList.toggle('hidden', !id); pDlg.showModal();
  }
  $('pAdd').onclick = () => openPerson(null);
  $('pCancel').onclick = () => pDlg.close();
  pForm.onsubmit = async e => {
    e.preventDefault();
    const c = { id: pEditing ? pEditing.id : '', name: pForm.name.value.trim(), whatsapp: pForm.whatsapp.value.trim(), role: pForm.role.value, team: pForm.team.value, notes: pForm.notes.value.trim(), regId: pForm.regId.value.trim(), email: pForm.email.value.trim().toLowerCase(), photoSrc: pForm.photoSrc.value.trim() };
    if (last10(c.whatsapp).length !== 10) return toast('Enter a valid 10-digit WhatsApp number.');
    await saveContacts([c]); pDlg.close(); renderPeople(); toast('Saved ✓');
  };
  $('pDelete').onclick = async () => {
    if (!pEditing || !confirm(`Remove ${pEditing.name} from the directory?`)) return;
    const id = pEditing.id; S().contacts = S().contacts.filter(c => c.id !== id); Store.save();
    if (Store.conn.url) try { await Store.call('contactDelete', { id }); } catch (err) { toast(err.message); }
    pDlg.close(); renderPeople();
  };
  async function saveContacts(list) {
    list.forEach(c => { c.whatsapp = digits(c.whatsapp).length === 10 ? (S().settings.cc || '91') + digits(c.whatsapp) : digits(c.whatsapp); });
    if (Store.conn.url) {
      try { const o = await Store.call('contactsSave', { list }); S().contacts = o.list; Store.save(); return; } catch (e) { toast('Saved here only – Sheet not reachable: ' + e.message, 5000); }
    }
    list.forEach(c => {
      const ex = S().contacts.find(x => (c.id && x.id === c.id) || last10(x.whatsapp) === last10(c.whatsapp));
      if (ex) { if (c.email != null && c.email !== ex.email) ex.emailAck = ''; Object.assign(ex, c, { id: ex.id }); } else S().contacts.push(Object.assign({}, c, { id: Store.uid().slice(-8), source: 'Desk' }));
    });
    Store.save();
  }
  async function loadContacts() { if (!Store.conn.url) return; try { const o = await Store.call('contacts'); S().contacts = o.list || []; Store.save(); if (document.body.dataset.view === 'people') renderPeople(); } catch (e) {} }
  const impDlg = $('impDlg');
  $('pImport').onclick = () => { $('impText').value = ''; $('impMsg').textContent = ''; impDlg.showModal(); };
  $('impCancel').onclick = () => impDlg.close();
  const matchRole = s => { const t = String(s || '').toLowerCase().trim(); if (!t) return '';
    return ROLES.find(r => r.toLowerCase() === t) || (/core/.test(t) && /owner/.test(t) ? 'Core Committee Member & Owner' : /core|commiit/.test(t) && /draft/.test(t) ? 'Core Committee Member & Drafted Player' : /sub/.test(t) && /draft/.test(t) ? 'Sub Committee Member & Drafted Player' : /commiit/.test(t) ? 'Core Committee Member' : /core/.test(t) ? 'Core Committee Member' : /sub/.test(t) ? 'Sub Committee Member' : /help|assist/.test(t) ? 'Auction Helping Player' : /draft/.test(t) ? 'Drafted Player' : /owner/.test(t) ? 'Owner' : /player/.test(t) ? 'Player' : ''); };
  const matchTeam = s => { const t = String(s || '').toLowerCase().trim(); return t ? KNPL_TEAMS.find(x => x.toLowerCase() === t) || KNPL_TEAMS.find(x => x.toLowerCase().includes(t)) || '' : ''; };
  $('impGo').onclick = async () => {
    const rows = $('impText').value.split('\n').map(l => l.split(/\t|,|;/).map(x => x.trim())).filter(r => r.length >= 2 && r[0]);
    const list = [], bad = [];
    rows.forEach(r => { const ph = r.find(x => digits(x).length >= 10) || ''; const rest = r.filter(x => x !== ph && x !== r[0]);
      const role = rest.map(matchRole).find(Boolean) || $('impRole').value, team = rest.map(matchTeam).find(Boolean) || '';
      if (last10(ph).length === 10) list.push({ name: r[0], whatsapp: ph, role, team }); else bad.push(r[0]); });
    if (!list.length) { $('impMsg').innerHTML = '<span class="err">No valid lines found (each needs a name and a 10-digit number).</span>'; return; }
    $('impMsg').innerHTML = '<span class="spin"></span> Saving…'; await saveContacts(list);
    impDlg.close(); renderPeople(); toast(`${list.length} added/updated${bad.length ? ` · skipped ${bad.length} without a number` : ''}.`, 4000);
  };

  $('pXlsx').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!window.XLSX) return toast('Excel reader did not load – check the internet and reload.');
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0]];
      const range = XLSX.utils.decode_range(ws['!ref']); const head = {};
      for (let c = range.s.c; c <= range.e.c; c++) { const v = String((ws[XLSX.utils.encode_cell({ r: range.s.r, c })] || {}).v || '').toLowerCase(); head[c] = v; }
      const col = re => +Object.keys(head).find(k => re.test(head[k]));
      const cName = col(/name/), cPh = col(/whats|mobile|phone/), cRole = col(/status|role/), cTeam = col(/team/), cReg = col(/reg/), cMail = col(/mail/), cPhoto = col(/photo/);
      const cell = (r, c) => isNaN(c) ? null : ws[XLSX.utils.encode_cell({ r, c })];
      const list = [], bad = [];
      for (let r = range.s.r + 1; r <= range.e.r; r++) {
        const name = (cell(r, cName) || {}).v; if (!name) continue;
        const ph = String((cell(r, cPh) || {}).v || ''); const pc = cell(r, cPhoto);
        const item = { name: titleCase(name), whatsapp: ph, role: matchRole((cell(r, cRole) || {}).v) || $('impRole').value, team: matchTeam((cell(r, cTeam) || {}).v), regId: String((cell(r, cReg) || {}).v || ''), photoSrc: pc ? (pc.l && pc.l.Target) || (/^http/.test(pc.v) ? pc.v : '') : '' };
        const mail = (cell(r, cMail) || {}).v; if (mail) item.email = String(mail).trim().toLowerCase();
        if (last10(ph).length === 10) list.push(item); else bad.push(name);
      }
      if (!list.length) return toast('No rows with a name and WhatsApp number were found.');
      if (!confirm(`Add or update ${list.length} people from "${f.name}"?${bad.length ? `\n${bad.length} rows without a valid number will be skipped.` : ''}`)) return;
      toast('Saving to the KNPL Sheet…', 8000); await saveContacts(list); renderPeople();
      toast(`${list.length} people saved ✓${bad.length ? ` · ${bad.length} skipped` : ''}. Now making profile photos…`, 6000); $('pPhotos').click();
    } catch (err) { toast('Could not read the file: ' + err.message, 6000); }
  };
  $('pPhotos').onclick = async () => {
    if (!Store.conn.url) return toast('Connect the backend first.');
    toast('Making small profile photos from the registration photos… (about a minute)', 60000);
    try { const o = await Store.call('syncPhotos'); await loadContacts(); renderPeople();
      toast(`🖼 ${o.done} photos ready${o.failed.length ? ` · ${o.failed.length} could not be opened (${o.failed.slice(0, 3).join(', ')}${o.failed.length > 3 ? '…' : ''})` : ''}${o.left ? ` · ${o.left} left – press again` : ''}.`, 9000); }
    catch (e) { toast(e.message, 6000); }
  };
  $('pAskMail').onclick = () => {
    const m = { id: 'directory', title: 'KNPL meeting mail ID', invitees: [] };
    openShare(m, 'profile', false, S().contacts.filter(c => !c.emailAck).map(c => c.id));
  };

  /* ================= SHARE (WhatsApp) ================= */
  const shDlg = $('shDlg'); let sh = { m: null, type: 'invite', sel: new Set(), role: 'All', queue: [], qi: 0 };
  const agendaTxt = m => (m.agenda || []).map((a, i) => `${i + 1}. ${a.t}${a.who ? ' – ' + a.who : ''}`).join('\n');
  function template(m, type) {
    const head = [m.heading ? `*🏏 ${m.heading}*` : '*🏏 KNPL Meeting*', `*${m.title}*`];
    const when = `📅 ${fmtD(m.date)} · ⏰ ${fmtT(m.time)} (${m.dur || 60} min)`;
    const meet = ['🎥 The meeting is held on the KNPL Meeting Desk – just open the link below.', '🎥 മീറ്റിംഗ് KNPL Meeting Desk-ലാണ് – താഴെയുള്ള ലിങ്ക് തുറന്നാൽ മതി.'].join('\n');
    const sign = ['', 'With Regards,', 'Team KNPL'];
    if (type === 'invite') return [...head, m.subheading || '', '', 'Dear {name}, you are invited to this KNPL meeting.', 'പ്രിയ {name}, ഈ KNPL മീറ്റിംഗിലേക്ക് താങ്കളെ സ്നേഹപൂർവ്വം ക്ഷണിക്കുന്നു.', '', when, meet, '',
      'Open your link 10 minutes early and tap Ask to join – with your registered mail ID you go straight into the meeting.', '10 മിനിറ്റ് മുൻപേ ലിങ്ക് തുറന്ന് Ask to join അമർത്തുക – രജിസ്റ്റർ ചെയ്ത മെയിൽ ഐഡി ഉള്ളവർ നേരിട്ട് മീറ്റിംഗിൽ പ്രവേശിക്കും.', '✅ {link}', '',
      agendaTxt(m) ? '*Agenda / അജണ്ട*\n' + agendaTxt(m) : '', ...sign].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
    if (type === 'update') { const o = (m.timeHistory || []).slice(-1)[0];
      return [`*⏰ Timing update – ${m.title}*`, m.heading || '', '', 'Dear {name}, the KNPL meeting has been rescheduled.', 'പ്രിയ {name}, KNPL മീറ്റിംഗിന്റെ സമയം മാറ്റിയിരിക്കുന്നു.', '',
        o ? `Earlier: ~${fmtD(o.date)}, ${fmtT(o.time)}~` : '', `*New: ${fmtD(m.date)}, ${fmtT(m.time)}* (${m.dur || 60} min)`, meet, '',
        'Please note the new time. Sorry for the change.', 'പുതിയ സമയം ശ്രദ്ധിക്കുക. മാറ്റത്തിന് ക്ഷമ ചോദിക്കുന്നു.', '✅ {link}', ...sign].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n'); }
    if (type === 'remind') return [`*🔔 Starting soon – ${m.title}*`, '', `Dear {name}, the KNPL meeting starts at ${fmtT(m.time)}${m.date === today() ? ' today' : ' on ' + fmtD(m.date)}.`, `പ്രിയ {name}, KNPL മീറ്റിംഗ് ${m.date === today() ? 'ഇന്ന് ' : fmtD(m.date) + ' '}${fmtT(m.time)}-ന് തുടങ്ങും.`, '', meet, '✅ {link}', '',
      'Please keep your mic muted unless you are asked to speak.', 'സംസാരിക്കാൻ അവസരം കിട്ടുമ്പോഴല്ലാതെ മൈക്ക് മ്യൂട്ട് ചെയ്യുക.', ...sign].join('\n');
    if (type === 'checkin') return [`*🎥 Join now – ${m.title}*`, '', 'Dear {name}, the KNPL meeting has started.', 'പ്രിയ {name}, KNPL മീറ്റിംഗ് തുടങ്ങി.', 'Tap the link and Ask to join – your attendance is marked when you enter.', 'ലിങ്ക് തുറന്ന് Ask to join അമർത്തുക – പ്രവേശിക്കുമ്പോൾ ഹാജർ രേഖപ്പെടുത്തും.', '✅ {link}', ...sign].join('\n');
    if (type === 'profile') return ['*🏏 KNPL – your meeting mail ID*', '', 'Dear {name}, KNPL meetings are held on the KNPL Meeting Desk.', 'പ്രിയ {name}, KNPL മീറ്റിംഗുകൾ KNPL Meeting Desk-ലാണ് നടക്കുന്നത്.',
      'Please open your KNPL profile and add the mail ID (Gmail) you will use for all KNPL meetings.', 'എല്ലാ KNPL മീറ്റിംഗുകൾക്കും ഉപയോഗിക്കുന്ന മെയിൽ ഐഡി (Gmail) നിങ്ങളുടെ KNPL പ്രൊഫൈലിൽ ചേർക്കുക.',
      'After that, you join every meeting with just this mail ID.', 'അതിനുശേഷം ഈ മെയിൽ ഐഡി മാത്രം നൽകി എല്ലാ മീറ്റിംഗിലും ചേരാം.', '', '👤 {plink}', '', 'It takes less than a minute.', 'ഒരു മിനിറ്റ് പോലും വേണ്ട.', '', 'With Regards,', 'Team KNPL'].join('\n');
    if (type === 'guide') return [`*📘 Malayalam guide – ${m.title}*`, '', `Dear {name}, the guide from the KNPL meeting on ${fmtD(m.date)} is ready.`, `പ്രിയ {name}, ${fmtD(m.date)}-ലെ KNPL മീറ്റിംഗിന്റെ മലയാളം ഗൈഡ് തയ്യാറാണ്.`, 'Please read it, especially if you could not attend.', 'മീറ്റിംഗിൽ പങ്കെടുക്കാൻ കഴിയാത്തവർ പ്രത്യേകിച്ചും ഇത് വായിക്കുക.', m.guideUrl ? '📘 ' + m.guideUrl : '📘 (PDF attached)', ...sign].join('\n');
    return '';
  }
  function personalize(text, m, c) {
    if (c) return text.replace(/\{name\}/g, first(c.name)).replace(/\{link\}/g, joinUrl(m, c.id)).replace(/\{plink\}/g, base() + 'profile.html?c=' + encodeURIComponent(c.id));
    return text.replace(/Dear \{name\}/g, 'Dear members').replace(/പ്രിയ \{name\}/g, 'പ്രിയ അംഗങ്ങളേ').replace(/\{name\}/g, 'all').replace(/\{link\}/g, joinUrl(m)).replace(/\{plink\}/g, base() + 'profile.html');
  }
  function openShare(m, type, preselectInvitees, preset) {
    sh = { m, type, sel: new Set(preset || (preselectInvitees || type !== 'invite' ? m.invitees || [] : m.invitees || [])), role: 'All', queue: [], qi: 0 };
    $('shFor').textContent = '· ' + m.title; $('shSearch').value = ''; $('shQueue').classList.add('hidden');
    document.querySelectorAll('#shType button').forEach(b => b.classList.toggle('hidden', m.id === 'directory' ? b.dataset.t !== 'profile' : false));
    $('shMail').classList.toggle('hidden', m.id === 'directory');
    setShType(type); renderShPeople(); shDlg.showModal();
  }
  function setShType(t) { sh.type = t; document.querySelectorAll('#shType button').forEach(b => b.classList.toggle('active', b.dataset.t === t)); $('shText').value = template(sh.m, t); }
  $('shType').onclick = e => { const b = e.target.closest('[data-t]'); if (b) setShType(b.dataset.t); };
  function renderShPeople() {
    const all = S().contacts, counts = { All: all.length, Invited: (sh.m.invitees || []).length, 'Mail ID pending': all.filter(c => !c.emailAck).length }; all.forEach(c => counts[c.role] = (counts[c.role] || 0) + 1);
    roleChips($('shRoles'), sh.role, counts, ['Invited', 'Mail ID pending']);
    const q = $('shSearch').value.trim().toLowerCase(), sent = (sh.m.sent || {})[sh.type] || {};
    const list = all.filter(c => (sh.role === 'All' || (sh.role === 'Invited' ? (sh.m.invitees || []).includes(c.id) : sh.role === 'Mail ID pending' ? !c.emailAck : c.role === sh.role)) && (!q || `${c.name} ${c.team} ${c.whatsapp}`.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
    const allOn = list.length && list.every(c => sh.sel.has(c.id));
    $('shPeople').innerHTML = (list.length ? `<label class="sh-p sh-all"><input type="checkbox" data-all ${allOn ? 'checked' : ''}> <b>Select all ${list.length}${sh.role !== 'All' ? ' · ' + esc(sh.role) : ''}</b></label>` : '<p class="muted small">No people here. Add them in <b>People</b>.</p>') +
      list.map(c => `<label class="sh-p"><input type="checkbox" data-c="${c.id}" ${sh.sel.has(c.id) ? 'checked' : ''}>${av(c, 'sm')}<span><b>${esc(c.name)}</b><small>${ICON[c.role] || ''} ${esc(c.role)}${c.team ? ' · ' + esc(c.team) : ''}</small></span>${sent[c.id] ? '<em class="sent">✓ sent</em>' : ''}</label>`).join('');
    $('shCount').textContent = sh.sel.size;
  }
  $('shRoles').onclick = e => { const b = e.target.closest('[data-r]'); if (b) { sh.role = b.dataset.r; renderShPeople(); } };
  $('shSearch').oninput = renderShPeople;
  $('shPeople').onchange = e => {
    if (e.target.dataset.all != null) { $('shPeople').querySelectorAll('[data-c]').forEach(x => { x.checked = e.target.checked; e.target.checked ? sh.sel.add(x.dataset.c) : sh.sel.delete(x.dataset.c); }); }
    else if (e.target.dataset.c) e.target.checked ? sh.sel.add(e.target.dataset.c) : sh.sel.delete(e.target.dataset.c);
    $('shCount').textContent = sh.sel.size;
  };
  function rememberInvitees() {
    if (sh.m.id === 'directory') return;
    if (sh.type === 'invite' || sh.type === 'update') { sh.m.invitees = [...new Set([...(sh.m.invitees || []), ...sh.sel])]; Store.save(); syncGuests(sh.m); }
  }
  /* calendar invites go to the members' confirmed meeting mail IDs */
  const guestsOf = m => []; // mail IDs are added to the Meet only when the moderator lets a person in
  let guestT;
  function syncGuests(m) {
    if (!m.eventId || !Store.conn.url) return; const g = guestsOf(m); if (!g.length) return;
    clearTimeout(guestT); guestT = setTimeout(async () => { try { await Store.call('createMeet', { title: 'KNPL – ' + m.title, heading: m.heading, date: m.date, time: m.time, dur: m.dur, eventId: m.eventId, guests: g }); toast(`📅 Calendar invite sent to ${g.length} mail ID${g.length > 1 ? 's' : ''}.`, 4000); } catch (e) {} }, 1500);
  }
  function markSent(cid) { const m = sh.m; if (m.id === 'directory') { const c = contact(cid); if (c) c.askedMail = Date.now(); Store.save(); return; } m.sent = m.sent || {}; (m.sent[sh.type] = m.sent[sh.type] || {})[cid] = Date.now(); Store.save(); }
  $('shCopy').onclick = () => { navigator.clipboard.writeText(personalize($('shText').value, sh.m)); toast('Copied – paste it in the WhatsApp group.'); rememberInvitees(); };
  $('shGroup').onclick = () => { rememberInvitees(); window.open('https://wa.me/?text=' + encodeURIComponent(personalize($('shText').value, sh.m)), '_blank', 'noopener'); toast('Choose the KNPL group in WhatsApp.'); };
  /* one click: e-mail the message to everyone selected (each gets their personal join link) */
  $('shMail').onclick = async () => {
    const m = sh.m; if (m.id === 'directory') return toast('People without a mail ID cannot get e-mail – use WhatsApp for this one.');
    if (!sh.sel.size) return toast('Select the people first.');
    const sel = [...sh.sel].map(contact).filter(Boolean), withMail = sel.filter(c => c.email && c.emailAck);
    if (!withMail.length) return toast('None of the selected people has a meeting mail ID yet – send them the mail-ID request first (People → Ask for mail IDs).', 6000);
    if (!confirm(`E-mail this message to ${withMail.length} ${withMail.length > 1 ? 'people' : 'person'}${sel.length > withMail.length ? ` (${sel.length - withMail.length} without a mail ID will be skipped – use WhatsApp for them)` : ''}?`)) return;
    rememberInvitees(); $('shMail').disabled = true; $('shMail').textContent = '📧 Sending…';
    const subj = { invite: 'KNPL meeting invitation', update: 'KNPL meeting – timing update', remind: 'KNPL meeting – starting soon', checkin: 'KNPL meeting – join now', guide: 'KNPL meeting – Malayalam guide' }[sh.type] || 'KNPL meeting';
    try {
      const o = await Store.call('mailInvite', { meetingId: m.id, ids: withMail.map(c => c.id), subject: `${subj}: ${m.title} – ${fmtD(m.date)}, ${fmtT(m.time)}`, text: $('shText').value, base: joinUrl(m) });
      o.sent.forEach(markSent); renderShPeople();
      toast(`📧 Sent to ${o.sent.length}.${o.noMail.length ? ` ${o.noMail.length} had no mail ID.` : ''}${o.over.length ? ` ${o.over.length} not sent (daily mail limit reached – try tomorrow or use WhatsApp).` : ''} ${o.left} e-mails left today.`, 8000);
    } catch (e) { toast(e.message, 6000); }
    $('shMail').disabled = false; $('shMail').textContent = '📧 Email selected';
  };
  $('shOne').onclick = () => {
    if (!sh.sel.size) return toast('Select at least one person.');
    rememberInvitees(); sh.queue = [...sh.sel].map(contact).filter(Boolean); sh.qi = 0; renderQueue();
  };
  function renderQueue() {
    const q = $('shQueue'); q.classList.remove('hidden');
    if (sh.qi >= sh.queue.length) { q.innerHTML = `<div class="q-done">🎉 All ${sh.queue.length} messages opened. <button type="button" class="btn sm" id="qAgain">Start again</button></div>`; $('qAgain').onclick = () => { sh.qi = 0; renderQueue(); }; renderShPeople(); return; }
    const c = sh.queue[sh.qi];
    q.innerHTML = `<div class="q-row"><span class="q-n">${sh.qi + 1} / ${sh.queue.length}</span><b>${esc(c.name)}</b><span class="muted small">${esc(c.role)}</span><span class="grow"></span>
      <button type="button" class="btn sm" id="qSkip">Skip</button><button type="button" class="btn primary" id="qSend">Open WhatsApp ›</button></div>
      <div class="q-bar"><i style="width:${Math.round(sh.qi * 100 / sh.queue.length)}%"></i></div>`;
    $('qSend').onclick = () => { window.open(`https://wa.me/${Docs.phoneFull(c.whatsapp)}?text=${encodeURIComponent(personalize($('shText').value, sh.m, c))}`, '_blank', 'noopener'); markSent(c.id); sh.qi++; renderQueue(); };
    $('qSkip').onclick = () => { sh.qi++; renderQueue(); };
  }
  $('shClose').onclick = () => { shDlg.close(); if (sh.m.id === 'directory') renderPeople(); else renderMeetings(); };

  /* ================= LIVE ================= */
  let sceneAt = 0, sceneOwner = '';
  let timerT = null, pulseT = null, scene = 'welcome', remoteAtt = [], hands = [], lastHandsN = 0, applied = 0;
  function openLive(id) {
    if (KRoom.inCall && roomMid && roomMid !== id) { KRoom.leave(); roomMid = null; }
    cur = id; const m = mt(id); m.current = m.current || 0; Store.save(); // the clock starts only when the admin joins the meeting room
    show('live'); pushLive(); sceneAt = 0; sceneOwner = ''; sendScene('welcome', !!PT);
    const fm = fixedMod();
    if (fm && !PT && Store.conn.url) { if (m.moderator !== fm.name) { m.moderator = fm.name; Store.save(); }
      Store.call('modCheckin', { meetingId: id, contactId: fm.id }).then(o => { remoteAtt = o.list || remoteAtt; renderAtt(); toast(`🛡 ${first(fm.name)} marked present as admin${fm.team ? ' · ' + fm.team : ''}.`, 4000); }).catch(e => toast(e.message, 4000)); }
  }
  function renderLive() {
    const m = cur && mt(cur);
    $('liveEmpty').classList.toggle('hidden', !!m); $('liveWrap').classList.toggle('hidden', !m); $('lcBottom').classList.toggle('hidden', !m);
    if (!m) return;
    $('lcHeading').textContent = [m.heading, m.type].filter(Boolean).join(' · '); $('lcTitle').textContent = m.title; $('lcWhen').textContent = `${fmtD(m.date)} · ${fmtT(m.time)} · ${m.dur} min · you are the ${meRole()}`;
    renderAgenda(); renderPoll(); renderQuiz(); renderAtt(); renderHands(); renderTopics(); roomUi(); $('lcControls').classList.toggle('hidden', !!PT);
    clearInterval(timerT); const tick = () => { if (!m.clockOn && m.date === today() && !m.endedAt) { const at = new Date(m.date + 'T' + (m.time || '00:00') + ':00+05:30').getTime(), d = Math.floor((at - Date.now()) / 1000); $('lcTimer').textContent = d > 0 ? `−${d >= 3600 ? Math.floor(d / 3600) + ':' : ''}${pad(Math.floor(d % 3600 / 60))}:${pad(d % 60)}` : '00:00'; $('lcTimer').title = 'Not started – the clock starts when you join the meeting room'; return; } const s = Math.max(0, Math.floor(((m.endedAt || Date.now()) - (m.startedAt || Date.now())) / 1000)); $('lcTimer').textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; $('lcTimer').title = m.endedAt ? 'Meeting ended – total duration' : 'Time since the meeting started'; if (m.endedAt) clearInterval(timerT); }; timerT = setInterval(tick, 1000); tick();
    clearInterval(pulseT); pulseT = setInterval(pulse, 3000); pulse();
    document.querySelectorAll('#sceneBar button').forEach(b => b.classList.toggle('active', b.dataset.scene === scene));
  }
  /* right-hand tabs (laptop) and bottom bar (phone) */
  function setTab(t) { document.querySelectorAll('#lcTabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === t)); document.querySelectorAll('.tab-p').forEach(p => p.classList.toggle('active', p.dataset.panel === t)); }
  $('lcTabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); };
  $('lcBottom').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; document.body.dataset.m = b.dataset.m; document.querySelectorAll('#lcBottom button').forEach(x => x.classList.toggle('active', x === b)); if (!['agenda', 'scenes', 'room'].includes(b.dataset.m)) setTab(b.dataset.m); window.scrollTo(0, 0); };
  document.body.dataset.m = 'room';

  function renderAgenda() {
    const m = mt(cur);
    $('agList').innerHTML = (m.agenda || []).map((a, i) => `<li class="${i === m.current ? 'now' : i < m.current ? 'done' : ''}" data-i="${i}"><span class="ag-n">${i < m.current ? '✓' : i + 1}</span><div><b>${esc(a.t)}</b><div class="muted small">${a.who ? esc(a.who) : ''}${a.mins ? ' · ' + a.mins + ' min' : ''}${(a.decisions || '').trim() ? ' · ✔ decisions' : ''}</div></div></li>`).join('') || '<li class="muted">No agenda items – add them with Edit.</li>';
    const a = (m.agenda || [])[m.current];
    $('agNowLbl').textContent = a ? `Notes for: ${m.current + 1}. ${a.t}` : 'Notes';
    $('agNotes').value = a ? a.notes || '' : ''; $('agDecisions').value = a ? a.decisions || '' : ''; $('agActions').value = a ? a.actions || '' : '';
  }
  $('agList').onclick = e => { const li = e.target.closest('[data-i]'); if (li) setCurrent(+li.dataset.i); };
  $('agPrev').onclick = () => setCurrent(mt(cur).current - 1);
  $('agNext').onclick = () => setCurrent(mt(cur).current + 1);
  function setCurrent(i) { const m = mt(cur); i = Math.max(0, Math.min((m.agenda || []).length - 1, i)); m.current = i; Store.save(); renderAgenda(); sendScene(scene === 'welcome' ? 'agenda' : scene); }
  let noteT;
  ['agNotes', 'agDecisions', 'agActions'].forEach(id => $(id).oninput = () => {
    const m = mt(cur), a = (m.agenda || [])[m.current]; if (!a) return;
    a.notes = $('agNotes').value; a.decisions = $('agDecisions').value; a.actions = $('agActions').value;
    $('agSaved').textContent = 'Saving…'; clearTimeout(noteT); noteT = setTimeout(() => { Store.save(); $('agSaved').textContent = 'Saved ✓'; }, 700);
  });

  /* ---------- live state shared with phones, the screen and the other console ---------- */
  const livePoll = m => (m.polls || []).slice().reverse().find(p => p.state === 'open' || p.showResults) || null;
  function modInfo(m) { const n = m.moderator || ''; if (!n) return null; const k = S().contacts.find(c => c.name.toLowerCase() === n.trim().toLowerCase()) || {}; return { name: n, photo: k.photo || driveThumb(k.photoSrc) || '', role: k.role || '' }; }
  function liveBase(m) {
    const p = livePoll(m);
    return { title: m.title, heading: m.heading || '', subheading: m.subheading || '', type: m.type, date: fmtD(m.date), time: fmtT(m.time), meet: m.meet || '', agenda: (m.agenda || []).map(a => a.t), current: m.current,
      poll: p ? { id: p.id, q: p.q, options: p.options, state: p.state, showResults: !!p.showResults } : null, by: myId, moderator: modInfo(m), micLock: !!m.micLock, autoAdmit: m.autoAdmit !== false };
  }
  let liveT, livePatch = {};
  function pushLive(extra) {
    Object.assign(livePatch, extra || {});
    clearTimeout(liveT); liveT = setTimeout(async () => {
      const m = cur && mt(cur); if (!m || !Store.conn.url) return;
      const patch = Object.assign(liveBase(m), livePatch); livePatch = {};
      try { const o = await Store.call('live', { meetingId: m.id, patch }); applied = o.state ? o.state.at : applied; if (KRoom.inCall) KRoom.send({ t: 'sync' }); } catch (e) { console.warn(e); }
    }, 250);
  }
  async function pulse() {
    const m = cur && mt(cur); if (!m || !Store.conn.url || document.hidden) return;
    const p = (m.polls || []).slice(-1)[0], q = curQuiz();
    try {
      const o = await Store.call('pulse', { meetingId: m.id, pollId: p && p.state !== 'draft' ? p.id : '', quizId: q && q.state !== 'draft' ? q.id : '' });
      adoptRemote(m, o.live);
      // nothing new since the last check → keep the screen as it is (no redraw, no flicker)
      const sig = JSON.stringify([m.id, o.checkins, o.hands, o.questions, o.results, o.quiz, o.live && o.live.presenter]);
      if (sig === pulse._sig) return; pulse._sig = sig;
      remoteAtt = o.checkins || []; m.attCount = attPeople().length; renderAtt();
      hands = o.hands || []; renderHands();
      if (o.questions) { questions = o.questions; renderQs(); }
      if (o.results && p) { p.counts = p.options.map(op => o.results.counts[op] || 0); p.total = o.results.total; renderPoll(); if (scene === 'poll') sendScene('poll', true); }
      if (o.quiz && q) { q.results = o.quiz; renderQuizLive(); if (scene === 'quiz' || scene === 'quizres') sendScene(scene, true); }
      if (o.live) { const np = o.live.presenter || null; if (JSON.stringify(np) !== JSON.stringify(curPresenter)) { curPresenter = np; renderPresenter(); renderAtt(); sendScene(scene, true); } }
      if (scene === 'attendance') sendScene('attendance', true);
    } catch (e) { console.warn(e); if (PT && /presenter access has ended/i.test(e.message)) backToMeeting(); }
  }
  /* changes made from the other console (presenter ↔ moderator) */
  function adoptRemote(m, L) {
    const sBy = L && L.scene && (L.scene.by || L.by);
    if (sBy && sBy !== myId && L.scene.name && (L.scene.at || 0) > sceneAt) {
      sceneAt = L.scene.at; sceneOwner = sBy; scene = L.scene.name; recScene(scene);
      document.querySelectorAll('#sceneBar button').forEach(b => b.classList.toggle('active', b.dataset.scene === scene));
      if (chan) chan.postMessage({ type: 'scene', scene, data: L.scene.data || {}, at: L.scene.at });
    }
    if (!L || L.by === myId || (L.at || 0) <= applied) return; applied = L.at;
    if (typeof L.current === 'number' && L.current !== m.current) { m.current = L.current; renderAgenda(); }
    if (L.poll) { let p = (m.polls || []).find(x => x.id === L.poll.id); if (!p) { p = Object.assign({ counts: [], total: 0 }, L.poll); (m.polls = m.polls || []).push(p); } p.state = L.poll.state; p.showResults = L.poll.showResults; renderPoll(); }
    if (L.quiz) { let q = (m.quizzes || []).find(x => x.id === L.quiz.id); if (!q) { q = { id: L.quiz.id, title: L.quiz.title, questions: L.quiz.questions.map(x => Object.assign({ answer: -1 }, x)) }; (m.quizzes = m.quizzes || []).push(q); } q.state = L.quiz.state; renderQuiz(); }
    Store.save();
  }

  /* ---------- meeting screen (separate window shared in Meet) ---------- */
  $('lcOpenScreen').onclick = () => {
    window.open('screen.html?m=' + encodeURIComponent(cur), 'knpl-screen', 'width=1280,height=760');
    setTimeout(() => sendScene(scene), 900);
    toast('To show it to everyone: in the meeting room tap Present now → choose the "KNPL Meeting Screen" window.', 7000);
  };
  /* KNPL-7 pool draw stage (fixture site): its own window, shared with Present now */
  const FX = 'https://knplseason7.github.io/knpl7-fixture/';
  const openStage = (path, name, title) => { window.open(FX + path, name, 'width=1600,height=900'); toast('Press F on it for full screen. To show it to everyone: in the meeting room tap Present now → choose the "' + title + '" window.', 7000); };
  if ($('drawOpen')) $('drawOpen').onclick = () => openStage('draw.html', 'knpl-draw', 'KNPL-7 Pool Draw');
  if ($('drawDemoOpen')) $('drawDemoOpen').onclick = () => openStage('draw.html?demo=1', 'knpl-draw-demo', 'KNPL-7 Pool Draw');
  if ($('stageOpen')) $('stageOpen').onclick = () => openStage('stage.html', 'knpl-ladder', 'KNPL-7 Dynamic Ladder');
  /* chat messages go into the meeting record (for the summary) */
  let chatQ = [];
  setInterval(() => { if (!chatQ.length || !cur || PT || !Store.conn.url) return; const lines = chatQ.splice(0); Store.call('chatLog', { meetingId: cur, lines }).catch(() => { chatQ = lines.concat(chatQ); }); }, 15000);

  /* ---------- ❓ questions typed by members: answered one by one after the presentation ---------- */
  let questions = [], qsF = 'open', qsAns = {}, qsEdit = {}, lastQsN = 0;
  const REVERT = 'Good question – we will discuss this in the committee and revert.';
  function renderQs() {
    const draft = {}, act = document.activeElement && /^qsOwn_/.test(document.activeElement.id) ? document.activeElement.id.slice(6) : '';
    Object.keys(qsEdit).forEach(k => { const t = $('qsOwn_' + k); if (t) draft[k] = t.value; });
    const open = questions.filter(x => x.status === 'new'), n = open.length;
    ['qsN', 'qsNm'].forEach(id => { const e = $(id); if (e) { e.textContent = n || ''; e.classList.toggle('ping', n > lastQsN); } });
    if (n > lastQsN && lastQsN >= 0) { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 740; g.gain.value = .04; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .12); } catch (e) {} }
    lastQsN = n;
    const list = (qsF === 'open' ? questions.filter(x => x.status === 'new') : questions).slice().sort((a, b) => a.at - b.at);
    if (!list.length) { $('qsList').innerHTML = `<p class="muted small">${questions.length ? 'All questions are answered. 🎉' : 'Members type questions in the box under the meeting. They appear here with the name – answer them one by one after the presentation.'}</p>`; return; }
    const num = {}; questions.slice().sort((a, b) => a.at - b.at).forEach((x, i) => num[x.id] = i + 1);
    $('qsList').innerHTML = list.map(x => { const k = contact(x.contactId) || { name: x.name }, a = qsAns[x.id];
      const ans = qsEdit[x.id] ? `<div class="qs-own"><textarea id="qsOwn_${x.id}" rows="3" placeholder="Type your answer… (it is saved with the question and goes into the meeting summary)">${draft[x.id] != null ? esc(draft[x.id]) : esc(a && !a.busy && !a.notFound ? a.answer : x.status === 'answered' ? x.answer || '' : '')}</textarea><div class="qs-act"><button class="btn sm primary" data-qsave="${x.id}">💾 Save answer</button><button class="btn sm ghost" data-qcancel="${x.id}">Cancel</button></div></div>`
        : x.status === 'revert' ? `<div class="qs-ans nf">🔁 ${esc(x.answer || REVERT)}</div>` : a && a.own ? `<div class="qs-ans own">✍️ ${esc(a.answer)}<div class="src">Answer given by the ${PT ? 'presenter' : 'admin'}</div></div>` : a ? (a.busy ? '<div class="qs-ans"><span class="spin"></span> Checking the rules…</div>' : `<div class="qs-ans ${a.notFound ? 'nf' : ''}">${a.notFound ? '❓ <b>Not in the rules.</b> Suggested reply: ' + esc(REVERT) : esc(a.answer)}${a.why && !a.notFound ? `<div class="why"><b>Why:</b> ${esc(a.why)}</div>` : ''}${a.ml && !a.notFound ? `<details class="small"><summary>മലയാളം</summary><div class="ml">${esc(a.ml)}</div></details>` : ''}${a.refs && a.refs.length ? `<div class="src">Source: ${a.refs.map(esc).join(' · ')}</div>` : ''}</div>`)
        : x.answer ? `<div class="qs-ans">${esc(x.answer)}</div>` : '';
      return `<div class="qs-item ${x.status}"><div class="qs-top"><span class="qs-n">${num[x.id]}</span>${av(k, 'sm')}<span class="grow"><b>${esc(x.name)}</b> <small>${esc(x.team || '')} · ${new Date(x.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</small></span><span class="qs-badge ${x.status}">${x.status === 'answered' ? '✅ Answered' : x.status === 'revert' ? '🔁 Will revert' : 'New'}</span></div>
        <div class="qs-text">${esc(x.text)}</div>${ans}
        ${qsEdit[x.id] ? '' : `<div class="qs-act">${(a && !a.busy) || (x.status === 'answered' && x.answer) ? `<button class="btn sm primary" data-qshow="${x.id}">Show on screen</button>` : `<button class="btn sm primary" data-qa="${x.id}">💡 Find answer</button>`}<button class="btn sm" data-qown="${x.id}">✍️ ${(a && a.own) || (x.status === 'answered' && x.answer) ? 'Edit answer' : 'My answer'}</button>
          ${x.status !== 'answered' ? `<button class="btn sm" data-qdone="${x.id}">✅ Answered</button>` : ''}${x.status !== 'revert' ? `<button class="btn sm" data-qrev="${x.id}">🔁 Discuss &amp; revert</button>` : ''}${x.status !== 'new' ? `<button class="btn sm ghost" data-qreopen="${x.id}">↩ Reopen</button>` : ''}</div>`}</div>`; }).join('');
    const ed = Object.keys(qsEdit).find(k => qsEdit[k] === 'focus') || (qsEdit[act] ? act : ''); if (ed) { qsEdit[ed] = true; const t = $('qsOwn_' + ed); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }
  }
  async function findAnswer(id) {
    const x = questions.find(q => q.id === id); if (!x) return; qsAns[id] = { busy: true }; renderQs();
    try { const o = await ai('ask', { q: x.text }); qsAns[id] = { answer: o.answer, why: o.why || '', ml: o.answerMl || '', refs: (o.sources || []).map(s => s.file), notFound: !!o.notFound || o.confidence === 'low' }; }
    catch (e) { delete qsAns[id]; toast(e.message, 4000); }
    renderQs();
  }
  async function qSet(id, status) {
    const x = questions.find(q => q.id === id), a = qsAns[id]; if (!x) return;
    const answer = status === 'revert' ? REVERT : status === 'answered' ? (a && !a.notFound ? a.answer : x.answer || '') : '';
    x.status = status; x.answer = answer; renderQs();
    try { const o = await Store.call('qUpdate', { meetingId: cur, id, status, answer }); questions = o.list || questions; renderQs(); } catch (e) { toast(e.message, 4000); }
  }
  $('qsList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.qa) findAnswer(b.dataset.qa);
    if (b.dataset.qdone) qSet(b.dataset.qdone, 'answered');
    if (b.dataset.qrev) qSet(b.dataset.qrev, 'revert');
    if (b.dataset.qreopen) qSet(b.dataset.qreopen, 'new');
    if (b.dataset.qown) { qsEdit[b.dataset.qown] = 'focus'; renderQs(); }
    if (b.dataset.qcancel) { delete qsEdit[b.dataset.qcancel]; renderQs(); }
    if (b.dataset.qsave) { const id = b.dataset.qsave, t = $('qsOwn_' + id), v = (t && t.value || '').trim(); if (!v) { toast('Type the answer first.'); return; }
      delete qsEdit[id]; qsAns[id] = { answer: v, own: true, why: '', ml: '', refs: [] }; qSet(id, 'answered'); toast('✅ Your answer is saved.'); }
    if (b.dataset.qshow) { const x = questions.find(q => q.id === b.dataset.qshow), m = mt(cur), a = qsAns[x.id] || { answer: x.answer || '', own: true, why: '', ml: '', refs: [] };
      (m.qa = m.qa || []).push({ q: `${x.text} (asked by ${x.name})`, a: a.notFound ? REVERT : a.answer, why: a.notFound ? '' : a.why, ml: a.notFound ? 'ഈ വിഷയം കമ്മിറ്റിയിൽ ചർച്ച ചെയ്ത് മറുപടി നൽകും.' : a.ml, refs: a.notFound ? [] : a.refs, at: Date.now(), shown: true });
      Store.save(); sendScene('answer'); toast('On the screen now.'); }
  };
  $('qsFilter').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; qsF = b.dataset.f; document.querySelectorAll('#qsFilter button').forEach(x => x.classList.toggle('active', x === b)); renderQs(); };
  $('qsAll').onclick = async () => { const todo = questions.filter(x => x.status === 'new' && !qsAns[x.id]); if (!todo.length) return toast('No new questions to answer.'); for (const x of todo) await findAnswer(x.id); toast(`✨ Answers ready for ${todo.length} question${todo.length > 1 ? 's' : ''}.`); };

  /* the presenter's turn ended: back to the members' page (the same person rejoins there) */
  async function backToMeeting() {
    if (window._back) return; window._back = 1; if (KRoom.inCall) await KRoom.leave();
    toast('🙏 Your presenter turn has ended – taking you back to the meeting.', 4000);
    let u = ''; try { u = sessionStorage.getItem('knpl.md.back') || ''; } catch (e) {}
    setTimeout(() => { location.href = u || ('join.html?m=' + encodeURIComponent(cur || '')); }, 1800);
  }
  /* ---------- meeting room: the admin joins the call on this page ---------- */
  let roomMid = null;
  const roomInfo = uid => { const c = contact(uid); return c ? { name: c.name, photo: c.photo || driveThumb(c.photoSrc) || '', team: c.team, role: c.role } : {}; };
  const roomWaiting = () => remoteAtt.filter(p => p.status === 'waiting').map(p => Object.assign({ photo: roomInfo(p.contactId).photo }, p));
  function roomUi() {
    if (PT && !roomUi._t) { roomUi._t = 1; $('lcRoomPre').querySelector('h3').textContent = '🎤 You are the presenter'; $('lcRoomPre').querySelector('p').innerHTML = 'Tap <b>Join now</b> to continue the meeting here. You get the meeting controls – <b>Admit</b>, <b>Mute</b>, <b>Mute all</b>, <b>Ask to unmute</b>, <b>Lower hand</b>, <b>Subtitles</b> – and every presenting tool below: slides on the Meeting Screen, whiteboard, poll, quiz and the rules assistant.'; $('lcRoomJoin').textContent = '▶ Join now as presenter'; }
    const inCall = !!roomMid && roomMid === cur;
    $('lcRoomPre').classList.toggle('hidden', inCall); $('lcRoomBox').classList.toggle('hidden', !inCall);
    $('recBar').classList.toggle('hidden', !inCall || !!PT); // recording: admin only
  }
  /* ---------- recording (admin only): compressed parts straight into Drive; ☕ Break closes a part ---------- */
  const mmss = s => `${Math.floor(s / 60)}:${('0' + (s % 60)).slice(-2)}`;
  function recUi(i) {
    i = i || KRec.info(); const on = i.state !== 'off';
    $('recBar').classList.toggle('on', i.state === 'rec'); $('recBar').classList.toggle('brk', i.state === 'paused');
    $('recGoT').textContent = on ? 'Stop' : 'Record'; $('recGo').title = on ? 'Stop recording and save to Drive' : 'Record this meeting to Google Drive';
    $('recMode').disabled = on;
    $('recSt').innerHTML = i.state === 'rec' ? `<b class="rec-live">● REC</b> Part ${i.part} · ${mmss(i.secs)} · ${i.sentMB} MB in Drive${i.busy ? ' · saving…' : ''}`
      : i.state === 'paused' ? `☕ <b>Break</b> – Part ${i.part} ${i.busy ? 'saving…' : 'saved'}. Recording restarts as Part ${i.part + 1} when you leave Break.`
      : KRec.uploading ? 'Saving the last part to Drive…' : 'Saved to Drive in parts · ☕ <b>Break</b> saves the part';
    $('recLinks').innerHTML = i.saved.map(x => `<a href="${esc(x.link)}" target="_blank" rel="noopener" title="${esc(x.name)}">▶ Part ${x.part} <small>${x.sizeMB} MB</small></a>`).join('');
  }
  setInterval(() => { if (KRec.state !== 'off' || KRec.uploading) recUi(); }, 1000);
  /* ☕ Break (from this console or the presenter's) closes the part; leaving Break starts the next one */
  function recScene(name) {
    if (PT || KRec.state === 'off') return;
    if (name === 'break' && KRec.state === 'rec') { KRec.pause(); toast('☕ Break – this recording part is being saved to Drive.', 4000); }
    else if (name !== 'break' && KRec.state === 'paused') KRec.resume().then(() => toast('⏺ Recording again – new part started.', 3000)).catch(e => toast(e.message));
  }
  /* what the intro card of each part shows */
  function recIntro() {
    const m = mt(cur) || {}, mod = modInfo(m), fm = fixedMod();
    return { series: m.heading || S().settings.heading || 'KNPL-7 Playbook Series', title: m.title || 'KNPL Meeting', subtitle: m.subheading || m.type || '',
      date: fmtD(m.date) || new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
      time: fmtT(m.time), presenter: (curPresenter && curPresenter.name) || m.presenter || '', host: (mod && mod.name) || (fm && fm.name) || (ME && ME.name) || '',
      agenda: (m.agenda || []).map(a => a.t).filter(Boolean), people: attPeople().map(p => ({ name: p.name || '', team: p.team || '' })) };
  }
  /* start recording: "Meeting screen + voices" records whatever is being presented in the meeting (no screen picker) */
  async function recStart(mode) {
    const m = mt(cur); if (!m || !KRoom.inCall) { toast('Join the call first.'); return false; }
    try {
      await KRec.start({ mode, meetingId: cur, title: m.title || 'KNPL meeting', tracks: () => KRoom.audioTracks(), api: (a, d) => Store.call(a, d), onState: i => { recUi(i); recTell(); }, intro: recIntro,
        source: () => KRoom.screenTrack(), idle: () => ({ line1: SCENE_NAMES[scene] || 'Live', line2: KRoom.speaker() ? 'Speaking: ' + KRoom.speaker() : '' }),
        onEndedByBrowser: () => toast('⏹ Screen sharing stopped – recording saved to Drive.', 5000),
        onSaved: r => toast(`✅ ${r.name.split(' – ').slice(1, 2).join('')} saved to Drive (${r.sizeMB} MB)`, 5000),
        onError: (e, dl) => { toast('⚠️ Could not save a recording part to Drive: ' + e.message, 8000); if (confirm('The recording part could not be saved to Drive. Download it to this computer instead?')) dl(); } });
      if (scene === 'break') KRec.pause();
      toast('⏺ Recording started. ☕ Break saves a part; Stop when the meeting ends.', 5000); recUi(); recTell(); return true;
    } catch (e) { KRec.stop(); toast(e.name === 'NotAllowedError' ? 'Recording cancelled.' : e.message, 6000); recUi(); return false; }
  }
  /* members see "● REC" while recording */
  let recTold = 0; function recTell(force) { const on = KRec.state === 'rec'; if (!KRoom.inCall) return; if (force || on !== recTold || on) { KRoom.send({ t: 'rec', on }); recTold = on; } }
  setInterval(() => { if (KRec.state === 'rec') recTell(true); }, 15000);
  $('recGo').onclick = async () => {
    if (KRec.state !== 'off') { if (confirm('Stop recording? The current part will be saved to Drive.')) { KRec.stop(); recTell(true); toast('⏹ Recording stopped – saving the last part to Drive…', 4000); } recUi(); return; }
    await recStart($('recMode').value);
  };
  /* ---------- floating admin controls (always on top, even over full-screen slides) ---------- */
  const SCENE_NAMES = { welcome: 'Welcome', agenda: 'Agenda', whiteboard: 'Whiteboard', poll: 'Poll', answer: 'Answer', quiz: 'Quiz', quizres: 'Quiz result', explain: 'Explain', attendance: 'Attendance', break: 'Break', thanks: 'Thank you' };
  let prevScene = 'agenda', ctlRecs = [];
  const ctlApi = {
    state: () => { const m = mt(cur) || {}; const saved = KRec.info().saved || [];
      const recs = ctlRecs.slice(); saved.forEach(x => { if (!recs.some(r => r.link === x.link)) recs.push({ part: x.part, link: x.link, sizeMB: x.sizeMB }); });
      return { logo: new URL('img/knpl-logo-128.png', location.href).href, title: m.title || 'KNPL meeting', clock: $('lcTimer').textContent, rec: KRec.info(), uploading: KRec.uploading,
        cc: KRoom.ccGet(), captions: KRoom.captions(), scene, sharing: KRoom.sharing(), mic: KRoom.micOn(), inCall: KRoom.inCall,
        presenter: curPresenter && curPresenter.name, presenterId: curPresenter && curPresenter.contactId,
        people: attPeople().filter(p => p.dev && !p.isMod && p.dev !== 'moderator-console').map(p => ({ name: p.name, team: p.team, role: p.role, contactId: p.contactId, deviceId: p.dev })), recordings: recs }; },
    recToggle: async () => { if (KRec.state !== 'off') { KRec.stop(); recTell(true); toast('⏹ Recording stopped – saving the last part to Drive…', 4000); recUi(); } else await recStart('video'); },
    breakToggle: () => { if (scene === 'break') sendScene(prevScene && prevScene !== 'break' ? prevScene : 'agenda'); else { prevScene = scene; sendScene('break'); } },
    shareToggle: () => KRoom.toggleShare(), micToggle: () => KRoom.toggleMic(),
    ccSet: (k, v) => KRoom.ccSet(k, v),
    loadRecordings: () => Store.call('recList', { meetingId: cur }).then(o => { ctlRecs = (o.list || []).map(x => ({ part: x.part, link: x.link, sizeMB: x.sizeMB, minutes: x.minutes })); }).catch(() => {}),
    setPresenter: p => setPresenter(p, true),
    focusDesk: () => { try { window.focus(); } catch (e) {} }
  };
  function openControls() { if (PT) return; KCtl.show(ctlApi).then(ok => { if (!ok) toast('Allow pop-ups for this site to open the floating controls.', 6000); }); }
  $('lcControls').onclick = openControls;
  $('lcRoomJoin').onclick = async () => {
    const m = mt(cur); if (!m) return;
    if (!m.clockOn && (!m.startedAt || m.date === today())) { m.startedAt = Date.now(); m.clockOn = true; delete m.endedAt; Store.save(); } // the meeting clock starts now
    if (m.endedAt) { delete m.endedAt; Store.save(); renderLive(); } // rejoining an ended meeting: the clock runs again
    if (!Store.conn.url) { $('lcRoomMsg').textContent = 'Connect the backend first (Settings).'; return; }
    if (KRoom.inCall) await KRoom.leave();
    $('lcRoomJoin').disabled = true; $('lcRoomMsg').style.color = '#b8c6de'; $('lcRoomMsg').textContent = 'Opening the meeting room…';
    try {
      const fm = fixedMod(), nm = PT ? PT.name : fm ? fm.name : ME ? ME.name : (S().settings.presenter || 'Admin');
      const pass = PT ? await Store.call('roomPresenter', { meetingId: cur }) : await Store.call('roomAdmin', { meetingId: cur, name: nm, contactId: fm ? fm.id : 'admin' });
      roomMid = cur;
      KRoom.mount($('lcRoomBox'), { admin: !PT, presenter: !!PT, title: m.title, name: nm, toast, info: roomInfo, waiting: roomWaiting, beforeShare: PT ? null : () => { if (!KCtl.isOpen) openControls(); },
        translate: (text, from) => Store.call('cc', { meetingId: cur, deviceId: PT ? 'presenter' : 'moderator-console', text, from, name: nm }),
        onAdmit: (ids, st) => approveIds(ids || roomWaiting().map(p => p.contactId), st),
        onRemove: PT ? null : uid => { if (uid && remoteAtt.some(r => r.contactId === String(uid))) approveIds([String(uid)], 'removed'); },
        onLock: on => { const mm = mt(cur); mm.micLock = on; Store.save(); pushLive({ micLock: on }); },
        onChat: PT ? null : msg => chatQ.push({ name: msg.name, text: msg.text, at: msg.at || Date.now() }),
        onLower: uid => { const r = remoteAtt.find(x => x.contactId === String(uid)); if (r && hands.some(h => h.dev === r.dev)) handSet(r.dev, 'done'); },
        onEnd: PT ? null : async () => { KRec.stop(); { const me = mt(cur); if (me) { me.endedAt = Date.now(); Store.save(); renderLive(); } } try { await Store.call('roomEject', { meetingId: cur }); } catch (e) {} sendScene('thanks'); toast('📞 Call ended for everyone. Next: 📄 Minutes.', 5000); },
        onLeft: why => { KRec.stop(); roomMid = null; roomUi(); $('lcRoomJoin').textContent = '▶ Rejoin'; if (why === 'error') { $('lcRoomMsg').style.color = ''; $('lcRoomMsg').textContent = 'The call was disconnected. Tap Rejoin.'; } } });
      roomUi(); await KRoom.join(pass); $('lcRoomMsg').textContent = ''; KRoom.setLock(!!m.micLock);
      $('lcRoom').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) { roomMid = null; roomUi(); $('lcRoomMsg').style.color = ''; $('lcRoomMsg').textContent = e.message; }
    $('lcRoomJoin').disabled = false;
  };
  window.addEventListener('beforeunload', e => { if (KRoom.inCall || KRec.uploading) { e.preventDefault(); e.returnValue = ''; } });
  $('lcCheckinWa').onclick = () => openShare(mt(cur), 'checkin');
  $('sceneBar').onclick = e => { const b = e.target.closest('button[data-scene]'); if (b) sendScene(b.dataset.scene); };
  if (chan) chan.onmessage = e => { if (e.data && e.data.type === 'hello') sendScene(scene, true); };

  function sceneData(name) {
    const m = mt(cur); if (!m) return {};
    const c = { team: { moderator: modInfo(m), presenter: curPresenter ? Object.assign({ photo: (contact(curPresenter.contactId) || {}).photo || '' }, curPresenter) : null }, title: m.title, heading: m.heading || '', subheading: m.subheading || '', type: m.type, date: fmtD(m.date), time: fmtT(m.time), now: (m.agenda || [])[m.current] ? `${m.current + 1}. ${m.agenda[m.current].t}` : '' };
    if (name === 'welcome') return Object.assign(c, { joinUrl: joinUrl(m), agenda: (m.agenda || []).map(a => a.t), presenter: m.presenter || '' });
    if (name === 'agenda') return Object.assign(c, { items: (m.agenda || []).map(a => ({ t: a.t, who: a.who, mins: a.mins })), current: m.current });
    if (name === 'poll') { const p = livePoll(m) || (m.polls || []).slice(-1)[0]; return Object.assign(c, { poll: p ? { q: p.q, options: p.options, counts: p.counts || [], total: p.total || 0, state: p.state } : null, joinUrl: joinUrl(m) }); }
    if (name === 'answer') { const q = (m.qa || []).filter(x => x.shown).slice(-1)[0]; return Object.assign(c, { qa: q ? { q: q.q, a: q.a, why: q.why, ml: q.ml, refs: q.refs } : null }); }
    if (name === 'attendance') return Object.assign(c, { people: attPeople().map(p => { const k = contact(p.contactId) || {}; return { name: p.name, role: p.role, team: p.team, photo: k.photo || driveThumb(k.photoSrc) || '' }; }) });
    if (name === 'quiz' || name === 'quizres') { const q = curQuiz(); const r = q && q.results;
      return Object.assign(c, { quiz: q ? { title: q.title, n: q.questions.length, state: q.state, responders: r ? r.responders : 0,
        questions: q.questions.map((x, i) => ({ q: x.q, correct: x.options[x.answer] || '', pct: r && r.questions[i] ? r.questions[i].correctPct : 0 })) } : null, joinUrl: joinUrl(m) }); }
    if (name === 'explain') return Object.assign(c, { ex: m.explainShown || null });
    if (name === 'thanks') return Object.assign(c, { decisions: (m.agenda || []).flatMap(a => (a.decisions || '').split('\n').map(x => x.trim()).filter(Boolean)) });
    return c;
  }
  function sendScene(name, quiet) {
    if (quiet && sceneOwner && sceneOwner !== myId) return; // the other console is driving the screen
    scene = name;
    if (!quiet) recScene(name);
    document.querySelectorAll('#sceneBar button').forEach(b => b.classList.toggle('active', b.dataset.scene === name));
    const data = sceneData(name), msg = { type: 'scene', scene: name, data, at: quiet && sceneAt && name === scene ? sceneAt : Date.now() };
    try { localStorage.setItem('knpl.md.scene', JSON.stringify(msg)); } catch (e) {}
    if (chan) chan.postMessage(msg);
    if (!quiet) { sceneAt = msg.at; sceneOwner = myId; }
    if (!quiet || name === 'attendance' || name === 'poll' || name === 'quiz' || name === 'quizres') pushLive({ scene: { name, data: name === 'board' ? {} : data, at: msg.at, by: sceneOwner || myId } });
  }

  /* ---------- AI rules assistant ---------- */
  async function ask(qEl, outEl, inMeeting) {
    const q = qEl.value.trim(); if (!q) return;
    outEl.innerHTML = '<p class="muted small"><span class="spin"></span> Checking the KNPL rules, guide and decisions log…</p>';
    try {
      const o = await ai('ask', { q });
      const refs = (o.sources || []).map(s => `<li><b>${esc(s.file)}</b>${s.quote ? ` – <i>“${esc(s.quote)}”</i>` : ''}</li>`).join('');
      const conf = { high: '✅ Found in the rules', medium: '⚠️ Partly covered – check before announcing', low: '❓ Not clearly in the rules' }[o.confidence] || '';
      outEl.innerHTML = `<div class="ai-ans ${o.notFound ? 'nf' : ''}"><div class="ai-conf">${conf}</div><div class="ai-text">${esc(o.answer)}</div>
        ${o.why ? `<div class="ai-why"><b>Why:</b> ${esc(o.why)}</div>` : ''}
        ${o.answerMl ? `<details class="ai-ml"><summary>മലയാളം</summary><div class="ml">${esc(o.answerMl)}</div></details>` : ''}
        ${refs ? `<div class="ai-refs"><div class="muted small">Source</div><ul>${refs}</ul></div>` : ''}
        <div class="row-gap wrap">${inMeeting ? `<button class="btn sm primary" data-aishow>Show on screen</button><button class="btn sm" data-aimin>Add to notes</button>` : ''}<button class="btn sm" data-aicopy>Copy</button><button class="btn sm" data-claude title="Your own Claude can search your past KNPL chats">Ask Claude ↗</button></div></div>`;
      const item = { q, a: o.answer, why: o.why || '', ml: o.answerMl || '', refs: (o.sources || []).map(s => s.file), at: Date.now() };
      if (inMeeting) {
        const m = mt(cur); (m.qa = m.qa || []).push(item); Store.save();
        outEl.querySelector('[data-aishow]').onclick = () => { item.shown = true; Store.save(); sendScene('answer'); };
        outEl.querySelector('[data-aimin]').onclick = () => { $('agNotes').value += (($('agNotes').value ? '\n' : '') + `Q: ${q} – A: ${o.answer}`); $('agNotes').dispatchEvent(new Event('input')); toast('Added to the notes.'); };
      }
      outEl.querySelector('[data-aicopy]').onclick = () => { navigator.clipboard.writeText(o.answer + (o.why ? '\nWhy: ' + o.why : '')); toast('Copied.'); };
      outEl.querySelector('[data-claude]').onclick = () => askClaude(q);
    } catch (e) { outEl.innerHTML = `<p class="err small">${esc(e.message)}</p><button class="btn sm" data-claude2>Ask Claude instead ↗</button>`; outEl.querySelector('[data-claude2]').onclick = () => askClaude(q); }
  }
  function askClaude(q) {
    const text = `KNPL-7 question raised in a meeting: "${q}"\nPlease check my earlier KNPL-7 chats and decisions and give a short, conclusive answer with the reason in one line.`;
    navigator.clipboard.writeText(text).catch(() => {});
    window.open('https://claude.ai/new', '_blank', 'noopener');
    toast('Question copied – paste it in Claude (turn on "Search and reference past chats").', 6000);
  }
  $('aiAsk').onclick = () => ask($('aiQ'), $('aiOut'), true);
  $('aiQ').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask($('aiQ'), $('aiOut'), true); } };
  $('kbAsk').onclick = () => ask($('kbQ'), $('kbOut'), false);

  /* ---------- presenter picked by the moderator ---------- */
  let curPresenter = null;
  async function setPresenter(p, sure) {
    if (p && !sure && !confirm(`Make ${p.name} the presenter? Their phone/laptop gets the presenter console for this meeting.`)) return;
    try { await Store.call('presenterSet', Object.assign({ meetingId: cur }, p || { remove: true })); curPresenter = p ? { name: p.name, contactId: p.contactId } : null; renderPresenter(); renderAtt(); sendScene(scene);
      toast(p ? `🎤 ${first(p.name)} is the presenter – a button "Open presenter console" appears on their page.` : 'Presenter access removed.', 6000); }
    catch (e) { toast(e.message, 5000); }
  }
  function renderPresenter() {
    const el = $('lcPresenter'); el.classList.toggle('hidden', !curPresenter);
    if (curPresenter) el.innerHTML = `🎤 ${esc(curPresenter.name)}${PT ? '' : ' <button class="linkish" id="presOff" title="Remove presenter">✕</button>'}`;
    const off = $('presOff'); if (off) off.onclick = () => { if (confirm('Remove presenter access?')) setPresenter(null); };
  }

  /* ---------- raised hands & mute requests ---------- */
  function renderHands() {
    const n = hands.length;
    ['handsN', 'handsNm'].forEach(id => { $(id).textContent = n || ''; $(id).classList.toggle('ping', n > lastHandsN); });
    if (n > lastHandsN) { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = .05; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .15); } catch (e) {} }
    lastHandsN = n;
    $('handList').innerHTML = n ? hands.slice().sort((a, b) => a.at - b.at).map((h, i) => `<div class="hand ${h.state}">
        <span class="h-n">${i + 1}</span>${av(contact((remoteAtt.find(r => r.dev === h.dev) || {}).contactId) || S().contacts.find(c => c.name === h.name) || { name: h.name })}<div class="h-body"><b>${esc(h.name)}</b><small>${esc(h.role || '')}${h.team ? ' · ' + esc(h.team) : ''} · ${new Date(h.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</small>${h.q ? `<div class="h-q">“${esc(h.q)}”</div>` : ''}</div>
        <div class="h-act">${h.state === 'floor' ? '<span class="badge present">🎤 Speaking</span>' : `<button class="btn sm primary" data-floor="${esc(h.dev)}">🎤 Give floor</button>`}
        <button class="btn sm" data-mute="${esc(h.dev)}" title="Mute">🔇</button><button class="btn sm" data-done="${esc(h.dev)}" title="Lower hand">✓</button>${h.q ? `<button class="btn sm" data-hq="${esc(h.q)}" title="Ask the rules assistant">💡</button>` : ''}</div></div>`).join('')
      : '<p class="muted small">No hands raised. Members tap ✋ on their phone.</p>';
  }
  async function handSet(dev, state) {
    try { const o = await Store.call('handSet', { meetingId: cur, deviceId: dev, state, by: meRole() }); hands = o.hands || hands; renderHands(); if (KRoom.inCall) KRoom.send({ t: 'sync' }); }
    catch (e) { toast(e.message); }
  }
  $('handList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.floor) { handSet(b.dataset.floor, 'floor'); toast('Asked them to unmute and speak.', 3500); }
    if (b.dataset.mute) { const cid = (remoteAtt.find(r => r.dev === b.dataset.mute) || {}).contactId; if (!(cid && KRoom.byUser(cid, 'mute'))) { handSet(b.dataset.mute, 'mute'); toast('Asked to mute.'); } }
    if (b.dataset.done) handSet(b.dataset.done, 'done');
    if (b.dataset.hq) { $('aiQ').value = b.dataset.hq; setTab('ask'); if (document.body.dataset.m) $('lcBottom').querySelector('[data-m=ask]').click(); ask($('aiQ'), $('aiOut'), true); }
  };
  $('muteAll2').onclick = () => $('muteAll').click();
  $('muteAll').onclick = () => { if (KRoom.inCall) KRoom.muteAll(); else { pushLive({ muteAllAt: Date.now() }); toast('Everyone is asked to mute.'); } };
  $('handsClear').onclick = () => { if (confirm('Lower all hands?')) handSet('', 'clear'); };

  /* ---------- polls ---------- */
  const PRE = { yn: 'Yes\nNo\nAbstain', ab: 'Option A\nOption B' };
  document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { $('pollOpts').value = PRE[b.dataset.preset] || ''; if (b.dataset.preset === 'free') $('pollOpts').focus(); });
  const curPoll = () => (mt(cur).polls || []).slice(-1)[0];
  function renderPoll() {
    const p = curPoll(), live = p && p.state !== 'draft' && !(p.state === 'closed' && p.hidden);
    $('pollEdit').classList.toggle('hidden', !!live); $('pollLive').classList.toggle('hidden', !live);
    $('pollState').textContent = p && live ? (p.state === 'open' ? '● Voting open' : 'Closed') : '';
    $('pollState').className = 'badge ' + (p && p.state === 'open' ? 'absent' : '');
    if (live) {
      $('pollLiveQ').textContent = p.q; const tot = p.total || 0;
      $('pollBars').innerHTML = p.options.map((o, i) => { const c = (p.counts || [])[i] || 0, pc = tot ? Math.round(c * 100 / tot) : 0;
        return `<div class="pbar"><div class="pbar-t"><span>${esc(o)}</span><b>${c} · ${pc}%</b></div><div class="pbar-b"><i style="width:${pc}%"></i></div></div>`; }).join('') + `<div class="muted small">${tot} vote${tot === 1 ? '' : 's'}</div>`;
      $('pollClose').classList.toggle('hidden', p.state !== 'open');
    }
  }
  $('pollStart').onclick = () => {
    const q = $('pollQ').value.trim(), options = $('pollOpts').value.split('\n').map(x => x.trim()).filter(Boolean);
    if (!q || options.length < 2) return toast('Type the question and at least 2 options.');
    if (!Store.conn.url) return toast('Connect the Google backend (Settings) so members can vote from their phones.', 5000);
    const m = mt(cur); (m.polls = m.polls || []).push({ id: Store.uid(), q, options, state: 'open', counts: [], total: 0, startedAt: Date.now() }); Store.save();
    renderPoll(); sendScene('poll'); toast('Poll is open – members vote on their phones.');
  };
  $('pollClose').onclick = async () => { const p = curPoll(); p.state = 'closed'; p.showResults = true; Store.save(); renderPoll(); sendScene('poll'); };
  $('pollShow').onclick = () => sendScene('poll');
  $('pollNew').onclick = () => { const p = curPoll(); if (p && p.state === 'open' && !confirm('Close the current poll and start a new one?')) return; if (p) { p.state = 'closed'; p.showResults = false; p.hidden = true; } Store.save(); $('pollQ').value = ''; renderPoll(); pushLive(); };
  $('pollToMin').onclick = () => {
    const p = curPoll(); if (!p) return;
    $('agDecisions').value += ($('agDecisions').value ? '\n' : '') + `Poll – ${p.q}: ${p.options.map((o, i) => `${o} ${(p.counts || [])[i] || 0}`).join(', ')} (total ${p.total || 0})`; $('agDecisions').dispatchEvent(new Event('input')); toast('Added to decisions.');
  };

  /* ---------- quiz ---------- */
  /* ---------- 🧹 Clear (admin): take it off everyone's screen and start fresh; results stay in the minutes ---------- */
  const offScreen = names => { if (names.includes(scene)) sendScene('agenda'); };
  $('aiClear').onclick = () => { $('aiQ').value = ''; $('aiOut').innerHTML = '<p class="muted small">Cleared. Type the next question above.</p>'; const m = cur && mt(cur); if (m && scene === 'answer') { (m.qa || []).forEach(x => x.shown = false); Store.save(); sendScene('agenda'); } $('aiQ').focus(); };
  $('pollClear').onclick = () => {
    const p = curPoll(); if (p && p.state === 'open' && !confirm('The poll is still open. Close it and clear it from everyone\'s screen?')) return;
    if (p && p.state !== 'draft') { p.state = 'closed'; p.showResults = false; p.hidden = true; }
    $('pollQ').value = ''; $('pollOpts').value = 'Yes\nNo\nAbstain'; Store.save(); renderPoll(); pushLive({ poll: null }); offScreen(['poll']); toast('🧹 Poll cleared.');
  };
  $('quizClear').onclick = async () => {
    const m = mt(cur), q = curQuiz();
    if (q && q.state === 'open' && !confirm('The quiz is still open. Close it and clear it from everyone\'s screen? Answers given so far stay in the results.')) return;
    if (q && q.state === 'open') { try { await Store.call('quizClose', { meetingId: cur }); q.state = 'closed'; } catch (e) { toast(e.message); return; } }
    if (q && q.state === 'draft') { q.questions = []; q.title = 'Quick quiz'; }
    else (m.quizzes = m.quizzes || []).push({ id: Store.uid(), title: 'Quick quiz', questions: [], state: 'draft' });
    m.explainShown = null; Store.save(); renderQuiz(); pushLive({ quiz: null }); offScreen(['quiz', 'quizres', 'explain']); toast('🧹 Quiz cleared – results are kept for the minutes.');
  };
  const curQuiz = () => { const m = cur && mt(cur); return m ? (m.quizzes || []).slice(-1)[0] : null; };
  function renderTopics() {
    const m = mt(cur);
    $('quizTopics').innerHTML = (m.agenda || []).map((a, i) => `<label class="chip"><input type="checkbox" data-ti="${i}" ${i > 0 || (m.agenda || []).length === 1 ? 'checked' : ''}> ${esc(a.t)}</label>`).join('') || '<span class="muted small">Add agenda items first.</span>';
  }
  function renderQuiz() {
    const q = curQuiz(), live = q && q.state !== 'draft';
    $('quizMake').classList.toggle('hidden', !!live); $('quizLive').classList.toggle('hidden', !live);
    $('quizState').textContent = q ? { draft: 'Draft', open: '● Live', closed: 'Closed' }[q.state] : '';
    $('quizState').className = 'badge ' + (q && q.state === 'open' ? 'absent' : '');
    if (!live) renderQuizEdit(); else renderQuizLive();
  }
  function renderQuizEdit() {
    const q = curQuiz(); const qs = q && q.state === 'draft' ? q.questions : [];
    $('quizStartRow').classList.toggle('hidden', !qs.length);
    $('quizEdit').innerHTML = qs.map((x, i) => `<div class="qe" data-qi="${i}"><div class="qe-h"><b>Q${i + 1}</b><span class="grow"></span><button class="btn sm" data-qdel="${i}">✕</button></div>
      <textarea data-f="q" rows="2">${esc(x.q)}</textarea>${x.qm ? `<div class="ml small muted">${esc(x.qm)}</div>` : ''}
      ${[0, 1, 2, 3].map(j => `<label class="qe-o"><input type="radio" name="ans${i}" data-ans="${j}" ${x.answer === j ? 'checked' : ''}><input data-o="${j}" value="${esc((x.options || [])[j] || '')}" placeholder="Option ${j + 1}"></label>`).join('')}
      ${x.source ? `<div class="small muted">Source: ${esc(x.source)}</div>` : ''}</div>`).join('');
  }
  $('quizEdit').oninput = e => {
    const box = e.target.closest('[data-qi]'); if (!box) return; const q = curQuiz(), x = q.questions[+box.dataset.qi];
    if (e.target.dataset.f === 'q') { x.q = e.target.value; x.qm = ''; }
    if (e.target.dataset.o != null) { (x.options = x.options || [])[+e.target.dataset.o] = e.target.value; x.optionsMl = []; }
    if (e.target.dataset.ans != null) x.answer = +e.target.dataset.ans;
    Store.save();
  };
  $('quizEdit').onclick = e => { const b = e.target.closest('[data-qdel]'); if (b) { curQuiz().questions.splice(+b.dataset.qdel, 1); Store.save(); renderQuizEdit(); } };
  function draftQuiz() { const m = mt(cur); let q = curQuiz(); if (!q || q.state !== 'draft') { q = { id: Store.uid(), title: 'Quick quiz', questions: [], state: 'draft' }; (m.quizzes = m.quizzes || []).push(q); } return q; }
  $('quizAddQ').onclick = () => { draftQuiz().questions.push({ q: '', options: ['', '', '', ''], answer: 0 }); Store.save(); renderQuizEdit(); };
  $('quizGen').onclick = async () => {
    const m = mt(cur); const idx = [...$('quizTopics').querySelectorAll('[data-ti]:checked')].map(x => +x.dataset.ti);
    if (!idx.length) return toast('Tick at least one topic.');
    const topic = idx.map(i => { const a = m.agenda[i]; return `TOPIC: ${a.t}${a.who ? ' (presented by ' + a.who + ')' : ''}\nNotes: ${a.notes || '-'}\nDecisions: ${a.decisions || '-'}`; }).join('\n\n');
    $('quizMsg').innerHTML = '<span class="spin"></span> Making questions from the rules and your notes…'; $('quizGen').disabled = true;
    try { const o = await ai('quizGen', { topic, n: +$('quizN').value }); const q = draftQuiz(); q.title = o.title; q.questions = o.questions; Store.save(); $('quizMsg').textContent = 'Check each question and the ticked answer, then press ▶ Start quiz.'; renderQuizEdit(); }
    catch (e) { $('quizMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; } finally { $('quizGen').disabled = false; }
  };
  $('quizStart').onclick = async () => {
    const q = curQuiz(); q.questions = q.questions.filter(x => x.q.trim() && x.options.filter(o => String(o).trim()).length >= 2);
    if (!q.questions.length) return toast('Add at least one complete question.');
    if (q.questions.some(x => !(x.answer >= 0) || !String(x.options[x.answer] || '').trim())) return toast('Tick the correct answer for every question.');
    if (!Store.conn.url) return toast('Connect the Google backend (Settings) first.', 4000);
    try { await Store.call('quizOpen', { meetingId: cur, quiz: q }); q.state = 'open'; Store.save(); renderQuiz(); sendScene('quiz'); toast('Quiz is live on members\' phones.'); }
    catch (e) { toast(e.message, 4000); }
  };
  function renderQuizLive() {
    const q = curQuiz(); if (!q) return; const r = q.results || { responders: 0, questions: [], people: [] };
    $('quizResp').textContent = r.responders;
    $('quizClose').classList.toggle('hidden', q.state !== 'open');
    $('quizBars').innerHTML = q.questions.map((x, i) => { const s = r.questions[i] || { correctPct: 0, counts: [] }; const pc = s.correctPct;
      const wrongIdx = (s.counts || []).map((c, j) => j === x.answer ? -1 : c).reduce((b, c, j, a) => c > (a[b] ?? -1) ? j : b, -1);
      return `<div class="qb ${r.responders ? pc >= 75 ? 'good' : pc >= 50 ? 'mid' : 'low' : ''}"><div class="qb-t"><span><b>Q${i + 1}.</b> ${esc(x.q)}</span><b>${pc}%</b></div>
        <div class="pbar-b"><i style="width:${pc}%"></i></div>
        <div class="qb-f small"><span>✔ ${esc(x.options[x.answer] || '')}</span>${wrongIdx >= 0 && (s.counts || [])[wrongIdx] ? `<span class="muted">Most chosen wrong: ${esc(x.options[wrongIdx])} (${s.counts[wrongIdx]})</span>` : ''}<span class="grow"></span><button class="btn sm" data-explain="${i}" data-wrong="${wrongIdx}">🔍 Explain</button></div>
        <div class="qb-ex" id="qex${i}">${x.ex ? exHtml(x.ex) : ''}</div></div>`; }).join('');
    $('quizPeople').innerHTML = r.people.length ? r.people.map(p => `<div class="att-p">${av(contact(p.contactId) || p, 'sm')}<span class="grow">${esc(p.name)}</span><b>${p.score}/${p.total}</b></div>`).join('') : 'No answers yet.';
  }
  const exHtml = ex => `<div class="ex-box"><div>${esc(ex.en)}</div>${ex.ml ? `<div class="ml">${esc(ex.ml)}</div>` : ''}<button class="btn sm primary" data-exshow>Show on screen</button></div>`;
  $('quizBars').onclick = async e => {
    const b = e.target.closest('[data-explain]'), s = e.target.closest('[data-exshow]'); const q = curQuiz();
    if (s) { const i = +s.closest('.qb-ex').id.slice(3), x = q.questions[i]; mt(cur).explainShown = { n: i + 1, q: x.q, qm: x.qm || '', correct: x.options[x.answer], en: x.ex.en, ml: x.ex.ml }; Store.save(); sendScene('explain'); return; }
    if (!b) return; const i = +b.dataset.explain, x = q.questions[i], box = $('qex' + i);
    box.innerHTML = '<p class="muted small"><span class="spin"></span> Preparing a simple explanation from the rules…</p>';
    try { const o = await ai('explain', { q: x.q, options: x.options, correct: x.options[x.answer], wrong: +b.dataset.wrong >= 0 ? x.options[+b.dataset.wrong] : '' }); x.ex = o; Store.save(); box.innerHTML = exHtml(o); }
    catch (err) { box.innerHTML = `<p class="err small">${esc(err.message)}</p>`; }
  };
  $('quizShowRes').onclick = () => sendScene('quizres');
  $('quizClose').onclick = async () => { const q = curQuiz(); try { await Store.call('quizClose', { meetingId: cur }); q.state = 'closed'; Store.save(); renderQuiz(); sendScene('quizres'); toast('Quiz closed – members now see their score and the answers.'); } catch (e) { toast(e.message); } };
  $('quizNew').onclick = () => { if (!confirm('Start a new quiz? The current results stay in the minutes and guide.')) return; const m = mt(cur); (m.quizzes = m.quizzes || []).push({ id: Store.uid(), title: 'Quick quiz', questions: [], state: 'draft' }); Store.save(); renderQuiz(); };

  /* ---------- attendance ---------- */
  function attPeople() {
    const m = mt(cur), seen = new Set(), out = [];
    const anyJoined = remoteAtt.some(p => p.joined && p.dev !== 'moderator-console');
    remoteAtt.filter(p => p.status === 'approved' && (!anyJoined || p.joined || p.dev === 'moderator-console')).forEach(p => { if (seen.has(p.contactId)) return; seen.add(p.contactId); out.push(p); });
    (m.present || []).forEach(id => { if (seen.has(id)) return; const c = contact(id); if (c) { seen.add(id); out.push({ contactId: id, name: c.name, role: c.role, team: c.team, manual: true }); } });
    return out;
  }
  function attendance(m) {
    const ppl = attPeople(), pres = new Set(ppl.map(p => p.contactId));
    const absent = (m.invitees || []).filter(id => !pres.has(id)).map(contact).filter(Boolean);
    return { present: ppl, absent };
  }
  let lastWaitN = 0;
  function renderWaiting() {
    const wait = remoteAtt.filter(p => p.status === 'waiting'), den = remoteAtt.filter(p => p.status === 'denied' || p.status === 'removed');
    ['waitN', 'waitNm', 'waitNr'].forEach(id => { const el = $(id); if (el) { el.textContent = wait.length || ''; el.classList.toggle('ping', wait.length > lastWaitN); } });
    if (wait.length > lastWaitN) { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 660; g.gain.value = .05; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + .2); } catch (e) {} }
    lastWaitN = wait.length; if (KRoom.inCall) KRoom.refresh();
    $('waitBox').innerHTML = (wait.length ? `<div class="wait-h"><b>⏳ Waiting to join (${wait.length})</b><button class="btn sm primary" data-appall>✅ Admit all</button></div>` + wait.map(p => `<div class="wait-p">${av(contact(p.contactId) || p, 'sm')}<span class="grow"><b>${esc(p.name)}</b><small class="muted"> ${esc(p.role || '')}${p.team ? ' · ' + esc(p.team) : ''}<br>📧 ${esc(p.email || '')}</small></span><button class="btn sm primary" data-app="${esc(p.contactId)}">✅ Admit</button><button class="btn sm" data-deny="${esc(p.contactId)}" title="Deny entry">Deny</button></div>`).join('') : '<p class="muted small wait-empty">⏳ No one waiting.</p>')
      + (den.length ? `<details class="att-abs"><summary>Denied / removed (${den.length})</summary>${den.map(p => `<div class="att-p muted"><span class="grow">${esc(p.name)}</span><button class="btn sm" data-app="${esc(p.contactId)}">Admit</button></div>`).join('')}</details>` : '');
  }
  async function approveIds(ids, status) {
    if (!ids.length) return;
    try { const o = await Store.call('approve', { meetingId: cur, ids, status: status || 'approved' }); remoteAtt = o.list || remoteAtt; renderAtt();
      toast(status === 'denied' ? 'Not admitted.' : status === 'removed' ? 'Removed from the meeting.' : `✅ ${ids.length} admitted – they are coming into the meeting room.`, 3500); }
    catch (e) { toast(e.message, 5000); }
  }
  $('waitBox').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.appall != null) approveIds(remoteAtt.filter(p => p.status === 'waiting').map(p => p.contactId));
    if (b.dataset.app) approveIds([b.dataset.app]);
    if (b.dataset.deny && confirm('Deny entry to this meeting?')) approveIds([b.dataset.deny], 'denied');
  };
  function teamAttendance(ppl) {
    const byTeam = {}; KNPL_TEAMS.forEach(t => byTeam[t] = []);
    ppl.forEach(p => { if (p.team && byTeam[p.team]) byTeam[p.team].push(p); });
    return byTeam;
  }
  function renderTeams(ppl) {
    const bt = teamAttendance(ppl), have = KNPL_TEAMS.filter(t => bt[t].length), miss = KNPL_TEAMS.filter(t => !bt[t].length);
    $('teamAttSum').innerHTML = `🛡 Teams represented: <b>${have.length} of ${KNPL_TEAMS.length}</b>${miss.length ? ` · <span class="pend">${miss.length} not yet</span>` : ' ✅'}`;
    $('teamAttList').innerHTML = KNPL_TEAMS.map(t => `<div class="tm-row ${bt[t].length ? 'ok' : 'no'}"><span>${bt[t].length ? '✅' : '⏳'} <b>${esc(t)}</b></span><small>${bt[t].map(p => esc(first(p.name)) + (p.isMod ? ' (admin)' : '')).join(', ') || 'no one yet'}</small></div>`).join('');
  }
  function renderAtt() {
    const m = cur && mt(cur); if (!m) return; renderWaiting(); const a = attendance(m); const fm = fixedMod(); a.present.forEach(p => p.isMod = !!(fm && p.contactId === fm.id)); renderTeams(a.present);
    $('attCount').textContent = a.present.length; $('attN').textContent = a.present.length || '';
    $('attSummary').innerHTML = (m.invitees || []).length ? `✅ ${a.present.length} present · ⏳ ${a.absent.length} of ${(m.invitees || []).length} invited not yet here` : 'No invite list – use 📲 Share to choose invitees, so absentees can be tracked.';
    a.present.sort((x, y) => (y.isMod ? 1 : 0) - (x.isMod ? 1 : 0));
    $('attList').innerHTML = a.present.length ? a.present.map(p => `<div class="att-p ${p.isMod ? 'is-mod' : ''}">${av(contact(p.contactId) || p, 'sm')}<span class="grow"><b>${esc(p.name)}</b>${p.isMod ? ' <span class="badge mod">🛡 Admin</span>' : ''}<small class="muted"> ${ICON[p.role] || ''} ${esc(p.role || '')}${p.team ? ' · ' + esc(p.team) : ''}${p.manual ? ' · marked' : ''}${p.mins != null ? ` · ⏱ ${p.mins} min${p.visits > 1 ? ` · rejoined ${p.visits - 1}×` : ''}` : ''}</small></span>
        ${p.dev && p.dev !== 'call-log' && !/~/.test(p.dev) && !p.isMod ? `<span class="att-act">${PT ? '' : curPresenter && curPresenter.contactId === p.contactId ? '<span class="badge present">🎤 Presenter</span>' : `<button class="btn sm" data-apres="${esc(p.dev)}" data-cid="${esc(p.contactId)}" data-n="${esc(p.name)}" title="Make presenter">🎤 Presenter</button>`}<button class="btn sm" data-afloor="${esc(p.dev)}" title="Invite to speak">🎤</button><button class="btn sm" data-amute="${esc(p.dev)}" data-cid="${esc(p.contactId)}" title="Mute">🔇</button></span>` : ''}</div>`).join('')
      + (a.absent.length ? `<details class="att-abs"><summary>Not yet here (${a.absent.length})</summary>${a.absent.map(c => `<div class="att-p muted"><span>${esc(c.name)} <small>${esc(c.role)}</small></span><button class="btn sm" data-remind="${c.id}" title="Send reminder">🔔</button></div>`).join('')}</details>` : '')
      : '<p class="muted small">No one has been let in yet.</p>';
  }
  $('attList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.apres) setPresenter({ deviceId: b.dataset.apres, contactId: b.dataset.cid, name: b.dataset.n });
    if (b.dataset.afloor) { handSet(b.dataset.afloor, 'floor'); toast('Invited to speak.'); }
    if (b.dataset.amute) { if (!KRoom.byUser(b.dataset.cid, 'mute')) { handSet(b.dataset.amute, 'mute'); toast('Asked to mute.'); } }
    if (b.dataset.remind) { const m = mt(cur), c = contact(b.dataset.remind); window.open(`https://wa.me/${Docs.phoneFull(c.whatsapp)}?text=${encodeURIComponent(personalize(template(m, 'remind'), m, c))}`, '_blank', 'noopener'); }
  };
  const attDlg = $('attDlg');
  function renderAttPick() {
    const m = mt(cur), q = $('attSearch').value.trim().toLowerCase(), pres = new Set(attPeople().map(p => p.contactId));
    const list = S().contacts.filter(c => !q || `${c.name} ${c.team}`.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 200);
    $('attPick').innerHTML = list.map(c => `<label class="sh-p"><input type="checkbox" data-pc="${c.id}" ${pres.has(c.id) ? 'checked' : ''} ${remoteAtt.some(r => r.contactId === c.id) ? 'disabled' : ''}>${av(c, 'sm')}<span><b>${esc(c.name)}</b><small>${esc(c.role)}${c.team ? ' · ' + esc(c.team) : ''}</small></span></label>`).join('') || '<p class="muted small">Directory is empty – add people in People.</p>';
  }
  /* attendance check against the call log – catches people who came in briefly, dropped out, or shared a phone */
  async function verifyAtt(quiet) {
    if (!cur || PT) return;
    try { const o = await Store.call('attendance', { meetingId: cur }); if (o.checkins) remoteAtt = o.checkins; renderAtt();
      if (!quiet) toast(`📞 Call log checked – ${o.list.length} people were in the call${o.added ? ` · ${o.added} added to attendance` : ''}${o.fixed ? ` · ${o.fixed} corrected` : ''}.`, 5000);
      return o; }
    catch (e) { if (!quiet) toast(e.message, 5000); }
  }
  $('attVerify').onclick = () => verifyAtt(false);
  $('attAdd').onclick = () => { $('attSearch').value = ''; renderAttPick(); attDlg.showModal(); };
  $('attSearch').oninput = renderAttPick;
  $('attPick').onchange = e => { const id = e.target.dataset.pc; if (!id) return; const m = mt(cur); m.present = m.present || []; if (e.target.checked) m.present.push(id); else m.present = m.present.filter(x => x !== id); Store.save(); renderAtt(); };
  $('attCancel').onclick = () => attDlg.close();

  /* ================= MINUTES ================= */
  function quizSummary(m) {
    return (m.quizzes || []).filter(q => q.state !== 'draft').map(q => { const r = q.results || { responders: 0, questions: [] };
      return `Quiz "${q.title}" – ${r.responders} answered:\n` + q.questions.map((x, i) => `- Q${i + 1}: ${x.q} → correct: ${x.options[x.answer]} (${(r.questions[i] || {}).correctPct || 0}% correct)${x.ex ? ' · Explained: ' + x.ex.en : ''}`).join('\n'); }).join('\n\n');
  }
  function momText(m) {
    const a = attendance(m), L = [];
    L.push(`# Minutes of Meeting – ${m.title}`, [m.heading, m.subheading].filter(Boolean).join(' · '), `Date: ${fmtD(m.date)} · Time: ${fmtT(m.time)} · Meeting for: ${m.type}`, `Presenter: ${m.presenter || S().settings.presenter || '–'}${m.moderator ? ' · Admin: ' + m.moderator : ''}`, '');
    const fm = fixedMod();
    L.push(`## Attendance – present (${a.present.length})`); a.present.forEach(p => L.push(`- ${p.name}${fm && p.contactId === fm.id ? ' – Admin;' : ' –'} ${p.role || ''}${p.team ? ' (' + p.team + ')' : ''}`));
    const bt = teamAttendance(a.present), miss = KNPL_TEAMS.filter(t => !bt[t].length);
    L.push('', `## Teams represented (${KNPL_TEAMS.length - miss.length} of ${KNPL_TEAMS.length})`); KNPL_TEAMS.filter(t => bt[t].length).forEach(t => L.push(`- ${t}: ${bt[t].map(p => p.name).join(', ')}`)); if (miss.length) L.push(`- Not represented: ${miss.join(', ')}`);
    if (a.absent.length) { L.push('', `## Invited but absent (${a.absent.length})`); a.absent.forEach(c => L.push(`- ${c.name} – ${c.role}`)); }
    L.push('', '## Agenda & discussion');
    (m.agenda || []).forEach((g, i) => {
      L.push(`### ${i + 1}. ${g.t}${g.who ? ' – ' + g.who : ''}`);
      (g.notes || '').split('\n').map(x => x.trim()).filter(Boolean).forEach(x => L.push('- ' + x));
      const dec = (g.decisions || '').split('\n').map(x => x.trim()).filter(Boolean); if (dec.length) { L.push('**Decisions:**'); dec.forEach(x => L.push('- ' + x)); }
    });
    const qa = (m.qa || []); if (qa.length) { L.push('', '## Questions raised'); qa.forEach(x => L.push(`- ${x.q} → ${x.a}`)); }
    const acts = (m.agenda || []).flatMap(g => (g.actions || '').split('\n').map(x => x.trim()).filter(Boolean));
    if (acts.length) { L.push('', '## Action items', '| Task | Responsible | By |', '|---|---|---|'); acts.forEach(x => { const [t, w, b] = x.split(/\s+[–-]\s+/); L.push(`| ${t || x} | ${w || ''} | ${b || ''} |`); }); }
    const polls = (m.polls || []).filter(p => p.total); if (polls.length) { L.push('', '## Polls'); polls.forEach(p => L.push(`- ${p.q}: ` + p.options.map((o, i) => `${o} ${(p.counts || [])[i] || 0}`).join(', ') + ` (total ${p.total})`)); }
    const qs = quizSummary(m); if (qs) L.push('', '## Quiz', qs);
    L.push('', 'With Regards,', 'Team KNPL');
    return L.join('\n');
  }
  const momDlg = $('momDlg');
  function openMom() { const m = mt(cur); $('momText').value = m.mom || momText(m); $('momMsg').textContent = m.mom ? 'Saved minutes. Clear the box to rebuild from the notes.' : ''; momDlg.showModal(); }
  $('lcFinish').onclick = () => { verifyAtt(true).then(() => pulse()).then(openMom); };
  $('momClose').onclick = () => { mt(cur).mom = $('momText').value; Store.save(); momDlg.close(); };
  $('momAI').onclick = async () => {
    if (!$('momText').value.trim()) $('momText').value = momText(mt(cur));
    $('momMsg').innerHTML = '<span class="spin"></span> Writing…';
    try { const o = await Store.call('mom', { draft: $('momText').value }); $('momText').value = o.text; $('momMsg').textContent = 'Done – please check names, numbers and decisions.'; }
    catch (e) { $('momMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; }
  };
  async function momPdf() { const m = mt(cur); m.mom = $('momText').value || momText(m); Store.save(); return { blob: await Docs.pdf({ title: 'Minutes of Meeting', subtitle: m.title, blocks: Docs.mdToBlocks(m.mom.replace(/^# .*\n/, '')), headRight: fmtD(m.date) }), name: Docs.safeName(`KNPL_MoM_${m.title}_${m.date}`) + '.pdf' }; }
  $('momPdf').onclick = async () => { const o = await momPdf(); Docs.download(o.blob, o.name); };
  $('momSend').onclick = async () => {
    const m = mt(cur), o = await momPdf(); let url = '';
    if (Store.conn.url) { try { url = (await Docs.upload(o.blob, o.name, 'Minutes')).url; m.momUrl = url; Store.save(); } catch (e) { toast('Upload failed: ' + e.message, 4000); } }
    if (!url) { Docs.download(o.blob, o.name); toast('PDF downloaded – attach it in WhatsApp.', 4000); }
    window.open('https://wa.me/?text=' + encodeURIComponent([`*Minutes – ${m.title}*`, `Minutes of the KNPL meeting held on ${fmtD(m.date)} are ready.`, `${fmtD(m.date)}-ന് നടന്ന KNPL മീറ്റിംഗിന്റെ മിനിറ്റ്സ് തയ്യാറാണ്.`, url ? '📄 ' + url : '', '', 'With Regards,', 'Team KNPL'].join('\n')), '_blank', 'noopener');
  };

  /* ================= MEETING SUMMARY (simple language, from the discussion) ================= */
  const sumDlg = $('sumDlg');
  async function makeSummary() {
    await verifyAtt(true); // attendance from the call log before writing the summary
    const m = mt(cur); $('sumMsg').innerHTML = '<span class="spin"></span> Reading the discussion, answers and decisions… (about 20 seconds)';
    try { const o = await Store.call('summary', { meetingId: cur, facts: momText(m) }); m.summary = o.text; m.summarySig = qsSig(); Store.save(); $('sumText').value = o.text;
      $('sumMsg').textContent = `Done – made from ${o.lines || 0} spoken sentences plus the notes, answers, polls and quiz. Please check names and numbers.`; }
    catch (e) { $('sumMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; }
  }
  /* questions/answers fingerprint – when answers change after a summary was made, the summary is rebuilt */
  const qsSig = () => questions.map(x => x.id + ':' + x.status + ':' + String(x.answer || '').length).sort().join('|');
  $('lcSummary').onclick = async () => {
    await pulse(); try { const o = await Store.call('questions', { meetingId: cur }); questions = o.list || questions; } catch (e) {}
    const m = mt(cur), stale = m.summary && m.summarySig !== qsSig();
    $('sumText').value = m.summary || ''; $('sumMsg').textContent = m.summary ? 'Saved summary. Press ✨ Make again to rebuild it.' : ''; sumDlg.showModal();
    if (!m.summary || stale) { if (stale) toast('Answers changed since the last summary – making it again with the latest answers.', 5000); makeSummary(); } };
  $('sumMake').onclick = makeSummary;
  $('sumClose').onclick = () => { mt(cur).summary = $('sumText').value; Store.save(); sumDlg.close(); };
  async function sumPdf() { const m = mt(cur); m.summary = $('sumText').value; Store.save(); return { blob: await Docs.pdf({ title: 'Meeting Summary', subtitle: m.title, blocks: Docs.mdToBlocks(m.summary.replace(/^# .*\n/, '')), headRight: fmtD(m.date) }), name: Docs.safeName(`KNPL_Meeting_Summary_${m.title}_${m.date}`) + '.pdf' }; }
  $('sumPdf').onclick = async () => { if (!$('sumText').value.trim()) return toast('Make the summary first.'); const o = await sumPdf(); Docs.download(o.blob, o.name); };
  $('sumSend').onclick = async () => {
    if (!$('sumText').value.trim()) return toast('Make the summary first.');
    const m = mt(cur), o = await sumPdf(); let url = '';
    if (Store.conn.url) { try { url = (await Docs.upload(o.blob, o.name, 'Minutes')).url; m.summaryUrl = url; Store.save(); } catch (e) { toast('Upload failed: ' + e.message, 4000); } }
    if (!url) { Docs.download(o.blob, o.name); toast('PDF downloaded – attach it in WhatsApp.', 4000); }
    window.open('https://wa.me/?text=' + encodeURIComponent([`*📝 Meeting summary – ${m.title}*`, `The summary of the KNPL meeting held on ${fmtD(m.date)} is ready for everyone's reference.`, `${fmtD(m.date)}-ന് നടന്ന KNPL മീറ്റിംഗിന്റെ സംഗ്രഹം എല്ലാവരുടെയും അറിവിലേക്കായി തയ്യാറാണ്.`, url ? '📄 ' + url : '', '', 'With Regards,', 'Team KNPL'].join('\n')), '_blank', 'noopener');
  };

  /* ================= MALAYALAM GUIDE ================= */
  const gDlg = $('gDlg');
  function attBlock(m) {
    const a = attendance(m);
    return { present: a.present.map(p => p.name), absent: a.absent.map(c => c.name), absentIds: a.absent.map(c => c.id) };
  }
  function openGuide() {
    const m = mt(cur); $('gText').value = m.guide || ''; $('gMsg').textContent = m.guide ? '' : 'Press ✨ to write the guide.';
    const a = attBlock(m);
    $('gAtt').innerHTML = `<b>✅ Present (${a.present.length}):</b> ${esc(a.present.join(', ') || '–')}<br><b>⏳ Absent (${a.absent.length}):</b> ${esc(a.absent.join(', ') || ((m.invitees || []).length ? '–' : 'no invite list'))}`;
    gDlg.showModal();
  }
  $('lcGuide').onclick = () => { pulse().then(openGuide); };
  $('gClose').onclick = () => { mt(cur).guide = $('gText').value; Store.save(); gDlg.close(); };
  $('gMake').onclick = async () => {
    const m = mt(cur);
    const meeting = [`${m.heading || ''} – ${m.title}`, `Date: ${fmtD(m.date)} · For: ${m.type} · Presenter: ${m.presenter || ''}`, ...(m.agenda || []).map((g, i) => `TOPIC ${i + 1}: ${g.t}${g.who ? ' (by ' + g.who + ')' : ''}\nNotes: ${g.notes || '-'}\nDecisions: ${g.decisions || '-'}\nActions: ${g.actions || '-'}`), (m.qa || []).length ? 'Questions raised: ' + m.qa.map(x => `${x.q} → ${x.a}`).join(' | ') : ''].join('\n\n');
    $('gMsg').innerHTML = '<span class="spin"></span> Writing the Malayalam guide from the meeting and the rules…'; $('gMake').disabled = true;
    try { const o = await ai('guide', { meeting, quiz: quizSummary(m) }); $('gText').value = o.text; m.guide = o.text; Store.save(); $('gMsg').textContent = 'Ready – please read through before sharing.'; }
    catch (e) { $('gMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; } finally { $('gMake').disabled = false; }
  };
  async function guidePdf() {
    const m = mt(cur); m.guide = $('gText').value; Store.save(); const a = attBlock(m);
    const md = m.guide + `\n\n## ഹാജർ (Attendance)\n**Present / പങ്കെടുത്തവർ (${a.present.length}):** ${a.present.join(', ') || '–'}\n\n**Absent / പങ്കെടുക്കാത്തവർ (${a.absent.length}):** ${a.absent.join(', ') || '–'}\n\nWith Regards,\nTeam KNPL`;
    return { blob: await Docs.pdf({ title: 'മീറ്റിംഗ് ഗൈഡ് · Meeting Guide', subtitle: `${m.heading ? m.heading + ' – ' : ''}${m.title}`, blocks: Docs.mdToBlocks(md), headRight: fmtD(m.date) }), name: Docs.safeName(`KNPL_Guide_${m.title}_${m.date}`) + '.pdf' };
  }
  $('gPdf').onclick = async () => { if (!$('gText').value.trim()) return toast('Write the guide first.'); const o = await guidePdf(); Docs.download(o.blob, o.name); };
  async function guideUpload() {
    const m = mt(cur), o = await guidePdf();
    if (Store.conn.url) { try { m.guideUrl = (await Docs.upload(o.blob, o.name, 'Guides')).url; Store.save(); return true; } catch (e) { toast('Upload failed: ' + e.message, 4000); } }
    Docs.download(o.blob, o.name); toast('PDF downloaded – attach it in WhatsApp.', 4000); return false;
  }
  $('gShare').onclick = async () => {
    if (!$('gText').value.trim()) return toast('Write the guide first.');
    const m = mt(cur); $('gMsg').innerHTML = '<span class="spin"></span> Saving the PDF to Drive…'; await guideUpload(); $('gMsg').textContent = '';
    const a = attBlock(m);
    const text = [`*📘 ${m.heading ? m.heading + ' – ' : ''}${m.title}*`, `Malayalam guide from the KNPL meeting on ${fmtD(m.date)}.`, `${fmtD(m.date)}-ലെ KNPL മീറ്റിംഗിന്റെ മലയാളം ഗൈഡ്.`,
      'Please read it, especially if you could not attend.', 'മീറ്റിംഗിൽ പങ്കെടുക്കാൻ കഴിയാത്തവർ പ്രത്യേകിച്ചും ഇത് വായിക്കുക.', m.guideUrl ? '📘 ' + m.guideUrl : '', '',
      `*✅ Present / പങ്കെടുത്തവർ (${a.present.length})*`, a.present.join(', ') || '–', '', `*⏳ Absent / പങ്കെടുക്കാത്തവർ (${a.absent.length})*`, a.absent.join(', ') || '–', '', 'With Regards,', 'Team KNPL'].join('\n');
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener'); toast('Choose the KNPL group in WhatsApp.');
  };
  $('gAbsent').onclick = async () => {
    if (!$('gText').value.trim()) return toast('Write the guide first.');
    const m = mt(cur), a = attBlock(m); if (!a.absentIds.length) return toast('No absentees on the invite list.');
    if (!m.guideUrl) { $('gMsg').innerHTML = '<span class="spin"></span> Saving the PDF to Drive…'; await guideUpload(); $('gMsg').textContent = ''; }
    gDlg.close(); openShare(m, 'guide', false, a.absentIds);
  };

  /* ================= RULES & DATA ================= */
  let kbLoaded = false, replaceId = null;
  async function refreshKb() {
    $('kbList').innerHTML = '<div class="empty"><span class="spin"></span> Reading the Drive folder…</div>';
    try {
      const o = await Store.call('kb'); kbLoaded = true; if (o.folderUrl) $('kbOpen').href = o.folderUrl;
      $('kbList').innerHTML = o.files.length ? `<table><thead><tr><th>File</th><th>Type</th><th>Updated</th><th>AI</th><th></th></tr></thead><tbody>${o.files.map(f => `<tr><td><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a></td><td>${esc(f.kind)}</td><td>${esc(f.updated)}</td><td>${f.ok ? '✅' : '⚠️ ' + esc(f.note || '')}</td><td class="nowrap"><button class="btn sm" data-rep="${f.id}">⬆ New version</button> <button class="btn sm" data-rm="${f.id}" data-n="${esc(f.name)}">Remove</button></td></tr>`).join('')}</tbody></table>`
        : '<div class="empty">The folder is empty. Upload the Rule Book, Presenter Guide and the Decisions Log.</div>';
    } catch (e) { $('kbList').innerHTML = `<div class="empty err">${esc(e.message)}</div>`; }
  }
  $('kbRefresh').onclick = refreshKb;
  const b64 = f => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(f); });
  async function kbUpload(f, rep) {
    if (!f) return; if (f.size > 30e6) return toast('File too large (max 30 MB).');
    $('kbList').insertAdjacentHTML('afterbegin', `<div class="empty"><span class="spin"></span> Uploading ${esc(f.name)}…</div>`);
    try { await Store.call('kbUpload', { name: f.name, mime: f.type || 'application/octet-stream', b64: await b64(f), replaceId: rep || '' }); toast(rep ? 'New version uploaded – old one kept in "Old rule versions".' : 'Uploaded ✓', 4000); }
    catch (e) { toast(e.message, 5000); }
    refreshKb();
  }
  $('kbFile').onchange = e => { kbUpload(e.target.files[0]); e.target.value = ''; };
  $('kbReplaceFile').onchange = e => { kbUpload(e.target.files[0], replaceId); e.target.value = ''; };
  $('kbList').onclick = async e => {
    const r = e.target.closest('[data-rep]'), d = e.target.closest('[data-rm]');
    if (r) { replaceId = r.dataset.rep; $('kbReplaceFile').click(); }
    if (d && confirm(`Remove "${d.dataset.n}" from the AI's sources? (It is kept in "Old rule versions".)`)) { try { await Store.call('kbRemove', { id: d.dataset.rm }); } catch (err) { toast(err.message); } refreshKb(); }
  };
  $('logAdd').onclick = async () => {
    const decision = $('logDecision').value.trim(); if (decision.length < 5) return toast('Write the decision.');
    $('logMsg').innerHTML = '<span class="spin"></span> Adding…';
    try { const o = await Store.call('logAdd', { topic: $('logTopic').value, decision, why: $('logWhy').value, by: $('logBy').value || meRole() }); $('logMsg').innerHTML = `Added ✓ <a href="${esc(o.url)}" target="_blank" rel="noopener">Open log</a>`; $('logDecision').value = ''; $('logWhy').value = ''; }
    catch (e) { $('logMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; }
  };

  /* ================= SETTINGS ================= */
  function renderSettings() { renderCodes(); const s = S().settings;
    $('sModerator').innerHTML = '<option value="">– choose –</option>' + S().contacts.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${c.id}" ${c.id === s.moderatorId ? 'selected' : ''}>${esc(c.name)} · ${esc(c.role)}${c.team ? ' · ' + esc(c.team) : ''}</option>`).join(''); $('sPresenter').value = s.presenter || ''; $('sHeading').value = s.heading || ''; $('sBrand').value = s.brand || ''; $('sCc').value = s.cc || '91'; $('sSecret').value = s.secret || ''; $('sUrl').value = Store.conn.url || ''; $('sKey').value = Store.conn.key || ''; }
  $('sSave').onclick = () => { Object.assign(S().settings, { moderatorId: $('sModerator').value, presenter: $('sPresenter').value.trim(), heading: $('sHeading').value.trim(), brand: $('sBrand').value.trim() || 'KNPL · Kerala Namboodiris Premier League', cc: $('sCc').value.trim() || '91' }); Store.save(); toast('Saved.'); };
  $('sSecretSave').onclick = () => { S().settings.secret = $('sSecret').value.trim(); Store.save(); toast('Saved – the AI will never reveal these.'); };
  $('sConnect').onclick = async () => { Store.setConn({ url: $('sUrl').value.trim(), key: $('sKey').value.trim() }); $('sMsg').textContent = 'Connecting…'; try { const o = await Store.call('ping'); $('sMsg').innerHTML = `<span class="ok">Connected – ${esc(o.account)}${o.ai ? ' · AI ready' : ' · AI key missing'}</span>`; await Store.pull(); await Store.push(); loadContacts(); } catch (e) { $('sMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; } };
  $('sTest').onclick = async () => { try { const o = await Store.call('ping'); $('sMsg').innerHTML = `<span class="ok">OK – ${esc(o.account)}${o.ai ? ' · AI ready' : ' · AI key missing'}${o.room ? ' · Meeting room ready' : ' · Meeting room key missing'}</span>`; } catch (e) { $('sMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; } };
  $('sDailySave').onclick = async () => {
    const k = $('sDaily').value.trim(); if (!k) { $('sDailyMsg').innerHTML = '<span class="err">Paste the API key first.</span>'; return; }
    $('sDailyMsg').textContent = 'Checking the key with Daily…';
    try { await Store.call('dailyKeySet', { dailyKey: k }); $('sDaily').value = ''; $('sDailyMsg').innerHTML = '<span class="ok">✅ Meeting room ready – the key is saved in the Apps Script.</span>'; }
    catch (e) { $('sDailyMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; }
  };
  (async () => { try { await new Promise(r => setTimeout(r, 1500)); if (!Store.conn.url) return; const o = await Store.call('ping'); $('sDailyMsg').innerHTML = o.room ? '<span class="ok">✅ Meeting room ready.</span>' : '<span class="err">Not set up yet – paste the Daily API key.</span>'; } catch (e) {} })();
  $('sModLink').onclick = () => {
    if (!Store.conn.url || !Store.conn.key) return toast('Connect the backend first.');
    const link = base() + 'index.html#mod=' + btoa(JSON.stringify({ u: Store.conn.url, k: Store.conn.key }));
    navigator.clipboard.writeText(link); toast('Admin link copied – send it privately to the admin only.', 5000);
  };
  $('sExport').onclick = () => Docs.download(new Blob([JSON.stringify(S(), null, 1)], { type: 'application/json' }), `knpl-meeting-desk-backup-${today()}.json`);
  $('sImport').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (confirm('Replace all data with this backup?')) { Store.replace(d); ensure(); show('meetings'); } } catch (err) { toast('Not a valid backup.'); } }; r.readAsText(f); };

  /* ================= PRESENTER CODES (admin) ================= */
  let codes = [];
  function renderCodes() {
    const c = codes[0];
    $('cList').innerHTML = c ? `<div class="c-row ${c.active ? '' : 'off'}"><div><b>Admin</b><small class="muted">${c.active ? ' · active' : ' · switched off'}</small></div><span class="c-code">${esc(c.code)}</span>
      <span class="c-act"><button class="btn sm" data-csend="${c.code}">📲 Send</button><button class="btn sm" data-ctog="${c.code}">${c.active ? 'Switch off' : 'Switch on'}</button></span></div>` : '<p class="muted small">No admin code yet.</p>';
    $('cMake').textContent = c ? '🔄 Make a new admin code' : '+ Make the admin code';
  }
  async function loadCodes(op) { if (!Store.conn.url || !Store.conn.key) return; try { const o = await Store.call(op ? 'codeSave' : 'codes', op || {}); codes = o.list || []; renderCodes(); } catch (e) { toast(e.message, 4000); } }
  $('cMake').onclick = async () => { if (codes[0] && !confirm('Make a new code? The old code stops working and the admin must sign in again.')) return; await loadCodes({ single: true }); toast('Admin code ready ✓ – press 📲 Send.'); };
  $('cList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ctog) loadCodes({ toggle: b.dataset.ctog });
    if (b.dataset.csend) {
      const c = codes.find(x => x.code === b.dataset.csend), k = null;
      const text = ['*🛡 KNPL Meeting Desk – admin access*', '', 'You can now create and run KNPL meetings from the Meeting Desk.', 'ഇനി KNPL മീറ്റിംഗുകൾ Meeting Desk വഴി ഉണ്ടാക്കാനും നടത്താനും കഴിയും.',
        `Open the link and enter your code: *${c.code}*`, `ലിങ്ക് തുറന്ന് ഈ കോഡ് നൽകുക: *${c.code}*`, '🔗 ' + base() + 'index.html', '', 'During the meeting, choose the presenter from the people who checked in (Present tab → 🎤).', 'മീറ്റിംഗിൽ ചെക്ക്-ഇൻ ചെയ്തവരിൽ നിന്ന് അവതാരകനെ തിരഞ്ഞെടുക്കുക (Present ടാബ് → 🎤).', 'Please keep this code to yourself.', 'ഈ കോഡ് മറ്റാരുമായും പങ്കിടരുത്.', '', 'With Regards,', 'Team KNPL'].join('\n');
      window.open((k ? `https://wa.me/${Docs.phoneFull(k.whatsapp)}` : 'https://wa.me/') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
  };

  /* ================= SIGN IN WITH A CODE ================= */
  function applyMe() {
    document.body.classList.toggle('pmode', pmode());
    $('meRole').classList.toggle('hidden', pmode()); $('meBadge').classList.toggle('hidden', !pmode());
    if (ME) $('meBadge').innerHTML = `${ME.role === 'Moderator' ? '🛡' : '🎤'} ${esc(first(ME.name))} <button class="linkish" id="signOut">Sign out</button>`;
    if (ME) $('signOut').onclick = () => { if (!confirm('Sign out of the Meeting Desk on this device?')) return; sessionStorage.removeItem('knpl.md.ptconn'); Store.setConn({ url: Store.conn.url, key: '', code: '' }); localStorage.removeItem('knpl.md.data.v1'); location.href = location.pathname; };
  }
  function showGate(on) { $('gate').classList.toggle('hidden', !on); if (on) setTimeout(() => $('gateCode').focus(), 50); }
  $('gateGo').onclick = async () => {
    const code = $('gateCode').value.replace(/\D/g, ''); if (code.length !== 6) { $('gateErr').textContent = 'Enter the 6-digit code.'; return; }
    $('gateGo').disabled = true; $('gateErr').textContent = '';
    const url = Store.conn.url || window.TD_BACKEND;
    Store.setConn({ url, key: '', code });
    try { const o = await Store.call('codeMe'); ME = o.me; try { localStorage.setItem('knpl.md.me', ME.role); } catch (e) {} showGate(false); applyMe(); await Store.pull(); ensure(); loadContacts(); show('meetings'); toast(`Welcome, ${first(ME.name)} 🙏`); }
    catch (e) { Store.setConn({ url, key: '', code: '' }); $('gateErr').textContent = e.message; } finally { $('gateGo').disabled = false; }
  };
  $('gateCode').onkeydown = e => { if (e.key === 'Enter') $('gateGo').click(); };
  $('gateAdmin').onclick = () => { showGate(false); show('settings'); toast('Paste the Web App URL and the secret key, then Save & connect.', 5000); };

  /* ================= BOOT ================= */
  (async () => {
    const qp = new URLSearchParams(location.search);
    if (qp.get('pt')) { Store.setConn({ url: Store.conn.url || window.TD_BACKEND, key: '', code: '', ptok: qp.get('pt') }, true); history.replaceState(null, '', location.pathname); }
    const hm = location.hash.match(/mod=([^&]+)/);
    if (hm) { try { const o = JSON.parse(atob(decodeURIComponent(hm[1]))); Store.setConn({ url: o.u, key: o.k }); localStorage.setItem('knpl.md.me', 'Moderator'); $('meRole').value = 'Moderator'; } catch (e) {} history.replaceState(null, '', location.pathname); }
    await Store.init(); ensure();
    if (Store.conn.ptok) {
      try { const o = await Store.call('ptMe'); PT = o.me; ME = { name: PT.name, role: 'Presenter', code: '' }; }
      catch (e) { sessionStorage.removeItem('knpl.md.ptconn'); let u = ''; try { u = sessionStorage.getItem('knpl.md.back') || ''; } catch (er) {} document.body.innerHTML = `<div class="gate"><div class="gate-card"><img class="gate-logo" src="img/knpl-logo-512.png" alt=""><h1>Presenter access ended</h1><p>${esc(e.message)}</p>${u ? `<a class="btn gold big-btn" href="${esc(u)}">Back to the meeting ›</a>` : ''}</div></div>`; return; }
    } else if (Store.conn.code && !Store.conn.key) { try { const o = await Store.call('codeMe'); ME = o.me; } catch (e) { Store.setConn({ url: Store.conn.url, key: '', code: '' }); } }
    applyMe(); loadContacts(); loadCodes();
    if (!Store.conn.key && !Store.conn.code && !PT) showGate(true);
    if (PT) {
      document.body.classList.add('ptmode');
      window.KNPL_PUSH = () => { const m = mt(PT.meetingId); return m ? Store.call('saveMeeting', { meetingId: m.id, meeting: m }) : Promise.resolve(); };
      if (!mt(PT.meetingId)) { $('liveEmpty').textContent = 'Meeting not found. Ask the admin to check.'; show('live'); return; }
      openLive(PT.meetingId); toast(`🎤 Welcome, ${first(PT.name)} – you are the presenter. To show slides, open the meeting screen and use Present now in the meeting.`, 7000); return;
    }
    Store.onRemote(() => { ensure(); const v = document.body.dataset.view; if (v === 'meetings') renderMeetings(); if (v === 'live' && cur) renderLive(); });
    setInterval(() => { if (Date.now() - lastTyping > 8000 && !document.querySelector('dialog[open]') && !document.hidden) Store.pull(); }, 25000);
    let v = 'meetings'; try { v = sessionStorage.getItem('knpl.md.view') || 'meetings'; } catch (e) {}
    show(v === 'live' ? 'meetings' : v);
    if (hm) toast('Welcome, admin – you have the same controls as the presenter.', 5000);
  })();
})();
