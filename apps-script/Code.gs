/**
 * KNPL Meeting Desk – Google Apps Script backend (runs as the KNPL Gmail).
 * Data: this Google Sheet. Files: Drive. Meet links: Google Calendar.
 * Rules assistant: reads every file in the Drive folder "KNPL Rules & Data"
 * and answers ONLY from those files (Gemini).
 * Setup: see SETUP.md. Run setup() once, then Deploy → Web app.
 */
const KB_FOLDER = 'KNPL Rules & Data';
const FILES_FOLDER = 'KNPL Meeting Desk Files';
const DEFAULT_MODEL = 'gemini-3.6-flash';

function setup() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SECRET_KEY')) p.setProperty('SECRET_KEY', Utilities.getUuid().replace(/-/g, '').slice(0, 24));
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  p.setProperty('SHEET_ID', ss.getId());
  [['_data'], ['Checkins', ['meetingId', 'name', 'role', 'team', 'deviceId', 'time']], ['Votes', ['meetingId', 'pollId', 'option', 'name', 'deviceId', 'time']]].forEach(([n, head]) => {
    let sh = ss.getSheetByName(n); if (!sh) sh = ss.insertSheet(n);
    if (head && sh.getLastRow() === 0) { sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold'); }
  });
  const def = ss.getSheetByName('Sheet1'); if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);
  folderByName(KB_FOLDER); folderByName(FILES_FOLDER);
  CalendarApp.getDefaultCalendar();
  Logger.log('================================================');
  Logger.log('SECRET KEY (paste into KNPL Meeting Desk → Settings):  ' + p.getProperty('SECRET_KEY'));
  Logger.log('AI key set: ' + (p.getProperty('GEMINI_API_KEY') ? 'yes' : 'NO – add GEMINI_API_KEY in Project Settings → Script properties'));
  Logger.log('Drive folders ready: "' + KB_FOLDER + '" (put rule books & data here) and "' + FILES_FOLDER + '"');
  Logger.log('================================================');
}

function doGet() { return ContentService.createTextOutput('KNPL Meeting Desk backend is running.'); }

function doPost(e) {
  let req = {};
  try {
    req = JSON.parse(e.postData.contents || '{}');
    const presenterOnly = ['ping', 'load', 'save', 'live', 'checkins', 'results', 'createMeet', 'upload', 'kb', 'ask', 'mom'];
    if (presenterOnly.indexOf(req.action) >= 0) {
      const key = PropertiesService.getScriptProperties().getProperty('SECRET_KEY');
      if (!key || req.key !== key) return out({ ok: false, error: 'Wrong secret key. Check Settings.' });
    }
    const fn = {
      ping: () => ({ account: Session.getEffectiveUser().getEmail(), ai: !!aiKey() }),
      load: () => ({ data: loadData() }),
      save: () => { saveData(req.data); return {}; },
      live: () => { setLive(req); return {}; },
      checkins: () => ({ list: listCheckins(req.meetingId) }),
      results: () => results(req.pollId),
      createMeet: () => createMeet(req),
      upload: () => upload(req),
      kb: () => kbList(),
      ask: () => ask(req),
      mom: () => mom(req),
      mstate: () => mstate(req),
      checkin: () => checkin(req),
      vote: () => vote(req)
    }[req.action];
    if (!fn) return out({ ok: false, error: 'Unknown action' });
    const res = fn(); res.ok = true; return out(res);
  } catch (err) {
    console.error(err);
    return out({ ok: false, error: String(err && err.message || err) });
  }
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- storage ---------- */
function ss() { const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID'); return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet(); }
function sheet(name) { const s = ss(); return s.getSheetByName(name) || s.insertSheet(name); }
function loadData() {
  const sh = sheet('_data'); const n = sh.getLastRow(); if (!n) return null;
  const txt = sh.getRange(1, 1, n, 1).getValues().map(r => r[0]).join(''); return txt ? JSON.parse(txt) : null;
}
function saveData(data) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const txt = JSON.stringify(data || {}); const chunks = [];
    for (let i = 0; i < txt.length; i += 45000) chunks.push([txt.slice(i, i + 45000)]);
    const sh = sheet('_data'); sh.clearContents(); if (chunks.length) sh.getRange(1, 1, chunks.length, 1).setValues(chunks);
  } finally { lock.releaseLock(); }
}

/* ---------- live meeting state (read by members' phones) ---------- */
function setLive(req) {
  const st = { title: req.title, type: req.type, date: req.date, time: req.time, meet: req.meet, agenda: req.agenda || [], current: req.current || 0, poll: req.poll || null, at: Date.now() };
  const txt = JSON.stringify(st);
  CacheService.getScriptCache().put('live_' + req.meetingId, txt, 21600);
  PropertiesService.getScriptProperties().setProperty('live_' + req.meetingId, txt.slice(0, 8500));
}
function getLive(id) {
  const t = CacheService.getScriptCache().get('live_' + id) || PropertiesService.getScriptProperties().getProperty('live_' + id);
  return t ? JSON.parse(t) : null;
}
function mstate(req) {
  const st = getLive(req.meetingId); if (!st) return { state: null };
  let res = null; if (st.poll && st.poll.showResults) res = results(st.poll.id);
  return { state: st, results: res };
}
function checkin(req) {
  const name = String(req.name || '').trim().slice(0, 80); if (name.length < 2) throw new Error('Please enter your name.');
  if (!getLive(req.meetingId) && !meetingExists(req.meetingId)) throw new Error('Meeting not found. Please use the link from the KNPL group.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet('Checkins'); const n = sh.getLastRow();
    if (n > 1) { const rows = sh.getRange(2, 1, n - 1, 6).getValues(); for (let i = 0; i < rows.length; i++) if (rows[i][0] === req.meetingId && rows[i][4] === req.deviceId) { sh.getRange(i + 2, 2, 1, 3).setValues([[name, req.role || '', req.team || '']]); return {}; } }
    sh.appendRow([req.meetingId, name, String(req.role || '').slice(0, 40), String(req.team || '').slice(0, 60), String(req.deviceId || '').slice(0, 60), new Date()]);
    CacheService.getScriptCache().remove('ck_' + req.meetingId);
  } finally { lock.releaseLock(); }
  return {};
}
function meetingExists(id) { const d = loadData() || {}; return (d.meetings || []).some(m => m.id === id); }
function listCheckins(id) {
  const sh = sheet('Checkins'); const n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 6).getValues().filter(r => r[0] === id).map(r => ({ name: r[1], role: r[2], team: r[3], at: r[5] instanceof Date ? r[5].getTime() : r[5] }));
}
function vote(req) {
  const st = getLive(req.meetingId);
  if (!st || !st.poll || st.poll.id !== req.pollId || st.poll.state !== 'open') throw new Error('This poll is closed.');
  if (st.poll.options.indexOf(req.option) < 0) throw new Error('Invalid option.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet('Votes'); const n = sh.getLastRow();
    if (n > 1 && sh.getRange(2, 1, n - 1, 6).getValues().some(r => r[1] === req.pollId && r[4] === req.deviceId)) throw new Error('You have already voted in this poll.');
    sh.appendRow([req.meetingId, req.pollId, req.option, String(req.name || '').slice(0, 80), String(req.deviceId || '').slice(0, 60), new Date()]);
  } finally { lock.releaseLock(); }
  return {};
}
function results(pollId) {
  const sh = sheet('Votes'); const n = sh.getLastRow(); const counts = {}; let total = 0;
  if (n > 1) sh.getRange(2, 1, n - 1, 3).getValues().forEach(r => { if (r[1] === pollId) { counts[r[2]] = (counts[r[2]] || 0) + 1; total++; } });
  return { counts, total };
}

/* ---------- Drive & Meet ---------- */
function folderByName(name, parent) {
  const it = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : (parent ? parent.createFolder(name) : DriveApp.createFolder(name));
}
function upload(req) {
  const folder = folderByName(String(req.studentId || 'General'), folderByName(FILES_FOLDER));
  const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(req.b64), req.mime || 'application/pdf', req.name || 'document.pdf'));
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { url: f.getUrl(), id: f.getId() };
}
function createMeet(req) {
  const [h, m] = String(req.time || '20:00').split(':').map(Number); const end = h * 60 + m + (Number(req.dur) || 60); const p2 = n => ('0' + n).slice(-2);
  const ev = { summary: req.title || 'KNPL Meeting', description: 'KNPL meeting – join with the Google Meet link.',
    start: { dateTime: req.date + 'T' + p2(h) + ':' + p2(m) + ':00', timeZone: 'Asia/Kolkata' },
    end: { dateTime: req.date + 'T' + p2(Math.floor(end / 60) % 24) + ':' + p2(end % 60) + ':00', timeZone: 'Asia/Kolkata' },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }] } };
  let res = null;
  if (req.eventId) { try { const old = Calendar.Events.get('primary', req.eventId); if (old && old.hangoutLink && old.status !== 'cancelled') res = Calendar.Events.patch(ev, 'primary', req.eventId, { conferenceDataVersion: 1 }); } catch (e) {} }
  if (!res) { ev.conferenceData = { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } }; res = Calendar.Events.insert(ev, 'primary', { conferenceDataVersion: 1 }); }
  let link = res.hangoutLink; for (let i = 0; !link && i < 5; i++) { Utilities.sleep(1500); link = Calendar.Events.get('primary', res.id).hangoutLink; }
  if (!link) throw new Error('Calendar did not return a Meet link. Try again.');
  return { meet: link, eventId: res.id };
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
    return { name: path + f.getName(), url: f.getUrl(), kind: k, updated: Utilities.formatDate(f.getLastUpdated(), 'Asia/Kolkata', 'd MMM yyyy, h:mm a'), ok: k !== 'Other', note: k === 'Other' ? 'type not supported – save as PDF, Doc or Sheet' : '' };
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

/* ---------- AI ---------- */
function aiKey() { return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY'); }
function aiModel() { return PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || DEFAULT_MODEL; }
function gemini(parts, asJson) {
  const key = aiKey(); if (!key) throw new Error('AI key missing: add GEMINI_API_KEY in Apps Script → Project Settings → Script properties.');
  const body = { contents: [{ role: 'user', parts }] }; if (asJson) body.generationConfig = { responseMimeType: 'application/json' };
  const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + aiModel() + ':generateContent', { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: JSON.stringify(body), muteHttpExceptions: true });
  const j = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() !== 200) throw new Error('AI error: ' + ((j.error && j.error.message) || r.getResponseCode()));
  const c = (j.candidates || [])[0]; const txt = c && c.content && (c.content.parts || []).map(p => p.text || '').join('');
  if (!txt) throw new Error('AI returned no text. Try again.');
  return asJson ? JSON.parse(txt.replace(/^```json\s*|```\s*$/g, '')) : txt.replace(/^```(markdown)?\s*|```\s*$/g, '').trim();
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

function ask(req) {
  const q = String(req.q || '').slice(0, 1500); if (!q) throw new Error('Type a question.');
  const pack = kbPack();
  if (!pack.texts.length && !pack.pdfs.length) throw new Error('The "' + KB_FOLDER + '" Drive folder is empty. Add the KNPL rule books and data first.');
  const parts = [];
  pack.pdfs.forEach(p => { parts.push({ text: '=== SOURCE FILE: ' + p.name + ' (PDF attached next) ===' }); parts.push(p.part); });
  pack.texts.forEach(t => parts.push({ text: '=== SOURCE FILE: ' + t.name + ' ===\n' + t.text }));
  parts.push({ text: [
    'You are the KNPL (Kerala Namboodiris Premier League) rules assistant, helping the presenter answer a question raised during a live KNPL meeting.',
    'QUESTION: "' + q + '"',
    'RULES FOR YOUR ANSWER:',
    '- Use ONLY the SOURCE FILES above. Do not use outside knowledge or assumptions. Never invent numbers, dates, names or rules.',
    '- If sources conflict, prefer the most recent revision / decision and say that an older version differs.',
    '- If the answer is not in the sources, set notFound true and say clearly that it is not covered in the KNPL rules/data, and suggest it be noted for the Core Committee.',
    '- Do not reveal anything a source marks as confidential.',
    '- Answer in clear, simple English in 1–5 short sentences the presenter can read out. If the question is in Malayalam, answer in Malayalam.',
    'Return JSON only: {"answer": string, "notFound": boolean, "confidence": "high"|"medium"|"low", "sources": [{"file": exact source file name, "quote": a short exact phrase (max 25 words) from that file supporting the answer}]}'
  ].join('\n') });
  const o = gemini(parts, true);
  return { answer: o.answer || '', notFound: !!o.notFound, confidence: o.confidence || (o.notFound ? 'low' : 'medium'), sources: (o.sources || []).slice(0, 4) };
}

function mom(req) {
  const prompt = 'Rewrite these KNPL meeting minutes into clear, formal, well-organised Minutes of Meeting. Keep every fact, name, number, decision, poll result and action item exactly as given; do not add anything new. ' +
    'Keep the same Markdown structure (# title, ## sections, ### agenda items, "- " bullets, **Decisions:** labels, the action-item | table |). Polish the wording of discussion points into short professional sentences. End with "With Regards," and "Team KNPL".\n\nDRAFT:\n' + String(req.draft || '').slice(0, 60000);
  return { text: gemini([{ text: prompt }], false) };
}
