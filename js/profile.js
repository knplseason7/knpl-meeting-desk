/* KNPL – My meeting profile: one common link. Log in with the last 4 digits of the registered WhatsApp number,
   register the meeting mail ID; franchise owners also see their team, share the link and add Team Meeting Attendees. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, ms = 3200) => { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms); };
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const ICON = window.KNPL_ROLE_ICON || {}, ML = window.KNPL_ROLE_ML || {};
  const BACKEND = window.TD_BACKEND || localStorage.getItem('knpl.md.backend') || '';
  const LINK = location.origin + location.pathname.replace(/[^/]*$/, '') + 'profile.html';
  let S = sessionStorage.getItem('knpl.pf.s') || '', me = null;
  async function api(action, extra) {
    if (!BACKEND) throw new Error('This page is not set up yet.');
    const r = await fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action, s: S }, extra || {})) });
    const o = await r.json(); if (!o.ok) throw new Error(o.error || 'Something went wrong'); return o;
  }
  const busy = (b, on, txt) => { b.disabled = on; if (on && txt) { b._t = b._t || b.textContent; b.textContent = txt; } else if (!on && b._t) b.textContent = b._t; };
  const avatar = (c, cls) => c.photo ? `<img class="${cls || ''}" src="${esc(c.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=pf-av>${esc((c.name || '?')[0])}</span>'">` : `<span class="pf-av">${esc((c.name || '?')[0])}</span>`;

  /* ---------- 1. log in ---------- */
  $('pfL4').oninput = () => { $('pfL4').value = $('pfL4').value.replace(/\D/g, '').slice(0, 4); if ($('pfL4').value.length === 4) $('pfGo').focus(); };
  $('pfL4').onkeydown = e => { if (e.key === 'Enter') $('pfGo').click(); };
  $('pfGo').onclick = async () => {
    const l4 = $('pfL4').value; $('pfLErr').textContent = ''; $('pfPick').classList.add('hidden');
    if (l4.length !== 4) { $('pfLErr').textContent = 'Enter the last 4 digits. · അവസാന 4 അക്കം നൽകുക.'; return; }
    busy($('pfGo'), true, 'Checking…');
    try {
      const o = await api('pfLogin', { last4: l4 });
      if (!o.list.length) { $('pfLErr').innerHTML = 'Not found in the KNPL meeting directory. Only franchise owners, committee members, drafted players and approved team meeting attendees can register. If you should be here, please contact your franchise owner.<br><span class="ml">KNPL മീറ്റിംഗ് ഡയറക്ടറിയിൽ കണ്ടെത്തിയില്ല. ദയവായി നിങ്ങളുടെ ടീം ഉടമയെ ബന്ധപ്പെടുക.</span>'; }
      else if (o.list.length === 1) await pick(o.list[0].id);
      else { $('pfPick').innerHTML = '<p class="small">Who are you? · നിങ്ങൾ ആരാണ്?</p>' + o.list.map(c => `<button class="pf-who" data-id="${esc(c.id)}">${avatar(c)}<span><b>${esc(c.name)}</b><small>${esc([c.role, c.team].filter(Boolean).join(' · '))}</small></span></button>`).join(''); $('pfPick').classList.remove('hidden'); }
    } catch (e) { $('pfLErr').textContent = e.message; }
    busy($('pfGo'), false, 'Checking…');
  };
  $('pfPick').onclick = e => { const b = e.target.closest('[data-id]'); if (b) pick(b.dataset.id); };
  async function pick(id) {
    const o = await api('pfLogin', { last4: $('pfL4').value, id }); S = o.s; sessionStorage.setItem('knpl.pf.s', S); await load();
  }
  async function load() { try { const o = await api('pfMe'); render(o.me); } catch (e) { S = ''; sessionStorage.removeItem('knpl.pf.s'); show(false); if (e.message) $('pfLErr').textContent = e.message; } }
  function show(inside) { $('pfLogin').classList.toggle('hidden', inside); ['pfCard', 'pfMailBox'].forEach(id => $(id).classList.toggle('hidden', !inside)); if (!inside) ['pfTeamBox', 'pfAddBox'].forEach(id => $(id).classList.add('hidden')); }

  /* ---------- 2. my profile & mail ID ---------- */
  function render(c) {
    me = c; show(true); document.title = 'KNPL – ' + c.name;
    $('pfName').textContent = `Namaskaram, ${c.name}`;
    $('pfMeta').innerHTML = `${c.regId ? `<span class="pf-reg">${esc(c.regId)}</span>` : ''}<span>${ICON[c.role] || ''} ${esc(c.role || '')}${ML[c.role] ? ' · ' + esc(ML[c.role]) : ''}</span>${c.team ? `<span>🛡 ${esc(c.team)}</span>` : ''}`;
    $('pfPhoto').innerHTML = c.photo ? `<img src="${esc(c.photo)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.innerHTML='<span class=pf-ini>${esc((c.name || '?')[0])}</span>'">` : `<span class="pf-ini">${esc((c.name || '?')[0])}</span>`;
    const has = !!(c.emailAck && c.email);
    $('pfDone').classList.toggle('hidden', !has); $('pfForm').classList.toggle('hidden', has);
    if (has) $('pfDoneMail').textContent = c.email; else if (c.email) $('pfEmail').value = c.email;
    $('pfTeamBox').classList.toggle('hidden', !c.owner); $('pfAddBox').classList.toggle('hidden', !c.owner);
    if (c.owner) renderTeam();
  }
  $('pfChange').onclick = () => { $('pfDone').classList.add('hidden'); $('pfForm').classList.remove('hidden'); $('pfEmail').value = me.email || ''; $('pfAck').checked = false; $('pfEmail').focus(); };
  $('pfSave').onclick = async () => {
    const email = $('pfEmail').value.trim(); $('pfErr').textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { $('pfErr').textContent = 'Please enter a valid mail ID. · ശരിയായ മെയിൽ ഐഡി നൽകുക.'; return; }
    if (!$('pfAck').checked) { $('pfErr').textContent = 'Please tick the confirmation. · ഉറപ്പ് ടിക്ക് ചെയ്യുക.'; return; }
    busy($('pfSave'), true, 'Saving…');
    try { const o = await api('pfMail', { email, ack: true }); render(o.me); if (navigator.vibrate) navigator.vibrate(60); toast('✅ Saved – this is your KNPL meeting mail ID. · സേവ് ചെയ്തു', 4000); }
    catch (e) { $('pfErr').textContent = e.message; }
    busy($('pfSave'), false);
  };

  /* ---------- 3. franchise owners: team, share link, add attendee ---------- */
  function renderTeam() {
    const t = me.teamList || [], done = t.filter(x => x.mail).length;
    $('pfTeam').innerHTML = (t.length ? `<p class="small muted">${done} of ${t.length} have registered their mail ID. · ${done}/${t.length} പേർ രജിസ്റ്റർ ചെയ്തു.</p>` : '<p class="small muted">No drafted players or attendees in your team yet.</p>') +
      t.map(x => `<div class="pf-tm">${avatar(x)}<span class="grow"><b>${esc(x.name)}</b><small>${ICON[x.role] || ''} ${esc(x.role)}</small></span>${x.mail ? '<em class="ok">✅ Mail ID done</em>' : '<em class="pend">⏳ Pending</em>'}${x.mine ? `<button class="btn sm ghost" data-rm="${esc(x.id)}" title="Remove">✕</button>` : ''}</div>`).join('');
  }
  $('pfTeam').onclick = async e => {
    const b = e.target.closest('[data-rm]'); if (!b) return; const x = me.teamList.find(y => y.id === b.dataset.rm);
    if (!confirm(`Remove ${x.name} from your team's meeting attendees?`)) return;
    try { const o = await api('pfRemove', { id: x.id }); render(o.me); toast('Removed.'); } catch (err) { toast(err.message, 5000); }
  };
  const shareText = name => [`*🏏 KNPL – Register your meeting mail ID*`, '', `Dear ${name || 'team member'}, please register the mail ID you will use for KNPL meetings.`, `പ്രിയ ${name || 'ടീം അംഗമേ'}, KNPL മീറ്റിംഗുകൾക്ക് ഉപയോഗിക്കുന്ന മെയിൽ ഐഡി രജിസ്റ്റർ ചെയ്യുക.`,
    'Open the link and enter the last 4 digits of your WhatsApp number.', 'ലിങ്ക് തുറന്ന് വാട്ട്സ്ആപ്പ് നമ്പറിന്റെ അവസാന 4 അക്കം നൽകുക.', '', `👉 ${LINK}`, '',
    '⚠️ *You can join KNPL meetings only with the mail ID you give.*', '⚠️ *നൽകുന്ന മെയിൽ ഐഡി ഉപയോഗിച്ച് മാത്രമേ KNPL മീറ്റിംഗുകളിൽ ചേരാൻ കഴിയൂ.*', '', 'With Regards,', me ? [me.name, me.team].filter(Boolean).join(', ') : 'Team KNPL'].join('\n');
  $('pfShare').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(shareText('')), '_blank', 'noopener');
  $('aComm').innerHTML += (window.KNPL_COMMUNITIES || ['Namboodiri', 'KNPL Legacy Member']).map(x => `<option>${esc(x)}</option>`).join('');
  $('aSave').onclick = async () => {
    $('aErr').textContent = '';
    const v = { name: $('aName').value.trim(), illam: $('aIllam').value.trim(), community: $('aComm').value, phone: $('aPhone').value.replace(/\D/g, '').slice(-10), teamRole: $('aRole').value };
    if (v.name.length < 3) return ($('aErr').textContent = 'Enter the full name.');
    if (v.illam.length < 2) return ($('aErr').textContent = 'Enter the Illam / house name.');
    if (!v.community) return ($('aErr').textContent = 'Select the community.');
    if (v.phone.length !== 10) return ($('aErr').textContent = 'Enter a 10-digit WhatsApp number.');
    if (!$('aAck').checked) return ($('aErr').textContent = 'Please tick the confirmation.');
    busy($('aSave'), true, 'Checking the rules…');
    try {
      const o = await api('pfAdd', v); render(o.me); ['aName', 'aIllam', 'aPhone'].forEach(id => $(id).value = ''); $('aComm').value = ''; $('aAck').checked = false;
      toast(`✅ ${o.added.name} added to your team's meeting attendees.`, 5000);
      if (confirm(`${o.added.name} is approved. Send him the link on WhatsApp now to register his mail ID?`)) window.open(`https://wa.me/91${o.added.phone}?text=` + encodeURIComponent(shareText(first(o.added.name))), '_blank', 'noopener');
    } catch (e) { $('aErr').textContent = e.message; }
    busy($('aSave'), false);
  };

  if (S) load(); else show(false);
  setTimeout(() => { if (!S) $('pfL4').focus(); }, 300);
})();
