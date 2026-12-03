/* KNPL Meeting Desk – PRACTICE MODE.
   Turned on with ?demo=1 (it stays on in that tab). The real pages run unchanged; underneath:
   • the real backend code (apps-script/Code.gs) runs inside the browser with sample data kept on this device,
   • the video call is a pretend one with sample participants (no camera or sound leaves the device),
   • everything is stored separately from the real Desk, so practising never touches real meetings or settings.
   Load this right after js/config.js. */
(() => {
  const S0 = window.sessionStorage, L0 = window.localStorage, P = Storage.prototype;
  const rawGet = P.getItem, rawSet = P.setItem, rawDel = P.removeItem;
  const qs = new URLSearchParams(location.search);
  if (qs.get('demo') === '0') rawDel.call(S0, 'knpl.demo');
  if (qs.get('demo') === '1') rawSet.call(S0, 'knpl.demo', '1');
  if (rawGet.call(S0, 'knpl.demo') !== '1') return;
  window.KNPL_PRACTICE = true;
  const goPresenter = qs.get('ptdemo') === '1';
  const DEMO_URL = 'https://practice.knpl.invalid/exec', MID = 'practice-s1', ADMIN_KEY = 'practice-admin-key';

  /* ---------- 1. keep practice data apart from the real Desk ---------- */
  const PFX = 'kdemo:';
  P.getItem = function (k) { return rawGet.call(this, PFX + k); };
  P.setItem = function (k, v) { return rawSet.call(this, PFX + k, v); };
  P.removeItem = function (k) { return rawDel.call(this, PFX + k); };
  P.clear = function () { for (let i = this.length - 1; i >= 0; i--) { const k = this.key(i); if (k && k.indexOf(PFX) === 0) rawDel.call(this, k); } };
  const BC = window.BroadcastChannel; if (BC) window.BroadcastChannel = class extends BC { constructor(n) { super(PFX + n); } };
  if (window.indexedDB) { const o = indexedDB.open.bind(indexedDB); indexedDB.open = (n, v) => o(PFX + n, v); }
  window.TD_BACKEND = DEMO_URL;
  if (!localStorage.getItem('knpl.md.conn.v1')) localStorage.setItem('knpl.md.conn.v1', JSON.stringify({ url: DEMO_URL, key: ADMIN_KEY }));
  if (!localStorage.getItem('knpl.md.me')) localStorage.setItem('knpl.md.me', 'Moderator');
  // links and new tabs stay in practice mode
  const withDemo = u => { try { const x = new URL(u, location.href); if (x.origin === location.origin && !x.searchParams.has('demo')) x.searchParams.set('demo', '1'); return x.href; } catch (e) { return u; } };
  const wo = window.open; window.open = (u, ...a) => wo.call(window, u ? withDemo(u) : u, ...a);
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a && !/^(#|javascript:|https?:\/\/(?!knplseason7))/.test(a.getAttribute('href') || '')) a.href = withDemo(a.href); }, true);

  /* ---------- 2. sample data ---------- */
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const PEOPLE = [
    ['KNPL Admin', '9000000001', 'Core Committee Member & Owner', 'Madhura Mavericks', 'admin.practice@gmail.com'],
    ['Arun P (Presenter)', '9000000010', 'Core Committee Member', '', 'arun.practice@gmail.com'],
    ['Sample Owner', '9000001111', 'Owner', 'Thunder Tuskers', ''],
    ['Sample Player', '9000002222', 'Drafted Player', 'Thunder Tuskers', ''],
    ['Practice Member (You)', '9000000100', 'Drafted Player', 'Thunder Tuskers', 'member.practice@gmail.com'],
    ['Hari Namboodiri', '9000000101', 'Drafted Player', 'Thunder Tuskers', 'hari.practice@gmail.com'],
    ['Vishnu Narayanan', '9000000102', 'Drafted Player', 'Madhura Mavericks', 'vishnu.practice@gmail.com'],
    ['Deepak V', '9000000103', 'Owner', 'Royal Strikers', 'deepak.practice@gmail.com'],
    ['Manu Krishnan', '9000000104', 'Drafted Player', 'Royal Strikers', 'manu.practice@gmail.com'],
    ['Sreejith P', '9000000105', 'Owner', 'Guardians of Kamboja', 'sreejith.practice@gmail.com'],
    ['Nithin Raj', '9000000106', 'Drafted Player', 'Guardians of Kamboja', ''],
    ['Akhil Mohan', '9000000107', 'Sub Committee Member', '', 'akhil.practice@gmail.com'],
    ['Govind S', '9000000108', 'Drafted Player', 'Madhura Mavericks', '']
  ];
  const RULES = `# KNPL-7 Practice Rule Book (SAMPLE – for practice only)
This is sample text for the practice mode of the KNPL Meeting Desk. The real Desk uses the real KNPL rule books.
## 1. Categories
Players are placed in three categories: Conqueror, Dominator and Rising Star. Rising Star has two groups: Rising Star Elite and Rising Star Core.
## 2. Auction day
Each team bids in turn. A bid timer can be used so the auction moves quickly. If two teams tie on a bid, a closed bid between the tied teams decides it.
## 3. Power Play
Each franchise can use its Power Play choice code once during the auction.
## 4. Meetings
Members join KNPL meetings only with their registered mail ID. Questions are typed in the question box and answered after the presentation.`;
  const POOL = [['Reg ID', 'Player Name', 'District', 'Category'], ['KNPL7-9001', 'SAMPLE RISING STAR', 'Thrissur', 'Rising Star Core'], ['KNPL7-9002', 'SAMPLE DOMINATOR', 'Kochi', 'Dominator Core']];
  const REGS = [['Timestamp', 'Reg ID', 'Player Name', 'WhatsApp'], ['', 'KNPL7-9001', 'SAMPLE RISING STAR', '9000009001'], ['', 'KNPL7-9002', 'SAMPLE DOMINATOR', '9000009002']];
  const BOTS = [
    { sid: 'bot-pres', user_name: 'Arun P (Presenter)', user_id: 'bot-arun', owner: true, audio: true, video: false, screen: true },
    { sid: 'bot-hari', user_name: 'Hari Namboodiri', user_id: 'bot-hari', audio: false, video: false },
    { sid: 'bot-vish', user_name: 'Vishnu Narayanan', user_id: 'bot-vish', audio: false, video: false },
    { sid: 'bot-deep', user_name: 'Deepak V', user_id: 'bot-deep', audio: false, video: false },
    { sid: 'bot-manu', user_name: 'Manu Krishnan', user_id: 'bot-manu', audio: false, video: false },
    { sid: 'bot-sree', user_name: 'Sreejith P', user_id: 'bot-sree', audio: false, video: false },
    { sid: 'bot-akhil', user_name: 'Akhil Mohan', user_id: 'bot-akhil', audio: false, video: false }
  ];
  if (!localStorage.getItem('fakeBots')) { localStorage.setItem('fakeBots', JSON.stringify(BOTS)); localStorage.setItem('fakeSpeaker', 'bot-pres'); }

  /* ---------- 3. the real backend (Code.gs), running here ---------- */
  const SKEY = 'knpl.practice.state.v1';
  const reDate = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
  const load = () => { try { return JSON.parse(localStorage.getItem(SKEY), (k, v) => typeof v === 'string' && reDate.test(v) ? new Date(v) : v) || null; } catch (e) { return null; } };
  let st = null; const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(st)); } catch (e) { console.warn('practice storage full', e); } };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const toBytes = b => b == null ? [] : typeof b === 'string' ? Array.from(enc.encode(b)) : Array.from(b, x => x & 255);
  const b64 = bytes => { const u = toBytes(bytes); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.slice(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => { const t = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')); const a = new Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; };
  const blob = (b, mime, name) => ({ _b: b, getBytes: () => toBytes(b), getDataAsString: () => typeof b === 'string' ? b : dec.decode(new Uint8Array(toBytes(b))), setName(n) { name = n; return this; }, getName: () => name, getContentType: () => mime, getAs() { return this; } });
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function fmt(d, tz, f) {
    d = d instanceof Date ? d : new Date(d); const p2 = n => String(n).padStart(2, '0'), h = d.getHours(), h12 = h % 12 || 12;
    return String(f).replace(/yyyy|MMMM|MMM|MM|EEEE|EEE|dd|d|HH|hh|h|mm|ss|a|'[^']*'/g, t => ({ yyyy: d.getFullYear(), MMMM: MON[d.getMonth()], MMM: MON[d.getMonth()], MM: p2(d.getMonth() + 1), EEEE: DAY[d.getDay()], EEE: DAY[d.getDay()], dd: p2(d.getDate()), d: d.getDate(), HH: p2(h), hh: p2(h12), h: h12, mm: p2(d.getMinutes()), ss: p2(d.getSeconds()), a: h < 12 ? 'AM' : 'PM' }[t] ?? t.slice(1, -1)));
  }
  // sheets
  function mkSheet(name) {
    const rows = () => st.sheets[name] || (st.sheets[name] = []);
    const sh = {
      getName: () => name, getLastRow: () => rows().length, getLastColumn: () => rows().reduce((m, r) => Math.max(m, r.length), 0), getSheetId: () => name,
      getDataRange: () => ({ getValues: () => rows().map(r => r.slice()), getDisplayValues: () => rows().map(r => r.map(x => x instanceof Date ? fmt(x, '', 'd MMM yyyy') : String(x ?? ''))) }),
      getRange: (r, c, nr, nc) => { nr = nr || 1; nc = nc || 1; return {
        getValues: () => rows().slice(r - 1, r - 1 + nr).map(row => { const o = []; for (let i = 0; i < nc; i++) o.push(row[c - 1 + i] ?? ''); return o; }),
        getDisplayValues() { return this.getValues().map(x => x.map(String)); }, getValue: () => ((rows()[r - 1] || [])[c - 1]) ?? '',
        setValues(v) { const R = rows(); v.forEach((row, i) => { R[r - 1 + i] = R[r - 1 + i] || []; row.forEach((x, j) => R[r - 1 + i][c - 1 + j] = x); }); return this; },
        setValue(x) { const R = rows(); R[r - 1] = R[r - 1] || []; R[r - 1][c - 1] = x; return this; },
        setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; }, setNumberFormat() { return this; }, setWrap() { return this; }, clearContent() { return this; }
      }; },
      appendRow: r => { rows().push(r.slice()); return sh; }, deleteRow: i => { rows().splice(i - 1, 1); }, deleteRows: (i, n) => { rows().splice(i - 1, n); }, clearContents: () => { st.sheets[name] = []; return sh; }, clear: () => { st.sheets[name] = []; return sh; },
      setFrozenRows() {}, autoResizeColumns() {}, setColumnWidth() {}, insertRowBefore() {}, getMaxRows: () => 1000
    };
    return sh;
  }
  const SS = { getSheetByName: n => st.sheets[n] ? mkSheet(n) : null, insertSheet: n => { st.sheets[n] = st.sheets[n] || []; return mkSheet(n); }, getSheets: () => Object.keys(st.sheets).map(mkSheet), deleteSheet: sh => { delete st.sheets[sh.getName()]; }, getId: () => 'practice-sheet', getUrl: () => '#practice-sheet', getName: () => 'KNPL Meeting Desk (practice)' };
  // drive
  const iter = arr => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  function fileObj(id) { const f = st.files[id]; if (!f) throw new Error('File not found (practice).'); return {
    getId: () => id, getName: () => f.name, getMimeType: () => f.mime, getUrl: () => '#practice-file-' + id, getLastUpdated: () => new Date(f.updated || 0), getSize: () => f.size || 0,
    getBlob: () => blob(f.text || '', f.mime, f.name), setName(n) { f.name = n; return this; }, setSharing() { return this; }, setTrashed() { delete st.files[id]; }, moveTo(fd) { f.folder = fd.getId(); return this; }, getThumbnail: () => null,
    getParents: () => iter([folderObj(f.folder)]) }; }
  function folderObj(id) { const F = st.folders[id] || { name: 'Practice' }; return {
    getId: () => id, getName: () => F.name, getUrl: () => '#practice-folder',
    getFoldersByName: n => iter(Object.keys(st.folders).filter(k => st.folders[k].parent === id && st.folders[k].name === n).map(folderObj)),
    createFolder: n => { const k = 'fd' + Object.keys(st.folders).length; st.folders[k] = { name: n, parent: id }; return folderObj(k); },
    getFolders: () => iter(Object.keys(st.folders).filter(k => st.folders[k].parent === id).map(folderObj)),
    getFiles: () => iter(Object.keys(st.files).filter(k => st.files[k].folder === id).map(fileObj)), getFilesByName: n => iter(Object.keys(st.files).filter(k => st.files[k].folder === id && st.files[k].name === n).map(fileObj)),
    createFile: (b, c, m) => { if (typeof b === 'string') b = blob(c, m, b); const k = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); const by = b.getBytes();
      st.files[k] = { name: b.getName() || 'file', mime: b.getContentType() || 'application/octet-stream', folder: id, size: by.length, text: by.length < 60000 && /text|json|markdown/.test(b.getContentType() || '') ? b.getDataAsString() : '', updated: Date.now() }; return fileObj(k); },
    setSharing() { return this; } }; }
  const DriveApp = {
    getFoldersByName: n => iter(Object.keys(st.folders).filter(k => !st.folders[k].parent && st.folders[k].name === n).map(folderObj)),
    createFolder: n => { const k = 'fd' + Object.keys(st.folders).length; st.folders[k] = { name: n }; return folderObj(k); },
    getFileById: fileObj, getFolderById: folderObj, getRootFolder: () => folderObj('root'), Access: { ANYONE_WITH_LINK: 1 }, Permission: { VIEW: 1 }
  };
  // AI answers for practice (sample text – the real Desk asks Gemini with the real rule books)
  function ai(prompt, asJson) {
    if (/MEETING SUMMARY/.test(prompt)) {
      const title = (prompt.match(/Title:\s*([^\n]+)/i) || [])[1] || 'Session 1 · The Auction (Practice)';
      return `# Meeting Summary – ${title}\n## Meeting details\n- Date: ${fmt(new Date(), '', 'EEE, d MMM yyyy')} · 8:00 PM\n- Presenter: Arun P · Admin: KNPL Admin\n- Topic: The Auction – how the day runs (practice)\n## Attendance\n- Everyone who joined the practice meeting is listed here in the real summary.\n## What was discussed\n### 1. Categories\n- Players are in three categories: Conqueror, Dominator and Rising Star.\n### 2. Auction day\n- A bid timer keeps the auction moving.\n## Questions raised and answers given\n- Typed questions and the presenter's answers appear here, with who asked.\n## Decisions taken\n- (Practice) Use a bid timer.\n## Points to refine in the rules and norms\n- (Practice) Write the bid-timer rule clearly in the rule book.\n## Action items\n- (Practice) Share the rule book – Admin\n\nWith Regards,\nTeam KNPL\n\n_This is a practice summary made from sample data._`;
    }
    if (/Live meeting subtitles/.test(prompt)) { const s = (prompt.split('Sentence:')[1] || '').trim(); return JSON.stringify({ en: s, ml: s ? 'മലയാളം (പരിശീലനം): ' + s : '' }); }
    if (/rules assistant/.test(prompt)) {
      const q = ((prompt.match(/QUESTION: "([\s\S]*?)"\n/) || [])[1] || '').toLowerCase();
      const R = (answer, why, ml, quote) => JSON.stringify({ answer: answer + ' (Practice answer from sample rules.)', why, answerMl: ml, notFound: false, confidence: 'high', sources: [{ file: 'KNPL-7 Practice Rule Book (sample).md', quote }] });
      if (/tie|same bid|equal/.test(q)) return R('A closed bid between the tied teams decides it.', 'It separates tied teams fairly.', 'ടൈ ആയാൽ ടൈ ആയ ടീമുകൾ തമ്മിൽ ക്ലോസ്ഡ് ബിഡ്.', 'a closed bid between the tied teams decides it');
      if (/power ?play|code/.test(q)) return R('Each franchise can use its Power Play code once during the auction.', 'One use keeps it fair for every team.', 'ഓരോ ഫ്രാഞ്ചൈസിക്കും Power Play കോഡ് ഒരു തവണ മാത്രം.', 'use its Power Play choice code once');
      if (/categor|conqueror|dominator|rising/.test(q)) return R('There are three categories: Conqueror, Dominator and Rising Star (Elite and Core).', '', 'മൂന്ന് വിഭാഗങ്ങൾ: Conqueror, Dominator, Rising Star.', 'three categories: Conqueror, Dominator and Rising Star');
      if (/timer|time|quick|fast/.test(q)) return R('Yes – a bid timer can be used so the auction moves quickly.', 'It keeps the auction day on time.', 'അതെ – ബിഡ് ടൈമർ ഉപയോഗിക്കാം.', 'A bid timer can be used');
      return JSON.stringify({ answer: 'This is not covered in the KNPL rules and data. Good question – we will discuss it in the committee and revert.', why: '', answerMl: 'ഇത് നിയമങ്ങളിൽ ഇല്ല – കമ്മിറ്റി ചർച്ച ചെയ്ത് അറിയിക്കും.', notFound: true, confidence: 'low', sources: [] });
    }
    if (/short quiz/.test(prompt)) return JSON.stringify({ title: 'Practice quiz – auction basics', questions: [
      { q: 'How many player categories are there?', qm: 'എത്ര വിഭാഗങ്ങൾ ഉണ്ട്?', options: ['Two', 'Three', 'Four', 'Five'], optionsMl: ['രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്'], answer: 1, explain: 'Conqueror, Dominator and Rising Star.', explainMl: 'Conqueror, Dominator, Rising Star.', source: 'Practice Rule Book' },
      { q: 'How often can a franchise use its Power Play code?', qm: 'Power Play കോഡ് എത്ര തവണ?', options: ['Once', 'Twice', 'Every round', 'Never'], optionsMl: ['ഒരു തവണ', 'രണ്ട് തവണ', 'ഓരോ റൗണ്ടിലും', 'ഒരിക്കലുമില്ല'], answer: 0, explain: 'Once during the auction.', explainMl: 'ലേലത്തിൽ ഒരു തവണ.', source: 'Practice Rule Book' },
      { q: 'How do members ask questions in a KNPL meeting?', qm: 'മീറ്റിംഗിൽ ചോദ്യം എങ്ങനെ?', options: ['Unmute and shout', 'Type in the question box', 'Call the admin', 'Wait for next season'], optionsMl: ['അൺമ്യൂട്ട് ചെയ്ത്', 'ചോദ്യ ബോക്സിൽ ടൈപ്പ് ചെയ്ത്', 'അഡ്മിനെ വിളിച്ച്', 'അടുത്ത സീസൺ'], answer: 1, explain: 'Questions are typed and answered after the presentation.', explainMl: 'ടൈപ്പ് ചെയ്യുക.', source: 'Practice Rule Book' }] });
    if (/got this question wrong/.test(prompt)) return JSON.stringify({ en: 'Practice explanation: the correct answer comes straight from the rule book – read the rule once more and it is easy to remember.', ml: 'പരിശീലന വിശദീകരണം: ശരിയായ ഉത്തരം നിയമ പുസ്തകത്തിൽ നിന്നാണ്.', source: 'Practice Rule Book' });
    if (/MALAYALAM/.test(prompt)) return '## ചുരുക്കം (പരിശീലനം)\n- മൂന്ന് വിഭാഗങ്ങൾ: Conqueror, Dominator, Rising Star.\n- Power Play കോഡ് ഒരു തവണ മാത്രം.\n- ചോദ്യങ്ങൾ ബോക്സിൽ ടൈപ്പ് ചെയ്യുക.';
    if (/Minutes of Meeting/.test(prompt)) return prompt.split('DRAFT:\n')[1] || 'Practice minutes';
    return asJson ? '{}' : 'Practice text.';
  }
  const resp = (code, body, headers) => ({ getResponseCode: () => code, getContentText: () => typeof body === 'string' ? body : JSON.stringify(body), getHeaders: () => headers || {}, getAllHeaders: () => headers || {}, getBlob: () => blob(typeof body === 'string' ? body : JSON.stringify(body), 'application/json') });
  const UrlFetchApp = { fetch(url, o) { o = o || {};
    if (/api\.daily\.co/.test(url)) { const pl = o.payload ? JSON.parse(o.payload) : {};
      if (/meeting-tokens/.test(url)) return resp(200, { token: 'h.' + b64(JSON.stringify(pl.properties || {})).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.s' });
      if (/rooms\?limit/.test(url)) return resp(200, { data: [] });
      const m = url.match(/rooms\/([\w-]+)/); st.rooms = st.rooms || {};
      if (m && (o.method || 'get') === 'get') return st.rooms[m[1]] ? resp(200, st.rooms[m[1]]) : resp(404, { error: 'not-found' });
      if (m && o.method === 'delete') { delete st.rooms[m[1]]; return resp(200, {}); }
      if (m) return resp(200, st.rooms[m[1]] || {});
      if (/rooms$/.test(url)) { const r = { name: pl.name, url: 'https://knpl.daily.co/' + pl.name, privacy: pl.privacy, config: pl.properties || {} }; st.rooms[pl.name] = r; return resp(200, r); }
      return resp(200, {});
    }
    if (/upload\/drive\/v3\/files/.test(url)) return resp(200, '', { Location: 'practice-upload://' + Date.now() });
    if (/^practice-upload:/.test(url)) { const cr = (o.headers || {})['Content-Range'] || ''; const m = cr.match(/(\d+)-(\d+)\/(\*|\d+)|\*\/(\d+)/);
      if (m && m[3] === '*') return resp(308, '', { Range: 'bytes=0-' + m[2] });
      const id = 'rec' + Date.now().toString(36); return resp(200, { id, webViewLink: '#practice-recording-' + id, size: String((m && (m[3] || m[4])) || 0) }); }
    if (/generativelanguage/.test(url)) { const body = JSON.parse(o.payload || '{}'); const prompt = ((body.contents || [])[0] || { parts: [] }).parts.map(p => p.text || '').join('\n');
      const text = ai(prompt, !!body.generationConfig); return resp(200, { candidates: [{ content: { parts: [{ text }] } }] }); }
    return resp(200, '{}');
  } };
  const props = () => ({ getProperty: k => st.props[k] ?? null, setProperty(k, v) { st.props[k] = String(v); return this; }, deleteProperty(k) { delete st.props[k]; return this; }, getProperties: () => Object.assign({}, st.props), setProperties(o) { Object.assign(st.props, o); return this; } });
  const cacheSvc = { get: k => { const e = st.cache[k]; if (!e) return null; if (e.x < Date.now()) { delete st.cache[k]; return null; } return e.v; },
    put: (k, v, t) => { st.cache[k] = { v: String(v), x: Date.now() + (t || 600) * 1000 }; }, putAll: (m, t) => Object.keys(m).forEach(k => cacheSvc.put(k, m[k], t)),
    getAll: ks => { const o = {}; ks.forEach(k => { const v = cacheSvc.get(k); if (v != null) o[k] = v; }); return o; }, remove: k => { delete st.cache[k]; }, removeAll: ks => ks.forEach(k => delete st.cache[k]) };
  const MOCKS = {
    SpreadsheetApp: { getActiveSpreadsheet: () => SS, openById: () => SS, flush() {} },
    PropertiesService: { getScriptProperties: props, getUserProperties: props, getDocumentProperties: props },
    CacheService: { getScriptCache: () => cacheSvc, getUserCache: () => cacheSvc },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    Utilities: { DigestAlgorithm: { MD5: 'md5', SHA_256: 'sha' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (a, s) => { let h1 = 0x811c9dc5, h2 = 0x1234567; const t = typeof s === 'string' ? s : b64(s); for (let i = 0; i < t.length; i++) { h1 = Math.imul(h1 ^ t.charCodeAt(i), 16777619); h2 = Math.imul(h2 + t.charCodeAt(i), 2654435761); } const o = []; for (let i = 0; i < 16; i++) o.push(((i % 2 ? h1 : h2) >>> ((i % 4) * 8)) & 255); return o; },
      computeHmacSha256Signature: (v, k) => (() => { const t = String(k) + '#' + String(v); let h = 0x811c9dc5; const out = []; for (let r = 0; r < 32; r++) { for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i) ^ r, 16777619); out.push(h & 255); } return out; })(),
      base64Encode: b64, base64EncodeWebSafe: b => b64(b).replace(/\+/g, '-').replace(/\//g, '_'), base64Decode: unb64, base64DecodeWebSafe: unb64,
      getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now() + Math.random().toString(16).slice(2)),
      newBlob: blob, gzip: b => blob(b.getBytes(), 'application/x-gzip'), ungzip: b => blob(b.getBytes(), 'text/plain'), sleep() {}, formatDate: fmt, formatString: (f, ...a) => { let i = 0; return f.replace(/%s|%d/g, () => a[i++]); } },
    ContentService: { createTextOutput: t => ({ t, setMimeType() { return this; } }), MimeType: { JSON: 'json', TEXT: 'text' } },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'practice@knpl' }), getActiveUser: () => ({ getEmail: () => 'practice@knpl' }), getScriptTimeZone: () => 'Asia/Kolkata' },
    DriveApp, ScriptApp: { getOAuthToken: () => 'practice', getService: () => ({ getUrl: () => DEMO_URL }) },
    DocumentApp: { create: n => ({ getId: () => 'doc', getUrl: () => '#practice-doc', getBody: () => ({ appendParagraph: () => ({ setHeading() { return this; } }), appendListItem: () => ({}), getText: () => '' }), saveAndClose() {} }), openById: () => ({ getUrl: () => '#practice-doc', getBody: () => ({ appendParagraph: () => ({ setHeading() { return this; } }), appendListItem: () => ({}), getText: () => '' }), saveAndClose() {} }), ParagraphHeading: { HEADING1: 1, HEADING2: 2 } },
    Logger: { log() {} }, MailApp: { getRemainingDailyQuota: () => 100, sendEmail() { st.mails = (st.mails || 0) + 1; } }, GmailApp: { sendEmail() {} },
    CalendarApp: { getDefaultCalendar: () => ({}) }, Calendar: { Events: { insert: () => ({ id: 'ev', hangoutLink: '' }), get: () => ({ attendees: [] }), patch: () => ({ id: 'ev' }) } },
    Drive: { Files: { copy: () => ({ id: 'copy' }), create: () => ({ id: 'copy' }), remove() {} } }, UrlFetchApp
  };
  let gs = null;
  async function backend() {
    if (gs) return gs;
    const src = await (await fetch('apps-script/Code.gs?' + (window.KNPL_PRACTICE_V || 1))).text();
    const names = Object.keys(MOCKS);
    const make = new Function(...names, src + '\n;return { doPost, setup, presenterSet };');
    gs = make(...names.map(n => MOCKS[n]));
    return gs;
  }
  async function run(req) {
    const g = await backend();
    st = load() || await seed(g);
    delete req.az; const o = g.doPost({ postData: { contents: JSON.stringify(req) } }); save();
    return JSON.parse(o.t);
  }
  async function seed(g) {
    st = { sheets: {}, props: { SECRET_KEY: ADMIN_KEY, GEMINI_API_KEY: 'practice', DAILY_API_KEY: 'practice-daily-key-000000000000' }, cache: {}, files: {}, folders: {}, rooms: {} };
    try { g.setup(); } catch (e) { console.warn('practice setup', e); }
    st.sheets['Final Auction Pool (Practice)'] = POOL.map(r => r.slice()); st.sheets['Registrations'] = REGS.map(r => r.slice());
    const kb = DriveApp.getFoldersByName('KNPL Rules & Data'); const kf = kb.hasNext() ? kb.next() : DriveApp.createFolder('KNPL Rules & Data');
    kf.createFile(blob(RULES, 'text/markdown', 'KNPL-7 Practice Rule Book (sample).md'));
    const call = req => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(Object.assign({ key: ADMIN_KEY }, req)) } }).t);
    call({ action: 'contactsSave', list: PEOPLE.map(([name, whatsapp, role, team, email]) => ({ name, whatsapp, role, team, email, emailAck: email ? Date.now() : '' })) });
    const contacts = call({ action: 'contacts' }).list || []; const idOf = n => (contacts.find(c => c.name === n) || {}).id || '';
    const m = { id: MID, heading: 'KNPL-7 Playbook Series', title: 'Session 1 · The Auction (Practice)', subheading: 'How the auction day runs', type: 'Franchise Owners & Players', presenter: 'Arun P (Presenter)', moderator: 'KNPL Admin',
      date: today(), time: '20:00', dur: 90, meet: '', autoAdmit: true, current: 0, polls: [{ id: 'pp1', q: 'Should the auction use a bid timer?', options: ['Yes – 30 seconds', 'Yes – 60 seconds', 'No timer'], state: 'draft', counts: [], total: 0 }], qa: [], quizzes: [], invitees: contacts.map(c => c.id), present: [], sent: {},
      agenda: [['Welcome & how this meeting works', 'KNPL Admin', 5], ['Categories: Conqueror, Dominator, Rising Star', 'Arun P', 20], ['Auction day: bids, timer and Power Play', 'Arun P', 25], ['Questions, answers & wrap-up', 'Arun P', 20]].map(([t, who, mins], i) => ({ id: 'ag' + i, t, who, mins, notes: '', decisions: '', actions: '' })) };
    call({ action: 'save', data: { meetings: [m], settings: { brand: 'KNPL · Kerala Namboodiris Premier League', presenter: 'Arun P (Presenter)', heading: 'KNPL-7 Playbook Series', cc: '91', moderatorId: idOf('KNPL Admin') }, updatedAt: Date.now() } });
    save(); return st;
  }
  window.KDemo = { MID, run, reset() { localStorage.removeItem(SKEY); localStorage.removeItem('fakeBots'); sessionStorage.clear(); localStorage.clear(); },
    async presenterLink() { const r = await run({ action: 'presenterSet', key: ADMIN_KEY, meetingId: MID, name: 'Arun P (Presenter)', contactId: '', deviceId: 'practice-presenter' }); if (!r.ok) throw new Error(r.error); return 'index.html?demo=1&pt=' + st.props['ptcur_' + MID]; } };

  if (goPresenter) { document.documentElement.style.visibility = 'hidden'; KDemo.presenterLink().then(u => location.replace(u)).catch(e => alert('Practice mode: ' + e.message)); }

  /* ---------- 4. answer the pages' backend calls here ---------- */
  const realFetch = window.fetch.bind(window);
  async function gunzipB64(s) { const u = new Uint8Array(unb64(s)); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf(DEMO_URL) !== 0) return realFetch(input, init);
    if (!init || !init.body || init.mode === 'no-cors') return new Response('KNPL practice backend', { status: 200 });
    let req = JSON.parse(init.body); if (req.z) { try { Object.assign(req, JSON.parse(await gunzipB64(req.z))); } catch (e) {} delete req.z; }
    await new Promise(r => setTimeout(r, 120 + Math.random() * 180));
    let out; try { out = await run(req); } catch (e) { console.error('practice backend', e); out = { ok: false, error: 'Practice mode: ' + e.message }; }
    return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  /* ---------- 5. pretend video call (sample participants) ---------- */
  (() => {
    const ch = new BroadcastChannel('practice-daily');
    const decode = tok => { try { return JSON.parse(dec.decode(new Uint8Array(unb64(String(tok).split('.')[1])))); } catch (e) { return {}; } };
    const tracks = {};
    function canvasTrack(key, w, h, draw) { if (tracks[key]) return tracks[key]; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); let t = 0; const loop = () => draw(g, w, h, t++); loop(); setInterval(loop, 500); return (tracks[key] = c.captureStream(2).getVideoTracks()[0]); }
    const slides = ['Categories', 'Auction day', 'Questions & wrap-up'];
    const slideTrack = sid => canvasTrack('s' + sid, 1280, 720, (g, w, h, t) => {
      const n = Math.floor(t / 40) % slides.length; g.fillStyle = '#0b1f3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9a227'; g.fillRect(0, 0, w, 10); g.fillRect(70, 160, 120, 6);
      g.fillStyle = '#e5c158'; g.font = '700 26px Montserrat, Inter, sans-serif'; g.fillText('KNPL-7 PLAYBOOK SERIES · PRACTICE SLIDES', 70, 100);
      g.fillStyle = '#fff'; g.font = '800 58px Montserrat, Inter, sans-serif'; g.fillText(slides[n], 70, 250);
      g.font = '500 32px Inter, sans-serif'; g.fillStyle = '#dbe4f3';
      [['Conqueror · Dominator · Rising Star', 'Rising Star: Elite and Core', 'Sample slide for practice'], ['Each team bids in turn', 'A bid timer keeps it moving', 'Power Play code: once per franchise'], ['Type your question in the box', 'The presenter answers after the talk', 'Thank you!']][n].forEach((s, i) => g.fillText('•  ' + s, 90, 350 + i * 70));
      g.fillStyle = '#c9a227'; g.font = '700 22px Inter'; g.fillText('Kerala Namboodiris Premier League · practice mode', 70, 670); });
    let silent = null; const audioTrack = () => { if (silent) return silent; try { const a = new AudioContext(); const d = a.createMediaStreamDestination(); silent = d.stream.getAudioTracks()[0]; } catch (e) {} return silent; };
    let camStream = null;
    class Call {
      constructor() { this.h = {}; this.remote = {}; this.me = null; this.left = false; ch.addEventListener('message', this._m = e => this.onCh(e.data)); }
      on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; } off() { return this; }
      emit(ev, d) { (this.h[ev] || []).forEach(f => { try { f(Object.assign({ action: ev }, d || {})); } catch (e) { console.error(e); } }); }
      p(s, local) { return { session_id: s.session_id, user_name: s.user_name, user_id: s.user_id, owner: !!s.owner, local: !!local, audio: !!s.audio, video: !!s.video, screen: !!s.screen, userData: s.userData || {},
        tracks: { audio: { state: s.audio ? 'playable' : 'off', persistentTrack: s.audio && !local ? audioTrack() : null },
          video: { state: s.video ? 'playable' : 'off', persistentTrack: s.video ? (local && camStream ? camStream.getVideoTracks()[0] : canvasTrack('v' + s.session_id, 320, 240, (g, w, h) => { g.fillStyle = '#2a3646'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5c158'; g.font = '800 64px Montserrat'; g.textAlign = 'center'; g.fillText((s.user_name || '?').split(' ').map(x => x[0]).slice(0, 2).join(''), w / 2, h / 2 + 22); })) : null },
          screenVideo: { state: s.screen ? 'playable' : 'off', persistentTrack: s.screen ? slideTrack(s.session_id) : null }, screenAudio: { state: 'off' } } }; }
      participants() { if (!this.me) return {}; const o = { local: this.p(this.me, true) }; Object.values(this.remote).forEach(r => o[r.session_id] = this.p(r)); return o; }
      async join({ token }) {
        const t = decode(token); await new Promise(r => setTimeout(r, 400));
        this.me = { session_id: 'P' + Math.random().toString(36).slice(2, 8), user_name: t.user_name || 'Me', user_id: t.user_id || '', owner: !!t.is_owner, audio: false, video: false, screen: false, userData: {} };
        JSON.parse(localStorage.getItem('fakeBots') || '[]').forEach(b => { this.remote[b.sid] = Object.assign({ session_id: b.sid, bot: true }, b); });
        this.emit('joined-meeting', { participants: this.participants() }); ch.postMessage({ t: 'hello', st: this.me });
        setTimeout(() => this.emit('active-speaker-change', { activeSpeaker: { peerId: 'bot-pres' } }), 600);
        return this.participants();
      }
      pub() { ch.postMessage({ t: 'state', st: this.me }); this.emit('participant-updated', { participant: this.p(this.me, true) }); }
      onCh(d) {
        if (!this.me || this.left) return;
        if (d.t === 'hello' || d.t === 'state') { if (d.st.session_id === this.me.session_id) return; const n = !this.remote[d.st.session_id]; this.remote[d.st.session_id] = d.st; if (d.t === 'hello') ch.postMessage({ t: 'state', st: this.me }); this.emit(n ? 'participant-joined' : 'participant-updated', { participant: this.p(d.st) }); }
        if (d.t === 'bye' && this.remote[d.sid]) { const r = this.remote[d.sid]; delete this.remote[d.sid]; this.emit('participant-left', { participant: this.p(r) }); }
        if (d.t === 'cmd') this.apply(d);
        if (d.t === 'app' && d.from !== this.me.session_id && (d.to === '*' || d.to === this.me.session_id)) this.emit('app-message', { data: d.data, fromId: d.from });
      }
      apply(d) {
        const hit = sid => d.to === '*' || d.to === sid;
        Object.values(this.remote).filter(r => r.bot && hit(r.session_id)).forEach(r => { if (d.upd.setAudio === false) r.audio = false; if (d.upd.setVideo === false) r.video = false; if (d.upd.eject) { delete this.remote[r.session_id]; this.emit('participant-left', { participant: this.p(r) }); return; } this.emit('participant-updated', { participant: this.p(r) }); });
        if (d.from !== this.me.session_id && hit(this.me.session_id)) {
          if (d.upd.eject) { this.emit('error', { errorMsg: 'Participant ejected from meeting' }); this.leave(); return; }
          if (d.upd.setAudio === false) this.me.audio = false; if (d.upd.setVideo === false) this.me.video = false; if (d.upd.setScreenShare === false) this.me.screen = false; this.pub();
        }
      }
      setLocalAudio(b) { this.me.audio = !!b; this.pub(); }
      async setLocalVideo(b) { if (b && !camStream) { try { camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } }); } catch (e) { camStream = null; } } if (!b && camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; } this.me.video = !!b; this.pub(); }
      startScreenShare() { this.me.screen = true; this.pub(); } stopScreenShare() { this.me.screen = false; this.pub(); }
      setUserData(u) { this.me.userData = u; this.pub(); }
      updateParticipant(sid, upd) { const d = { t: 'cmd', to: sid, from: this.me.session_id, upd }; ch.postMessage(d); this.apply(d); }
      updateParticipants(map) { Object.keys(map).forEach(k => this.updateParticipant(k, map[k])); }
      sendAppMessage(data, to) { ch.postMessage({ t: 'app', to: to || '*', from: this.me.session_id, data }); }
      updateReceiveSettings() {} updateSendSettings() {} setInputDevicesAsync() { return Promise.resolve(); } getNetworkStats() { return Promise.resolve({ threshold: 'good' }); } meetingState() { return this.me ? 'joined-meeting' : 'new'; }
      async leave() { if (this.left) return; this.left = true; ch.postMessage({ t: 'bye', sid: this.me && this.me.session_id }); if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; } this.emit('left-meeting', {}); }
      destroy() { ch.removeEventListener('message', this._m); return Promise.resolve(); }
    }
    const D = { createCallObject: () => new Call(), version: () => 'practice' };
    Object.defineProperty(window, 'Daily', { get: () => D, set: () => {}, configurable: false });
  })();

  /* ---------- 6. a small "Practice mode" label on every page ---------- */
  function ribbon() {
    if (document.getElementById('kdemoRib')) return;
    const d = document.createElement('div'); d.id = 'kdemoRib';
    d.innerHTML = '<a href="demo.html?demo=0" title="Practice mode – sample data only. Tap to go back to the practice home.">🎓 PRACTICE · sample data · ✕</a>';
    d.style.cssText = 'position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:2147483000;writing-mode:vertical-rl;rotate:180deg;background:rgba(201,162,39,.95);border-radius:0 10px 10px 0;box-shadow:0 3px 12px rgba(0,0,0,.25);padding:10px 3px';
    d.querySelector('a').style.cssText = 'color:#0b1f3a;font:700 11px Inter,sans-serif;text-decoration:none;letter-spacing:.04em;white-space:nowrap';
    document.body.appendChild(d);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ribbon); else ribbon();
})();
