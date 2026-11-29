/* KNPL Meeting – member check-in & voting page */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, ms = 3000) => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); };
  const P = new URLSearchParams(location.search), mid = P.get('m') || '';
  if (P.get('b')) try { localStorage.setItem('knpl.md.backend', P.get('b')); } catch (e) {}
  const BACKEND = window.TD_BACKEND || P.get('b') || localStorage.getItem('knpl.md.backend') || '';
  let dev = localStorage.getItem('knpl.md.dev'); if (!dev) { dev = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('knpl.md.dev', dev); }
  const meKey = 'knpl.md.me.' + mid; let me = null; try { me = JSON.parse(localStorage.getItem(meKey)); } catch (e) {}
  const votedKey = 'knpl.md.voted'; let voted = {}; try { voted = JSON.parse(localStorage.getItem(votedKey)) || {}; } catch (e) {}

  async function api(action, extra) {
    if (!BACKEND) throw new Error('This page is not set up yet.');
    const r = await fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, meetingId: mid, deviceId: dev }, extra || {})) });
    const o = await r.json(); if (!o.ok) throw new Error(o.error || 'Something went wrong'); return o;
  }

  $('fRole').innerHTML = KNPL_ROLES.map(r => `<option>${r}</option>`).join('');
  $('fTeam').innerHTML = '<option value="">– Select team –</option>' + KNPL_TEAMS.map(t => `<option>${t}</option>`).join('') + '<option>Not in a team</option>';
  const teamNeeded = () => ['Franchise Owner', 'Drafted Player', 'Team Representative', 'Player'].includes($('fRole').value);
  $('fRole').onchange = () => $('fTeamL').classList.toggle('hidden', !teamNeeded()); $('fRole').onchange();
  if (me) { $('fName').value = me.name; $('fRole').value = me.role; $('fTeam').value = me.team || ''; $('fRole').onchange(); }

  $('fGo').onclick = async () => {
    const name = $('fName').value.trim(); if (name.length < 2) { $('fErr').textContent = 'Please enter your name.'; return; }
    if (teamNeeded() && !$('fTeam').value) { $('fErr').textContent = 'Please choose your team.'; return; }
    $('fGo').disabled = true; $('fErr').textContent = '';
    try { me = { name, role: $('fRole').value, team: teamNeeded() ? $('fTeam').value : '' }; await api('checkin', me); localStorage.setItem(meKey, JSON.stringify(me)); showDone(); }
    catch (e) { $('fErr').textContent = e.message; } finally { $('fGo').disabled = false; }
  };
  function showDone() { $('jForm').classList.add('hidden'); $('jDone').classList.remove('hidden'); $('jHello').textContent = `Welcome, ${me.name.split(' ')[0]}! You're checked in`; }

  let last = null;
  async function refresh() {
    try {
      const o = await api('mstate'); const s = o.state; if (!s) { $('jWhen').textContent = 'This meeting has not started yet. Please keep this page open.'; return; }
      $('jTitle').textContent = s.title; document.title = 'KNPL – ' + s.title;
      $('jWhen').innerHTML = `<b>${esc(s.type || '')}</b><br>📅 ${esc(s.date || '')} · ⏰ ${esc(s.time || '')}`;
      if (s.meet) { $('jMeet').href = s.meet; $('jMeet').classList.remove('hidden'); }
      $('jAgenda').innerHTML = (s.agenda || []).map((a, i) => `<li class="${i === s.current ? 'now' : i < s.current ? 'done' : ''}">${esc(a)}${i === s.current ? ' <span class="live-tag">NOW</span>' : ''}</li>`).join('');
      renderPoll(s.poll, o.results);
      last = s;
    } catch (e) { $('jWhen').textContent = e.message; }
  }
  function renderPoll(p, res) {
    const box = $('jPoll');
    if (!p) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    $('jPollQ').textContent = p.q;
    const mine = voted[p.id];
    $('jPollState').textContent = p.state === 'open' ? '● Live poll – tap to vote' : 'Poll result';
    if (p.state === 'open' && !mine) {
      if (!me) { $('jOpts').innerHTML = '<p class="small">Check in first to vote. / വോട്ട് ചെയ്യാൻ ആദ്യം ചെക്ക്-ഇൻ ചെയ്യുക.</p>'; return; }
      $('jOpts').innerHTML = p.options.map(o => `<button class="j-opt" data-o="${esc(o)}">${esc(o)}</button>`).join('');
      $('jPollMsg').textContent = 'One vote per person. / ഒരാൾക്ക് ഒരു വോട്ട്.';
    } else if (res && p.showResults) {
      const tot = res.total || 0;
      $('jOpts').innerHTML = p.options.map(o => { const c = (res.counts || {})[o] || 0, pc = tot ? Math.round(c * 100 / tot) : 0; return `<div class="pbar ${mine === o ? 'mine' : ''}"><div class="pbar-t"><span>${esc(o)}${mine === o ? ' ✓' : ''}</span><b>${pc}%</b></div><div class="pbar-b"><i style="width:${pc}%"></i></div></div>`; }).join('');
      $('jPollMsg').textContent = `${tot} votes`;
    } else {
      $('jOpts').innerHTML = `<div class="j-voted">✓ You voted: <b>${esc(mine || '')}</b></div>`;
      $('jPollMsg').textContent = 'Results will be shown by the presenter. / ഫലം അവതാരകൻ കാണിക്കും.';
    }
  }
  $('jOpts').onclick = async e => {
    const b = e.target.closest('[data-o]'); if (!b || !last || !last.poll) return;
    const p = last.poll; document.querySelectorAll('.j-opt').forEach(x => x.disabled = true);
    try { await api('vote', { pollId: p.id, option: b.dataset.o, name: me.name }); voted[p.id] = b.dataset.o; localStorage.setItem(votedKey, JSON.stringify(voted)); toast('Vote recorded ✓'); renderPoll(p, null); }
    catch (err) { toast(err.message, 4000); document.querySelectorAll('.j-opt').forEach(x => x.disabled = false); }
  };

  if (!mid) { $('jWhen').textContent = 'This link is incomplete. Please use the link shared in the KNPL group.'; $('jForm').classList.add('hidden'); }
  else { if (me) showDone(); refresh(); setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 5000); }
})();
