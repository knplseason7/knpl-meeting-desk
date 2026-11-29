/* KNPL member profile – set the mail ID used for all KNPL meetings */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, ms = 3000) => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); };
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const P = new URLSearchParams(location.search); let cid = P.get('c') || '', phone = '';
  const BACKEND = window.TD_BACKEND || localStorage.getItem('knpl.md.backend') || '';
  const ICON = window.KNPL_ROLE_ICON || {};
  async function api(action, extra) {
    if (!BACKEND) throw new Error('This page is not set up yet.');
    const r = await fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action }, extra || {})) });
    const o = await r.json(); if (!o.ok) throw new Error(o.error || 'Something went wrong'); return o;
  }
  const show = id => ['pfFind', 'pfDone', 'pfForm'].forEach(x => $(x).classList.toggle('hidden', x !== id));
  function render(c) {
    $('pfName').textContent = c.name; document.title = 'KNPL – ' + c.name;
    $('pfMeta').innerHTML = `${c.regId ? `<span class="pf-reg">${esc(c.regId)}</span>` : ''}<span>${ICON[c.role] || ''} ${esc(c.role || '')}</span>${c.team ? `<span>🛡 ${esc(c.team)}</span>` : ''}`;
    if (c.photo) $('pfPhoto').innerHTML = `<img src="${esc(c.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.innerHTML='<span class=pf-ini>${esc((c.name || '?')[0])}</span>'">`;
    else $('pfIni').textContent = (c.name || '?')[0];
    if (c.emailAck) { $('pfDoneT').textContent = `Thank you, ${first(c.name)}! 🙏`; $('pfDoneMail').innerHTML = `Your KNPL meeting mail ID: <b>${esc(c.email)}</b>`; show('pfDone'); }
    else show('pfForm');
  }
  $('pfChange').onclick = () => show('pfForm');
  $('pfFindGo').onclick = async () => {
    const ph = $('pfPhone').value.replace(/\D/g, ''); if (ph.length < 10) return toast('Enter your 10-digit WhatsApp number.');
    try { const o = await api('who', { phone: ph, meetingId: '_profile' }); if (!o.found) return toast('This number is not in the KNPL list. Please contact the committee.', 5000); cid = o.contact.id; phone = ph; $('pfL4L').classList.add('hidden'); render(o.contact); }
    catch (e) { toast(e.message, 4000); }
  };
  $('pfSave').onclick = async () => {
    const email = $('pfEmail').value.trim(); $('pfErr').textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { $('pfErr').textContent = 'Please enter a valid mail ID. · ശരിയായ മെയിൽ ഐഡി നൽകുക.'; return; }
    if (!phone && $('pfL4').value.replace(/\D/g, '').length !== 4) { $('pfErr').textContent = 'Enter the last 4 digits of your WhatsApp number.'; return; }
    if (!$('pfAck').checked) { $('pfErr').textContent = 'Please tick the confirmation. · ഉറപ്പ് ടിക്ക് ചെയ്യുക.'; return; }
    $('pfSave').disabled = true;
    try { const o = await api('profileSave', { c: cid, last4: phone ? phone.slice(-4) : $('pfL4').value, email, ack: true }); o.contact.email = email; render(o.contact); if (navigator.vibrate) navigator.vibrate(60); toast('Saved ✓ · സേവ് ചെയ്തു'); }
    catch (e) { $('pfErr').textContent = e.message; } finally { $('pfSave').disabled = false; }
  };
  if (!cid) { $('pfName').textContent = 'Welcome · സ്വാഗതം'; show('pfFind'); return; }
  api('profile', { c: cid }).then(o => render(o.contact)).catch(e => { $('pfName').textContent = 'Link not valid'; $('pfMeta').textContent = e.message; show(''); });
})();
