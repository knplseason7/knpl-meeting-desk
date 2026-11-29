/* KNPL Meeting Desk – presenter console */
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
  const base = () => location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  const joinUrl = m => base() + 'join.html?m=' + encodeURIComponent(m.id);
  const ensure = () => { S().meetings = S().meetings || []; S().settings = Object.assign({ brand: 'KNPL · Kerala Namboodiris Premier League', presenter: '', cc: '91' }, S().settings); };
  const mt = id => S().meetings.find(m => m.id === id);
  let cur = null; // live meeting id
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('knpl-md') : null;

  /* ---------- navigation ---------- */
  function show(v) {
    document.querySelectorAll('.view').forEach(x => x.classList.toggle('active', x.id === 'view-' + v));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    ({ meetings: renderMeetings, live: renderLive, kb: () => {}, settings: renderSettings }[v] || (() => {}))();
    try { sessionStorage.setItem('knpl.md.view', v); } catch (e) {}
  }
  $('nav').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.view); };

  /* ---------- meetings ---------- */
  function renderMeetings() {
    const list = S().meetings.slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const up = list.filter(m => m.date >= today()).reverse(), past = list.filter(m => m.date < today());
    const card = m => `<div class="card m-card ${m.id === cur ? 'is-live' : ''}">
        <div class="m-top"><span class="m-type">${esc(m.type)}</span>${m.id === cur ? '<span class="badge absent">● LIVE</span>' : ''}</div>
        <h3>${esc(m.title)}</h3>
        <div class="muted small">📅 ${fmtD(m.date)} · ⏰ ${fmtT(m.time)} · ${m.dur || 60} min${m.presenter ? ' · 🎤 ' + esc(m.presenter) : ''}</div>
        <ol class="m-agenda">${(m.agenda || []).slice(0, 6).map(a => `<li>${esc(a.t)}</li>`).join('')}</ol>
        <div class="row-gap wrap">
          <button class="btn primary sm" data-open="${m.id}">▶ Open console</button>
          <button class="btn sm" data-invite="${m.id}">📲 Invite on WhatsApp</button>
          ${m.meet ? `<button class="btn sm" data-joinmeet="${m.id}">🎥 Meet</button>` : `<button class="btn sm" data-mkmeet="${m.id}">🎥 Create Meet link</button>`}
          <button class="btn sm" data-edit="${m.id}">Edit</button>
          ${m.mom ? `<button class="btn sm" data-mom="${m.id}">📄 Minutes</button>` : ''}
        </div></div>`;
    $('meetingList').innerHTML = (up.length ? `<h2 class="sec">Upcoming</h2><div class="m-grid">${up.map(card).join('')}</div>` : `<div class="empty">No upcoming meetings. Press <b>+ New meeting</b> to plan one.</div>`) +
      (past.length ? `<h2 class="sec">Past meetings</h2><div class="m-grid">${past.map(card).join('')}</div>` : '');
  }
  $('meetingList').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.open) { openLive(b.dataset.open); }
    if (b.dataset.edit) openMeeting(b.dataset.edit);
    if (b.dataset.invite) invite(mt(b.dataset.invite));
    if (b.dataset.joinmeet) window.open(mt(b.dataset.joinmeet).meet, '_blank', 'noopener');
    if (b.dataset.mkmeet) { await createMeet(mt(b.dataset.mkmeet)); renderMeetings(); }
    if (b.dataset.mom) { cur = b.dataset.mom; openMom(true); }
  };

  const mDlg = $('mDlg'), mForm = $('mForm'); let editing = null;
  function agRow(a = {}) {
    const d = document.createElement('div'); d.className = 'ag-row';
    d.innerHTML = `<input class="ag-t" placeholder="Agenda item" value="${esc(a.t || '')}"><input class="ag-w" placeholder="Presented by" value="${esc(a.who || '')}"><input class="ag-m" type="number" min="0" placeholder="min" value="${esc(a.mins || '')}"><button type="button" class="btn sm" title="Remove">✕</button>`;
    d.querySelector('button').onclick = () => d.remove(); $('agRows').appendChild(d);
  }
  $('agAddRow').onclick = () => agRow();
  function openMeeting(id) {
    editing = id ? mt(id) : null;
    const m = editing || { type: 'Franchise Owners', date: today(), time: '20:30', dur: 60, presenter: S().settings.presenter, agenda: [{ t: 'Welcome & opening remarks' }] };
    ['title', 'type', 'presenter', 'date', 'time', 'dur', 'meet'].forEach(k => mForm[k].value = m[k] ?? '');
    $('agRows').innerHTML = ''; (m.agenda || []).forEach(agRow); if (!(m.agenda || []).length) agRow();
    $('mDlgTitle').textContent = id ? 'Edit meeting' : 'New meeting'; $('mDelete').classList.toggle('hidden', !id);
    mDlg.showModal();
  }
  $('btnNewMeeting').onclick = () => openMeeting(null);
  $('mCancel').onclick = () => mDlg.close();
  mForm.onsubmit = e => {
    e.preventDefault();
    const o = {}; ['title', 'type', 'presenter', 'date', 'time', 'meet'].forEach(k => o[k] = mForm[k].value.trim()); o.dur = +mForm.dur.value || 60;
    const old = editing ? editing.agenda || [] : [];
    o.agenda = [...$('agRows').querySelectorAll('.ag-row')].map((r, i) => {
      const t = r.querySelector('.ag-t').value.trim(); if (!t) return null;
      const prev = old.find(a => a.t === t) || old[i] || {};
      return Object.assign({ id: prev.id || Store.uid(), notes: '', decisions: '', actions: '' }, prev, { t, who: r.querySelector('.ag-w').value.trim(), mins: +r.querySelector('.ag-m').value || '' });
    }).filter(Boolean);
    if (editing) Object.assign(editing, o); else S().meetings.push(Object.assign({ id: Store.uid(), current: 0, polls: [], qa: [], attendees: [] }, o));
    Store.save(); mDlg.close(); renderMeetings(); toast('Meeting saved.');
    if (cur && editing && editing.id === cur) { renderLive(); pushLive(); }
  };
  $('mDelete').onclick = () => { if (!editing || !confirm('Delete this meeting and its minutes?')) return; S().meetings = S().meetings.filter(m => m !== editing); if (cur === editing.id) cur = null; Store.save(); mDlg.close(); renderMeetings(); };

  async function createMeet(m) {
    if (!Store.conn.url) { window.open('https://meet.google.com/new', '_blank', 'noopener'); const u = prompt('A new Google Meet opened. Paste its link here:'); if (u && /meet\.google\.com\//.test(u)) { m.meet = u.trim(); Store.save(); } return; }
    toast('Creating Google Meet in the KNPL calendar…');
    try { const o = await Store.call('createMeet', { title: 'KNPL – ' + m.title, date: m.date, time: m.time, dur: m.dur, eventId: m.eventId }); m.meet = o.meet; m.eventId = o.eventId; Store.save(); toast('Meet link created.'); }
    catch (e) { toast('Could not create Meet: ' + e.message, 5000); }
  }

  /* ---------- WhatsApp (English line, then Malayalam line) ---------- */
  const wa = text => window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  function invite(m) {
    const ag = (m.agenda || []).map((a, i) => `${i + 1}. ${a.t}${a.who ? ' – ' + a.who : ''}`).join('\n');
    wa([`*🏏 KNPL Meeting – ${m.title}*`, `📅 ${fmtD(m.date)}, ⏰ ${fmtT(m.time)}`, '',
      'Please join on time using the Google Meet link below.', 'താഴെ കൊടുത്ത Google Meet ലിങ്ക് വഴി കൃത്യസമയത്ത് ചേരുക.',
      m.meet ? '🎥 ' + m.meet : '🎥 (Meet link will be shared)', '',
      'When the meeting starts, tap the check-in link to mark your attendance and vote in polls.', 'മീറ്റിംഗ് തുടങ്ങുമ്പോൾ ഹാജർ രേഖപ്പെടുത്താനും വോട്ട് ചെയ്യാനും ചെക്ക്-ഇൻ ലിങ്ക് ടാപ്പ് ചെയ്യുക.',
      '✅ ' + joinUrl(m), '', ag ? '*Agenda / അജണ്ട*\n' + ag : '', '', 'With Regards,', 'Team KNPL'].join('\n'));
  }

  /* ---------- LIVE console ---------- */
  let timerT = null, pollT = null, attT = null, scene = 'welcome';
  function openLive(id) {
    cur = id; const m = mt(id); if (!m.startedAt || m.date !== today()) m.startedAt = Date.now(); m.current = m.current || 0; Store.save();
    show('live'); pushLive(); sendScene('welcome');
  }
  function renderLive() {
    const m = cur && mt(cur);
    $('liveEmpty').classList.toggle('hidden', !!m); $('liveWrap').classList.toggle('hidden', !m);
    if (!m) return;
    $('lcType').textContent = m.type; $('lcTitle').textContent = m.title; $('lcWhen').textContent = `${fmtD(m.date)} · ${fmtT(m.time)} · ${m.dur} min`;
    renderAgenda(); renderPoll(); refreshAtt();
    clearInterval(timerT); timerT = setInterval(() => { const s = Math.floor((Date.now() - (m.startedAt || Date.now())) / 1000); $('lcTimer').textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; }, 1000);
    clearInterval(attT); attT = setInterval(refreshAtt, 6000);
    document.querySelectorAll('#sceneBar button').forEach(b => b.classList.toggle('active', b.dataset.scene === scene));
  }
  function renderAgenda() {
    const m = mt(cur);
    $('agList').innerHTML = (m.agenda || []).map((a, i) => `<li class="${i === m.current ? 'now' : i < m.current ? 'done' : ''}" data-i="${i}"><span class="ag-n">${i + 1}</span><div><b>${esc(a.t)}</b><div class="muted small">${a.who ? esc(a.who) : ''}${a.mins ? ' · ' + a.mins + ' min' : ''}${(a.decisions || '').trim() ? ' · ✔ decisions' : ''}</div></div></li>`).join('') || '<li class="muted">No agenda items – add them with Edit.</li>';
    const a = (m.agenda || [])[m.current];
    $('agNowLbl').textContent = a ? `Notes for: ${m.current + 1}. ${a.t}` : 'Notes';
    $('agNotes').value = a ? a.notes || '' : ''; $('agDecisions').value = a ? a.decisions || '' : ''; $('agActions').value = a ? a.actions || '' : '';
  }
  $('agList').onclick = e => { const li = e.target.closest('[data-i]'); if (!li) return; setCurrent(+li.dataset.i); };
  $('agPrev').onclick = () => setCurrent(mt(cur).current - 1);
  $('agNext').onclick = () => setCurrent(mt(cur).current + 1);
  function setCurrent(i) { const m = mt(cur); i = Math.max(0, Math.min((m.agenda || []).length - 1, i)); m.current = i; Store.save(); renderAgenda(); pushLive(); if (scene === 'agenda' || scene === 'welcome') sendScene('agenda'); else sendScene(scene); }
  let noteT;
  ['agNotes', 'agDecisions', 'agActions'].forEach(id => $(id).oninput = () => {
    const m = mt(cur), a = (m.agenda || [])[m.current]; if (!a) return;
    a.notes = $('agNotes').value; a.decisions = $('agDecisions').value; a.actions = $('agActions').value;
    $('agSaved').textContent = 'Saving…'; clearTimeout(noteT); noteT = setTimeout(() => { Store.save(); $('agSaved').textContent = 'Saved'; renderAgendaMarks(); }, 700);
  });
  function renderAgendaMarks() { const m = mt(cur); document.querySelectorAll('#agList li[data-i]').forEach(li => { const a = m.agenda[+li.dataset.i]; const d = li.querySelector('.muted'); if (d && a) d.textContent = `${a.who || ''}${a.mins ? ' · ' + a.mins + ' min' : ''}${(a.decisions || '').trim() ? ' · ✔ decisions' : ''}`; }); }

  /* ---------- server live state (for the check-in / vote page) ---------- */
  let liveT;
  function pushLive() {
    clearTimeout(liveT); liveT = setTimeout(async () => {
      const m = cur && mt(cur); if (!m || !Store.conn.url) return;
      const p = livePoll(m);
      try { await Store.call('live', { meetingId: m.id, title: m.title, type: m.type, date: fmtD(m.date), time: fmtT(m.time), meet: m.meet || '', agenda: (m.agenda || []).map(a => a.t), current: m.current,
        poll: p ? { id: p.id, q: p.q, options: p.options, state: p.state, showResults: !!p.showResults } : null }); } catch (e) { console.warn(e); }
    }, 300);
  }
  const livePoll = m => (m.polls || []).slice().reverse().find(p => p.state === 'open' || p.showResults) || null;

  /* ---------- meeting screen (separate window you share in Meet) ---------- */
  let screenWin = null;
  $('lcOpenScreen').onclick = () => {
    screenWin = window.open('screen.html', 'knpl-screen', 'width=1280,height=760');
    setTimeout(() => sendScene(scene), 900);
    toast('In Google Meet: Present now → A window/tab → choose "KNPL Meeting Screen".', 7000);
  };
  $('lcJoinMeet').onclick = () => { const m = mt(cur); m.meet ? window.open(m.meet, '_blank', 'noopener') : createMeet(m).then(renderLive); };
  $('lcCheckinWa').onclick = () => { const m = mt(cur); wa([`*KNPL Meeting – ${m.title}*`, 'Please mark your attendance for today\'s KNPL meeting.', 'ഇന്നത്തെ KNPL മീറ്റിംഗിനുള്ള ഹാജർ രേഖപ്പെടുത്തുക.', '✅ ' + joinUrl(m), '', 'With Regards,', 'Team KNPL'].join('\n')); };
  $('sceneBar').onclick = e => { const b = e.target.closest('button[data-scene]'); if (b) sendScene(b.dataset.scene); };
  if (chan) chan.onmessage = e => { if (e.data && e.data.type === 'hello') sendScene(scene); };

  function sceneData(name) {
    const m = mt(cur); if (!m) return {};
    const common = { title: m.title, type: m.type, date: fmtD(m.date), time: fmtT(m.time), now: (m.agenda || [])[m.current] ? `${m.current + 1}. ${m.agenda[m.current].t}` : '', brand: S().settings.brand };
    if (name === 'welcome') return Object.assign(common, { joinUrl: joinUrl(m), agenda: (m.agenda || []).map(a => a.t) });
    if (name === 'agenda') return Object.assign(common, { items: (m.agenda || []).map(a => ({ t: a.t, who: a.who, mins: a.mins })), current: m.current });
    if (name === 'poll') { const p = livePoll(m) || (m.polls || []).slice(-1)[0]; return Object.assign(common, { poll: p ? { q: p.q, options: p.options, counts: p.counts || [], total: p.total || 0, state: p.state } : null, joinUrl: joinUrl(m) }); }
    if (name === 'answer') { const q = (m.qa || []).filter(x => x.shown).slice(-1)[0]; return Object.assign(common, { qa: q || null }); }
    if (name === 'attendance') return Object.assign(common, { people: attPeople() });
    if (name === 'thanks') return Object.assign(common, { decisions: (m.agenda || []).flatMap(a => (a.decisions || '').split('\n').map(x => x.trim()).filter(Boolean)) });
    return common;
  }
  function sendScene(name) {
    scene = name;
    document.querySelectorAll('#sceneBar button').forEach(b => b.classList.toggle('active', b.dataset.scene === name));
    const msg = { type: 'scene', scene: name, data: sceneData(name), at: Date.now() };
    try { localStorage.setItem('knpl.md.scene', JSON.stringify(msg)); } catch (e) {}
    if (chan) chan.postMessage(msg);
  }

  /* ---------- AI rules assistant ---------- */
  async function ask(qEl, outEl, inMeeting) {
    const q = qEl.value.trim(); if (!q) return;
    outEl.innerHTML = '<p class="muted small"><span class="spin"></span> Checking KNPL rules and data…</p>';
    try {
      const o = await Store.call('ask', { q });
      const refs = (o.sources || []).map(s => `<li><b>${esc(s.file)}</b>${s.quote ? ` – <i>“${esc(s.quote)}”</i>` : ''}</li>`).join('');
      const conf = { high: '✅ Found in the rules', medium: '⚠️ Partly covered – check before announcing', low: '❓ Not clearly in the rules' }[o.confidence] || '';
      outEl.innerHTML = `<div class="ai-ans ${o.notFound ? 'nf' : ''}"><div class="ai-conf">${conf}</div><div class="ai-text">${esc(o.answer).replace(/\n/g, '<br>')}</div>
        ${refs ? `<div class="ai-refs"><div class="muted small">Source</div><ul>${refs}</ul></div>` : ''}
        ${inMeeting ? `<div class="row-gap wrap"><button class="btn sm primary" data-aishow>Show on screen</button><button class="btn sm" data-aimin>Add to notes</button><button class="btn sm" data-aicopy>Copy</button></div>` : ''}</div>`;
      if (inMeeting) {
        const m = mt(cur); const item = { q, a: o.answer, refs: (o.sources || []).map(s => s.file), at: Date.now() }; (m.qa = m.qa || []).push(item); Store.save();
        outEl.querySelector('[data-aishow]').onclick = () => { item.shown = true; Store.save(); sendScene('answer'); };
        outEl.querySelector('[data-aimin]').onclick = () => { $('agNotes').value += (($('agNotes').value ? '\n' : '') + `Q: ${q}\nA: ${o.answer}`); $('agNotes').dispatchEvent(new Event('input')); toast('Added to the notes.'); };
        outEl.querySelector('[data-aicopy]').onclick = () => { navigator.clipboard.writeText(o.answer); toast('Copied.'); };
      }
    } catch (e) { outEl.innerHTML = `<p class="err small">${esc(e.message)}</p>`; }
  }
  $('aiAsk').onclick = () => ask($('aiQ'), $('aiOut'), true);
  $('aiQ').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask($('aiQ'), $('aiOut'), true); } };
  $('kbAsk').onclick = () => ask($('kbQ'), $('kbOut'), false);

  /* ---------- polls ---------- */
  const PRE = { yn: 'Yes\nNo\nAbstain', ab: 'Option A\nOption B' };
  document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { $('pollOpts').value = PRE[b.dataset.preset] || ''; if (b.dataset.preset === 'free') $('pollOpts').focus(); });
  function curPoll() { const m = mt(cur); return (m.polls || []).slice(-1)[0]; }
  function renderPoll() {
    const p = curPoll(), live = p && p.state !== 'draft';
    $('pollEdit').classList.toggle('hidden', !!live); $('pollLive').classList.toggle('hidden', !live);
    $('pollState').textContent = p ? (p.state === 'open' ? '● Voting open' : p.state === 'closed' ? 'Closed' : '') : '';
    $('pollState').className = 'badge ' + (p && p.state === 'open' ? 'absent' : '');
    if (live) {
      $('pollLiveQ').textContent = p.q; const tot = p.total || 0;
      $('pollBars').innerHTML = p.options.map((o, i) => { const c = (p.counts || [])[i] || 0, pc = tot ? Math.round(c * 100 / tot) : 0;
        return `<div class="pbar"><div class="pbar-t"><span>${esc(o)}</span><b>${c} · ${pc}%</b></div><div class="pbar-b"><i style="width:${pc}%"></i></div></div>`; }).join('') + `<div class="muted small">${tot} vote${tot === 1 ? '' : 's'}</div>`;
      $('pollClose').classList.toggle('hidden', p.state !== 'open');
    }
  }
  $('pollStart').onclick = async () => {
    const q = $('pollQ').value.trim(), options = $('pollOpts').value.split('\n').map(x => x.trim()).filter(Boolean);
    if (!q || options.length < 2) return toast('Type the question and at least 2 options.');
    if (!Store.conn.url) return toast('Connect the Google backend (Settings) so members can vote from their phones.', 5000);
    const m = mt(cur); (m.polls = m.polls || []).push({ id: Store.uid(), q, options, state: 'open', counts: [], total: 0, startedAt: Date.now() }); Store.save();
    renderPoll(); pushLive(); sendScene('poll'); startPollWatch();
    toast('Poll is open. Members vote on their check-in page.');
  };
  $('pollClose').onclick = async () => { const p = curPoll(); await fetchResults(); p.state = 'closed'; p.showResults = true; Store.save(); renderPoll(); pushLive(); sendScene('poll'); clearInterval(pollT); };
  $('pollShow').onclick = () => sendScene('poll');
  $('pollNew').onclick = () => { const p = curPoll(); if (p && p.state === 'open' && !confirm('Close the current poll and start a new one?')) return; if (p) { p.state = 'closed'; p.showResults = false; } Store.save(); $('pollQ').value = ''; $('pollEdit').classList.remove('hidden'); $('pollLive').classList.add('hidden'); pushLive(); };
  $('pollToMin').onclick = () => {
    const p = curPoll(); if (!p) return;
    const res = p.options.map((o, i) => `${o} ${(p.counts || [])[i] || 0}`).join(', ');
    $('agDecisions').value += ($('agDecisions').value ? '\n' : '') + `Poll – ${p.q}: ${res} (total ${p.total || 0})`; $('agDecisions').dispatchEvent(new Event('input')); toast('Added to decisions.');
  };
  $('pollShareWa').onclick = () => { const m = mt(cur); wa(['Please vote in the live poll of the KNPL meeting.', 'KNPL മീറ്റിംഗിലെ ലൈവ് പോളിൽ വോട്ട് ചെയ്യുക.', '🗳 ' + joinUrl(m), '', 'Team KNPL'].join('\n')); };
  async function fetchResults() {
    const p = curPoll(); if (!p || !Store.conn.url) return;
    try { const o = await Store.call('results', { pollId: p.id }); p.counts = p.options.map(op => o.counts[op] || 0); p.total = o.total; Store.save(); renderPoll(); if (scene === 'poll') sendScene('poll'); } catch (e) {}
  }
  function startPollWatch() { clearInterval(pollT); pollT = setInterval(fetchResults, 3000); fetchResults(); }

  /* ---------- attendance ---------- */
  let remoteAtt = [];
  function attPeople() { const m = mt(cur); return remoteAtt.concat((m.attendees || []).map(a => Object.assign({ manual: true }, a))); }
  async function refreshAtt() {
    const m = cur && mt(cur); if (!m) return;
    if (Store.conn.url) { try { const o = await Store.call('checkins', { meetingId: m.id }); remoteAtt = o.list || []; m.attCount = remoteAtt.length + (m.attendees || []).length; } catch (e) {} }
    const ppl = attPeople();
    $('attCount').textContent = ppl.length;
    $('attList').innerHTML = ppl.length ? ppl.map(p => `<div class="att-p"><b>${esc(p.name)}</b><span class="muted small">${esc(p.role || '')}${p.team ? ' · ' + esc(p.team) : ''}${p.manual ? ' · added' : ''}</span></div>`).join('') : '<p class="muted small">No one has checked in yet. Send the check-in link (✅) to the WhatsApp group.</p>';
    if (scene === 'attendance') sendScene('attendance');
  }
  const attDlg = $('attDlg');
  $('attRole').innerHTML = KNPL_ROLES.map(r => `<option>${r}</option>`).join('');
  $('attTeam').innerHTML = '<option value="">–</option>' + KNPL_TEAMS.map(t => `<option>${t}</option>`).join('');
  $('attAdd').onclick = () => { $('attForm').reset(); attDlg.showModal(); };
  $('attCancel').onclick = () => attDlg.close();
  $('attForm').onsubmit = e => { e.preventDefault(); const f = $('attForm'); const m = mt(cur); (m.attendees = m.attendees || []).push({ name: f.name.value.trim(), role: f.role.value, team: f.team.value }); Store.save(); attDlg.close(); refreshAtt(); };

  /* ---------- minutes ---------- */
  function momText(m) {
    const ppl = attPeople(); const lines = [];
    lines.push(`# Minutes of Meeting – ${m.title}`, `Date: ${fmtD(m.date)} · Time: ${fmtT(m.time)} · Meeting for: ${m.type}`, `Presenter: ${m.presenter || S().settings.presenter || '–'}`, '');
    lines.push(`## Attendance (${ppl.length})`); ppl.forEach(p => lines.push(`- ${p.name}${p.role ? ' – ' + p.role : ''}${p.team ? ' (' + p.team + ')' : ''}`)); lines.push('');
    lines.push('## Agenda & discussion');
    (m.agenda || []).forEach((a, i) => {
      lines.push(`### ${i + 1}. ${a.t}${a.who ? ' – ' + a.who : ''}`);
      (a.notes || '').split('\n').map(x => x.trim()).filter(Boolean).forEach(x => lines.push('- ' + x));
      const dec = (a.decisions || '').split('\n').map(x => x.trim()).filter(Boolean); if (dec.length) { lines.push('**Decisions:**'); dec.forEach(x => lines.push('- ' + x)); }
    });
    const acts = (m.agenda || []).flatMap(a => (a.actions || '').split('\n').map(x => x.trim()).filter(Boolean));
    if (acts.length) { lines.push('', '## Action items', '| Task | Responsible | By |', '|---|---|---|'); acts.forEach(x => { const [t, w, b] = x.split(/\s+[–-]\s+/); lines.push(`| ${t || x} | ${w || ''} | ${b || ''} |`); }); }
    const polls = (m.polls || []).filter(p => p.total);
    if (polls.length) { lines.push('', '## Polls'); polls.forEach(p => lines.push(`- ${p.q}: ` + p.options.map((o, i) => `${o} ${(p.counts || [])[i] || 0}`).join(', ') + ` (total ${p.total})`)); }
    lines.push('', 'With Regards,', 'Team KNPL');
    return lines.join('\n');
  }
  const momDlg = $('momDlg');
  function openMom(fromList) { const m = mt(cur); $('momText').value = m.mom || momText(m); $('momMsg').textContent = ''; momDlg.showModal(); }
  $('lcFinish').onclick = () => { refreshAtt().then(() => openMom()); };
  $('momClose').onclick = () => { mt(cur).mom = $('momText').value; Store.save(); momDlg.close(); };
  $('momAI').onclick = async () => {
    $('momMsg').innerHTML = '<span class="spin"></span> Writing…';
    try { const o = await Store.call('mom', { draft: $('momText').value }); $('momText').value = o.text; $('momMsg').textContent = 'Done – please check names, numbers and decisions.'; }
    catch (e) { $('momMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; }
  };
  async function momPdf() { const m = mt(cur); m.mom = $('momText').value; Store.save(); return { blob: await Docs.pdf({ title: 'Minutes of Meeting', subtitle: m.title, blocks: Docs.mdToBlocks(m.mom.replace(/^# .*\n/, '')), headRight: fmtD(m.date) }), name: Docs.safeName(`KNPL_MoM_${m.title}_${m.date}`) + '.pdf' }; }
  $('momPdf').onclick = async () => { const o = await momPdf(); Docs.download(o.blob, o.name); };
  $('momSend').onclick = async () => {
    const m = mt(cur), o = await momPdf();
    let url = '';
    if (Store.conn.url) { try { url = (await Docs.upload(o.blob, o.name, 'MoM')).url; m.momUrl = url; Store.save(); } catch (e) { toast('Upload failed: ' + e.message, 4000); } }
    if (!url) { Docs.download(o.blob, o.name); toast('PDF downloaded – attach it in WhatsApp.', 4000); }
    wa([`*Minutes – KNPL Meeting: ${m.title}*`, `Minutes of the KNPL meeting held on ${fmtD(m.date)} are ready.`, `${fmtD(m.date)}-ന് നടന്ന KNPL മീറ്റിംഗിന്റെ മിനിറ്റ്സ് തയ്യാറാണ്.`, url ? '📄 ' + url : '', '', 'With Regards,', 'Team KNPL'].join('\n'));
  };

  /* ---------- knowledge ---------- */
  $('kbRefresh').onclick = async () => {
    $('kbList').innerHTML = '<div class="empty"><span class="spin"></span> Reading the Drive folder…</div>';
    try {
      const o = await Store.call('kb'); if (o.folderUrl) $('kbOpen').href = o.folderUrl;
      $('kbList').innerHTML = o.files.length ? `<table><thead><tr><th>File</th><th>Type</th><th>Updated</th><th>Read by AI</th></tr></thead><tbody>${o.files.map(f => `<tr><td><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a></td><td>${esc(f.kind)}</td><td>${esc(f.updated)}</td><td>${f.ok ? '✅' : '⚠️ ' + esc(f.note || '')}</td></tr>`).join('')}</tbody></table>`
        : '<div class="empty">The folder is empty. Upload the KNPL rule book and data files to it.</div>';
    } catch (e) { $('kbList').innerHTML = `<div class="empty err">${esc(e.message)}</div>`; }
  };

  /* ---------- settings ---------- */
  function renderSettings() { const s = S().settings; $('sPresenter').value = s.presenter || ''; $('sBrand').value = s.brand || ''; $('sCc').value = s.cc || '91'; $('sUrl').value = Store.conn.url || ''; $('sKey').value = Store.conn.key || ''; }
  $('sSave').onclick = () => { Object.assign(S().settings, { presenter: $('sPresenter').value.trim(), brand: $('sBrand').value.trim() || 'KNPL · Kerala Namboodiris Premier League', cc: $('sCc').value.trim() || '91' }); Store.save(); toast('Saved.'); };
  $('sConnect').onclick = async () => { Store.setConn({ url: $('sUrl').value.trim(), key: $('sKey').value.trim() }); $('sMsg').textContent = 'Connecting…'; try { await Store.call('ping'); $('sMsg').innerHTML = '<span class="ok">Connected.</span>'; await Store.pull(); await Store.push(); } catch (e) { $('sMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; } };
  $('sTest').onclick = async () => { try { const o = await Store.call('ping'); $('sMsg').innerHTML = `<span class="ok">OK – ${esc(o.account)}${o.ai ? ' · AI ready' : ' · AI key missing'}</span>`; } catch (e) { $('sMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; } };
  $('sExport').onclick = () => Docs.download(new Blob([JSON.stringify(S(), null, 1)], { type: 'application/json' }), `knpl-meeting-desk-backup-${today()}.json`);
  $('sImport').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (confirm('Replace all data with this backup?')) { Store.replace(d); ensure(); show('meetings'); } } catch (err) { toast('Not a valid backup.'); } }; r.readAsText(f); };

  /* ---------- boot ---------- */
  (async () => {
    await Store.init(); ensure();
    Store.onRemote(() => { ensure(); renderMeetings(); if (cur) renderLive(); });
    let v = 'meetings'; try { v = sessionStorage.getItem('knpl.md.view') || 'meetings'; } catch (e) {}
    show(v === 'live' ? 'meetings' : v);
  })();
})();
