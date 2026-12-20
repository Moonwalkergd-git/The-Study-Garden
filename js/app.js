'use strict';
/* The Study Garden — app logic. Sections: config, helpers, calculations, forms, timer, pages, events, boot. */

/* ---------- config ---------- */
const PRI = ['Low', 'Moderate', 'High', 'Very High'];
const DOC_CATS = ['Notes', 'Presentations', 'Lecture slides', 'Flashcards', 'Videos', 'Websites', 'Other'];
const GOAL_CATS = ['Academic', 'Personal', 'Creative', 'Other'];
const PAGES = [['schedule', 'Schedule'], ['planner', 'Weekly Planner'], ['tasks', 'Activities'], ['study', 'Study Hub'], ['goals', 'Goals'], ['gpa', 'GPA'], ['subjects', 'Subjects'], ['reminders', 'Reminders'], ['exams', 'Exams'], ['docs', 'Document Hub'], ['notes', 'Brain Dump'], ['settings', 'Settings & Backup']];
const TITLES = { task: 'Task', reminder: 'Reminder', event: 'Event', subject: 'Subject', grade: 'Grade', exam: 'Exam', goal: 'Goal', doc: 'Resource', note: 'Thought', topic: 'Topic', link: 'Quick Link' };
const ui = { dtab: 'all', tab: 'all', q: '', sort: 'due', subj: '', dq: '', dcat: '', nq: '', gsubj: '', cal: { mode: 'month', anchor: today() } };

/* ---------- helpers ---------- */
const fmtD = s => s ? parse(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const fmtT = t => t ? new Date('2000-01-01T' + t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
const daysTo = s => Math.round((parse(s) - parse(today())) / 864e5);
const rel = n => n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 0 ? `In ${n} days` : `${-n} days ago`;
const dur = s => { const m = Math.round(s / 60); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`; };
const mmss = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const subj = id => db.subjects.find(s => s.id === id);
const col = s => /^#[0-9a-f]{6}$/i.test(s?.color) ? s.color : '#78ad8d';
const chip = s => s ? `<span class="chip" style="--c:${col(s)}">${esc(s.name)}</span>` : '';
const pri = p => `<span class="pri p${Math.max(0, PRI.indexOf(p))}">${esc(PRI.includes(p) ? p : 'Moderate')}</span>`;
const leaf = '<svg class="lf" aria-hidden="true"><use href="#leaf"/></svg>';
const empty = (msg, add) => `<div class="empty"><p>${msg}</p>${add ? `<button class="btn" data-act="add" data-t="${add[0]}">${add[1]}</button>` : ''}</div>`;
const panel = (t, body, act = '') => `<section class="panel"><h2 class="bar serif">${t}${act}</h2><div class="pb">${body}</div></section>`;
const trash = (t, id, label) => `<button class="ib" data-act="del" data-t="${t}" data-id="${id}" aria-label="Delete ${esc(label)}">×</button>`;
const ws = () => db.settings.weekStart;
const weekStartOf = ds => addDays(ds, -((parse(ds).getDay() - ws() + 7) % 7));
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ---------- calculations ---------- */
const pct = g => +g.total > 0 ? (+g.marks / +g.total) * 100 : 0;
const avgOf = list => list.length ? list.reduce((a, g) => a + pct(g), 0) / list.length : null;
const fmtP = v => v == null ? '—' : v.toFixed(1) + '%';
const GP = p => { for (const r of [...db.settings.scale].sort((a, b) => b[0] - a[0])) if (p >= r[0]) return r; return null; };
const letter = p => GP(p)?.[1] ?? '—';
const points = p => GP(p)?.[2] ?? null;
const gpaOf = list => { const v = list.map(g => points(pct(g))).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const fmtG = v => v == null ? '—' : v.toFixed(2);
const fmtP2 = p => +p.toFixed(2) + '%';
const openTasks = () => db.tasks.filter(t => !t.done);
const overdue = () => openTasks().filter(t => t.due && t.due < today());
const secsWhere = f => db.sessions.filter(f).reduce((a, s) => a + (+s.secs || 0), 0);
function streak() {
  const days = new Set(db.sessions.map(s => s.day)); let d = today(), n = 0;
  if (!days.has(d)) d = addDays(d, -1);
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
function dayItems(ds) {
  const o = [], add = (t, a, key, time) => a.filter(x => x[key] === ds).forEach(x => o.push({ t, id: x.id, title: x.title, time: time ? x[time] : '', done: x.done }));
  add('event', db.events, 'date', 'time'); add('exam', db.exams, 'date'); add('reminder', db.reminders, 'date', 'time'); add('task', db.tasks, 'due');
  return o.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

/* ---------- forms (one generic add/edit dialog for every record type) ---------- */
const F = (k, l, t = 'text', o = {}) => ({ k, l, t, ...o });
const subjOpts = () => [['', 'No subject'], ...db.subjects.map(s => [s.id, s.name])];
const S = {
  task: { c: 'tasks', f: () => [F('title', 'Task', 'text', { req: 1 }), F('due', 'Due date', 'date'), F('priority', 'Priority', 'select', { opts: PRI.map(p => [p, p]), def: 'Moderate' }), F('subject', 'Subject', 'select', { opts: subjOpts() }), F('desc', 'Description', 'textarea'), F('subs', 'Subtasks', 'list'), F('notes', 'Notes', 'textarea')] },
  reminder: { c: 'reminders', f: () => [F('title', 'Reminder', 'text', { req: 1 }), F('date', 'Date', 'date', { req: 1, def: today() }), F('time', 'Time', 'time'), F('desc', 'Description', 'textarea')] },
  event: { c: 'events', f: () => [F('title', 'Event', 'text', { req: 1 }), F('date', 'Date', 'date', { req: 1, def: today() }), F('time', 'Time', 'time'), F('desc', 'Description', 'textarea')] },
  subject: { c: 'subjects', f: () => [F('name', 'Subject name', 'text', { req: 1 }), F('color', 'Colour', 'color', { def: '#78ad8d' }), F('desc', 'Description', 'textarea')] },
  grade: { c: 'grades', f: () => [F('title', 'Assessment', 'text', { req: 1 }), F('subject', 'Subject', 'select', { opts: subjOpts(), def: ui.gsubj }), F('marks', 'Marks earned', 'number', { req: 1, attr: 'min="0" step="any"' }), F('total', 'Total marks', 'number', { req: 1, attr: 'min="0.01" step="any"' }), F('date', 'Date', 'date', { def: today() }), F('notes', 'Notes', 'textarea')] },
  exam: { c: 'exams', f: () => [F('title', 'Exam', 'text', { req: 1 }), F('date', 'Exam date', 'date', { req: 1 }), F('subject', 'Subject', 'select', { opts: subjOpts() }), F('desc', 'Description', 'textarea'), F('prep', 'Preparation checklist', 'list'), F('notes', 'Notes', 'textarea')] },
  goal: { c: 'goals', f: () => [F('title', 'Goal', 'text', { req: 1 }), F('cat', 'Category', 'select', { opts: GOAL_CATS.map(c => [c, c]), def: 'Academic' }), F('subject', 'Subject (for class goals)', 'select', { opts: subjOpts() }), F('desc', 'Description', 'textarea'), F('target', 'Target date', 'date'), F('progress', 'Progress (%)', 'number', { attr: 'min="0" max="100" step="1"', def: 0 })] },
  doc: { c: 'docs', f: () => [F('title', 'Name', 'text', { req: 1 }), F('url', 'URL', 'url', { req: 1, attr: 'placeholder="https://"' }), F('cat', 'Category', 'select', { opts: DOC_CATS.map(c => [c, c]), def: 'Notes' }), F('subject', 'Subject', 'select', { opts: subjOpts() }), F('desc', 'Description', 'textarea')] },
  topic: { c: 'topics', f: () => [F('title', 'Topic', 'text', { req: 1 }), F('subject', 'Subject', 'select', { opts: subjOpts() }), F('body', 'Notes', 'textarea', { rows: 8 })] },
  link: { c: 'links', f: () => [F('title', 'Label (optional)', 'text'), F('url', 'URL', 'url', { req: 1, attr: 'placeholder="https://"' }), F('subject', 'Subject', 'select', { opts: subjOpts() })] },
  note: { c: 'notes', f: () => [F('title', 'Title', 'text'), F('body', 'Thought', 'textarea', { req: 1, rows: 8 })] }
};
const itemName = x => x.title || x.name || 'Untitled';

/* ---------- inline editing: every piece of text is directly editable, changes autosave ---------- */
const CE = (() => { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; })();
let peek = null, focusKey = null, saveT = 0;
const rec = (c, id) => c === 'settings' ? db.settings : db[c]?.find(x => x.id === id);
function ed(c, id, k, o = {}) {
  const it = rec(c, id), v = !it ? '' : o.i !== undefined ? it[k]?.[o.i]?.t : it[k];
  return `<span class="ed ${o.cls || ''}${o.ml ? ' ml' : ''}" contenteditable="${CE}" spellcheck="true" role="textbox" ${o.ml ? 'aria-multiline="true" data-ml="1"' : ''} ${o.n ? 'data-n="1"' : ''} ${o.enter ? `data-enter="${o.enter}"` : ''} data-e="${c}|${id}|${k}${o.i !== undefined ? '|' + o.i : ''}" data-ph="${esc(o.ph || 'Empty')}" aria-label="${esc(o.ph || k)}">${esc(v ?? '')}</span>`;
}
const edt = (type, id, o = {}) => ed(S[type].c, id, type === 'subject' ? 'name' : 'title', { ph: 'Untitled', ...o });
const op = (type, id) => `<button class="ib op" data-act="edit" data-t="${type}" data-id="${id}" aria-label="Open ${type} page" title="Open page">↗</button>`;
function setField(el, final) {
  if (!el.dataset.e) return;
  const [c, id, k, i] = el.dataset.e.split('|'), it = rec(c, id); if (!it) return;
  let v = el.matches('input,select') ? el.value : el.innerText.replace(/\u00a0/g, ' ');
  if (!el.dataset.ml && !el.matches('input,select')) v = v.replace(/\n/g, ' ');
  if (final && typeof v === 'string' && !el.dataset.ml) v = v.trim();
  if (el.dataset.n) { v = v.trim() === '' ? 0 : parseFloat(v); if (isNaN(v)) return; if (k === 'progress') v = Math.max(0, Math.min(100, Math.round(v))); }
  if (i !== undefined) { if (it[k]?.[+i]) it[k][+i].t = v; } else it[k] = v;
  if (c === 'reminders') it.notified = false;
  if (c !== 'settings') { it.edited = new Date().toISOString(); if (String(it.title ?? it.name ?? '').trim()) delete it._new; }
  clearTimeout(saveT); saveT = setTimeout(save, 350);
}
function applyFocus() {
  if (!focusKey) return; const el = $(`[data-e="${focusKey}"]`, $('#dlg').open ? $('#dpad') : document); focusKey = null;
  if (el) { el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
}
function cellHtml(c, it, f) {
  const k = `${c}|${it.id}|${f.k}`;
  if (f.t === 'select') return `<select class="cell" data-e="${k}" aria-label="${f.l}">${f.opts.map(([v, l]) => `<option value="${esc(v)}" ${v === (it[f.k] ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  if (['date', 'time', 'color'].includes(f.t)) return `<input type="${f.t}" class="cell" data-e="${k}" value="${esc(it[f.k] || '')}" aria-label="${f.l}">`;
  return ed(c, it.id, f.k, { n: f.t === 'number', ph: f.l });
}
function recHtml(type, id) {
  const sch = S[type], it = rec(sch.c, id); if (!it) return '<p class="meta">This item no longer exists.</p>';
  const fs = sch.f(), props = fs.slice(1).filter(f => !['textarea', 'list'].includes(f.t)), blocks = fs.slice(1).filter(f => ['textarea', 'list'].includes(f.t));
  return `<svg class="lf big" aria-hidden="true"><use href="#leaf"/></svg>${ed(sch.c, id, fs[0].k, { cls: 'big serif', ph: 'Untitled' })}
  ${props.map(f => `<div class="pr"><span class="pl">${f.l}</span><div class="pv">${cellHtml(sch.c, it, f)}</div></div>`).join('')}
  ${blocks.map(f => f.t === 'list' ? `<div class="blk"><div class="pl">${f.l}</div><ul class="cl">${(it[f.k] || []).map((x, i) => `<li><input type="checkbox" data-act="sub" data-t="${type}" data-k="${f.k}" data-id="${id}" data-i="${i}" ${x.done ? 'checked' : ''} aria-label="Done">${ed(sch.c, id, f.k, { i, ph: 'Item' })}</li>`).join('')}</ul><button class="newrow" data-act="liAdd" data-t="${type}" data-id="${id}" data-k="${f.k}">+ Add item</button></div>` : `<div class="blk"><div class="pl">${f.l}</div>${ed(sch.c, id, f.k, { ml: 1, ph: 'Type here…' })}</div>`).join('')}`;
}
function peekRender() { if (peek) { $('#dpad').innerHTML = recHtml(peek.type, peek.id); applyFocus(); } }
function openRec(type, id) {
  peek = { type, id }; if (!$('#dlg').open) $('#dlg').showModal();
  focusKey = `${S[type].c}|${id}|${S[type].f()[0].k}`; peekRender();
}
function addRec(type, preset = {}) {
  const sch = S[type], it = { id: uid(), created: new Date().toISOString(), _new: true };
  for (const f of sch.f()) it[f.k] = f.t === 'list' ? [] : preset[f.k] ?? f.def ?? (f.t === 'number' ? 0 : '');
  if (['task', 'reminder', 'goal'].includes(type)) it.done = false;
  db[sch.c].push(it); save(); render(); openRec(type, it.id);
}
function addChk() { const c = { id: uid(), title: '', done: false, _new: true }; db.checklist.push(c); save(); focusKey = `checklist|${c.id}|title`; render(); }
const refreshAll = () => { render(); peekRender(); };
const scaleTxt = () => [...db.settings.scale].sort((a, b) => b[0] - a[0]).map(([m, l, p]) => `${m} ${l}${p == null ? '' : ' ' + p}`).join('\n');
const scaleBlock = () => `<p class="meta">Grading scale: one grade per line as minimum %, grade, optional points (for example <code>90 A 4</code>). It saves when you click away.</p><div class="ed ml box" contenteditable="${CE}" role="textbox" aria-multiline="true" aria-label="Grading scale" data-ml="1" data-scale="1">${esc(scaleTxt())}</div>`;
function applyScale(txt) {
  const rows = txt.split('\n').map(x => x.trim()).filter(Boolean).map(x => x.match(/^(\d+(?:\.\d+)?)\s*%?\s+(\S+)(?:\s+(\d+(?:\.\d+)?))?$/));
  if (!rows.length || rows.includes(null) || !rows.some(m => +m[1] === 0)) return toast('Each line needs a number and a grade like “90 A 4”, and one line must start at 0 (such as “0 F 0”).', 'err');
  db.settings.scale = rows.map(m => [+m[1], m[2], m[3] === undefined ? null : +m[3]]); save(); toast('Grading scale saved.');
}

function del(type, id) {
  const sch = S[type], item = db[sch.c].find(x => x.id === id); if (!item) return;
  const extra = type === 'subject' ? ' Its topics and quick links are deleted; tasks, exams, grades, goals and resources stay but become unassigned.' : '';
  if (!confirm(`Delete “${itemName(item)}”? This can’t be undone.${extra}`)) return;
  db[sch.c] = db[sch.c].filter(x => x.id !== id);
  if (type === 'subject') { ['tasks', 'exams', 'grades', 'docs', 'goals'].forEach(c => db[c].forEach(x => { if (x.subject === id) x.subject = ''; })); db.topics = db.topics.filter(x => x.subject !== id); db.links = db.links.filter(x => x.subject !== id); if (route()[0] === 'subject') location.hash = '#/subjects'; }
  if ($('#dlg').open) $('#dlg').close();
  save(); refresh(); toast('Deleted.');
}

/* ---------- study timer (time-stamp based, survives tab throttling and reloads) ---------- */
const TM_KEY = 'sg.timer', MODES = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const newTimer = mode => ({ mode, dur: db.settings.dur[mode] * 60, left: db.settings.dur[mode] * 60, endAt: null });
function readTimer() { try { const t = JSON.parse(localStorage.getItem(TM_KEY)); if (t && MODES[t.mode] && t.dur > 0 && (t.endAt === null || isFinite(t.endAt)) && t.left >= 0) return t; } catch { } return null; }
let tm = readTimer() || newTimer('focus');
const saveTimer = () => { try { localStorage.setItem(TM_KEY, JSON.stringify(tm)); } catch { } };
const tLeft = () => tm.endAt ? Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000)) : tm.left;
function notify(title, body) {
  toast(`${title} ${body || ''}`.trim());
  if ('Notification' in window && Notification.permission === 'granted') try { new Notification(title, { body, icon: 'icons/icon-192.png' }); } catch { }
}
function tmFinish() {
  const stored = readTimer();
  if (stored && stored.endAt !== tm.endAt) { tm = stored; return; } // another tab already handled it
  const end = tm.endAt, wasFocus = tm.mode === 'focus';
  if (wasFocus) { db.sessions.push({ id: uid(), end: new Date(end).toISOString(), day: ymd(new Date(end)), secs: tm.dur }); save(); }
  const n = db.sessions.filter(s => s.day === ymd(new Date(end))).length;
  tm = newTimer(wasFocus ? (n % 4 === 0 ? 'long' : 'short') : 'focus'); saveTimer();
  notify(wasFocus ? 'Focus session complete' : 'Break is over', wasFocus ? 'Time for a break.' : 'Ready for another round?');
  if (route()[0] === 'study' || route()[0] === 'home') render();
}
function tick() {
  if (tm.endAt && Date.now() >= tm.endAt) tmFinish();
  const l = tLeft(), c = $('#clock');
  if (c) { c.textContent = mmss(l); $('#tbar').style.width = (100 - l / tm.dur * 100) + '%'; }
  document.title = tm.endAt ? `${mmss(l)} · ${MODES[tm.mode]}` : 'The Study Garden';
}
function tmAct(a) {
  if (a === 'start') { tm.endAt = Date.now() + tm.left * 1000; }
  else if (a === 'pause') { tm.left = tLeft(); tm.endAt = null; }
  else if (a === 'reset') tm = newTimer(tm.mode);
  else tm = newTimer(a);
  saveTimer(); tick(); if (route()[0] === 'study') render();
}

/* ---------- pages ---------- */
const route = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/');
const pages = {};

function miniTask(t) {
  const od = t.due && t.due < today() && !t.done;
  return `<li class="${t.done ? 'done' : ''}"><input type="checkbox" data-act="done" data-t="task" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Complete ${esc(t.title)}">${edt('task', t.id)}${op('task', t.id)}<span class="meta ${od ? 'bad' : ''}">${t.due ? (od ? 'Overdue · ' : '') + fmtD(t.due) : ''}</span></li>`;
}
function examLine(e) {
  const n = daysTo(e.date), prep = e.prep || [], d = prep.filter(x => x.done).length;
  return `<li>${edt('exam', e.id)}${op('exam', e.id)} ${chip(subj(e.subject))}<span class="meta ${n <= 3 ? 'warn' : ''}">${rel(n)} · ${fmtD(e.date)}${prep.length ? ` · ${d}/${prep.length} prepared` : ''}</span></li>`;
}
function dayCell(ds, mode, monthRef) {
  const items = dayItems(ds), d = parse(ds), max = mode === 'month' ? 3 : mode === 'dash' ? 4 : 99;
  const label = mode === 'month' ? d.getDate() : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', ...(mode === 'week' ? { month: 'short' } : {}) });
  return `<div class="day ${ds === today() ? 'today' : ''} ${mode === 'month' && d.getMonth() !== monthRef ? 'out' : ''}" data-act="add" data-t="event" data-date="${ds}"><div class="dh"><span class="dn">${label}</span><button class="addday" data-act="add" data-t="event" data-date="${ds}" aria-label="Add event on ${fmtD(ds)}">+</button></div>${items.slice(0, max).map(i => `<button class="ci ${i.t} ${i.done ? 'done' : ''}" data-act="edit" data-t="${i.t}" data-id="${i.id}" title="${i.t}: ${esc(i.title)}">${i.time ? fmtT(i.time) + ' ' : ''}${esc(i.title)}</button>`).join('')}${items.length > max ? `<button class="more" data-act="weekOf" data-date="${ds}">+${items.length - max} more</button>` : ''}</div>`;
}

const bookIc = '<svg class="bookic" aria-hidden="true"><use href="#book"/></svg>';
const galleryCard = (s, acts) => { const pos = [...s.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 100, g = avgOf(db.grades.filter(x => x.subject === s.id)); return `<div class="gc" style="--c:${col(s)}"><a href="#/subject/${s.id}"><img src="assets/banner.svg" alt="" loading="lazy" style="object-position:${pos}% 50%"><b>${esc(s.name)}</b><small>${g == null ? 'No grades yet' : fmtP(g) + ' · ' + letter(g)} · ${openTasks().filter(t => t.subject === s.id).length} open tasks</small></a>${acts ? `<div class="row"><button class="lnk" data-act="edit" data-t="subject" data-id="${s.id}">Edit</button>${trash('subject', s.id, s.name)}</div>` : ''}</div>`; };
const menuHtml = cur => PAGES.map(([k, l]) => `<a href="#/${k}" ${k === cur ? 'class="on" aria-current="page"' : ''}>${leaf}${l}${k === 'tasks' && overdue().length ? `<small class="badge" title="Overdue tasks">${overdue().length}</small>` : ''}</a>`).join('');
pages.home = cur => {
  const h = new Date().getHours(), hi = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const tb = { all: ['All Tasks', 'doc', () => true], overdue: ['Overdue', 'hist', t => !t.done && t.due && t.due < today()], done: ['Completed', 'chk', t => t.done] };
  const list = db.tasks.filter(tb[ui.dtab][2]).sort((a, b) => (a.done - b.done) || sorters.due(a, b)).slice(0, 8);
  const exams = db.exams.filter(e => e.date >= today()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const rem = db.reminders.filter(r => !r.done).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 5);
  const ws0 = weekStartOf(today()), wk = [...Array(7)].map((_, i) => dayCell(addDays(ws0, i), 'dash')).join('');
  const all = avgOf(db.grades), ft = secsWhere(s => s.day === today()), fw = secsWhere(s => s.day >= weekStartOf(today()));
  const todo = `<div class="box"><div class="pills">${Object.entries(tb).map(([k, [l, ic]]) => `<button class="pill ${ui.dtab === k ? 'on' : ''}" data-act="dtab" data-v="${k}"><svg class="ic"><use href="#${ic}"/></svg>${l}</button>`).join('')}</div><div class="tw"><table class="plain"><thead><tr><th class="cb"><svg class="ic"><use href="#chk"/></svg></th><th>Task</th></tr></thead><tbody>${list.map(t => { const od = !t.done && t.due && t.due < today(); return `<tr class="${t.done ? 'done' : ''}"><td class="cb"><input type="checkbox" data-act="done" data-t="task" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Complete ${esc(t.title)}"></td><td><svg class="ic dim"><use href="#doc"/></svg> ${edt('task', t.id)}${op('task', t.id)} ${chip(subj(t.subject))}${t.due ? ` <span class="meta ${od ? 'bad' : ''}">${od ? 'Overdue · ' : ''}${fmtD(t.due)}</span>` : ''}</td></tr>`; }).join('') || '<tr><td></td><td class="meta">Nothing in this view.</td></tr>'}</tbody></table></div><button class="newrow" data-act="add" data-t="task">+ New task</button></div>`;
  return `<header class="hero">${bookIc}<h1 class="serif">${ed('settings', '_', 'title', { ph: 'The study garden' })}</h1><p class="meta">${hi}. ${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p><div class="scratch">${ed('settings', '_', 'scratch', { ml: 1, ph: 'Write anything here. This whole page is yours to type on…' })}</div></header>
  <div class="hbtns"><div><button class="btn" data-act="add" data-t="task">Add Task</button></div><div><button class="btn" data-act="add" data-t="reminder">Add Reminder</button></div></div>
  <div class="cols"><aside><div class="menu-title serif">Menu</div><nav class="menu" aria-label="Menu">${menuHtml(cur)}</nav><img class="arch" src="assets/arch.svg" alt="" width="200" height="260"></aside><div>
  ${panel('To-do List', todo, '<a class="more-link" href="#/tasks">All activities</a>')}
  ${panel('Subjects', db.subjects.length ? `<div class="gallery">${db.subjects.map(s => galleryCard(s)).join('')}</div>` : empty('Add the subjects you’re studying.', ['subject', 'Add subject']), '<a class="more-link" href="#/subjects">Manage</a>')}
  ${panel('Upcoming Exams', exams.length ? `<ul class="list">${exams.map(examLine).join('')}</ul>` : empty('No exams coming up.', ['exam', 'Add exam']), '<a class="more-link" href="#/exams">Exam tracker</a>')}
  ${panel('Reminders', rem.length ? `<ul class="list">${rem.map(r => `<li><input type="checkbox" data-act="done" data-t="reminder" data-id="${r.id}" aria-label="Complete ${esc(r.title)}">${edt('reminder', r.id)}${op('reminder', r.id)}<span class="meta ${r.date < today() ? 'bad' : ''}">${fmtD(r.date)} ${fmtT(r.time)}</span></li>`).join('')}</ul>` : empty('No reminders.', ['reminder', 'Add reminder']), '<a class="more-link" href="#/reminders">All</a>')}
  ${panel('Weekly overview', `<div class="wk">${wk}</div>`, '<a class="more-link" href="#/planner">Weekly planner</a>')}
  ${panel('Study statistics', `<dl class="stats"><dt>Focus today</dt><dd>${dur(ft)}</dd><dt>Focus this week</dt><dd>${dur(fw)}</dd><dt>Day streak</dt><dd>${streak()}</dd><dt>Open tasks</dt><dd>${openTasks().length}</dd><dt>Average grade</dt><dd>${all == null ? '—' : fmtP(all) + ' · ' + letter(all)}</dd></dl>`)}
  ${panel('Study Hub', `<p class="clockmini">${mmss(tLeft())}</p><p class="meta">${MODES[tm.mode]}${tm.endAt ? ' · running' : ''}</p><div class="btns"><a class="btn" href="#/study">Open Study Hub</a></div>`)}
  </div></div>`;
};

const sorters = {
  due: (a, b) => (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : PRI.indexOf(b.priority) - PRI.indexOf(a.priority),
  pri: (a, b) => PRI.indexOf(b.priority) - PRI.indexOf(a.priority) || sorters.due(a, b),
  new: (a, b) => (b.created || '').localeCompare(a.created || ''),
  title: (a, b) => String(a.title).localeCompare(String(b.title))
};
const tabs = { all: ['All Tasks', t => true], today: ['Today', t => !t.done && t.due === today()], upcoming: ['Upcoming', t => !t.done && t.due > today()], overdue: ['Overdue', t => !t.done && t.due && t.due < today()], done: ['Completed', t => t.done] };
function taskList() {
  const q = ui.q.toLowerCase(), f = tabs[ui.tab][1];
  const list = db.tasks.filter(f).filter(t => (!ui.subj || t.subject === ui.subj) && [t.title, t.desc, t.notes].join(' ').toLowerCase().includes(q)).sort(sorters[ui.sort]);
  if (!list.length) return empty(db.tasks.length ? 'No tasks match this view.' : 'No tasks yet. Add your first one.', db.tasks.length ? null : ['task', 'Add Task']);
  return `<div class="tw"><table><thead><tr><th class="cb"><span class="sr">Done</span></th><th>Task</th><th>Subject</th><th>Due</th><th>Priority</th><th><span class="sr">Delete</span></th></tr></thead><tbody>${list.map(t => {
    const od = !t.done && t.due && t.due < today(), s = t.subs || [];
    return `<tr class="${t.done ? 'done' : ''}"><td class="cb"><input type="checkbox" data-act="done" data-t="task" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Complete ${esc(t.title)}"></td><td>${edt('task', t.id)}${op('task', t.id)}<div class="sub">${ed('tasks', t.id, 'desc', { ml: 1, ph: 'Add a description…' })}</div><div class="subs">${s.map((x, i) => `<span><input type="checkbox" data-act="sub" data-t="task" data-k="subs" data-id="${t.id}" data-i="${i}" ${x.done ? 'checked' : ''} aria-label="Done"> ${ed('tasks', t.id, 'subs', { i, ph: 'Subtask' })}</span>`).join('')}<button class="lnk meta" data-act="liAdd" data-t="task" data-id="${t.id}" data-k="subs">+ subtask</button></div></td><td>${chip(subj(t.subject))}</td><td><input type="date" class="cell ${od ? 'bad' : ''}" data-e="tasks|${t.id}|due" value="${esc(t.due || '')}" aria-label="Due date"></td><td><select class="cell p${Math.max(0, PRI.indexOf(t.priority))}" data-e="tasks|${t.id}|priority" aria-label="Priority">${PRI.map(p => `<option ${p === t.priority ? 'selected' : ''}>${p}</option>`).join('')}</select></td><td class="ra">${trash('task', t.id, t.title)}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
pages.tasks = () => `<header class="ph"><h1 class="serif">Activities</h1><button class="btn" data-act="add" data-t="task">Add Task</button></header>
  <div class="tabs" role="tablist">${Object.entries(tabs).map(([k, [l, f]]) => `<button role="tab" aria-selected="${ui.tab === k}" class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}">${l} <small>${db.tasks.filter(f).length}</small></button>`).join('')}</div>
  <div class="bar2"><input type="search" id="tq" placeholder="Search tasks" aria-label="Search tasks" value="${esc(ui.q)}"><select id="tsubj" aria-label="Filter by subject">${[['', 'All subjects'], ...subjOpts().slice(1)].map(([v, l]) => `<option value="${esc(v)}" ${v === ui.subj ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><select id="tsort" aria-label="Sort tasks">${[['due', 'Sort: due date'], ['pri', 'Sort: priority'], ['new', 'Sort: newest'], ['title', 'Sort: title']].map(([v, l]) => `<option value="${v}" ${v === ui.sort ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div id="tlist">${taskList()}</div>`;

pages.reminders = () => {
  const r = [...db.reminders].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const row = x => `<li class="${x.done ? 'done' : ''}"><input type="checkbox" data-act="done" data-t="reminder" data-id="${x.id}" ${x.done ? 'checked' : ''} aria-label="Complete ${esc(x.title)}"><div>${edt('reminder', x.id)}${op('reminder', x.id)}<div class="sub">${ed('reminders', x.id, 'desc', { ml: 1, ph: 'Add a description…' })}</div></div><span class="meta"><input type="date" class="cell ${!x.done && x.date < today() ? 'bad' : ''}" data-e="reminders|${x.id}|date" value="${esc(x.date || '')}" aria-label="Date"><input type="time" class="cell" data-e="reminders|${x.id}|time" value="${esc(x.time || '')}" aria-label="Time"></span>${trash('reminder', x.id, x.title)}</li>`;
  const up = r.filter(x => !x.done), dn = r.filter(x => x.done);
  return `<header class="ph"><h1 class="serif">Reminders</h1><button class="btn" data-act="add" data-t="reminder">Add Reminder</button></header>
  <p class="meta">${alertState()}</p>
  ${panel('Upcoming', up.length ? `<ul class="list big">${up.map(row).join('')}</ul>` : empty('No upcoming reminders.', ['reminder', 'Add Reminder']))}
  ${dn.length ? panel('Completed', `<ul class="list big">${dn.map(row).join('')}</ul>`) : ''}`;
};
function alertState() {
  if (!('Notification' in window)) return 'This browser does not support notifications. Reminders still appear inside the app.';
  const p = Notification.permission;
  if (p === 'granted') return 'Browser alerts are on. They only fire while The Study Garden is open in a browser tab or installed window.';
  if (p === 'denied') return 'Browser alerts are blocked for this site. Reminders still appear inside the app; change the permission in your browser’s site settings to turn alerts on.';
  return 'Want a pop-up when a reminder or timer is due? <button class="lnk" data-act="alerts">Enable browser alerts</button> (they only fire while the app is open).';
}
function checkReminders() {
  const now = new Date(), nowS = ymd(now) + 'T' + pad(now.getHours()) + ':' + pad(now.getMinutes());
  let ch = false;
  db.reminders.forEach(r => { if (!r.done && !r.notified && r.date && (r.date + 'T' + (r.time || '00:00')) <= nowS) { r.notified = true; ch = true; notify('Reminder', r.title); } });
  if (ch) { save(); if (['home', 'reminders'].includes(route()[0])) render(); }
}

function calBody() {
  const c = ui.cal, ml = parse(c.anchor);
  if (c.mode === 'month') {
    const first = addDays(c.anchor, 1 - ml.getDate()), start = weekStartOf(first), n = new Date(ml.getFullYear(), ml.getMonth() + 1, 0).getDate();
    const rows = Math.ceil((parse(first).getDate() - 1 + ((parse(first).getDay() - ws() + 7) % 7) + n) / 7);
    return `<div class="cal month" role="grid"><div class="chead">${[...Array(7)].map((_, i) => `<div>${weekdays[(ws() + i) % 7]}</div>`).join('')}</div>${[...Array(rows * 7)].map((_, i) => dayCell(addDays(start, i), 'month', ml.getMonth())).join('')}</div>`;
  }
  const s = weekStartOf(c.anchor);
  return `<div class="cal weekv">${[...Array(7)].map((_, i) => dayCell(addDays(s, i), 'week')).join('')}</div>`;
}
function calTitle() {
  const c = ui.cal; if (c.mode === 'month') return parse(c.anchor).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const s = weekStartOf(c.anchor); return fmtD(s) + ' – ' + fmtD(addDays(s, 6));
}
pages.schedule = () => { ui.cal.mode = 'month'; return calPage('Schedule'); };
pages.planner = () => { ui.cal.mode = 'week'; return calPage('Weekly Planner'); };
function calPage(title) {
  return `<header class="ph"><h1 class="serif">${title}</h1><button class="btn" data-act="add" data-t="event" data-date="${today()}">Add Event</button></header>
  <div class="bar2"><button class="btn ghost" data-act="calNav" data-v="-1" aria-label="Previous">←</button><button class="btn ghost" data-act="calNav" data-v="0">Today</button><button class="btn ghost" data-act="calNav" data-v="1" aria-label="Next">→</button><h2 class="serif cal-t">${calTitle()}</h2><span class="grow"></span><a class="btn ghost ${ui.cal.mode === 'month' ? 'on' : ''}" href="#/schedule">Month</a><a class="btn ghost ${ui.cal.mode === 'week' ? 'on' : ''}" href="#/planner">Week</a></div>
  <p class="legend"><span class="ci event">Event</span><span class="ci exam">Exam</span><span class="ci reminder">Reminder</span><span class="ci task">Task due</span></p>${calBody()}`;
}

pages.study = () => {
  const l = tLeft(), d = db.settings.dur, hist = [...db.sessions].sort((a, b) => b.end.localeCompare(a.end));
  const url = safeUrl(db.settings.music), emb = url && ytEmbed(url);
  return `<header class="ph"><h1 class="serif">Study Hub</h1></header><div class="dash"><div class="col">
  ${panel('Focus timer', `<div class="modes">${Object.entries(MODES).map(([k, v]) => `<button class="${tm.mode === k ? 'on' : ''}" data-act="tm" data-v="${k}" ${tm.endAt && tm.mode !== k ? 'data-confirm="1"' : ''}>${v}</button>`).join('')}</div><div class="clock serif" id="clock" aria-live="off">${mmss(l)}</div><div class="track"><span id="tbar" style="width:${100 - l / tm.dur * 100}%"></span></div><div class="btns c">${tm.endAt ? '<button class="btn" data-act="tm" data-v="pause">Pause</button>' : `<button class="btn" data-act="tm" data-v="start">${l < tm.dur ? 'Resume' : 'Start'}</button>`}<button class="btn ghost" data-act="tm" data-v="reset">Reset</button></div>
  <form id="durForm" class="durs"><label>Focus <input type="number" name="focus" min="1" max="180" value="${d.focus}"></label><label>Short break <input type="number" name="short" min="1" max="180" value="${d.short}"></label><label>Long break <input type="number" name="long" min="1" max="180" value="${d.long}"></label><button class="btn ghost">Save durations</button></form><p class="meta">Only completed focus sessions are logged. ${alertState()}</p>`)}
  ${panel('Study music', `${emb ? `<div class="player"><iframe src="${emb}" title="Study music" allow="autoplay; encrypted-media" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>` : ''}<form id="musicForm" class="bar2"><input type="url" name="url" placeholder="YouTube video or playlist link" aria-label="Music link" value="${esc(db.settings.music)}"><button class="btn">Save</button>${db.settings.music ? '<button type="button" class="btn ghost" data-act="rmMusic">Remove</button>' : ''}</form><p class="meta">${url && !emb ? `This link can’t be played inside the app (only YouTube is supported). <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open it in a new tab</a>.` : 'YouTube videos and playlists play here. Other links, including Spotify, can’t be embedded.'}</p>`)}
  </div><div class="col narrow">
  ${panel('Session tracking', `<dl class="stats"><dt>Focus sessions</dt><dd>${db.sessions.length}</dd><dt>Total focus time</dt><dd>${dur(secsWhere(() => 1))}</dd><dt>Today</dt><dd>${dur(secsWhere(s => s.day === today()))}</dd><dt>This week</dt><dd>${dur(secsWhere(s => s.day >= weekStartOf(today())))}</dd><dt>Day streak</dt><dd>${streak()}</dd></dl>`)}
  ${panel('Study checklist', `<ul class="list">${db.checklist.map(c => `<li class="${c.done ? 'done' : ''}"><input type="checkbox" data-act="chk" data-id="${c.id}" ${c.done ? 'checked' : ''} aria-label="${esc(c.title)}">${ed('checklist', c.id, 'title', { ph: 'Item', enter: 'chk' })}${trash('checklist', c.id, c.title)}</li>`).join('') || '<li class="meta">Add what you need for this session.</li>'}</ul><button class="newrow" data-act="chkAdd">+ New item</button>${db.checklist.some(c => c.done) ? '<button class="btn ghost" data-act="clearChk">Clear completed</button>' : ''}`)}
  ${panel('Session history', hist.length ? `<ul class="list">${hist.slice(0, 8).map(s => `<li><span>${new Date(s.end).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span><span class="meta">${dur(s.secs)} focus</span>${trash('session', s.id, 'session')}</li>`).join('')}</ul>` : '<p class="meta">Completed focus sessions will appear here.</p>')}
  </div></div>`;
};
function ytEmbed(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www|m|music)\./, ''), l = x.searchParams.get('list'); let v = null;
    if (h === 'youtu.be') v = x.pathname.slice(1);
    else if (h === 'youtube.com') v = x.pathname === '/watch' ? x.searchParams.get('v') : ['embed', 'shorts', 'live'].includes(x.pathname.split('/')[1]) ? x.pathname.split('/')[2] : null; else return null;
    const okL = l && /^[\w-]+$/.test(l);
    if (v && /^[\w-]{6,15}$/.test(v)) return `https://www.youtube-nocookie.com/embed/${v}${okL ? '?list=' + l : ''}`;
    if (okL) return `https://www.youtube-nocookie.com/embed/videoseries?list=${l}`;
  } catch { } return null;
}

const gpanel = (ic, title, btn, body) => `<section class="gp"><div class="gph"><h2 class="serif"><svg class="ic g"><use href="#${ic}"/></svg>${title}</h2>${btn}</div>${body}</section>`;
const nb = (t, sid = '') => `<button class="nb" data-act="add" data-t="${t}" ${sid ? `data-subject="${sid}"` : ''}>New</button>`;
function gradeTable(list, withS = false, sid = '') {
  const rows = [...list].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(g => { const p = pct(g), pt = points(p); return `<tr><td>${edt('grade', g.id)}${op('grade', g.id)}<div class="sub">${ed('grades', g.id, 'notes', { ml: 1, ph: 'Notes' })}</div></td>${withS ? `<td>${chip(subj(g.subject))}</td>` : ''}<td class="num">${ed('grades', g.id, 'marks', { n: 1, ph: '0' })}</td><td class="num">${ed('grades', g.id, 'total', { n: 1, ph: '0' })}</td><td>${fmtP2(p)}</td><td>${letter(p)}</td><td class="num">${pt ?? '—'}</td><td class="ra">${trash('grade', g.id, g.title)}</td></tr>`; }).join('');
  return `<div class="tw"><table><thead><tr><th>Assessment</th>${withS ? '<th>Subject</th>' : ''}<th class="num">Marks</th><th class="num">Total</th><th>Percentage</th><th>Grade</th><th class="num">Grade Points</th><th></th></tr></thead><tbody>${rows}</tbody></table></div><button class="newrow" data-act="add" data-t="grade" ${sid ? `data-subject="${sid}"` : ''}>+ New grade</button><div class="avg"><small>AVERAGE</small> ${fmtG(gpaOf(list))}</div>`;
}
pages.gpa = () => {
  const gl = db.grades.filter(g => !ui.gsubj || g.subject === ui.gsubj), all = avgOf(db.grades);
  return `<header class="ph"><h1 class="serif">GPA</h1></header>
  <div class="prop"><span>↗ Average</span><b>${all == null ? 'Empty' : fmtP(all) + ' · ' + letter(all)}</b></div><div class="prop"><span>↗ GPA</span><b>${fmtG(gpaOf(db.grades))}</b></div>
  ${gpanel('book', 'Grades', nb('grade', ui.gsubj), `<div class="bar2"><select id="gsubj" aria-label="Filter by subject">${[['', 'All subjects'], ...subjOpts().slice(1)].map(([v, l]) => `<option value="${esc(v)}" ${v === ui.gsubj ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div><p class="meta">Percentage averages count every assessment equally. Grade points come from your grading scale.</p>${gradeTable(gl, true, ui.gsubj)}${scaleBlock()}`)}`;
};
pages.subjects = () => `<header class="ph"><h1 class="serif">Subjects</h1><button class="btn" data-act="add" data-t="subject">Add Subject</button></header>${db.subjects.length ? `<div class="gallery">${db.subjects.map(s => galleryCard(s, true)).join('')}</div>` : empty('Add the subjects you’re studying.', ['subject', 'Add subject'])}`;
pages.subject = () => {
  const s = subj(route()[1]); if (!s) return empty('That subject no longer exists. <a href="#/subjects">Back to subjects</a>');
  const mine = c => db[c].filter(x => x.subject === s.id), gl = mine('grades'), av = avgOf(gl), gp = gpaOf(gl), sid = s.id;
  const t = mine('tasks').sort(sorters.due), e = mine('exams').sort((a, b) => a.date.localeCompare(b.date));
  const nr = (ty, label) => `<button class="newrow" data-act="add" data-t="${ty}" data-subject="${sid}">+ ${label}</button>`;
  const docs = mine('docs');
  return `<header class="ph"><h1 class="serif">${edt('subject', sid)}</h1><div class="btns"><button class="btn ghost" data-act="edit" data-t="subject" data-id="${sid}">Edit</button>${trash('subject', sid, s.name)}</div></header>
  <div class="prop"><span>↗ Average</span><b>${av == null ? 'Empty' : fmtP(av) + ' · ' + letter(av)}</b></div><div class="prop"><span>↗ Grade Points</span><b>${fmtG(gp) === '—' ? 'Empty' : fmtG(gp)}</b></div>
  <h2 class="bar plain serif" style="margin-top:26px">Notes</h2><div class="box">${mine('topics').map(x => `<details><summary>${esc(x.title)}</summary><div class="tbody">${ed('topics', x.id, 'body', { ml: 1, ph: 'Write notes…' })}<div class="row"><button class="lnk" data-act="edit" data-t="topic" data-id="${x.id}">Edit</button>${trash('topic', x.id, x.title)}</div></div></details>`).join('')}${nr('topic', 'New topic')}</div>
  <div class="two"><div><h2 class="bar plain serif">Class Goals</h2><div class="box"><ul class="cl">${mine('goals').map(g => `<li class="${g.done ? 'done' : ''}"><input type="checkbox" data-act="done" data-t="goal" data-id="${g.id}" ${g.done ? 'checked' : ''} aria-label="Complete ${esc(g.title)}">${edt('goal', g.id)}${op('goal', g.id)}</li>`).join('')}</ul>${nr('goal', 'New goal')}</div></div>
  <div><h2 class="bar plain serif">Quick Links</h2><div class="box"><ul class="bul">${mine('links').map(l => `<li><a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">${esc(l.title || l.url)}</a> <button class="ib op" data-act="edit" data-t="link" data-id="${l.id}" aria-label="Edit link">✎</button>${trash('link', l.id, l.title || l.url)}</li>`).join('')}</ul>${nr('link', 'New link')}</div></div></div>
  ${gpanel('doc', 'Document Hub', nb('doc', sid), `<div class="tw"><table><thead><tr><th>Doc name</th><th>Category</th><th>URL</th><th></th></tr></thead><tbody>${docs.map(d => { const u = safeUrl(d.url); return `<tr><td>${edt('doc', d.id)}${op('doc', d.id)}</td><td><span class="tag">${esc(d.cat || 'Other')}</span></td><td>${ed('docs', d.id, 'url', { ph: 'https://…' })}${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener noreferrer" aria-label="Open link">↗</a>` : ''}</td><td class="ra">${trash('doc', d.id, d.title)}</td></tr>`; }).join('')}</tbody></table></div>${nr('doc', 'New doc')}`)}
  ${gpanel('book', 'Grades', nb('grade', sid), gradeTable(gl, false, sid))}
  ${panel('Tasks', t.length ? `<ul class="list">${t.map(miniTask).join('')}</ul>` : '<p class="meta">No tasks for this subject.</p>', `<button class="more-link" data-act="add" data-t="task" data-subject="${sid}">Add task</button>`)}
  ${panel('Exams', e.length ? `<ul class="list">${e.map(examLine).join('')}</ul>` : '<p class="meta">No exams for this subject.</p>', `<button class="more-link" data-act="add" data-t="exam" data-subject="${sid}">Add exam</button>`)}
  <details class="notebar"><summary class="serif">Note</summary><p>${ed('subjects', sid, 'desc', { ml: 1, ph: 'Write a note about this subject…' })}</p></details>`;
};

pages.exams = () => {
  const up = db.exams.filter(e => e.date >= today()).sort((a, b) => a.date.localeCompare(b.date)), past = db.exams.filter(e => e.date < today()).sort((a, b) => b.date.localeCompare(a.date));
  const card = e => { const n = daysTo(e.date), prep = e.prep || [], d = prep.filter(x => x.done).length; return `<article class="xcard"><div class="cd ${n >= 0 && n <= 3 ? 'warn' : ''}"><b class="serif">${n >= 0 ? n : '—'}</b><span>${n === 0 ? 'today' : n === 1 ? 'day left' : n > 0 ? 'days left' : 'finished'}</span></div><div class="xb"><h3>${edt('exam', e.id)}${op('exam', e.id)}</h3><p class="meta"><input type="date" class="cell" data-e="exams|${e.id}|date" value="${esc(e.date || '')}" aria-label="Exam date"> ${chip(subj(e.subject))}</p><p>${ed('exams', e.id, 'desc', { ml: 1, ph: 'Add a description…' })}</p>${prep.length ? `<div class="track sm"><span style="width:${d / prep.length * 100}%"></span></div><ul class="list">${prep.map((x, i) => `<li class="${x.done ? 'done' : ''}"><input type="checkbox" data-act="sub" data-t="exam" data-k="prep" data-id="${e.id}" data-i="${i}" ${x.done ? 'checked' : ''} aria-label="Done"> ${ed('exams', e.id, 'prep', { i, ph: 'Item' })}</li>`).join('')}</ul>` : ''}<button class="lnk meta" data-act="liAdd" data-t="exam" data-id="${e.id}" data-k="prep">+ Add preparation item</button><p class="sub">${ed('exams', e.id, 'notes', { ml: 1, ph: 'Notes…' })}</p></div>${trash('exam', e.id, e.title)}</article>`; };
  return `<header class="ph"><h1 class="serif">Exams</h1><button class="btn" data-act="add" data-t="exam">Add Exam</button></header>${up.length ? up.map(card).join('') : empty('No upcoming exams.', ['exam', 'Add exam'])}${past.length ? panel('Past exams', past.map(card).join('')) : ''}`;
};
pages.goals = () => {
  const card = g => { const p = Math.max(0, Math.min(100, +g.progress || 0)), n = g.target ? daysTo(g.target) : null; return `<article class="gcard ${g.done ? 'done' : ''}"><h3 class="serif">${ed('goals', g.id, 'title', { ph: 'Untitled' })}</h3><p class="meta">${esc(g.cat || 'Other')}${g.target ? ` · target ${fmtD(g.target)}${!g.done ? ` (${rel(n).toLowerCase()})` : ''}` : ''}</p><p>${ed('goals', g.id, 'desc', { ml: 1, ph: 'Add a description…' })}</p><div class="track sm"><span style="width:${p}%"></span></div><label class="prog">Progress <input type="range" min="0" max="100" value="${p}" data-act="gprog" data-id="${g.id}" ${g.done ? 'disabled' : ''} aria-label="Progress for ${esc(g.title)}"> <output>${p}%</output></label><div class="row"><button class="btn ghost" data-act="done" data-t="goal" data-id="${g.id}">${g.done ? 'Undo complete' : 'Mark complete'}</button><button class="lnk" data-act="edit" data-t="goal" data-id="${g.id}">Edit</button>${trash('goal', g.id, g.title)}</div></article>`; };
  return `<header class="ph"><h1 class="serif">Goals</h1><button class="btn" data-act="add" data-t="goal">Add Goal</button></header>${db.goals.length ? `<div class="gcards">${db.goals.map(card).join('')}</div>` : empty('Plant a goal and watch it grow.', ['goal', 'Add goal'])}`;
};
function docList() {
  const q = ui.dq.toLowerCase(), l = db.docs.filter(d => (!ui.dcat || d.cat === ui.dcat) && [d.title, d.desc, d.cat, subj(d.subject)?.name].join(' ').toLowerCase().includes(q));
  if (!l.length) return empty(db.docs.length ? 'No resources match.' : 'Save links to notes, slides, flashcards and videos.', db.docs.length ? null : ['doc', 'Add resource']);
  return `<div class="tw"><table><thead><tr><th>Name</th><th>Category</th><th>Subject</th><th>Link</th><th></th></tr></thead><tbody>${l.map(d => { const u = safeUrl(d.url); return `<tr><td>${edt('doc', d.id)}${op('doc', d.id)}${d.desc ? `<div class="sub">${esc(d.desc)}</div>` : ''}</td><td><span class="tag">${esc(d.cat || 'Other')}</span></td><td>${chip(subj(d.subject))}</td><td>${ed('docs', d.id, 'url', { ph: 'https://…' })}${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener noreferrer" aria-label="Open link">↗</a>` : ''}</td><td class="ra">${trash('doc', d.id, d.title)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
pages.docs = () => gpanel('doc', 'Document Hub', nb('doc'), `<div class="bar2"><input type="search" id="dq" placeholder="Search resources" aria-label="Search resources" value="${esc(ui.dq)}"><select id="dcat" aria-label="Filter by category"><option value="">All categories</option>${DOC_CATS.map(c => `<option ${c === ui.dcat ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div id="dlist">${docList()}</div>`);
function noteList() {
  const q = ui.nq.toLowerCase(), l = [...db.notes].filter(n => [n.title, n.body].join(' ').toLowerCase().includes(q)).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  if (!l.length) return empty(db.notes.length ? 'No notes match.' : 'A blank page. What’s on your mind?', db.notes.length ? null : ['note', 'Add thought']);
  return `<div class="notes">${l.map(n => `<article class="note"><header>${edt('note', n.id)}${op('note', n.id)}${trash('note', n.id, n.title || 'note')}</header><time class="meta">${n.created ? new Date(n.created).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : ''}${n.edited ? ' (edited)' : ''}</time><p>${ed('notes', n.id, 'body', { ml: 1, ph: 'Write here…' })}</p></article>`).join('')}</div>`;
}
pages.notes = () => `<header class="ph"><h1 class="serif">Brain Dump</h1><button class="btn" data-act="add" data-t="note">Add Thought</button></header><div class="bar2"><input type="search" id="nq" placeholder="Search notes" aria-label="Search notes" value="${esc(ui.nq)}"></div><div id="nlist">${noteList()}</div>`;
pages.settings = () => `<header class="ph"><h1 class="serif">Settings & Backup</h1></header>
  ${panel('Your data', `<p>Everything is stored in this browser on this device. It does not sync between devices and is never sent to a server. Clearing site data erases it, so export a backup regularly.</p><div class="btns"><button class="btn" data-act="export">Export backup (JSON)</button><button class="btn ghost" data-act="import">Import backup</button><input type="file" id="impFile" accept="application/json,.json" hidden></div><p class="meta">Importing checks the file first and asks before replacing anything. The data you had is kept as a safety copy in this browser.</p>`)}
  ${panel('Preferences', `<div class="bar2"><label>Week starts on <select id="wstart"><option value="1" ${ws() === 1 ? 'selected' : ''}>Monday</option><option value="0" ${ws() === 0 ? 'selected' : ''}>Sunday</option></select></label><a class="btn ghost" href="#/gpa">Grading scale</a></div>`)}
  ${panel('Reset', '<p>Permanently delete everything stored by The Study Garden in this browser.</p><button class="btn ghost danger" data-act="reset">Delete all data</button>')}`;

/* ---------- render + events ---------- */
function crumbs(p, r) {
  const root = '<svg class="bk" aria-hidden="true"><use href="#book"/></svg><a href="#/home">The study garden</a>';
  if (p === 'home') return root;
  if (p === 'subject') return `${root}<span>/</span><a href="#/subjects">Subjects</a><span>/</span><span class="cur">${esc(subj(r[1])?.name || 'Subject')}</span>`;
  return `${root}<span>/</span><span class="cur">${esc(Object.fromEntries(PAGES)[p] || 'Page')}</span>`;
}
function closeDrawer() { $('#drawer').classList.remove('open'); $('.menu-btn').setAttribute('aria-expanded', 'false'); }
function render() {
  const r = route(), p = pages[r[0]] ? r[0] : 'home', y = scrollY, cur = p === 'subject' ? 'subjects' : p;
  $('#view').innerHTML = (p === 'home' ? '<img class="cover" src="assets/banner.svg" alt="">' : '') + `<div class="in ${p === 'home' ? 'h' : ''}">${pages[p](cur)}</div>`;
  $('#drawerMenu').innerHTML = `<a href="#/home">${leaf}The study garden</a>` + menuHtml(cur); $('#crumbs').innerHTML = crumbs(p, r);
  $('#notice').innerHTML = loadNote ? `<p class="warnbox">${esc(loadNote)} <button class="lnk" data-act="dismiss">Dismiss</button></p>` : '';
  scrollTo(0, y); tick(); if (!$('#dlg').open) applyFocus();
}
const refresh = render;
const rerender = (sel, fn) => { const e = $(sel); if (e) e.innerHTML = fn(); };

document.addEventListener('click', e => {
  if (!e.target.closest('#drawer,[data-act=drawer]')) closeDrawer();
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, t = el.dataset.t, id = el.dataset.id, v = el.dataset.v;
  if (el.matches('input[type=checkbox],input[type=range]')) return; // handled on change
  if (el.tagName === 'DIV' && e.target.closest('button,a,input')) return;
  if (a === 'add') addRec(t, { date: el.dataset.date || today(), due: el.dataset.date || '', subject: el.dataset.subject || undefined });
  else if (a === 'edit') openRec(t, id);
  else if (a === 'delPeek') { if (peek) del(peek.type, peek.id); }
  else if (a === 'chkAdd') addChk();
  else if (a === 'liAdd') { const it = rec(S[t].c, id); if (it) { (it[el.dataset.k] ||= []).push({ t: '', done: false }); save(); focusKey = `${S[t].c}|${id}|${el.dataset.k}|${it[el.dataset.k].length - 1}`; refreshAll(); } }
  else if (a === 'del') { if (t === 'checklist' || t === 'session') { db[t === 'session' ? 'sessions' : 'checklist'] = db[t === 'session' ? 'sessions' : 'checklist'].filter(x => x.id !== id); save(); render(); } else del(t, id); }
  else if (a === 'drawer') { const d = $('#drawer').classList.toggle('open'); el.setAttribute('aria-expanded', d); }
  else if (a === 'dtab') { ui.dtab = v; render(); }
  else if (a === 'closeDlg') $('#dlg').close();
  else if (a === 'tab') { ui.tab = v; render(); }
  else if (a === 'weekOf') { ui.cal.anchor = el.dataset.date; if (location.hash === '#/planner') render(); else location.hash = '#/planner'; }
  else if (a === 'calNav') { const c = ui.cal; if (v === '0') c.anchor = today(); else if (c.mode === 'week') c.anchor = addDays(c.anchor, 7 * +v); else { const d = parse(c.anchor); d.setDate(1); d.setMonth(d.getMonth() + +v); c.anchor = ymd(d); } render(); }
  else if (a === 'tm') { if (MODES[v] && v === tm.mode) return; if (el.dataset.confirm && !confirm('Switch mode and discard the running timer?')) return; tmAct(v); }
  else if (a === 'rmMusic') { db.settings.music = ''; save(); render(); }
  else if (a === 'clearChk') { db.checklist = db.checklist.filter(c => !c.done); save(); render(); }
  else if (a === 'alerts') Notification.requestPermission().then(() => render());
  else if (a === 'dismiss') { loadNote = ''; render(); }
  else if (a === 'export') doExport();
  else if (a === 'import') $('#impFile').click();
  else if (a === 'reset') { if (confirm('Delete ALL Study Garden data in this browser? Export a backup first if you might want it back.') && confirm('Really delete everything?')) { db = DEFAULTS(); loadNote = ''; save(); localStorage.removeItem(TM_KEY); tm = newTimer('focus'); render(); toast('All data deleted.'); } }
});
document.addEventListener('change', e => {
  const el = e.target, a = el.dataset.act, id = el.dataset.id;
  if (el.dataset.e && el.matches('input,select')) { setField(el, true); save(); refreshAll(); return; }
  if (a === 'done') {
    const item = db[S[el.dataset.t].c].find(x => x.id === id); if (!item) return;
    item.done = el.checked; item.doneAt = el.checked ? new Date().toISOString() : null;
    if (el.dataset.t === 'goal') item.progress = el.checked ? 100 : Math.min(+item.progress || 0, 99);
    save(); render();
  } else if (a === 'sub') { const it = db[S[el.dataset.t].c].find(x => x.id === id); if (it) { it[el.dataset.k][+el.dataset.i].done = el.checked; save(); refreshAll(); } }
  else if (a === 'chk') { const c = db.checklist.find(x => x.id === id); if (c) { c.done = el.checked; save(); render(); } }
  else if (a === 'gprog') { const g = db.goals.find(x => x.id === id); if (g) { g.progress = +el.value; save(); render(); } }
  else if (el.id === 'tsubj') { ui.subj = el.value; rerender('#tlist', taskList); }
  else if (el.id === 'tsort') { ui.sort = el.value; rerender('#tlist', taskList); }
  else if (el.id === 'dcat') { ui.dcat = el.value; rerender('#dlist', docList); }
  else if (el.id === 'gsubj') { ui.gsubj = el.value; render(); }
  else if (el.id === 'wstart') { db.settings.weekStart = +el.value; save(); toast('Saved.'); }
  else if (el.id === 'impFile') doImport(el);
});
document.addEventListener('input', e => {
  if (e.target.classList?.contains('ed')) return setField(e.target);
  if (e.target.dataset.act === 'gprog') e.target.nextElementSibling.textContent = e.target.value + '%';
  if (e.target.id === 'tq') { ui.q = e.target.value; rerender('#tlist', taskList); }
  if (e.target.id === 'dq') { ui.dq = e.target.value; rerender('#dlist', docList); }
  if (e.target.id === 'nq') { ui.nq = e.target.value; rerender('#nlist', noteList); }
});
document.addEventListener('submit', e => {
  const f = e.target, fd = new FormData(f);
  e.preventDefault();
  if (f.id === 'musicForm') { const u = (fd.get('url') || '').trim(); if (u && !safeUrl(u)) return toast('Enter a full link starting with https://', 'err'); db.settings.music = u; save(); render(); toast(u ? 'Music link saved.' : 'Music link removed.'); }
  if (f.id === 'durForm') { for (const k of ['focus', 'short', 'long']) { const n = Math.round(+fd.get(k)); if (!(n >= 1 && n <= 180)) return toast('Durations must be 1 to 180 minutes.', 'err'); db.settings.dur[k] = n; } save(); if (!tm.endAt) { tm = newTimer(tm.mode); saveTimer(); } render(); toast('Durations saved.'); }
});
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') e.target.close(); });

function doExport() {
  const blob = new Blob([JSON.stringify({ app: 'study-garden', exportedAt: new Date().toISOString(), ...db }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `study-garden-${today()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Backup downloaded.');
}
async function doImport(input) {
  const file = input.files[0]; input.value = ''; if (!file) return;
  try {
    const nd = validate(JSON.parse(await file.text())), n = d => COLL.filter(c => c !== 'sessions').map(c => `${d[c].length} ${c}`).join(', ');
    if (!confirm(`Replace your current data with this backup?\n\nBackup: ${n(nd)}\nCurrent: ${n(db)}\n\nYour current data is kept as a safety copy in this browser.`)) return;
    loadNote = ''; db = nd; if (save()) { render(); toast('Backup imported.'); }
  } catch (err) { toast(err instanceof SyntaxError ? 'That file isn’t valid JSON.' : err.message, 'err'); }
}

/* ---------- boot ---------- */
window.addEventListener('hashchange', () => { closeDrawer(); render(); scrollTo(0, 0); $('#view').focus({ preventScroll: true }); });
window.addEventListener('storage', e => { if (e.key === KEY) { db = load(); render(); } if (e.key === TM_KEY) { tm = readTimer() || tm; render(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeDrawer();
  const el = e.target; if (!el.classList?.contains('ed') || e.isComposing) return;
  if (e.key === 'Enter' && !el.dataset.ml) { e.preventDefault(); if (el.dataset.enter === 'chk') { setField(el, true); save(); addChk(); } else el.blur(); }
  else if (e.key === 'Enter' && CE === 'true') { e.preventDefault(); document.execCommand('insertLineBreak'); }
});
document.addEventListener('paste', e => { const el = e.target.closest?.('.ed'); if (!el) return; e.preventDefault(); const t = e.clipboardData.getData('text/plain') || ''; document.execCommand('insertText', false, el.dataset.ml ? t : t.replace(/\n/g, ' ')); });
document.addEventListener('focusout', e => {
  const el = e.target; if (!el.classList?.contains('ed')) return;
  if (el.dataset.scale) { applyScale(el.innerText); setTimeout(render, 250); return; }
  setField(el, true); clearTimeout(saveT);
  const [c, id, k, i] = (el.dataset.e || '').split('|'), it = rec(c, id); let changed = false;
  if (it && c === 'checklist' && !String(it.title).trim()) { db.checklist = db.checklist.filter(x => x !== it); changed = true; }
  if (it && i !== undefined && !String(it[k]?.[+i]?.t || '').trim()) { it[k].splice(+i, 1); changed = true; }
  save();
  setTimeout(() => { const a = document.activeElement; if (a?.closest?.('.ed,.cell,input,select,textarea')) return; if ($('#dlg').open) { if (changed) peekRender(); return; } render(); }, 250);
});
$('#dlg').addEventListener('close', () => {
  if (peek) { const it = rec(S[peek.type].c, peek.id), tk = S[peek.type].f()[0].k; if (it?._new && !String(it[tk] || '').trim()) db[S[peek.type].c] = db[S[peek.type].c].filter(x => x !== it); else if (it) delete it._new; save(); }
  peek = null; render();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); checkReminders(); } });
setInterval(tick, 500); setInterval(checkReminders, 15000);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (window.__swHad) toast('The Study Garden was updated. Reload to use the newest version.'); });
  window.__swHad = !!navigator.serviceWorker.controller;
}
db.checklist = db.checklist.filter(c => !(c._new && !String(c.title).trim()));
render(); checkReminders();
