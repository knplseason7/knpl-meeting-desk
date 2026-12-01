/* KNPL Meeting Screen – the window the presenter shares with Present now in the meeting room.
   Follows the console instantly (same browser, BroadcastChannel) and also
   follows the backend every few seconds, so the admin's console can drive it too. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.toast = (m, ms = 3000) => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); };
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('knpl-md') : null;
  const mid = new URLSearchParams(location.search).get('m') || '';
  let conn = {}; try { conn = JSON.parse(localStorage.getItem('knpl.md.conn.v1')) || {}; } catch (e) {}
  const BACKEND = conn.url || window.TD_BACKEND || '';
  const qrs = {};
  function qr(el, text, size) {
    if (!text || !window.QRCode) return;
    if (qrs[el.id] === text) return; qrs[el.id] = text; el.innerHTML = '';
    new QRCode(el, { text, width: size, height: size, colorDark: '#0b1f3a', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
  }
  const ICON = window.KNPL_ROLE_ICON || {};
  let lastAt = 0, lastKey = '', TEAM = {};

  function render(scene, d) {
    document.body.dataset.scene = scene;
    document.querySelectorAll('.scene').forEach(s => s.classList.toggle('active', s.id === (scene === 'board' ? 'view-board' : 'sc-' + scene)));
    if (d.heading != null || d.title) { $('hHeading').textContent = d.heading || 'Kerala Namboodiris Premier League'; $('hTitle').textContent = d.title || 'KNPL Meeting'; }
    if (d.now != null) $('fNow').textContent = d.now || '';
    if (d.team) {
      const chip = (x, ic, lbl) => x ? `<div class="tm-chip ${ic === '🎤' ? 'pres' : ''}">${x.photo ? `<img src="${esc(x.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span class="tm-i">${ic}</span>`}<div><small>${ic} ${lbl}</small><b>${esc(x.name)}</b></div></div>` : '';
      $('hTeam').innerHTML = chip(d.team.presenter, '🎤', 'Presenting') + chip(d.team.moderator, '🛡', 'Admin');
      TEAM = d.team;
    }
    if (scene === 'welcome') {
      $('wType').textContent = [d.type, d.presenter ? 'Presenter: ' + d.presenter : ''].filter(Boolean).join(' · '); $('wTitle').textContent = d.title || 'Welcome';
      $('wSub').textContent = d.subheading || '';
      $('wWhen').textContent = [d.date, d.time].filter(Boolean).join(' · ');
      $('wAgenda').innerHTML = (d.agenda || []).map(a => `<li>${esc(a)}</li>`).join('');
      qr($('wQr'), d.joinUrl, 210); $('wLink').textContent = 'Check in · raise hand · vote';
    }
    if (scene === 'agenda') {
      $('aList').innerHTML = (d.items || []).map((a, i) => `<li class="${i === d.current ? 'now' : i < d.current ? 'done' : ''}"><span class="n">${i + 1}</span><div><b>${esc(a.t)}</b>${a.who ? `<small>${esc(a.who)}${a.mins ? ' · ' + a.mins + ' min' : ''}</small>` : ''}</div>${i < d.current ? '<span class="tick">✓</span>' : i === d.current ? '<span class="live">NOW</span>' : ''}</li>`).join('');
    }
    if (scene === 'poll') {
      const p = d.poll;
      $('pQ').textContent = p ? p.q : 'No poll yet';
      $('pState').textContent = p ? (p.state === 'open' ? '● Voting open · വോട്ട് ചെയ്യാം' : 'Final result') : 'Live poll';
      const tot = p ? p.total || 0 : 0, max = p ? Math.max(1, ...(p.counts || [0])) : 1;
      $('pBars').innerHTML = p ? p.options.map((o, i) => { const c = (p.counts || [])[i] || 0, pc = tot ? Math.round(c * 100 / tot) : 0;
        return `<div class="bbar ${p.state !== 'open' && c === max && c > 0 ? 'win' : ''}"><div class="bbar-t"><span>${esc(o)}</span><b>${pc}%</b></div><div class="bbar-b"><i style="width:${pc}%"></i></div><div class="bbar-c">${c} vote${c === 1 ? '' : 's'}</div></div>`; }).join('') : '';
      $('pTotal').textContent = p ? `${tot} vote${tot === 1 ? '' : 's'}` : '';
      qr($('pQr'), d.joinUrl, 120); document.querySelector('#sc-poll .qr-mini').classList.toggle('hidden', !p || p.state !== 'open');
    }
    if (scene === 'answer') {
      const q = d.qa; $('qQ').textContent = q ? q.q : '';
      $('qA').textContent = q ? q.a : ''; $('qW').innerHTML = q && q.why ? '<b>Why:</b> ' + esc(q.why) : ''; $('qM').textContent = q ? q.ml || '' : '';
      $('qR').innerHTML = q && q.refs && q.refs.length ? 'Reference: ' + q.refs.map(esc).join(' · ') : '';
    }
    if (scene === 'quiz') {
      const z = d.quiz || {}; $('zTitle').textContent = z.title || 'Quick quiz'; $('zResp').textContent = z.responders || 0; $('zN').textContent = z.n || 0; qr($('zQr'), d.joinUrl, 130);
    }
    if (scene === 'quizres') {
      const z = d.quiz || { questions: [] }; $('rTitle').textContent = z.title || 'Quiz result'; $('rLbl').textContent = `Quiz result · ${z.responders || 0} answered`;
      $('rBars').innerHTML = z.questions.map((x, i) => `<div class="qrb ${x.pct >= 75 ? 'good' : x.pct >= 50 ? 'mid' : 'low'}"><div class="qrb-t"><span><b>Q${i + 1}</b> ${esc(x.q)}</span><b>${x.pct}%</b></div><div class="bbar-b"><i style="width:${x.pct}%"></i></div>${z.state === 'closed' ? `<div class="qrb-a">✔ ${esc(x.correct)}</div>` : ''}</div>`).join('');
    }
    if (scene === 'explain') {
      const e = d.ex; $('eLbl').textContent = e ? `Question ${e.n} · let's make this clear` : "Let's make this clear";
      $('eQ').textContent = e ? e.q : ''; $('eC').textContent = e ? '✔ ' + e.correct : ''; $('eEn').textContent = e ? e.en : ''; $('eMl').textContent = e ? e.ml || '' : '';
    }
    if (scene === 'attendance') {
      const ppl = d.people || []; $('tCount').textContent = ppl.length;
      const isP = p => TEAM.presenter && p.name === TEAM.presenter.name, isM = p => TEAM.moderator && p.name.toLowerCase() === TEAM.moderator.name.toLowerCase();
      ppl.sort((a, b) => (isP(b) - isP(a)) || (isM(b) - isM(a)));
      $('tTeam').innerHTML = '';
      $('tGrid').innerHTML = ppl.map(p => `<div class="att-chip ${isP(p) ? 'is-pres' : isM(p) ? 'is-mod' : ''}">${isP(p) ? '<span class="tag">🎤 Presenter</span>' : isM(p) ? '<span class="tag">🛡 Admin</span>' : ''}${p.photo ? `<img class="ph" src="${esc(p.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=ic>${ICON[p.role] || '🙂'}</span>'">` : `<span class="ic">${ICON[p.role] || '🙂'}</span>`}<div><b>${esc(p.name)}</b><small>${esc(p.team || p.role || '')}</small></div></div>`).join('');
    }
    if (scene === 'thanks') {
      $('kDec').innerHTML = (d.decisions || []).length ? '<div class="k-eyebrow gold">Key decisions</div><ul>' + d.decisions.slice(0, 8).map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '';
    }
  }

  function onMsg(m) { if (m && m.type === 'scene') { if ((m.at || 0) < lastAt) return; lastAt = m.at || 0; lastKey = m.scene + '|' + JSON.stringify(m.data || {}); render(m.scene, m.data || {}); } }
  if (chan) chan.onmessage = e => onMsg(e.data);
  window.addEventListener('storage', e => { if (e.key === 'knpl.md.scene' && e.newValue) try { onMsg(JSON.parse(e.newValue)); } catch (err) {} });

  /* follow the backend (admin console, or a screen opened on another device) */
  async function poll() {
    if (!BACKEND || !mid || document.hidden) return;
    try {
      const r = await fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'mstate', meetingId: mid }) });
      const o = await r.json(); const s = o.state && o.state.scene;
      if (s && s.name && s.data && (s.at || 0) >= lastAt) { const k = s.name + '|' + JSON.stringify(s.data); if ((s.at || 0) > lastAt || k !== lastKey) { lastAt = s.at || 0; lastKey = k; render(s.name, s.data); } }
    } catch (e) {}
  }
  if (BACKEND && mid) setInterval(poll, 2000);

  $('fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  setInterval(() => { $('hClock').textContent = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); }, 1000);
  Board.init();
  try { const last = JSON.parse(localStorage.getItem('knpl.md.scene')); if (last) onMsg(last); } catch (e) {}
  if (chan) chan.postMessage({ type: 'hello' });
  poll();
})();
