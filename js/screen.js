/* KNPL Meeting Screen – the window the presenter shares in Google Meet.
   Controlled from the console through a BroadcastChannel (same browser). */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.toast = (m, ms = 3000) => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); };
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('knpl-md') : null;
  const qrs = {};
  function qr(el, text, size) {
    if (!text || !window.QRCode) return;
    if (qrs[el.id] === text) return; qrs[el.id] = text; el.innerHTML = '';
    new QRCode(el, { text, width: size, height: size, colorDark: '#0b1f3a', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
  }
  const ROLE_ICON = { 'Core Committee': '⭐', 'Sub Committee': '✦', 'Franchise Owner': '👑', 'Drafted Player': '🏏', 'Team Representative': '🛡', Player: '🏏', Guest: '🙂' };

  function render(scene, d) {
    document.body.dataset.scene = scene;
    document.querySelectorAll('.scene').forEach(s => s.classList.toggle('active', s.id === (scene === 'board' ? 'view-board' : 'sc-' + scene)));
    $('hTitle').textContent = d.title || 'KNPL Meeting';
    $('fNow').textContent = d.now || '';
    if (scene === 'welcome') {
      $('wType').textContent = d.type || ''; $('wTitle').textContent = d.title || 'Welcome';
      $('wWhen').textContent = [d.date, d.time].filter(Boolean).join(' · ');
      $('wAgenda').innerHTML = (d.agenda || []).map(a => `<li>${esc(a)}</li>`).join('');
      qr($('wQr'), d.joinUrl, 210); $('wLink').textContent = (d.joinUrl || '').replace(/^https?:\/\//, '').replace(/\?.*/, '');
    }
    if (scene === 'agenda') {
      $('aList').innerHTML = (d.items || []).map((a, i) => `<li class="${i === d.current ? 'now' : i < d.current ? 'done' : ''}"><span class="n">${i + 1}</span><div><b>${esc(a.t)}</b>${a.who ? `<small>${esc(a.who)}${a.mins ? ' · ' + a.mins + ' min' : ''}</small>` : ''}</div>${i < d.current ? '<span class="tick">✓</span>' : i === d.current ? '<span class="live">NOW</span>' : ''}</li>`).join('');
    }
    if (scene === 'poll') {
      const p = d.poll;
      $('pQ').textContent = p ? p.q : 'No poll yet';
      $('pState').textContent = p ? (p.state === 'open' ? '● Voting open' : 'Final result') : 'Live poll';
      const tot = p ? p.total || 0 : 0, max = p ? Math.max(1, ...(p.counts || [0])) : 1;
      $('pBars').innerHTML = p ? p.options.map((o, i) => { const c = (p.counts || [])[i] || 0, pc = tot ? Math.round(c * 100 / tot) : 0;
        return `<div class="bbar ${p.state !== 'open' && c === max && c > 0 ? 'win' : ''}"><div class="bbar-t"><span>${esc(o)}</span><b>${pc}%</b></div><div class="bbar-b"><i style="width:${pc}%"></i></div><div class="bbar-c">${c} vote${c === 1 ? '' : 's'}</div></div>`; }).join('') : '';
      $('pTotal').textContent = p ? `${tot} vote${tot === 1 ? '' : 's'}` : '';
      qr($('pQr'), d.joinUrl, 120); document.querySelector('.qr-mini').classList.toggle('hidden', !p || p.state !== 'open');
    }
    if (scene === 'answer') {
      const q = d.qa; $('qQ').textContent = q ? q.q : '';
      $('qA').innerHTML = q ? esc(q.a).replace(/\n/g, '<br>') : '';
      $('qR').innerHTML = q && q.refs && q.refs.length ? 'Reference: ' + q.refs.map(esc).join(' · ') : '';
    }
    if (scene === 'attendance') {
      const ppl = d.people || []; $('tCount').textContent = ppl.length;
      $('tGrid').innerHTML = ppl.map(p => `<div class="att-chip"><span class="ic">${ROLE_ICON[p.role] || '🙂'}</span><div><b>${esc(p.name)}</b><small>${esc(p.team || p.role || '')}</small></div></div>`).join('');
    }
    if (scene === 'thanks') {
      $('kDec').innerHTML = (d.decisions || []).length ? '<div class="k-eyebrow gold">Key decisions</div><ul>' + d.decisions.slice(0, 8).map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '';
    }
  }

  function onMsg(m) { if (m && m.type === 'scene') render(m.scene, m.data || {}); }
  if (chan) chan.onmessage = e => onMsg(e.data);
  window.addEventListener('storage', e => { if (e.key === 'knpl.md.scene' && e.newValue) try { onMsg(JSON.parse(e.newValue)); } catch (err) {} });

  setInterval(() => { $('hClock').textContent = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); }, 1000);
  Board.init();
  try { const last = JSON.parse(localStorage.getItem('knpl.md.scene')); if (last) onMsg(last); } catch (e) {}
  if (chan) chan.postMessage({ type: 'hello' });
})();
