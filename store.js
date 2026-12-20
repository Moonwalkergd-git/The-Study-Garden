'use strict';
/* Storage + small utilities. Everything lives in one localStorage record (sg.data).
   Safety: every save keeps the previous good copy in sg.data.bak; unreadable data is
   quarantined in sg.corrupt.<time> and never silently overwritten; other tabs are kept in sync. */
const KEY = 'sg.data', BAK = 'sg.data.bak';
const COLL = ['tasks', 'reminders', 'events', 'subjects', 'grades', 'exams', 'goals', 'docs', 'notes', 'topics', 'links', 'checklist', 'sessions'];
const DEFAULTS = () => ({
  v: 1, ...Object.fromEntries(COLL.map(c => [c, []])),
  settings: { scale: [[90, 'A', 4], [80, 'B', 3], [70, 'C', 2], [60, 'D', 1], [0, 'F', 0]], music: '', title: 'The study garden', scratch: '', weekStart: 1, dur: { focus: 25, short: 5, long: 15 } }
});

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // local date, never UTC
const today = () => ymd(new Date());
const parse = s => new Date(s + 'T00:00:00');
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

let db, loadNote = '';

/* Returns a clean database or throws with a readable reason. Used for load AND import. */
function validate(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw Error('This is not a Study Garden backup.');
  if (!COLL.some(c => o[c] !== undefined)) throw Error('No Study Garden data was found in this file.');
  const d = DEFAULTS();
  for (const c of COLL) {
    if (o[c] === undefined) continue;
    if (!Array.isArray(o[c])) throw Error(`The "${c}" section is damaged.`);
    d[c] = o[c].filter(x => x && typeof x === 'object' && !Array.isArray(x)).map(x => ({ ...x, id: String(x.id || uid()) }));
  }
  const s = o.settings;
  if (s && typeof s === 'object') {
    if (Array.isArray(s.scale) && s.scale.length && s.scale.every(r => Array.isArray(r) && isFinite(r[0]) && typeof r[1] === 'string' && r[1])) d.settings.scale = s.scale.map(r => [+r[0], r[1], r[2] == null || !isFinite(+r[2]) ? null : +r[2]]);
    if (typeof s.music === 'string') d.settings.music = s.music;
    if (typeof s.title === 'string') d.settings.title = s.title.slice(0, 200);
    if (typeof s.scratch === 'string') d.settings.scratch = s.scratch.slice(0, 50000);
    if (s.weekStart === 0 || s.weekStart === 1) d.settings.weekStart = s.weekStart;
    for (const k of ['focus', 'short', 'long']) { const n = +(s.dur || {})[k]; if (n >= 1 && n <= 180) d.settings.dur[k] = Math.round(n); }
  }
  return d;
}

function load() {
  const raw = localStorage.getItem(KEY);
  if (raw === null) return DEFAULTS();
  try { return validate(JSON.parse(raw)); }
  catch {
    try { localStorage.setItem('sg.corrupt.' + Date.now(), raw); } catch { }
    const b = localStorage.getItem(BAK);
    if (b) try { const d = validate(JSON.parse(b)); loadNote = 'Your saved data could not be read, so the most recent backup copy was restored. The damaged data was kept aside in this browser.'; return d; } catch { }
    loadNote = 'Your saved data could not be read. It was kept aside in this browser and the garden started empty. If you have an exported backup file, import it from Settings & Backup.';
    return DEFAULTS();
  }
}

function save() {
  try {
    const prev = localStorage.getItem(KEY);
    localStorage.setItem(KEY, JSON.stringify(db));
    if (prev && !loadNote) localStorage.setItem(BAK, prev);
    return true;
  } catch { toast('Could not save: browser storage is full or blocked. Export a backup now.', 'err'); return false; }
}

function toast(msg, kind = '') {
  const t = $('#toast'); t.textContent = msg; t.className = 'show ' + kind;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', kind === 'err' ? 6000 : 2600);
}

db = load();
