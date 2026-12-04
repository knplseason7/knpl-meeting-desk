/**
 * KNPL Meeting Desk – Google Apps Script backend.
 * Runs as the KNPL meetings Gmail (knplone@gmail.com).
 * Data: this Google Sheet (tabs Contacts, Checkins, Votes, QuizAnswers, _data).
 * Files: Drive. Meet links: Google Calendar.
 * Rules assistant: reads every file in the Drive folder "KNPL Rules & Data"
 * and answers ONLY from those files (Gemini).
 * Setup: see SETUP.md. Run setup() once, then Deploy → Web app.
 */
const KB_FOLDER = 'KNPL Rules & Data';
const FILES_FOLDER = 'KNPL Meeting Desk Files';
const OLD_FOLDER = 'Old rule versions';
const DEFAULT_MODEL = 'gemini-3.6-flash';
const SHEETS = {
  Contacts: ['id', 'name', 'whatsapp', 'role', 'team', 'notes', 'added', 'source', 'regId', 'email', 'emailAck', 'photo', 'photoSrc'],
  Checkins: ['meetingId', 'contactId', 'name', 'role', 'team', 'whatsapp', 'deviceId', 'time', 'status', 'email', 'joined'],
  Votes: ['meetingId', 'pollId', 'option', 'name', 'deviceId', 'time'],
  Questions: ['meetingId', 'id', 'time', 'contactId', 'name', 'team', 'text', 'status', 'answer'],
  Transcript: ['meetingId', 'time', 'name', 'lang', 'text', 'english'],
  Recordings: ['meetingId', 'part', 'name', 'fileId', 'link', 'sizeMB', 'minutes', 'time', 'kind'],
  QuizAnswers: ['meetingId', 'quizId', 'deviceId', 'contactId', 'name', 'answers', 'score', 'total', 'time']
};

function setup() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SECRET_KEY')) p.setProperty('SECRET_KEY', Utilities.getUuid().replace(/-/g, '').slice(0, 24));
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  p.setProperty('SHEET_ID', ss.getId());
  if (!ss.getSheetByName('_data')) ss.insertSheet('_data');
  Object.keys(SHEETS).forEach(n => headed(n));
  const def = ss.getSheetByName('Sheet1'); if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  folderByName(KB_FOLDER); folderByName(OLD_FOLDER, folderByName(FILES_FOLDER));
  CalendarApp.getDefaultCalendar();
  Logger.log('================================================');
  Logger.log('Account: ' + Session.getEffectiveUser().getEmail());
  Logger.log('SECRET KEY (paste into KNPL Meeting Desk → Settings):  ' + p.getProperty('SECRET_KEY'));
  Logger.log('AI key set: ' + (p.getProperty('GEMINI_API_KEY') ? 'yes' : 'NO – add GEMINI_API_KEY in Project Settings → Script properties'));
  Logger.log('Meeting room (Daily) key set: ' + (p.getProperty('DAILY_API_KEY') ? 'yes' : 'NO – paste it in the Meeting Desk → Settings → Meeting room'));
  Logger.log('Drive folders ready: "' + KB_FOLDER + '" (rule books & data) and "' + FILES_FOLDER + '"');
  Logger.log('================================================');
}

function doGet() { return ContentService.createTextOutput('KNPL Meeting Desk backend is running.'); }

/* presenters sign in with a code and may only use these */
const CODE_OK = ['attendance', 'recStart', 'recChunk', 'recList', 'mailInvite', 'questions', 'qUpdate', 'chatLog', 'summary', 'roomAdmin', 'roomEject', 'dailyKeySet', 'modCheckin', 'approve', 'ping', 'load', 'save', 'saveMeeting', 'live', 'pulse', 'checkins', 'results', 'createMeet', 'upload', 'kb', 'ask', 'mom', 'contacts', 'handSet', 'quizOpen', 'quizClose', 'quizResults', 'quizGen', 'explain', 'guide', 'codeMe', 'presenterSet'];
/* the presenter the moderator picks gets a one-meeting pass (no code needed) */
const PT_OK = ['questions', 'qUpdate', 'roomPresenter', 'approve', 'ping', 'load', 'saveMeeting', 'live', 'pulse', 'checkins', 'results', 'upload', 'ask', 'contacts', 'handSet', 'quizOpen', 'quizClose', 'quizResults', 'quizGen', 'explain', 'ptMe'];
const PRESENTER = ['attendance', 'recStart', 'recChunk', 'recList', 'mailInvite', 'questions', 'qUpdate', 'chatLog', 'summary', 'roomPresenter', 'roomAdmin', 'roomEject', 'dailyKeySet', 'modCheckin', 'approve', 'codes', 'codeSave', 'codeMe', 'presenterSet', 'saveMeeting', 'ptMe', 'ping', 'load', 'save', 'live', 'pulse', 'checkins', 'results', 'createMeet', 'upload', 'kb', 'kbUpload', 'kbRemove', 'ask', 'mom',
  'logAdd', 'syncPhotos', 'contacts', 'contactsSave', 'contactDelete', 'handSet', 'quizOpen', 'quizClose', 'quizResults', 'quizGen', 'explain', 'guide'];
function doPost(e) {
  let req = {};
  try {
    req = JSON.parse(e.postData.contents || '{}');
    if (req.z) { Object.assign(req, JSON.parse(unzipText(req.z))); delete req.z; } // compressed request from the Desk
    AZ = !!req.az;
    if (PRESENTER.indexOf(req.action) >= 0) {
      const key = PropertiesService.getScriptProperties().getProperty('SECRET_KEY');
      if (!key || req.key !== key) {
        const who = req.code ? codeFind(req.code) : null, pt = !who && req.ptok ? ptFind(req.ptok) : null;
        if (!who && !pt) return out({ ok: false, error: req.code ? 'This admin code is not valid or has been switched off.' : req.ptok ? 'Your presenter access has ended. The admin can give it again.' : 'Wrong secret key. Check Settings.' });
        if (who && CODE_OK.indexOf(req.action) < 0) return out({ ok: false, error: 'Only the KNPL admin can do this.' });
        if (pt && (PT_OK.indexOf(req.action) < 0 || (req.meetingId && req.meetingId !== pt.mid) || (req.meeting && req.meeting.id !== pt.mid))) return out({ ok: false, error: 'The presenter can only do this for the meeting being presented.' });
        req.by = who ? who.name : pt.name; req.pt = pt;
      }
    }
    const fn = {
      ping: () => ({ account: Session.getEffectiveUser().getEmail(), ai: !!aiKey(), room: !!dailyKey() }),
      roomAdmin: () => roomAdmin(req),
      roomPresenter: () => roomToken(req.pt.mid, req.pt.name + ' (Presenter)', req.pt.contactId || 'presenter', true),
      cc: () => cc(req),
      summary: () => summary(req),
      questions: () => ({ list: listQuestions(req.meetingId) }),
      qUpdate: () => qUpdate(req),
      chatLog: () => { (req.lines || []).slice(0, 200).forEach(l => appendTo('Transcript', [req.meetingId, new Date(l.at || Date.now()), String(l.name || '').slice(0, 80), 'chat', String(l.text || '').slice(0, 500), ''])); return {}; },
      askQ: () => askQ(req),
      mailInvite: () => mailInvite(req),
      recStart: () => recStart(req),
      recChunk: () => recChunk(req),
      attendance: () => callAttendance(req),
      recList: () => ({ list: rows('Recordings').filter(r => r[0] === req.meetingId).map(r => ({ part: r[1], name: r[2], link: r[4], sizeMB: r[5], minutes: r[6] })) }),
      roomEject: () => roomEject(req),
      dailyKeySet: () => dailyKeySet(req),
      codes: () => ({ list: codeList() }),
      codeSave: () => ({ list: codeSave(req) }),
      codeMe: () => ({ me: req.code ? codeFind(req.code) : { name: 'Admin', role: 'Admin' } }),
      ptMe: () => ({ me: { name: req.pt.name, role: 'Presenter', meetingId: req.pt.mid } }),
      presenterSet: () => presenterSet(req),
      approve: () => approve(req),
      modCheckin: () => modCheckin(req),
      saveMeeting: () => { saveMeeting(req.meeting); return {}; },
      load: () => ({ data: loadData() }),
      save: () => { saveData(req.data); return {}; },
      live: () => ({ state: patchLive(req.meetingId, req.patch || {}) }),
      pulse: () => pulse(req),
      checkins: () => ({ list: listCheckins(req.meetingId) }),
      results: () => results(req.pollId),
      createMeet: () => createMeet(req),
      upload: () => upload(req),
      kb: () => kbList(),
      kbUpload: () => kbUpload(req),
      kbRemove: () => kbRemove(req),
      logAdd: () => logAdd(req),
      ask: () => ask(req),
      mom: () => mom(req),
      contacts: () => ({ list: listContacts() }),
      contactsSave: () => ({ list: saveContacts(req.list || []) }),
      contactDelete: () => { deleteContact(req.id); return {}; },
      handSet: () => ({ hands: handSet(req) }),
      quizOpen: () => quizOpen(req),
      quizClose: () => quizClose(req),
      quizResults: () => quizResults(req.quizId),
      quizGen: () => quizGen(req),
      explain: () => explain(req),
      guide: () => guide(req),
      syncPhotos: () => syncPhotos(),
      // public (members' phones)
      pfLogin: () => pfLogin(req),
      pfMe: () => pfMe(req),
      pfMail: () => pfMail(req),
      pfAdd: () => pfAdd(req),
      pfRemove: () => pfRemove(req),
      profile: () => profile(req),
      profileSave: () => profileSave(req),
      mstate: () => mstate(req),
      who: () => who(req),
      checkin: () => checkin(req),
      joined: () => joined(req),
      vote: () => vote(req),
      hand: () => hand(req),
      quizSubmit: () => quizSubmit(req)
    }[req.action];
    if (!fn) return out({ ok: false, error: 'Unknown action' });
    const res = fn(); res.ok = true; return out(res);
  } catch (err) {
    console.error(err);
    return out({ ok: false, error: String(err && err.message || err) });
  }
}
/* replies: big ones are gzip-compressed when the page can unpack them (faster on mobile data) */
let AZ = false;
function out(o) {
  o.zv = 1; let t = JSON.stringify(o);
  if (AZ && t.length > 3000) { try { t = JSON.stringify({ ok: o.ok, zv: 1, z: zipText(t) }); } catch (e) {} }
  return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.JSON);
}
function locked(fn) { const l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }

/* ---------- presenter codes (made by the admin in Settings) ---------- */
function codeList() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('CODES') || '[]'); }
function codeFind(code) { const c = codeList().find(x => x.code === String(code).trim() && x.active); return c ? { name: c.name, role: c.role, code: c.code } : null; }
function codeSave(req) {
  let list = codeList();
  if (req.toggle) list.forEach(x => { if (x.code === req.toggle) x.active = !x.active; });
  else { // one moderator code for KNPL meetings: making a new one replaces the old
    let code; do { code = String(Math.floor(100000 + Math.random() * 900000)); } while (list.some(x => x.code === code));
    list = [{ code, name: 'Moderator', role: 'Moderator', active: true, created: Date.now() }];
  }
  PropertiesService.getScriptProperties().setProperty('CODES', JSON.stringify(list));
  return list;
}

/* ---------- presenter chosen by the moderator during the meeting ---------- */
function ptFind(tok) {
  const t = PropertiesService.getScriptProperties().getProperty('pt_' + String(tok).replace(/\W/g, ''));
  if (!t) return null; const p = JSON.parse(t); return p.exp > Date.now() ? p : null;
}
function presenterSet(req) {
  const props = PropertiesService.getScriptProperties(), mid = req.meetingId; if (!mid) throw new Error('No meeting.');
  cache().remove('ptc_' + mid);
  const curTok = props.getProperty('ptcur_' + mid);
  if (curTok) { const old = ptFind(curTok); props.deleteProperty('pt_' + curTok); props.deleteProperty('ptcur_' + mid); if (old) cput('note_' + mid + '_' + old.dev, { type: 'presenterOff', at: Date.now() }, 7200); }
  if (req.remove) { patchLive(mid, { presenter: null }); return {}; }
  const tok = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  props.setProperty('pt_' + tok, JSON.stringify({ mid, name: String(req.name || 'Presenter').slice(0, 80), contactId: req.contactId || '', dev: req.deviceId || '', exp: Date.now() + 12 * 3600 * 1000 }));
  props.setProperty('ptcur_' + mid, tok);
  cput('note_' + mid + '_' + req.deviceId, { type: 'presenter', at: Date.now() }, 7200);
  const pc = req.contactId ? findContact(req.contactId, null) : null;
  patchLive(mid, { presenter: { name: req.name, contactId: req.contactId || '', photo: pc ? thumbOf(pc) : '', role: pc ? pc.role : '' } });
  return {};
}

/* ---------- storage ---------- */
function ss() { const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID'); return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet(); }
function sheet(name) { const s = ss(); return s.getSheetByName(name) || s.insertSheet(name); }
function headed(name) {
  const sh = sheet(name), head = SHEETS[name];
  if (!head) return sh;
  const paint = () => { sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#0b1f3a').setFontColor('#ffffff'); sh.setFrozenRows(1); };
  if (sh.getLastRow() === 0) paint();
  else if (sh.getLastColumn && sh.getLastColumn() < head.length) paint(); // new columns added in an update
  return sh;
}
/* add a row; makes sure the header exists first (once every few hours) */
function appendTo(name, row) { if (!cache().get('hd_' + name)) { headed(name); cache().put('hd_' + name, '1', 21600); } sheet(name).appendRow(row); }
function rows(name) { const sh = headed(name), n = sh.getLastRow(), w = SHEETS[name].length; return n < 2 ? [] : sh.getRange(2, 1, n - 1, w).getValues(); }
function loadData() {
  const sh = sheet('_data'); const n = sh.getLastRow(); if (!n) return null;
  let txt = sh.getRange(1, 1, n, 1).getValues().map(r => r[0]).join(''); if (!txt) return null;
  if (txt.slice(0, 4) === 'GZ1:') txt = unzipText(txt.slice(4));
  return JSON.parse(txt);
}
/* data is stored gzip-compressed (about 5–8 times smaller); old uncompressed data still loads */
function zipText(t) { return Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(t, 'application/json')).getBytes()); }
function unzipText(z) { return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(z), 'application/x-gzip')).getDataAsString('UTF-8'); }
/* Merge by meeting: the newer copy of each meeting wins (moderator and presenter can work at the same time) */
function mergeData(old, inc) {
  if (!old) return inc;
  const out = Object.assign({}, old, inc);
  const del = new Set([].concat(old.deleted || [], inc.deleted || [])); out.deleted = [...del].slice(-500);
  const byId = {}; (old.meetings || []).forEach(m => byId[m.id] = m);
  (inc.meetings || []).forEach(m => { const o = byId[m.id]; if (!o || (m.u || 0) >= (o.u || 0)) byId[m.id] = m; });
  out.meetings = Object.values(byId).filter(m => !del.has(m.id));
  out.updatedAt = Math.max(old.updatedAt || 0, inc.updatedAt || 0);
  return out;
}
function writeData(data) {
  let txt = JSON.stringify(data || {}); const chunks = [];
  try { const z = 'GZ1:' + zipText(txt); if (z.length < txt.length && unzipText(z.slice(4)) === txt) txt = z; } catch (e) {}
  cache().remove('mids');
  for (let i = 0; i < txt.length; i += 45000) chunks.push([txt.slice(i, i + 45000)]);
  const sh = sheet('_data'); sh.clearContents(); if (chunks.length) sh.getRange(1, 1, chunks.length, 1).setValues(chunks);
}
function saveData(data) { locked(() => writeData(mergeData(loadData(), data || {}))); }
function saveMeeting(m) {
  if (!m || !m.id) throw new Error('No meeting.');
  locked(() => { const d = loadData() || { meetings: [] }; d.meetings = (d.meetings || []).filter(x => x.id !== m.id).concat([m]); d.updatedAt = Date.now(); writeData(d); });
}
const cache = () => CacheService.getScriptCache();
function cget(k) { const t = cache().get(k); return t ? JSON.parse(t) : null; }
function cput(k, v, s) { cache().put(k, JSON.stringify(v), s || 21600); }

/* ---------- contacts (attendee directory) ---------- */
const digits = s => String(s || '').replace(/\D/g, '');
const last10 = s => digits(s).slice(-10);
function fullPhone(s) { const d = digits(s); return d.length === 10 ? '91' + d : d; }
const C = { id: 0, name: 1, whatsapp: 2, role: 3, team: 4, notes: 5, added: 6, source: 7, regId: 8, email: 9, emailAck: 10, photo: 11, photoSrc: 12 };
function toContact(r) {
  const t = v => v instanceof Date ? v.getTime() : v;
  return { id: String(r[C.id]), name: r[C.name], whatsapp: String(r[C.whatsapp]), role: r[C.role], team: r[C.team], notes: r[C.notes], added: t(r[C.added]), source: r[C.source],
    regId: r[C.regId] || '', email: r[C.email] || '', emailAck: t(r[C.emailAck]) || '', photo: r[C.photo] || '', photoSrc: r[C.photoSrc] || '' };
}
function listContacts() {
  const c = cache().get('contacts_v2'); if (c) return JSON.parse(c);
  const l = rows('Contacts').filter(r => r[0]).map(toContact); const t = JSON.stringify(l); if (t.length < 95000) cache().put('contacts_v2', t, 600); return l;
}
function bustContacts() { cache().remove('contacts_v2'); }
function saveContacts(list) {
  return locked(() => {
    const sh = headed('Contacts'); const data = rows('Contacts'); const W = SHEETS.Contacts.length;
    const idx = {}, byPh = {}; data.forEach((r, i) => { idx[String(r[0])] = i; if (r[2]) byPh[last10(r[2])] = i; });
    const appends = [];
    list.forEach(c => {
      const name = String(c.name || '').trim().slice(0, 80), ph = fullPhone(c.whatsapp);
      if (name.length < 2 || ph.length < 10) return;
      const i = c.id && idx[c.id] != null ? idx[c.id] : byPh[last10(ph)];
      const old = i != null ? (i >= 0 ? data[i] : appends[-i - 1]) : null;
      const row = old ? old.slice() : new Array(W).fill('');
      while (row.length < W) row.push('');
      if (!old) { row[C.id] = c.id || Utilities.getUuid().slice(0, 8); row[C.added] = new Date(); row[C.source] = c.source || 'Desk'; }
      row[C.name] = name; row[C.whatsapp] = ph;
      ['role', 'team', 'notes', 'regId', 'photoSrc'].forEach(k => { if (c[k] != null) row[C[k]] = String(c[k]).slice(0, 300); });
      if (c.email != null && String(c.email).trim() !== String(row[C.email] || '')) { row[C.email] = String(c.email).trim().toLowerCase().slice(0, 120); row[C.emailAck] = ''; }
      if (c.photoSrc != null && c.photoSrc !== (old ? old[C.photoSrc] : '')) row[C.photo] = '';
      if (old && i >= 0) { data[i] = row; sh.getRange(i + 2, 1, 1, W).setValues([row]); }
      else if (old) appends[-i - 1] = row;
      else { appends.push(row); byPh[last10(ph)] = -appends.length; }
    });
    if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, W).setValues(appends);
    bustContacts(); return listContacts();
  });
}
function deleteContact(id) {
  locked(() => { const sh = headed('Contacts'); const data = rows('Contacts'); for (let i = data.length - 1; i >= 0; i--) if (String(data[i][0]) === String(id)) sh.deleteRow(i + 2); cache().remove('contacts_idx'); bustContacts(); });
}
function findContact(id, phone, email) {
  const all = listContacts();
  if (id) { const c = all.find(x => x.id === String(id)); if (c) return c; }
  const e = String(email || '').trim().toLowerCase();
  if (e) { const c = all.find(x => String(x.email || '').trim().toLowerCase() === e); if (c) return c; }
  if (phone && last10(phone).length === 10) return all.find(x => last10(x.whatsapp) === last10(phone)) || null;
  return null;
}

/* ---------- live meeting state ---------- */
function getLive(id) {
  const t = cache().get('live_' + id) || PropertiesService.getScriptProperties().getProperty('live_' + id);
  return t ? JSON.parse(t) : null;
}
function patchLive(id, patch) {
  if (!id) throw new Error('Meeting id missing.');
  return locked(() => {
    const st = Object.assign(getLive(id) || {}, patch, { at: Date.now() });
    const txt = JSON.stringify(st); cache().put('live_' + id, txt, 21600);
    const lite = Object.assign({}, st, { scene: st.scene ? { name: st.scene.name, at: st.scene.at } : null });
    PropertiesService.getScriptProperties().setProperty('live_' + id, JSON.stringify(lite).slice(0, 8500));
    cache().remove('ms_' + id);
    return st;
  });
}
function meetingExists(id) { let ids = cget('mids'); if (!ids) { ids = ((loadData() || {}).meetings || []).map(m => m.id); cput('mids', ids, 300); } return ids.indexOf(id) >= 0; }

/* what members' phones and the shared screen read (every few seconds) */
function mstate(req) {
  const id = req.meetingId; let base = cget('ms_' + id);
  if (!base) {
    const st = getLive(id);
    if (!st) { const d = loadData() || {}; const m = (d.meetings || []).find(x => x.id === id); base = { state: m ? { title: m.title, heading: m.heading || '', subheading: m.subheading || '', type: m.type, agenda: (m.agenda || []).map(a => a.t), current: 0, notStarted: true, date: m.date, time: m.time } : null }; }
    else {
      base = { state: st, results: st.poll && st.poll.showResults ? results(st.poll.id) : null };
      if (st.quiz && st.quiz.state === 'closed') base.quizStats = quizResults(st.quiz.id).questions.map(q => q.correctPct);
    }
    if (base.state && req.deviceId) base.roster = roster(id);
    cput('ms_' + id, base, 4);
  }
  const res = Object.assign({}, base);
  if (res.state) { res.state = Object.assign({}, res.state); delete res.state.meet; }
  if (req.deviceId) {
    const hands = cget('hands_' + id) || []; const h = hands.find(x => x.dev === req.deviceId);
    res.me = { hand: h ? h.state : '', notice: cget('note_' + id + '_' + req.deviceId) };
    let st = cache().get('st_' + id + '_' + req.deviceId);
    if (!st) { const r = rows('Checkins').find(x => x[0] === id && x[6] === req.deviceId); st = r ? (r[8] || 'waiting') : 'none'; cput('st_' + id + '_' + req.deviceId, st); }
    res.me.status = String(st).replace(/"/g, '');
    if (res.me.status === 'approved' && base.state && !base.state.ended && !base.state.notStarted) {
      try { res.me.room = memberRoom(id, req.deviceId); } catch (e) { res.me.roomError = String(e.message || e); }
    }
    let ptTok = cache().get('ptc_' + id); if (ptTok == null) { ptTok = PropertiesService.getScriptProperties().getProperty('ptcur_' + id) || '-'; cache().put('ptc_' + id, ptTok, 10); } if (ptTok === '-') ptTok = '';
    const pt = ptTok && ptFind(ptTok);
    if (pt && pt.dev === req.deviceId) res.me.ptok = ptTok;
    const q = res.state && res.state.quiz;
    if (q) { const r = cget('qa_' + q.id + '_' + req.deviceId); if (r) res.me.quiz = { answers: r.answers, score: q.state === 'closed' ? r.score : null, total: r.total }; }
  } else delete res.roster;
  return res;
}
/* the people let in (names and photos for the meeting tiles) */
function roster(id) {
  const all = listContacts(); const by = {}; all.forEach(c => by[c.id] = c);
  return listCheckins(id).filter(r => r.status === 'approved').map(r => { const c = by[r.contactId] || {}; return { id: r.contactId, name: r.name, role: r.role, team: r.team, photo: thumbOf(c) }; });
}
function pulse(req) {
  const id = req.meetingId;
  const o = { live: getLive(id), checkins: listCheckins(id), hands: cget('hands_' + id) || [], questions: listQuestions(id) };
  if (req.pollId) o.results = results(req.pollId);
  if (req.quizId) o.quiz = quizResults(req.quizId);
  return o;
}

/* who is this? (mail ID, personal link or WhatsApp number) */
function who(req) {
  if (req.meetingId !== '_profile' && !getLive(req.meetingId) && !meetingExists(req.meetingId)) throw new Error('Meeting not found. Please use the link from the KNPL group.');
  const c = findContact(req.c, req.phone, req.email);
  if (c && req.email && req.phone && c.email && String(c.email).toLowerCase() !== String(req.email).trim().toLowerCase()) return { found: true, contact: pub(c), otherMail: true };
  return c ? { found: true, contact: pub(c) } : { found: false };
}
const maskEmail = e => e ? e.replace(/^(.)(.*)(@.*)$/, (m, a, b, d) => a + '*'.repeat(Math.min(6, b.length)) + d) : '';
const thumbOf = c => c.photo || ((String(c.photoSrc || '').match(/[-\w]{25,}/) || [])[0] ? 'https://lh3.googleusercontent.com/d/' + String(c.photoSrc).match(/[-\w]{25,}/)[0] + '=w240' : '');
function pub(c) { return { id: c.id, name: c.name, role: c.role, team: c.team, regId: c.regId || '', photo: thumbOf(c), email: maskEmail(c.email), emailAck: !!c.emailAck }; }

/* ---------- My KNPL meeting profile (one common link for everyone) ----------
   Login: last 4 digits of the registered WhatsApp number. Only franchise owners, committee members, drafted players
   and approved team meeting attendees may register a meeting mail ID. Owners can also add Team Meeting Attendees. */
const MAIL_ROLES = ['Core Committee Member', 'Core Committee Member & Owner', 'Core Committee Member & Drafted Player', 'Sub Committee Member', 'Sub Committee Member & Drafted Player', 'Owner', 'Drafted Player', 'Team Meeting Attendee'];
const COMMUNITIES = ['Namboodiri', 'KNPL Legacy Member'];
const REG_SHEET_DEFAULT = '1yLTJPg-2sh2xjuF8jVH6imyHxF99tVRmd8RvdStvZpw';
const mayMail = c => !!c && MAIL_ROLES.indexOf(String(c.role)) >= 0;
const isOwner = c => !!c && /Owner/.test(String(c.role)) && !!c.team;
const sameTeam = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
function pfLogin(req) {
  const l4 = digits(req.last4); if (l4.length !== 4) throw new Error('Enter the last 4 digits of your registered WhatsApp number.');
  const rk = 'pfl_' + l4; const n = Number(cache().get(rk) || 0); if (n > 30) throw new Error('Too many tries – please wait a few minutes.'); cache().put(rk, String(n + 1), 600);
  const list = listContacts().filter(c => last10(c.whatsapp).slice(-4) === l4 && mayMail(c));
  // one round trip: a single match (or the chosen person) gets the session and the profile straight away
  const pick = req.id ? list.find(x => x.id === String(req.id)) : (list.length === 1 ? list[0] : null);
  if (req.id && !pick) throw new Error('Not found – check the last 4 digits.');
  if (pick) { const s = Utilities.getUuid().replace(/-/g, ''); cput('pfs_' + s, pick.id, 10800); return { s, me: meOf(pick) }; }
  if (!list.length) return { list: [] };
  return { list: list.map(c => ({ id: c.id, name: c.name, role: c.role, team: c.team || '', photo: thumbOf(c), num: '••••••' + l4 })) };
}
function pfWho(req) { const id = cget('pfs_' + req.s); const c = id && findContact(id, null); if (!c) throw new Error('Your session has ended – please enter the last 4 digits again.'); return c; }
function pfMe(req) { return { me: meOf(pfWho(req)) }; }
function meOf(c) {
  const me = pub(c); me.email = c.email || ''; me.owner = isOwner(c);
  if (me.owner) me.teamList = listContacts().filter(x => x.id !== c.id && sameTeam(x.team, c.team) && mayMail(x)).map(x => ({ id: x.id, name: x.name, role: x.role, photo: thumbOf(x), mail: !!(x.email && x.emailAck), mine: x.role === 'Team Meeting Attendee', notes: x.notes || '' }));
  return me;
}
function pfMail(req) {
  const c = pfWho(req); if (!mayMail(c)) throw new Error('Meeting mail IDs are only for franchise owners, committee members, drafted players and approved team meeting attendees.');
  const email = String(req.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) throw new Error('Please enter a valid mail ID.');
  if (!req.ack) throw new Error('Please tick the confirmation.');
  const other = listContacts().find(x => x.id !== c.id && String(x.email || '').toLowerCase() === email);
  if (other) throw new Error('This mail ID is already registered for another member. Please use your own mail ID.');
  locked(() => { const sh = headed('Contacts'); const data = rows('Contacts'); const i = data.findIndex(r => String(r[0]) === c.id); if (i < 0) throw new Error('Not found.'); sh.getRange(i + 2, C.email + 1, 1, 2).setValues([[email, new Date()]]); });
  bustContacts(); return pfMe(req);
}
/* auction pool players by WhatsApp number (from the KNPL-7 registration Sheet) */
function poolByPhone() {
  const c = cache().get('pool_v1'); if (c) return JSON.parse(c);
  const id = PropertiesService.getScriptProperties().getProperty('REG_SHEET_ID') || REG_SHEET_DEFAULT;
  let ss; try { ss = SpreadsheetApp.openById(id); } catch (e) { throw new Error('Cannot read the KNPL-7 auction pool. Admin: share the "KNPL-7 Player Registration" Sheet with knplone@gmail.com.'); }
  const tab = n => ss.getSheets().find(sh => sh.getName().indexOf(n) === 0);
  const read = sh => { const v = sh.getDataRange().getValues(); const h = v.shift().map(x => String(x).trim()); return v.map(r => { const o = {}; h.forEach((k, i) => o[k] = r[i]); return o; }); };
  const pool = {}; read(tab('Final Auction Pool') || tab('Auction Pool')).forEach(r => { if (r['Reg ID']) pool[String(r['Reg ID']).trim()] = { cat: String(r['Category'] || ''), name: String(r['Player Name'] || '') }; });
  const map = {}; read(tab('Registrations')).forEach(r => { const reg = String(r['Reg ID'] || '').trim(); if (pool[reg]) { const ph = last10(r['WhatsApp']); if (ph.length === 10) map[ph] = { reg, cat: pool[reg].cat, name: pool[reg].name }; } });
  const t = JSON.stringify(map); if (t.length < 95000) cache().put('pool_v1', t, 21600); return map;
}
function pfAdd(req) {
  const o = pfWho(req); if (!isOwner(o)) throw new Error('Only franchise owners can add a Team Meeting Attendee.');
  const name = String(req.name || '').trim().replace(/\s+/g, ' '), illam = String(req.illam || '').trim(), community = String(req.community || ''), phone = last10(req.phone), teamRole = String(req.teamRole || '').trim();
  if (name.length < 3) throw new Error('Please enter the attendee\'s full name.');
  if (illam.length < 2) throw new Error('Please enter the Illam / house name (Illaperu).');
  if (COMMUNITIES.indexOf(community) < 0) throw new Error('The attendee must belong to the KNPL allowed community (Namboodiri, or a KNPL Legacy Member).');
  if (phone.length !== 10) throw new Error('Please enter a valid 10-digit WhatsApp number.');
  const dup = listContacts().find(x => last10(x.whatsapp) === phone); if (dup) throw new Error(`This number is already in the KNPL meeting directory (${dup.name}${dup.team ? ', ' + dup.team : ''}).`);
  const p = poolByPhone()[phone];
  if (p && p.cat !== 'Rising Star Core') throw new Error(`${p.name} (${p.reg}) is in the KNPL-7 auction pool as ${p.cat}. From the auction pool, only Rising Star Core players can be added as Team Meeting Attendees.`);
  const notes = [`Illam: ${illam}`, `Community: ${community}`, teamRole ? `Team role: ${teamRole}` : '', p ? `Auction pool ${p.reg} (Rising Star Core)` : 'Not in auction pool', `Added by ${o.name} (owner) on ${Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd MMM yyyy')}`].filter(Boolean).join(' · ');
  const added = saveContacts([{ name, whatsapp: phone, role: 'Team Meeting Attendee', team: o.team, notes, source: 'Team owner', regId: p ? p.reg : '' }]).find(x => last10(x.whatsapp) === phone);
  return Object.assign(pfMe(req), { added: { id: added.id, name: added.name, phone } });
}
function pfRemove(req) {
  const o = pfWho(req); if (!isOwner(o)) throw new Error('Only franchise owners can do this.');
  const c = findContact(req.id, null); if (!c || c.role !== 'Team Meeting Attendee' || !sameTeam(c.team, o.team)) throw new Error('You can remove only the Team Meeting Attendees of your team.');
  locked(() => { const sh = headed('Contacts'); const data = rows('Contacts'); const i = data.findIndex(r => String(r[0]) === c.id); if (i >= 0) sh.deleteRow(i + 2); }); bustContacts();
  return pfMe(req);
}

/* attendee profile: the member sets the mail ID used for all KNPL meetings */
function profile(req) {
  const c = findContact(req.c, null); if (!c) throw new Error('This link is not valid. Please ask the KNPL committee for your link.');
  return { contact: pub(c) };
}
function profileSave(req) {
  const c = findContact(req.c, null); if (!c) throw new Error('This link is not valid.');
  if (digits(req.last4).slice(-4) !== last10(c.whatsapp).slice(-4) || digits(req.last4).length !== 4) throw new Error('The last 4 digits do not match your registered WhatsApp number.');
  const email = String(req.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) throw new Error('Please enter a valid mail ID.');
  if (!req.ack) throw new Error('Please tick the acknowledgement.');
  locked(() => {
    const sh = headed('Contacts'); const data = rows('Contacts');
    const i = data.findIndex(r => String(r[0]) === c.id); if (i < 0) throw new Error('Not found.');
    sh.getRange(i + 2, C.email + 1, 1, 2).setValues([[email, new Date()]]);
  }); bustContacts();
  return { contact: pub(Object.assign(c, { email, emailAck: Date.now() })) };
}

/* photos: make small public thumbnails from the registration photos (run from the Desk) */
function syncPhotos() {
  const folder = folderByName('Photos', folderByName(FILES_FOLDER)); const start = Date.now();
  const data = rows('Contacts'); const sh = headed('Contacts'); let done = 0, failed = [], left = 0;
  for (let i = 0; i < data.length; i++) {
    const r = data[i]; const src = String(r[C.photoSrc] || ''); if (!src || r[C.photo]) continue;
    if (Date.now() - start > 250000) { left++; continue; }
    const m = src.match(/[-\w]{25,}/); if (!m) { failed.push(r[C.name]); continue; }
    try {
      const f = DriveApp.getFileById(m[0]); let blob = f.getThumbnail();
      if (!blob) { if (f.getSize() > 1500000) throw new Error('large'); blob = f.getBlob(); }
      const t = folder.createFile(blob.setName((r[C.regId] || r[C.id]) + '.png'));
      t.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      const url = 'https://lh3.googleusercontent.com/d/' + t.getId() + '=w240';
      sh.getRange(i + 2, C.photo + 1).setValue(url); done++;
    } catch (e) { failed.push(r[C.name]); }
  }
  if (done) bustContacts();
  return { done, failed, left };
}

/* Ask to join = join the waiting room. The mail ID is given once (first meeting); the admin then lets people in. */
function checkin(req) {
  if (!getLive(req.meetingId) && !meetingExists(req.meetingId)) throw new Error('Meeting not found. Please use the link from the KNPL group.');
  let c = findContact(req.contactId, req.phone, req.contactId || req.phone ? '' : req.email);
  // one common link: the member proves it is really them with the last 4 digits of their WhatsApp number
  // (once per device – after that the device keeps a small key)
  if (c && !req.phone) {
    const ok = (req.vk && req.vk === vkOf(c.id, req.deviceId)) || (String(req.last4 || '').replace(/\D/g, '').length === 4 && digits(c.whatsapp).slice(-4) === String(req.last4).replace(/\D/g, ''));
    if (!ok) { if (req.last4) throw new Error('These are not the last 4 digits of your registered WhatsApp number. · രജിസ്റ്റർ ചെയ്ത WhatsApp നമ്പറിന്റെ അവസാന 4 അക്കങ്ങൾ ശരിയല്ല.'); return { needPin: true, contact: pub(c) }; }
  }
  if (!c && req.phone) throw new Error('This number is not in the KNPL meeting directory. Only franchise owners, committee members, drafted players and approved team meeting attendees can join. Please contact your franchise owner.');
  if (!c) {
    if (!req.phone) throw new Error('This mail ID is not registered yet. Please enter your WhatsApp number once.');
    const name = String(req.name || '').trim(); if (name.length < 2) throw new Error('Please enter your name.');
    if (last10(req.phone).length !== 10) throw new Error('Please enter your 10-digit WhatsApp number.');
    if (!req.role) throw new Error('Please choose your role.');
    c = saveContacts([{ name, whatsapp: req.phone, role: req.role, team: req.team, source: 'Self check-in' }]).find(x => last10(x.whatsapp) === last10(req.phone));
  }
  if (req.email && (!c.email || !c.emailAck || String(c.email).toLowerCase() !== String(req.email).trim().toLowerCase())) {
    if (!mayMail(c)) throw new Error('Meeting mail IDs are only for franchise owners, committee members, drafted players and approved team meeting attendees. Please contact the KNPL committee.');
    const email = String(req.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) throw new Error('Please enter a valid mail ID.');
    const other = listContacts().find(x => x.id !== c.id && String(x.email || '').toLowerCase() === email);
    if (other) throw new Error('This mail ID is already registered for another member. Please use your own mail ID.');
    locked(() => { const sh = headed('Contacts'); const data = rows('Contacts'); const i = data.findIndex(r => String(r[0]) === c.id); if (i >= 0) sh.getRange(i + 2, C.email + 1, 1, 2).setValues([[email, new Date()]]); }); bustContacts();
    c.email = email; c.emailAck = Date.now();
  }
  if (!c.emailAck || !c.email) return { needMail: true, contact: pub(c) };
  let status = 'waiting';
  locked(() => {
    const sh = headed('Checkins'); const data = rows('Checkins');
    // a second person on the same phone/laptop: keep the first person's attendance row, just detach it from this device
    for (let i = 0; i < data.length; i++) if (data[i][0] === req.meetingId && String(data[i][1]) !== c.id && req.deviceId && data[i][6] === req.deviceId) {
      sh.getRange(i + 2, 7).setValue(String(req.deviceId).slice(0, 40) + '~' + data[i][1]); data[i][6] = '';
      cache().removeAll(['rt_' + req.meetingId + '_' + req.deviceId, 'who_' + req.meetingId + '_' + req.deviceId, 'jn_' + req.meetingId + '_' + req.deviceId]);
    }
    // the same person on a second phone/laptop: give that device its own row (same status) instead of moving the row
    // back and forth between the two devices every few seconds
    const mine = data.map((r, i) => i).filter(i => data[i][0] === req.meetingId && String(data[i][1]) === c.id);
    const sameDev = mine.find(i => data[i][6] === req.deviceId);
    const busy = sameDev == null && mine.find(i => data[i][6] && data[i][6] !== req.deviceId && (data[i][8] === 'approved' || data[i][10]));
    if (busy != null && busy !== false && req.deviceId) {
      status = data[busy][8] || 'waiting'; if (req.again && (status === 'removed' || status === 'denied')) status = 'waiting';
      sh.appendRow([req.meetingId, c.id, c.name, c.role, c.team || '', c.whatsapp, String(req.deviceId).slice(0, 60), new Date(), status, c.email, '']); return;
    }
    for (let i = 0; i < data.length; i++) if (data[i][0] === req.meetingId && String(data[i][1]) === c.id && (sameDev == null || i === sameDev)) {
      status = data[i][8] || 'waiting'; if (req.again && (status === 'removed' || status === 'denied')) status = 'waiting';
      if (status === 'waiting' && autoAdmit(req.meetingId, c)) status = 'approved';
      sh.getRange(i + 2, 2, 1, 9).setValues([[c.id, c.name, c.role, c.team || '', c.whatsapp, String(req.deviceId || ''), data[i][7] || new Date(), status, c.email]]); return;
    }
    status = autoAdmit(req.meetingId, c) ? 'approved' : 'waiting';
    sh.appendRow([req.meetingId, c.id, c.name, c.role, c.team || '', c.whatsapp, String(req.deviceId || '').slice(0, 60), new Date(), status, c.email, '']);
  });
  cput('st_' + req.meetingId + '_' + req.deviceId, status); bustCk(req.meetingId);
  cput('who_' + req.meetingId + '_' + req.deviceId, { id: c.id, name: c.name, team: c.team || '' }, 21600); // so typed questions always carry the name
  return { contact: pub(c), status, vk: vkOf(c.id, req.deviceId) };
}
function vkOf(cid, dev) {
  const k = PropertiesService.getScriptProperties().getProperty('SECRET_KEY') || 'knpl';
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(cid) + '|' + String(dev || ''), k)).slice(0, 22);
}
/* people already in the KNPL directory with a confirmed mail ID go straight in (no waiting) – the admin can switch this off per meeting */
function autoAdmit(mid, c) {
  if (!c || !c.email || !c.emailAck || c.source === 'Self check-in') return false;
  const st = getLive(mid); if (st && st.autoAdmit != null) return !!st.autoAdmit;
  let a = cget('aa_' + mid); if (a == null) { const m = ((loadData() || {}).meetings || []).find(x => x.id === mid); a = !m || m.autoAdmit !== false; cput('aa_' + mid, a, 120); }
  return !!a;
}
/* one click: the invitation goes by e-mail to everyone selected who has a meeting mail ID (each with their personal link) */
function mailInvite(req) {
  const ids = (req.ids || []).map(String), all = listContacts(), by = {}; all.forEach(c => by[c.id] = c);
  let left = 100; try { left = MailApp.getRemainingDailyQuota(); } catch (e) {}
  const sent = [], noMail = [], over = [];
  const html = (t, link) => {
    const e = String(t).replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]))
      .replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/~([^~\n]+)~/g, '<s>$1</s>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, '<br>');
    return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e5dcc5;border-radius:14px;overflow:hidden">
      <div style="background:#1d2f4a;color:#fff;padding:16px 20px;font-size:18px;font-weight:bold">🏏 KNPL Meeting Desk</div>
      <div style="padding:18px 20px;font-size:15px;line-height:1.6;color:#1f2a37">${e}</div>
      <div style="padding:0 20px 22px"><a href="${link}" style="display:inline-block;background:#c9a227;color:#1d2f4a;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:24px">▶ Join the meeting</a>
      <p style="font-size:12px;color:#64748b">Join only with this mail ID – it is your registered KNPL meeting ID. · രജിസ്റ്റർ ചെയ്ത ഈ മെയിൽ ഐഡി ഉപയോഗിച്ച് മാത്രം ചേരുക.</p></div></div>`;
  };
  ids.forEach(id => {
    const c = by[id]; if (!c) return;
    if (!c.email || !c.emailAck) { noMail.push(c.name); return; }
    if (sent.length >= left) { over.push(c.name); return; }
    const first = String(c.name || '').trim().split(/\s+/)[0] || 'member', link = String(req.base || ''); // one common link for everyone
    const text = String(req.text || '').replace(/\{name\}/g, first).replace(/\{link\}/g, link);
    try { MailApp.sendEmail({ to: c.email, subject: String(req.subject || 'KNPL meeting').slice(0, 200), body: text, htmlBody: html(text, link), name: 'KNPL Meetings' }); sent.push(c.id); }
    catch (e) { over.push(c.name); }
  });
  return { sent, noMail, over, left: Math.max(0, left - sent.length) };
}
/* attendance from the meeting room's own call log (Daily): who really came in, for how long, how many times.
   It also repairs the Checkins sheet – fills "joined" and adds anyone who was in the call but has no row
   (e.g. two people who used the same phone one after another). */
function callAttendance(req) {
  const mid = req.meetingId; const p = PropertiesService.getScriptProperties();
  const rt = p.getProperty('room_' + mid); if (!rt) return { list: [], sessions: [], added: 0, fixed: 0 };
  const room = JSON.parse(rt);
  const j = daily('get', 'meetings?room=' + encodeURIComponent(room.name) + '&limit=50');
  const per = {}, sessions = [];
  (j.data || []).forEach(s => {
    let parts = s.participants;
    if (!parts) { try { parts = (daily('get', 'meetings/' + s.id + '/participants?limit=300').data) || []; } catch (e) { parts = []; } }
    sessions.push({ start: s.start_time * 1000, mins: Math.round((s.duration || 0) / 60), max: s.max_participants || 0, live: !!s.ongoing });
    parts.forEach(x => {
      const k = String(x.user_id || x.user_name || x.participant_id); const end = (x.join_time + (x.duration || 0)) * 1000;
      const o = per[k] || (per[k] = { id: String(x.user_id || ''), name: String(x.user_name || '').replace(/\s*\((Admin|Presenter)\)$/, ''), first: 9e15, last: 0, secs: 0, visits: 0 });
      o.first = Math.min(o.first, x.join_time * 1000); o.last = Math.max(o.last, end); o.secs += (x.duration || 0); o.visits++; (o.v = o.v || []).push([x.join_time, x.duration || 0]);
    });
  });
  const list = Object.values(per).map(o => Object.assign({ id: o.id, name: o.name, first: o.first, last: o.last, mins: Math.round(o.secs / 60), visits: o.visits }, req.raw ? { v: o.v } : {}));
  const byId = {}; list.forEach(o => { if (o.id) byId[o.id] = o; });
  let added = 0, fixed = 0;
  locked(() => {
    const sh = headed('Checkins'); const data = rows('Checkins'); const have = {};
    data.forEach((r, i) => { if (r[0] !== mid) return; const o = byId[String(r[1])]; have[String(r[1])] = 1;
      if (o && !r[10]) { sh.getRange(i + 2, 11).setValue(new Date(o.first)); fixed++; }
      if (o && r[8] !== 'approved' && r[8] !== 'removed') { sh.getRange(i + 2, 9).setValue('approved'); fixed++; } });
    list.forEach(o => { if (!o.id || have[o.id]) return; const c = findContact(o.id, null); if (!c) return;
      sh.appendRow([mid, c.id, c.name, c.role, c.team || '', c.whatsapp, 'call-log', new Date(o.first), 'approved', c.email || '', new Date(o.first)]); have[o.id] = 1; added++; });
  });
  cput('att_' + mid, byId, 21600); bustCk(mid);
  return { list, sessions, added, fixed, checkins: listCheckins(mid) };
}
/* attendance: marked automatically when a member enters the meeting room */
function joined(req) {
  const k = 'jn_' + req.meetingId + '_' + req.deviceId; if (cache().get(k)) return {};
  // one cell per person, no lock – many people enter at the same moment
  const data = rows('Checkins'); const i = data.findIndex(r => r[0] === req.meetingId && r[6] === req.deviceId && r[8] === 'approved');
  if (i >= 0) { if (!data[i][10]) { sheet('Checkins').getRange(i + 2, 11).setValue(new Date()); bustCk(req.meetingId); } cache().put(k, '1', 21600); }
  return {};
}
/* the admin is marked present (and let in) as soon as the admin console opens the meeting */
function modCheckin(req) {
  const c = findContact(req.contactId, null); if (!c) throw new Error('Admin not found in People.');
  const dev = 'moderator-console';
  locked(() => {
    const sh = headed('Checkins'); const data = rows('Checkins');
    const i = data.findIndex(r => r[0] === req.meetingId && String(r[1]) === c.id);
    if (i >= 0) { sh.getRange(i + 2, 9).setValue('approved'); return; }
    sh.appendRow([req.meetingId, c.id, c.name, c.role, c.team || '', c.whatsapp, dev, new Date(), 'approved', c.email || '', new Date()]);
  });
  bustCk(req.meetingId);
  return { list: listCheckins(req.meetingId) };
}
/* admin lets people in (Admit / Deny), or removes them from the call */
function approve(req) {
  if (req.pt && req.status === 'removed') throw new Error('Only the admin can remove people from the meeting.');
  const mid = req.meetingId, ids = (req.ids || []).map(String), st = ['denied', 'removed', 'waiting'].indexOf(req.status) >= 0 ? req.status : 'approved';
  locked(() => {
    const sh = headed('Checkins'); const data = rows('Checkins');
    data.forEach((r, i) => { if (r[0] === mid && ids.indexOf(String(r[1])) >= 0) { sh.getRange(i + 2, 9).setValue(st); cput('st_' + mid + '_' + r[6], st); if (st !== 'approved') cache().remove('rt_' + mid + '_' + r[6]); } });
  });
  bustCk(mid);
  return { list: listCheckins(mid) };
}
function bustCk(id) { cache().removeAll(['ck_' + id, 'ms_' + id]); }
function listCheckins(id) {
  const c = cget('ck_' + id); if (c) return c;
  const l = listCheckinsRaw(id); cput('ck_' + id, l, 15); return l;
}
function listCheckinsRaw(id) {
  const att = cget('att_' + id) || {};
  return rows('Checkins').filter(r => r[0] === id).map(r => Object.assign({ contactId: String(r[1]), name: r[2], role: r[3], team: r[4], whatsapp: String(r[5]), dev: r[6], at: r[7] instanceof Date ? r[7].getTime() : r[7], status: r[8] || 'approved', email: r[9] || '', joined: r[10] instanceof Date ? r[10].getTime() : (r[10] || '') }, att[String(r[1])] ? { mins: att[String(r[1])].mins, visits: att[String(r[1])].visits, lastOut: att[String(r[1])].last } : {}));
}

/* ---------- polls ---------- */
function vote(req) {
  const st = getLive(req.meetingId);
  if (!st || !st.poll || st.poll.id !== req.pollId || st.poll.state !== 'open') throw new Error('This poll is closed.');
  if (st.poll.options.indexOf(req.option) < 0) throw new Error('Invalid option.');
  // no lock: 60 people may vote in the same few seconds
  const k = 'v_' + req.pollId + '_' + req.deviceId; if (cache().get(k)) throw new Error('You have already voted in this poll.');
  cache().put(k, '1', 21600);
  appendTo('Votes', [req.meetingId, req.pollId, req.option, String(req.name || '').slice(0, 80), String(req.deviceId || '').slice(0, 60), new Date()]);
  return {};
}
function results(pollId) {
  const c = cget('res_' + pollId); if (c) return c;
  const r = resultsRaw(pollId); cput('res_' + pollId, r, 3); return r;
}
function resultsRaw(pollId) {
  const counts = {}; let total = 0;
  rows('Votes').forEach(r => { if (r[1] === pollId) { counts[r[2]] = (counts[r[2]] || 0) + 1; total++; } });
  return { counts, total };
}

/* ---------- raise hand / floor / mute requests ---------- */
function hand(req) {
  const id = req.meetingId; if (!getLive(id)) throw new Error('The meeting has not started yet.');
  return locked(() => {
    let hands = cget('hands_' + id) || [];
    hands = hands.filter(h => h.dev !== req.deviceId);
    if (req.up) hands.push({ dev: req.deviceId, name: String(req.name || 'Member').slice(0, 80), role: req.role || '', team: req.team || '', q: String(req.q || '').slice(0, 200), at: Date.now(), state: 'up' });
    cput('hands_' + id, hands); cache().remove('ms_' + id);
    return { up: !!req.up };
  });
}
function handSet(req) {
  const id = req.meetingId;
  return locked(() => {
    let hands = cget('hands_' + id) || [];
    const note = t => cput('note_' + id + '_' + req.deviceId, { type: t, at: Date.now(), by: req.by || '' }, 7200);
    if (req.state === 'floor') { hands.forEach(h => { if (h.dev === req.deviceId) h.state = 'floor'; }); note('floor'); }
    else if (req.state === 'done') { hands = hands.filter(h => h.dev !== req.deviceId); note('done'); }
    else if (req.state === 'mute') note('mute');
    else if (req.state === 'unmute') note('unmute');
    else if (req.state === 'clear') hands = [];
    cput('hands_' + id, hands); cache().remove('ms_' + id);
    return hands;
  });
}

/* ---------- quiz ---------- */
function quizOpen(req) {
  const q = req.quiz; if (!q || !q.id || !(q.questions || []).length) throw new Error('Quiz has no questions.');
  cput('quizkey_' + q.id, q.questions.map(x => x.answer), 21600);
  PropertiesService.getScriptProperties().setProperty('quizkey_' + q.id, JSON.stringify(q.questions.map(x => x.answer)));
  const pub = { id: q.id, title: q.title || 'Quick quiz', state: 'open', questions: q.questions.map(x => ({ q: x.q, qm: x.qm || '', options: x.options, optionsMl: x.optionsMl || [] })) };
  patchLive(req.meetingId, { quiz: pub });
  return {};
}
function quizKey(id) { return cget('quizkey_' + id) || JSON.parse(PropertiesService.getScriptProperties().getProperty('quizkey_' + id) || 'null'); }
function quizClose(req) {
  const st = getLive(req.meetingId); if (!st || !st.quiz) return {};
  const quiz = Object.assign({}, st.quiz, { state: 'closed', answers: quizKey(st.quiz.id) || [], explain: req.explain || st.quiz.explain || null });
  if (req.reopen) { quiz.state = 'open'; delete quiz.answers; }
  patchLive(req.meetingId, { quiz });
  return {};
}
function quizSubmit(req) {
  const st = getLive(req.meetingId);
  if (!st || !st.quiz || st.quiz.id !== req.quizId || st.quiz.state !== 'open') throw new Error('This quiz is closed.');
  const key = quizKey(req.quizId) || []; const ans = (req.answers || []).slice(0, key.length).map(Number);
  const score = key.reduce((s, k, i) => s + (ans[i] === k ? 1 : 0), 0);
  if (cget('qa_' + req.quizId + '_' + req.deviceId)) throw new Error('You have already submitted this quiz.');
  cput('qa_' + req.quizId + '_' + req.deviceId, { answers: ans, score, total: key.length });
  (() => {
    appendTo('QuizAnswers', [req.meetingId, req.quizId, String(req.deviceId || '').slice(0, 60), String(req.contactId || ''), String(req.name || '').slice(0, 80), JSON.stringify(ans), score, key.length, new Date()]);
  })();
  cput('qa_' + req.quizId + '_' + req.deviceId, { answers: ans, score, total: key.length });
  return { saved: true };
}
function quizResults(quizId) {
  const c = cget('qr_' + quizId); if (c) return c;
  const r = quizResultsRaw(quizId); const t = JSON.stringify(r); if (t.length < 95000) cache().put('qr_' + quizId, t, 4); return r;
}
function quizResultsRaw(quizId) {
  const key = quizKey(quizId) || []; const rs = rows('QuizAnswers').filter(r => r[1] === quizId);
  const questions = key.map((k, i) => {
    const counts = [0, 0, 0, 0, 0, 0]; let correct = 0;
    rs.forEach(r => { const a = JSON.parse(r[5] || '[]')[i]; if (a != null && a >= 0) counts[a] = (counts[a] || 0) + 1; if (a === k) correct++; });
    return { answer: k, counts, correct, correctPct: rs.length ? Math.round(correct * 100 / rs.length) : 0 };
  });
  return { responders: rs.length, questions, people: rs.map(r => ({ name: r[4], contactId: String(r[3]), score: r[6], total: r[7] })).sort((a, b) => b.score - a.score) };
}

/* ---------- Drive & Meet ---------- */
function folderByName(name, parent) {
  const it = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : (parent ? parent.createFolder(name) : DriveApp.createFolder(name));
}
function upload(req) {
  const folder = folderByName(String(req.folder || req.studentId || 'General').slice(0, 60), folderByName(FILES_FOLDER));
  const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(req.b64), req.mime || 'application/pdf', req.name || 'document.pdf'));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { url: f.getUrl(), id: f.getId() };
}
/* ---------- meeting recordings (admin only) ----------
   The admin's browser records the call in small compressed pieces (WebM: VP9 video at a low bit rate + Opus audio,
   or audio only) and sends them here every few seconds; they go straight into one Drive file per part using a
   resumable upload, so even a long session never has to be held in one request. A Break ends the part. */
function recStart(req) {
  const title = String(req.title || 'KNPL meeting').replace(/[\\/:*?"<>|]/g, '').slice(0, 60);
  const folder = folderByName(title, folderByName('Recordings', folderByName(FILES_FOLDER)));
  const mime = /^audio\//.test(req.mime) ? 'audio/webm' : 'video/webm';
  const name = `${title} – Part ${Number(req.part) || 1} – ${Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd MMM yyyy, hh.mm a')}.webm`;
  const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink,size', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime },
    payload: JSON.stringify({ name, parents: [folder.getId()], mimeType: mime, description: 'KNPL Meeting Desk recording' })
  });
  const uri = r.getHeaders().Location || r.getHeaders().location;
  if (r.getResponseCode() !== 200 || !uri) throw new Error('Drive did not start the recording upload (' + r.getResponseCode() + ').');
  const upId = Utilities.getUuid().replace(/-/g, '');
  cput('rec_' + upId, { uri, off: 0, name, mid: req.meetingId || '', part: Number(req.part) || 1, kind: mime.split('/')[0], t0: Date.now() }, 21600);
  return { upId, name };
}
function recChunk(req) {
  const st = cget('rec_' + req.upId); if (!st) throw new Error('This recording part has expired – start recording again.');
  const bytes = req.b64 ? Utilities.base64Decode(req.b64) : [];
  if (Number(req.off) !== st.off) { if (Number(req.off) < st.off) return { off: st.off }; throw new Error('Recording pieces out of order.'); }
  const end = st.off + bytes.length, total = req.final ? String(end) : '*';
  const range = bytes.length ? `bytes ${st.off}-${end - 1}/${total}` : `bytes */${total}`;
  const o = { method: 'put', muteHttpExceptions: true, headers: { 'Content-Range': range } };
  if (bytes.length) { o.payload = bytes; o.contentType = st.kind === 'audio' ? 'audio/webm' : 'video/webm'; }
  const r = UrlFetchApp.fetch(st.uri, o), code = r.getResponseCode();
  if (code === 308) { const m = String(r.getHeaders().Range || r.getHeaders().range || '').match(/-(\d+)$/); st.off = m ? Number(m[1]) + 1 : end; cput('rec_' + req.upId, st, 21600); return { off: st.off }; }
  if (code === 200 || code === 201) {
    const f = JSON.parse(r.getContentText()); cache().remove('rec_' + req.upId);
    const mb = Math.round(end / 104857.6) / 10, mins = Math.max(1, Math.round((Date.now() - st.t0) / 60000));
    appendTo('Recordings', [st.mid, st.part, st.name, f.id, f.webViewLink || '', mb, mins, new Date(), st.kind]);
    return { done: true, link: f.webViewLink || ('https://drive.google.com/file/d/' + f.id + '/view'), sizeMB: mb, name: st.name };
  }
  throw new Error('Drive upload failed (' + code + '). ' + r.getContentText().slice(0, 120));
}
function createMeet(req) {
  const [h, m] = String(req.time || '20:00').split(':').map(Number); const end = h * 60 + m + (Number(req.dur) || 60); const p2 = n => ('0' + n).slice(-2);
  const ev = { summary: req.title || 'KNPL Meeting', description: (req.heading ? req.heading + '\n' : '') + 'KNPL meeting – join with the Google Meet link.',
    start: { dateTime: req.date + 'T' + p2(h) + ':' + p2(m) + ':00', timeZone: 'Asia/Kolkata' },
    end: { dateTime: req.date + 'T' + p2(Math.floor(end / 60) % 24) + ':' + p2(end % 60) + ':00', timeZone: 'Asia/Kolkata' },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }] } };
  if (req.guests) { ev.attendees = req.guests.filter(e => /@/.test(e)).map(e => ({ email: e })); ev.guestsCanSeeOtherGuests = false; ev.guestsCanInviteOthers = false; }
  const opt = { conferenceDataVersion: 1, sendUpdates: req.guests && req.guests.length ? 'all' : 'none' };
  let res = null;
  if (req.eventId) { try { const old = Calendar.Events.get('primary', req.eventId); if (old && old.hangoutLink && old.status !== 'cancelled') res = Calendar.Events.patch(ev, 'primary', req.eventId, opt); } catch (e) {} }
  if (!res) { ev.conferenceData = { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } }; res = Calendar.Events.insert(ev, 'primary', opt); }
  let link = res.hangoutLink; for (let i = 0; !link && i < 5; i++) { Utilities.sleep(1500); link = Calendar.Events.get('primary', res.id).hangoutLink; }
  if (!link) throw new Error('Calendar did not return a Meet link. Try again.');
  return { meet: link, eventId: res.id };
}

/* ---------- meeting room (Daily) – the call runs behind the KNPL page ---------- */
const DAILY_API = 'https://api.daily.co/v1/';
function dailyKey() { return PropertiesService.getScriptProperties().getProperty('DAILY_API_KEY'); }
function daily(method, path, body) {
  const k = dailyKey(); if (!k) throw new Error('The meeting room is not set up yet. Admin: Settings → Meeting room → paste the Daily API key.');
  const o = { method, headers: { Authorization: 'Bearer ' + k }, muteHttpExceptions: true };
  if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  const r = UrlFetchApp.fetch(DAILY_API + path, o); const code = r.getResponseCode(); let j = {};
  try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) {}
  if (code >= 300) { const err = new Error('Meeting room: ' + (j.info || j.error || ('error ' + code))); err.code = code; throw err; }
  return j;
}
function dailyKeySet(req) {
  const k = String(req.dailyKey || '').trim(); if (k.length < 20) throw new Error('Please paste the full Daily API key.');
  const p = PropertiesService.getScriptProperties(); const old = p.getProperty('DAILY_API_KEY');
  p.setProperty('DAILY_API_KEY', k);
  try { daily('get', 'rooms?limit=1'); } catch (e) { if (old) p.setProperty('DAILY_API_KEY', old); else p.deleteProperty('DAILY_API_KEY'); throw new Error('Daily did not accept this key. Copy it again from dashboard.daily.co → Developers.'); }
  return { room: true };
}
function roomFor(mid) {
  const p = PropertiesService.getScriptProperties(); const t = p.getProperty('room_' + mid); if (t) return JSON.parse(t);
  return locked(() => {
    const t2 = p.getProperty('room_' + mid); if (t2) return JSON.parse(t2);
    const name = ('knpl-' + String(mid).toLowerCase().replace(/[^a-z0-9]/g, '')).slice(0, 40);
    let o;
    try { o = daily('get', 'rooms/' + name); }
    catch (e) { o = daily('post', 'rooms', { name, privacy: 'private', properties: { start_video_off: true, start_audio_off: true, enable_screenshare: true, enable_chat: true } }); }
    const room = { name: o.name, url: o.url }; p.setProperty('room_' + mid, JSON.stringify(room)); return room;
  });
}
function roomToken(mid, name, uid, owner) {
  const room = roomFor(mid);
  const o = daily('post', 'meeting-tokens', { properties: { room_name: room.name, user_name: String(name || 'KNPL member').slice(0, 60), user_id: String(uid || '').slice(0, 36), is_owner: !!owner, exp: Math.floor(Date.now() / 1000) + 8 * 3600, start_audio_off: true, start_video_off: true } });
  return { url: room.url, token: o.token };
}
/* members get a pass to the room only after the admin lets them in */
function memberRoom(mid, dev) {
  const k = 'rt_' + mid + '_' + dev; const c = cget(k); if (c) return c;
  const r = rows('Checkins').find(x => x[0] === mid && x[6] === dev && x[8] === 'approved'); if (!r) return null;
  let t; try { t = roomToken(mid, r[2], r[1], false); } catch (e) { Utilities.sleep(700 + Math.floor(Math.random() * 800)); t = roomToken(mid, r[2], r[1], false); }
  cput(k, t, 6 * 3600); return t;
}
function roomAdmin(req) {
  const st = getLive(req.meetingId); if (st && st.ended) patchLive(req.meetingId, { ended: 0 });
  return roomToken(req.meetingId, (req.name || 'Admin') + ' (Admin)', req.contactId || 'admin', true);
}
/* subtitles: the speaker's device sends each finished sentence once; we return it in English and Malayalam */
function cc(req) {
  const p = PropertiesService.getScriptProperties();
  const ok = (req.key && req.key === p.getProperty('SECRET_KEY')) || (req.code && codeFind(req.code)) || (req.ptok && ptFind(req.ptok))
    || String(cache().get('st_' + req.meetingId + '_' + req.deviceId) || '').replace(/"/g, '') === 'approved';
  if (!ok) throw new Error('Subtitles are only for people in the meeting.');
  const text = String(req.text || '').trim().slice(0, 400); if (!text) return { en: '', ml: '' };
  const rk = 'ccn_' + (req.deviceId || req.ptok || 'x'); const n = Number(cache().get(rk) || 0); if (n > 40) throw new Error('Too many subtitles – slow down.'); cache().put(rk, String(n + 1), 60);
  const hk = 'cct_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, text)); let hit = cget(hk);
  const keep = r => { try { appendTo('Transcript', [req.meetingId, new Date(), String(req.name || '').replace(/\s*\((Admin|Presenter)\)$/, '').slice(0, 80), String(req.from || ''), text, r.en || '']); } catch (e) {} return r; };
  if (hit) return keep(hit);
  const o = gemini([{ text: 'Live meeting subtitles for KNPL (Kerala Namboodiris Premier League, a cricket league). Translate this spoken sentence. Keep names, numbers and cricket terms. Fix obvious speech-recognition slips only. Return JSON {"en":"English","ml":"Malayalam (Malayalam script)"} and nothing else.\nSentence: ' + text }], true);
  const res = { en: String(o.en || '').slice(0, 500), ml: String(o.ml || '').slice(0, 700) }; cput(hk, res, 21600); return keep(res);
}
/* questions typed by members during the meeting – the presenter answers them one by one at the end */
function askQ(req) {
  const st = String(cache().get('st_' + req.meetingId + '_' + req.deviceId) || '').replace(/"/g, '');
  if (st !== 'approved') throw new Error('Please join the meeting first.');
  const text = String(req.text || '').trim().slice(0, 500); if (text.length < 3) throw new Error('Please type your question.');
  const rk = 'qn_' + req.meetingId + '_' + req.deviceId; const n = Number(cache().get(rk) || 0); if (n >= 8) throw new Error('Please wait a minute before sending more questions.'); cache().put(rk, String(n + 1), 60);
  let who = cget('who_' + req.meetingId + '_' + req.deviceId);
  if (!who) { const r = rows('Checkins').find(x => x[0] === req.meetingId && x[6] === req.deviceId) || []; if (!r[1] && req.who) { const r2 = rows('Checkins').find(x => x[0] === req.meetingId && String(x[1]) === String(req.who) && x[8] === 'approved'); if (r2) r.push.apply(r, r2); }
    who = { id: String(r[1] || ''), name: r[2] || 'Member', team: r[4] || '' }; cput('who_' + req.meetingId + '_' + req.deviceId, who); }
  const id = 'q' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  appendTo('Questions', [req.meetingId, id, new Date(), who.id, who.name, who.team, text, 'new', '']);
  cache().remove('qs_' + req.meetingId);
  return { id };
}
function listQuestions(mid) {
  const c = cget('qs_' + mid); if (c) return c;
  const list = rows('Questions').filter(r => r[0] === mid).map(r => ({ id: r[1], at: r[2] instanceof Date ? r[2].getTime() : r[2], contactId: String(r[3]), name: r[4], team: r[5], text: r[6], status: r[7] || 'new', answer: r[8] || '' }));
  cput('qs_' + mid, list, 20); return list;
}
function qUpdate(req) {
  const data = rows('Questions'); const i = data.findIndex(r => r[0] === req.meetingId && r[1] === req.id); if (i < 0) throw new Error('Question not found.');
  sheet('Questions').getRange(i + 2, 8, 1, 2).setValues([[String(req.status || 'answered'), String(req.answer || '').slice(0, 2000)]]);
  cache().remove('qs_' + req.meetingId); return { list: listQuestions(req.meetingId) };
}
/* meeting summary in simple language: what was discussed (from the subtitles), answers given, decisions, and points to refine in the rules */
function summary(req) {
  headed('Transcript');
  const tz = (Session.getScriptTimeZone && Session.getScriptTimeZone()) || 'Asia/Kolkata';
  const lines = rows('Transcript').filter(r => r[0] === req.meetingId).map(r => `[${r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'HH:mm') : ''}] ${r[2]}: ${r[5] || r[4]}`);
  const qs = listQuestions(req.meetingId).map(q => `- Q from ${q.name}${q.team ? ' (' + q.team + ')' : ''}: ${q.text}\n  → ${q.status === 'revert' ? 'Committee will discuss and revert' : q.status === 'answered' ? 'Answered: ' + (q.answer || '(answered in the meeting)') : 'Not yet answered'}`).join('\n');
  let talk = lines.join('\n'); if (talk.length > 90000) talk = talk.slice(0, 30000) + '\n…\n' + talk.slice(-58000);
  const prompt = [
    'You write the official MEETING SUMMARY for KNPL (Kerala Namboodiris Premier League), for everyone\'s reference and records, and to help the committee refine the rules and norms.',
    'Use SIMPLE, plain English (short sentences, no jargon). Use only the facts below – never invent names, numbers or decisions.',
    secretRule(req),
    'Return Markdown with exactly these sections:',
    '# Meeting Summary – <meeting title>',
    '## Meeting details  (date, time, meeting for, presenter, admin, topic/agenda, attendance count, teams represented – as bullets)',
    '## Attendance  (present names with role/team; then invited but absent, if given)',
    '## What was discussed  (one ### sub-heading per agenda topic, 2–6 simple bullets each, from the discussion transcript and notes)',
    '## Questions raised and answers given  (each as "- **Q** (name): … — **A:** …" in simple words; include members\' typed questions and rules-assistant answers)',
    '## Decisions taken',
    '## Polls and quiz  (results in one line each; mention points people found hard)',
    '## Points to refine in the rules and norms  (where the discussion showed confusion, gaps, disagreement or suggestions – each with a short suggested fix; say "None noted" if none)',
    '## Action items  (task – person – by when, if known)',
    'End with "With Regards," and "Team KNPL".',
    '', 'MEETING FACTS (from the Meeting Desk):', String(req.facts || '').slice(0, 40000),
    '', 'QUESTIONS TYPED BY MEMBERS (with who asked and the answer / status) – list every one of them under "Questions raised and answers given", naming who asked; mark "Will discuss and revert" where so:', qs || '(none)',
    '', 'DISCUSSION TRANSCRIPT (from live subtitles; may contain speech-recognition slips – use the meaning, not the exact words):', talk || '(no subtitles were recorded – use the facts only)'
  ].join('\n');
  return { text: gemini([{ text: prompt }], false), lines: lines.length };
}
/* End call for everyone: the room closes for all; members see "The meeting has ended". */
function roomEject(req) {
  patchLive(req.meetingId, { ended: Date.now() });
  return {};
}

/* ---------- knowledge base (Drive folder "KNPL Rules & Data") ---------- */
const G_DOC = 'application/vnd.google-apps.document', G_SHEET = 'application/vnd.google-apps.spreadsheet';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function kbFiles() {
  const outList = [];
  (function walk(folder, path) {
    const files = folder.getFiles(); while (files.hasNext()) outList.push({ f: files.next(), path });
    const subs = folder.getFolders(); while (subs.hasNext()) { const s = subs.next(); walk(s, path + s.getName() + ' / '); }
  })(folderByName(KB_FOLDER), '');
  return outList;
}
function kindOf(mime, name) {
  if (mime === G_DOC) return 'Google Doc'; if (mime === G_SHEET) return 'Google Sheet'; if (mime === 'application/pdf') return 'PDF';
  if (mime === DOCX || /\.docx$/i.test(name)) return 'Word'; if (mime === XLSX || /\.xlsx$/i.test(name)) return 'Excel';
  if (/^text\//.test(mime) || /\.(md|txt|csv)$/i.test(name)) return 'Text'; return 'Other';
}
/* Word/Excel → readable Google copy (made once, kept in a hidden sub-folder) */
function googleCopy(file, targetMime) {
  const props = PropertiesService.getScriptProperties(), key = 'conv_' + file.getId(), stamp = file.getLastUpdated().getTime();
  const saved = props.getProperty(key);
  if (saved) { const [id, t] = saved.split('|'); if (+t === stamp) { try { DriveApp.getFileById(id); return id; } catch (e) {} } }
  const hidden = folderByName('_converted (auto)', folderByName(FILES_FOLDER));
  const copy = Drive.Files.copy({ name: file.getName() + ' (auto copy)', mimeType: targetMime, parents: [hidden.getId()] }, file.getId());
  props.setProperty(key, copy.id + '|' + stamp);
  return copy.id;
}
function sheetText(id) {
  return SpreadsheetApp.openById(id).getSheets().map(sh => {
    const v = sh.getDataRange().getDisplayValues().slice(0, 600).map(r => r.join(' | ')).filter(r => r.replace(/[\s|]/g, '')).join('\n');
    return '[Sheet: ' + sh.getName() + ']\n' + v;
  }).join('\n\n');
}
function fileText(f) {
  const mime = f.getMimeType(), name = f.getName(), k = kindOf(mime, name);
  if (k === 'Google Doc') return DocumentApp.openById(f.getId()).getBody().getText();
  if (k === 'Google Sheet') return sheetText(f.getId());
  if (k === 'Word') return DocumentApp.openById(googleCopy(f, G_DOC)).getBody().getText();
  if (k === 'Excel') return sheetText(googleCopy(f, G_SHEET));
  if (k === 'Text') return f.getBlob().getDataAsString();
  return null;
}
function kbList() {
  const folder = folderByName(KB_FOLDER);
  return { folderUrl: folder.getUrl(), files: kbFiles().map(({ f, path }) => {
    const k = kindOf(f.getMimeType(), f.getName());
    return { id: f.getId(), name: path + f.getName(), url: f.getUrl(), kind: k, updated: Utilities.formatDate(f.getLastUpdated(), 'Asia/Kolkata', 'd MMM yyyy, h:mm a'), ok: k !== 'Other', note: k === 'Other' ? 'type not supported – save as PDF, Doc or Sheet' : '' };
  }) };
}
/* Build the source pack; text is cached for 30 min per folder state */
function kbPack() {
  const list = kbFiles(), sig = list.map(x => x.f.getId() + x.f.getLastUpdated().getTime()).join(',');
  const cache = CacheService.getScriptCache(), ck = 'kb_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, sig));
  let texts = null; const n = Number(cache.get(ck + '_n') || 0);
  if (n) { const parts = []; for (let i = 0; i < n; i++) parts.push(cache.get(ck + '_' + i)); if (parts.every(x => x != null)) texts = JSON.parse(parts.join('')); }
  if (!texts) {
    texts = []; let total = 0;
    list.forEach(({ f, path }) => {
      if (f.getMimeType() === 'application/pdf') return;
      let t = null; try { t = fileText(f); } catch (e) { t = null; }
      if (t && total < 600000) { t = t.slice(0, 200000); total += t.length; texts.push({ name: path + f.getName(), text: t }); }
    });
    const s = JSON.stringify(texts), parts = []; for (let i = 0; i < s.length; i += 90000) parts.push(s.slice(i, i + 90000));
    if (parts.length < 60) { const m = {}; parts.forEach((p, i) => m[ck + '_' + i] = p); m[ck + '_n'] = String(parts.length); cache.putAll(m, 1800); }
  }
  const pdfs = list.filter(x => x.f.getMimeType() === 'application/pdf').slice(0, 8).map(x => ({ name: x.path + x.f.getName(), part: pdfPart(x.f) })).filter(x => x.part);
  return { texts, pdfs };
}

/* upload / replace / remove rule files from the Desk (old versions are kept, outside the AI folder) */
function retire(id) {
  const f = DriveApp.getFileById(id); const old = folderByName(OLD_FOLDER, folderByName(FILES_FOLDER));
  f.setName(f.getName().replace(/(\.[a-z0-9]+)?$/i, ' (old ' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'd MMM yyyy') + ')$1'));
  f.moveTo(old);
}
function kbUpload(req) {
  if (!req.b64 || !req.name) throw new Error('No file.');
  let target = folderByName(KB_FOLDER);
  if (req.replaceId) { try { const oldF = DriveApp.getFileById(req.replaceId); const ps = oldF.getParents(); if (ps.hasNext()) target = ps.next(); retire(req.replaceId); } catch (e) {} }
  const f = target.createFile(Utilities.newBlob(Utilities.base64Decode(req.b64), req.mime || 'application/pdf', String(req.name).slice(0, 150)));
  return { id: f.getId(), url: f.getUrl() };
}
function kbRemove(req) { retire(req.id); return {}; }
/* live decisions log: a Google Doc inside the AI folder that the Desk appends to */
const LOG_DOC = 'KNPL-7 Decisions Log (live)';
function logAdd(req) {
  const d = String(req.decision || '').trim(); if (d.length < 5) throw new Error('Write the decision.');
  const folder = folderByName(KB_FOLDER); const it = folder.getFilesByName(LOG_DOC);
  let doc;
  if (it.hasNext()) doc = DocumentApp.openById(it.next().getId());
  else { doc = DocumentApp.create(LOG_DOC); DriveApp.getFileById(doc.getId()).moveTo(folder); doc.getBody().appendParagraph(LOG_DOC).setHeading(DocumentApp.ParagraphHeading.HEADING1); doc.getBody().appendParagraph('Newest decisions are added at the end. A later entry replaces an earlier one on the same point.'); }
  const date = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'd MMM yyyy');
  const line = '[' + date + '] ' + (req.topic ? String(req.topic).trim() + ' – ' : '') + d + (req.why ? ' → WHY: ' + String(req.why).trim() : '') + (req.by ? ' (' + String(req.by).trim() + ')' : '');
  doc.getBody().appendListItem(line.slice(0, 2000)); doc.saveAndClose();
  return { url: doc.getUrl() };
}

/* ---------- AI ---------- */
function aiKey() { return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY'); }
function aiModel() { return PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || DEFAULT_MODEL; }
/* Calls Gemini; if the model is busy ("high demand"), waits and retries, then falls back to other models */
const FALLBACK_MODELS = ['gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'];
/* tolerant JSON reader for AI answers: strips fences, repairs trailing commas, raw line breaks inside strings and a cut-off tail */
function parseLooseJson(txt) {
  let t = String(txt || '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '').trim();
  const a = t.indexOf('{'); if (a < 0) return null; t = t.slice(a);
  const tries = [t, t.slice(0, t.lastIndexOf('}') + 1)];
  for (let i = 0; i < tries.length; i++) {
    let c = tries[i]; if (!c) continue;
    try { return JSON.parse(c); } catch (e) {}
    c = c.replace(/,\s*([}\]])/g, '$1');
    let out = '', inStr = false, esc = false;
    for (let k = 0; k < c.length; k++) { const ch = c[k];
      if (inStr) { if (esc) { esc = false; out += ch; } else if (ch === '\\') { esc = true; out += ch; } else if (ch === '"') { inStr = false; out += ch; } else if (ch === '\n' || ch === '\r') out += ' '; else out += ch; }
      else { if (ch === '"') inStr = true; out += ch; } }
    try { return JSON.parse(out); } catch (e) {}
    // cut-off answer: close an open string, then close brackets
    let fix = out; if (inStr) fix += '"';
    fix = fix.replace(/,\s*$/, '');
    const st = []; inStr = false; esc = false;
    for (let k = 0; k < fix.length; k++) { const ch = fix[k];
      if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; }
      else if (ch === '"') inStr = true; else if (ch === '{' || ch === '[') st.push(ch === '{' ? '}' : ']'); else if (ch === '}' || ch === ']') st.pop(); }
    fix = fix.replace(/,\s*"[^"]*"\s*:\s*$/, '').replace(/,\s*$/, '') + st.reverse().join('');
    try { return JSON.parse(fix); } catch (e) {}
  }
  return null;
}
function gemini(parts, asJson) {
  const key = aiKey(); if (!key) throw new Error('AI key missing: add GEMINI_API_KEY in Apps Script → Project Settings → Script properties.');
  const body = { contents: [{ role: 'user', parts }] }; if (asJson) body.generationConfig = { responseMimeType: 'application/json', maxOutputTokens: 16384, temperature: 0.4 };
  const models = [aiModel()].concat(FALLBACK_MODELS.filter(m => m !== aiModel()));
  let lastErr = '';
  for (let mi = 0; mi < models.length; mi++) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[mi] + ':generateContent', { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: JSON.stringify(body), muteHttpExceptions: true });
      const code = r.getResponseCode(); let j = {}; try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) {}
      if (code === 200) {
        const c = (j.candidates || [])[0]; const txt = c && c.content && (c.content.parts || []).map(p => p.text || '').join('');
        if (!txt) { lastErr = 'AI returned no text.'; break; }
        if (!asJson) return txt.replace(/^```(markdown)?\s*|```\s*$/g, '').trim();
        const parsed = parseLooseJson(txt);
        if (parsed) return parsed;
        lastErr = 'AI sent a malformed answer.'; if (attempt === 0) continue; break;   // retry once, then next model
      }
      lastErr = (j.error && j.error.message) || ('HTTP ' + code);
      const busy = code === 429 || code >= 500 || /demand|overload|unavailable|try again/i.test(lastErr);
      if (code === 400 && !/model/i.test(lastErr)) throw new Error('AI error: ' + lastErr);
      if (!busy) break;                       // model not found / not allowed → try the next model
      if (attempt === 0) Utilities.sleep(2500);
    }
  }
  throw new Error('AI is busy right now (' + lastErr + '). Please try again in a minute.');
}
function pdfPart(f) {
  const cache = CacheService.getScriptCache(), ck = 'gf_' + f.getId() + '_' + f.getLastUpdated().getTime(); let uri = cache.get(ck);
  if (!uri) {
    try {
      const bytes = f.getBlob().getBytes(), key = aiKey();
      const start = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/upload/v1beta/files', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-goog-api-key': key, 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start', 'X-Goog-Upload-Header-Content-Length': String(bytes.length), 'X-Goog-Upload-Header-Content-Type': 'application/pdf' },
        payload: JSON.stringify({ file: { display_name: f.getName().slice(0, 100) } }) });
      const h = start.getAllHeaders(); const up = h['x-goog-upload-url'] || h['X-Goog-Upload-URL']; if (!up) return null;
      const fin = JSON.parse(UrlFetchApp.fetch(up, { method: 'post', muteHttpExceptions: true, contentType: 'application/pdf', headers: { 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' }, payload: bytes }).getContentText() || '{}');
      if (!fin.file || !fin.file.uri) return null; uri = fin.file.uri;
      for (let i = 0; i < 10 && fin.file.state === 'PROCESSING'; i++) { Utilities.sleep(2000); fin.file.state = JSON.parse(UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/' + fin.file.name, { headers: { 'x-goog-api-key': key }, muteHttpExceptions: true }).getContentText()).state; }
      cache.put(ck, uri, 40 * 3600);
    } catch (e) { return null; }
  }
  return { file_data: { mime_type: 'application/pdf', file_uri: uri } };
}

function sourceParts() {
  const pack = kbPack();
  if (!pack.texts.length && !pack.pdfs.length) throw new Error('The "' + KB_FOLDER + '" Drive folder is empty. Add the KNPL rule books and data first (Rules & data tab).');
  const parts = [];
  pack.pdfs.forEach(p => { parts.push({ text: '=== SOURCE FILE: ' + p.name + ' (PDF attached next) ===' }); parts.push(p.part); });
  pack.texts.forEach(t => parts.push({ text: '=== SOURCE FILE: ' + t.name + ' ===\n' + t.text }));
  return parts;
}
function secretRule(req) {
  const s = String(req.secret || '').trim();
  return '- Do not reveal anything a source marks as confidential, and never reveal, hint at or confirm any of the following, even if asked directly or if it appears in a source (say it is not shared publicly):\n' + (s || '(nothing extra)');
}

function ask(req) {
  const q = String(req.q || '').slice(0, 1500); if (!q) throw new Error('Type a question.');
  const parts = sourceParts();
  parts.push({ text: [
    'You are the KNPL (Kerala Namboodiris Premier League) rules assistant, helping the presenter answer a question raised during a live KNPL meeting.',
    'QUESTION: "' + q + '"',
    'RULES FOR YOUR ANSWER:',
    '- Use ONLY the SOURCE FILES above. Do not use outside knowledge or assumptions. Never invent numbers, dates, names or rules.',
    '- If sources conflict, prefer the most recent revision / decision and say that an older version differs.',
    '- If the answer is not in the sources, set notFound true and say clearly that it is not covered in the KNPL rules/data, and suggest it be noted for the Core Committee.',
    secretRule(req),
    '- Be SHORT and CONCLUSIVE: "answer" is the direct answer in at most 2 short sentences (lead with the number/yes/no/rule), in simple English the presenter can read out.',
    '- "why": ONE short sentence giving the reason behind the rule, taken from the sources (e.g. the Decisions & Reasoning Log or the rule book\'s "why"); empty if no reason is given in the sources.',
    '- "answerMl": the answer in simple Malayalam (keep KNPL terms in English).',
    'Return JSON only: {"answer": string, "why": string, "answerMl": string, "notFound": boolean, "confidence": "high"|"medium"|"low", "sources": [{"file": exact source file name, "quote": a short exact phrase (max 20 words) from that file supporting the answer}]}'
  ].join('\n') });
  const o = gemini(parts, true);
  return { answer: o.answer || '', why: o.why || '', answerMl: o.answerMl || '', notFound: !!o.notFound, confidence: o.confidence || (o.notFound ? 'low' : 'medium'), sources: (o.sources || []).slice(0, 4) };
}

function mom(req) {
  const prompt = 'Rewrite these KNPL meeting minutes into clear, formal, well-organised Minutes of Meeting. Keep every fact, name, number, decision, poll result and action item exactly as given; do not add anything new. ' +
    'Keep the same Markdown structure (# title, ## sections, ### agenda items, "- " bullets, **Decisions:** labels, the action-item | table |). Polish the wording of discussion points into short professional sentences. End with "With Regards," and "Team KNPL".\n\nDRAFT:\n' + String(req.draft || '').slice(0, 60000);
  return { text: gemini([{ text: prompt }], false) };
}

/* quiz from what was presented */
function quizGen(req) {
  const n = Math.max(3, Math.min(10, Number(req.n) || 5));
  const parts = sourceParts();
  parts.push({ text: [
    'You are preparing a short quiz for KNPL (Kerala Namboodiris Premier League) members right after a meeting, to check that they understood what was presented.',
    'WHAT WAS PRESENTED (topics, notes and decisions from the meeting):', String(req.topic || '').slice(0, 20000),
    'RULES:',
    '- Make exactly ' + n + ' multiple-choice questions about the topics above. Each must test an important, practical point (a rule, limit, date, procedure) that members must remember.',
    '- Every fact, number and correct answer MUST come from the SOURCE FILES or the meeting notes above. Prefer the latest revision. Never invent.',
    secretRule(req),
    '- 4 options each, one clearly correct, wrong options plausible but clearly wrong per the rules. Keep each question under 25 words and each option under 10 words.',
    '- Give each question and its options in simple English and in simple Malayalam (keep KNPL terms like Skill Rating, Rising Star, RSM in English inside the Malayalam).',
    '- "explain": 1–2 sentences explaining the correct answer, with the rule number if there is one; "explainMl": the same in Malayalam.',
    'Return JSON only: {"title": short quiz title, "questions": [{"q": string, "qm": Malayalam question, "options": [4 strings], "optionsMl": [4 Malayalam strings], "answer": index 0-3, "explain": string, "explainMl": string, "source": source file name}]}'
  ].join('\n') });
  const o = gemini(parts, true);
  const qs = (o.questions || []).filter(x => x && x.q && (x.options || []).length >= 2 && x.answer >= 0 && x.answer < x.options.length).slice(0, n);
  if (!qs.length) throw new Error('The AI could not make questions from these notes. Add notes for the topics and try again.');
  return { title: o.title || 'Quick quiz', questions: qs };
}

/* explain a point the members got wrong */
function explain(req) {
  const parts = sourceParts();
  parts.push({ text: [
    'During a KNPL meeting quiz, many members got this question wrong. Write a short, friendly explanation the presenter can show on screen and read out.',
    'QUESTION: ' + req.q, 'OPTIONS: ' + (req.options || []).map((o, i) => (i + 1) + ') ' + o).join('  '),
    'CORRECT ANSWER: ' + req.correct, 'MOST CHOSEN WRONG ANSWER: ' + (req.wrong || '–'),
    'RULES: use ONLY the SOURCE FILES (latest revision). Explain why the correct answer is right and why the common wrong answer is not, with the rule number if there is one. 2–4 short sentences. Never invent.',
    secretRule(req),
    'Return JSON only: {"en": English explanation, "ml": the same in simple Malayalam, "source": source file name}'
  ].join('\n') });
  const o = gemini(parts, true);
  return { en: o.en || '', ml: o.ml || '', source: o.source || '' };
}

/* Malayalam guide for members (present and absent) */
function guide(req) {
  const parts = sourceParts();
  parts.push({ text: [
    'Write a clear, warm guide in MALAYALAM for KNPL (Kerala Namboodiris Premier League) members, summarising what was presented in this meeting, so that members who attended can revise and members who were absent can catch up.',
    'MEETING:', String(req.meeting || '').slice(0, 25000),
    'QUIZ RESULTS (points members found difficult are marked with a low % correct):', String(req.quiz || '–').slice(0, 8000),
    'RULES:',
    '- Write in simple, natural Malayalam. Keep KNPL terms (Skill Rating, Rising Star, Dominator, RSM, Team Desk, auction etc.), numbers, dates and rule numbers in English/numerals.',
    '- Use ONLY the meeting notes and the SOURCE FILES (latest revision). Never invent facts, numbers or dates.',
    secretRule(req),
    '- Give extra, very clear explanation for the points with low quiz scores.',
    '- Markdown only: "## " section headings, "- " bullet points, **bold** for key numbers/dates. No tables. No title line (the PDF adds one). Do not list attendance (added separately).',
    '- Sections: ചുരുക്കം (summary, 3–5 bullets) · one section per topic presented with the key rules and points · ശ്രദ്ധിക്കേണ്ട കാര്യങ്ങൾ (points to remember, especially those members found difficult) · പ്രധാന തീയതികൾ (key dates, if any) · സംശയങ്ങൾക്ക് (whom to contact, only if a contact is in the sources).',
    '- Length: about 1–2 pages.'
  ].join('\n') });
  return { text: gemini(parts, false) };
}
