"use strict";
/* One agenda for every class. Items come from each class's week notes and What's Due
   (parsed in src/main/vault.js); checkmarks and Micah's own to-dos live in the save file. */
const Agenda = { data: { courses: [], items: [], weeks: [] }, month: null, sel: null };
const CHECKABLE = new Set(["test", "due", "homework", "class", "mine"]);
const KIND_LABEL = { test: "Test", due: "Due", homework: "Homework", mine: "Mine", off: "No school" };
// The agenda shows only assignments: homework, things due, tests and quizzes, and Micah's own to-dos. Class
// notes, slides and other links stay in the data (the tutor and study blocks use them) but aren't shown.
const SHOWN = new Set(["test", "due", "homework", "mine"]);
const KIND_RANK = { test: 0, due: 1, homework: 2, mine: 3, class: 4, off: 5, resource: 6 };

const agState = () => Store.get("agenda") || { kind: "agenda", done: {}, custom: [], hidden: [] };
const saveAg = patch => Store.put("agenda", { ...agState(), ...patch, kind: "agenda" });
const isDone = id => !!agState().done[id];
function courseColor(course) {
  const i = Agenda.data.courses.indexOf(course);
  return i < 0 ? "var(--muted)" : `var(--c${i % 8})`;
}
function itemsOn(date, { all = false, every = false } = {}) {
  const st = agState(), hidden = new Set(st.hidden || []);
  const custom = (st.custom || []).filter(c => c.date === date).map(c => ({ ...c, kind: "mine", sub: [] }));
  return [...Agenda.data.items.filter(i => i.date === date), ...custom].filter(i => (all || !hidden.has(i.course || "Personal")) && (every || SHOWN.has(i.kind)));
}
function countOpen(date) { return itemsOn(date).filter(i => CHECKABLE.has(i.kind) && !isDone(i.id)).length; }

async function loadAgenda() {
  try { Agenda.data = await docket.agenda(); }
  catch (e) { console.error(e); banner("The agenda couldn't be read from your vault. Check the vault folder in Settings.", "bad", "agenda"); }
  if (!Agenda.sel) Agenda.sel = todayISO();
  if (!Agenda.month) Agenda.month = Agenda.sel.slice(0, 7) + "-01";
}

function renderAgenda() {
  renderTodayCount();
  const st = agState(), hidden = new Set(st.hidden || []);
  const m = new Date(Agenda.month + "T12:00:00");
  $("#calTitle").textContent = m.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const courses = [...Agenda.data.courses, ...((st.custom || []).some(c => !c.course) ? ["Personal"] : [])];
  $("#courseChips").innerHTML = courses.map(c => `<button class="chip${hidden.has(c) ? "" : " on"}" data-c="${esc(c)}" style="--cc:${courseColor(c)}" title="${hidden.has(c) ? "Show" : "Hide"} ${esc(c)}"><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${courseColor(c)};margin-right:6px"></span>${esc(c)}</button>`).join("")
    + (Agenda.data.courses.length ? "" : `<p class="muted small" style="margin:0">No week notes found under <code>02 Areas/School/&lt;class&gt;/Weeks</code> in your vault.</p>`);

  // month grid: Sunday-first, whole weeks
  const first = new Date(m.getFullYear(), m.getMonth(), 1);
  const start = isoOf(new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay()));
  const lastDay = new Date(m.getFullYear(), m.getMonth() + 1, 0);
  const cells = Math.ceil((first.getDay() + lastDay.getDate()) / 7) * 7;
  const today = todayISO();
  let html = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => `<div class="dow">${d}</div>`).join("");
  for (let k = 0; k < cells; k++) {
    const date = addDays(start, k), d = new Date(date + "T12:00:00");
    const its = itemsOn(date).filter(i => i.kind !== "resource").sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind]);
    const checkable = its.filter(i => CHECKABLE.has(i.kind)), doneN = checkable.filter(i => isDone(i.id)).length;
    const offAll = its.length && its.every(i => i.kind === "off");
    const show = its.filter(i => i.kind !== "off").slice(0, 3);
    const cls = ["cell", date.slice(0, 7) !== Agenda.month.slice(0, 7) ? "out" : "", date === today ? "today" : "", date === Agenda.sel ? "sel" : "", d.getDay() % 6 === 0 ? "weekend" : ""].filter(Boolean).join(" ");
    html += `<button class="${cls}" data-date="${date}" aria-label="${esc(niceDate(date))}: ${checkable.length - doneN} to do">
      <span class="num"><b>${d.getDate()}</b>${checkable.length ? `<span class="${doneN === checkable.length ? "done" : "muted"}">${doneN === checkable.length ? "✓" : `${checkable.length - doneN}`}</span>` : ""}</span>
      ${offAll ? `<span class="offday">No school</span>` : ""}
      ${show.map(i => `<span class="ev ${i.kind}${isDone(i.id) ? " checked" : ""}" style="--cc:${courseColor(i.course || "Personal")}"><i></i><span>${esc(stripMd(i.text))}</span></span>`).join("")}
      ${its.filter(i => i.kind !== "off").length > 3 ? `<span class="more">+${its.filter(i => i.kind !== "off").length - 3} more</span>` : ""}
    </button>`;
  }
  $("#cal").innerHTML = html;
  renderUpcoming();
  renderDay();
}
const stripMd = s => String(s).replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => b || a).replace(/[*_`]/g, "");

function renderUpcoming() {
  const t = todayISO(), out = [];
  for (let k = 0; k <= 14; k++) { const d = addDays(t, k); for (const i of itemsOn(d)) if ((i.kind === "test" || i.kind === "due") && !isDone(i.id)) out.push(i); }
  $("#upcoming").innerHTML = out.length ? out.map(i => `<button class="up" data-date="${i.date}"><span class="d">${esc(niceDate(i.date, { weekday: "short", month: "short", day: "numeric" }))}</span>
    <span class="w" style="--cc:${courseColor(i.course)}"><i></i><span class="tag ${i.kind}">${KIND_LABEL[i.kind]}</span>${esc(stripMd(i.text))} <span class="muted small">· ${esc(i.course)}</span></span></button>`).join("")
    : `<p class="muted" style="margin:0">Nothing in the next two weeks.</p>`;
}

function renderDay() {
  const date = Agenda.sel, its = itemsOn(date);
  const checkable = its.filter(i => CHECKABLE.has(i.kind)), doneN = checkable.filter(i => isDone(i.id)).length;
  const groups = new Map();
  for (const i of its.sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind])) { const c = i.course || "Personal"; if (!groups.has(c)) groups.set(c, []); groups.get(c).push(i); }
  const order = [...groups.keys()].sort((a, b) => (Agenda.data.courses.indexOf(a) + 1 || 99) - (Agenda.data.courses.indexOf(b) + 1 || 99));
  const week = c => groups.get(c).find(i => i.source && /\/Weeks\//.test(i.source)) || groups.get(c).find(i => i.canvas);
  const live = c => groups.get(c).find(i => i.fromCanvas && i.canvas);
  const ago = t => { const m = Math.round((Date.now() - Date.parse(t)) / 60000); return m < 60 ? `${Math.max(m, 1)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : niceDate(t.slice(0, 10), { month: "short", day: "numeric" }); };
  const allCourses = Agenda.data.courses;
  $("#day").innerHTML = `
    <div class="dayhead"><div><div class="eyebrow">${date === todayISO() ? "Today" : date === addDays(todayISO(), 1) ? "Tomorrow" : esc(niceDate(date, { weekday: "long" }))}</div>
      <h2 style="margin-top:4px">${esc(niceDate(date, { month: "long", day: "numeric" }))}</h2></div>
      <div class="row"><button class="btn sm" id="dPrev" aria-label="Previous day">‹</button><button class="btn sm" id="dNext" aria-label="Next day">›</button></div></div>
    ${checkable.length ? `<div><div class="row" style="justify-content:space-between"><span class="small muted">${doneN} of ${checkable.length} done</span>${doneN < checkable.length ? `<button class="btn ghost sm" id="dAll">Check all</button>` : ""}</div><div class="progress" style="margin-top:6px"><span style="width:${Math.round(doneN / checkable.length * 100)}%"></span></div></div>` : ""}
    ${order.length ? order.map(c => { const w = week(c); return `<div class="course" style="--cc:${courseColor(c)}">
      <div class="ch"><b>${esc(c)}</b><span class="links">${live(c) ? `<span class="live" title="This day comes straight from the class's Canvas page, which changed after the week note was written (or there's no week note yet).">From Canvas · updated ${esc(ago(live(c).fromCanvas))}</span>` : ""}${AI.ok && groups.get(c).some(i => i.kind !== "off" && i.kind !== "mine") ? `${date >= todayISO() ? `<button class="lnk" data-cact="preview" data-course="${esc(c)}" title="Pretest: try a few questions on this before class. Guessing first helps you learn it.">Preview</button>` : ""}${date <= todayISO() ? `<button class="lnk" data-cact="recap" data-course="${esc(c)}" title="Recall today's class from memory, then fill the gaps">Recap</button>` : ""}<button class="lnk" data-cact="block" data-course="${esc(c)}" title="Design a timed study session for this class">Study block</button>` : ""}${w?.source ? `<a data-note="${esc(w.source)}" class="wlink">Week note</a>` : ""}${w?.canvas ? `<a href="${esc(w.canvas)}" target="_blank" rel="noopener">Canvas page</a>` : ""}</span></div>
      ${groups.get(c).map(todoRow).join("")}</div>`; }).join("")
      : `<p class="empty" style="padding:20px 0">No assignments for this day.</p>`}
    <form class="addtodo" id="addTodo"><input type="text" id="todoText" placeholder="Add your own to-do for this day" aria-label="New to-do">
      <select id="todoCourse" aria-label="Class"><option value="">Personal</option>${allCourses.map(c => `<option>${esc(c)}</option>`).join("")}</select>
      <button class="btn primary sm" type="submit">Add</button></form>`;
}
function todoRow(i) {
  if (i.kind === "resource") return `<div class="todo resource"><span class="dot">·</span><div class="t">${mdInline(i.text)}</div></div>`;
  if (i.kind === "off") return `<div class="todo resource"><span class="dot">–</span><div class="t"><span class="tag off">No school</span>${mdInline(i.text)}</div></div>`;
  const done = isDone(i.id);
  const acts = [];
  if (i.kind === "test" && i.date >= todayISO() && i.date <= addDays(todayISO(), 2)) acts.push(`<button data-act="calm">Calm kit</button>`);
  if (i.kind === "test") acts.push(`<button data-act="block">Study block</button>`, `<button data-act="plan">Study plan</button>`, `<button data-act="quiz">Quiz me</button>`);
  if (i.kind !== "mine") acts.push(`<button data-act="ask">Ask tutor</button>`);
  if (i.url) acts.push(`<button data-act="open">Open in Canvas</button>`);
  if (i.kind === "mine") acts.push(`<button data-act="del">Delete</button>`);
  return `<div class="todo k-${i.kind}${done ? " checked" : ""}" data-id="${esc(i.id)}">
    <input type="checkbox" ${done ? "checked" : ""} aria-label="Done: ${esc(stripMd(i.text))}">
    <div><div class="t">${KIND_LABEL[i.kind] && i.kind !== "mine" ? `<span class="tag ${i.kind}">${KIND_LABEL[i.kind]}</span>` : ""}${mdInline(i.text)}${i.points ? ` <span class="muted small">· ${esc(i.points)} pts</span>` : ""}${i.status ? ` <span class="muted small">· ${esc(i.status)}</span>` : ""}</div>
    ${i.sub?.length ? `<ul class="sub">${i.sub.map(s => `<li>${mdInline(s)}</li>`).join("")}</ul>` : ""}
    <div class="acts">${acts.join("")}</div></div></div>`;
}
function findItem(id) { return itemsOn(Agenda.sel, { all: true }).find(i => i.id === id); }
function selectDay(date) { Agenda.sel = date; if (date.slice(0, 7) !== Agenda.month.slice(0, 7)) Agenda.month = date.slice(0, 7) + "-01"; renderAgenda(); }
function renderTodayCount() { const n = countOpen(todayISO()); const el = $("#todayCount"); el.hidden = !n; el.textContent = n; }

/* events */
$("#cal").addEventListener("click", e => { const c = e.target.closest("[data-date]"); if (c) selectDay(c.dataset.date); });
$("#upcoming").addEventListener("click", e => { const c = e.target.closest("[data-date]"); if (c) selectDay(c.dataset.date); });
$("#calPrev").onclick = () => { const d = new Date(Agenda.month + "T12:00:00"); d.setMonth(d.getMonth() - 1); Agenda.month = isoOf(d).slice(0, 7) + "-01"; renderAgenda(); };
$("#calNext").onclick = () => { const d = new Date(Agenda.month + "T12:00:00"); d.setMonth(d.getMonth() + 1); Agenda.month = isoOf(d).slice(0, 7) + "-01"; renderAgenda(); };
$("#calToday").onclick = () => selectDay(todayISO());
$("#courseChips").addEventListener("click", e => {
  const c = e.target.closest("[data-c]"); if (!c) return;
  const h = new Set(agState().hidden || []); h.has(c.dataset.c) ? h.delete(c.dataset.c) : h.add(c.dataset.c);
  saveAg({ hidden: [...h] });
});
$("#day").addEventListener("change", e => {
  const row = e.target.closest(".todo[data-id]"); if (!row || e.target.type !== "checkbox") return;
  const done = { ...agState().done };
  if (e.target.checked) done[row.dataset.id] = todayISO(); else delete done[row.dataset.id];
  saveAg({ done });
});
$("#day").addEventListener("click", e => {
  if (e.target.closest("#dPrev")) return selectDay(addDays(Agenda.sel, -1));
  if (e.target.closest("#dNext")) return selectDay(addDays(Agenda.sel, 1));
  if (e.target.closest("#dAll")) { const done = { ...agState().done }; for (const i of itemsOn(Agenda.sel)) if (CHECKABLE.has(i.kind)) done[i.id] = done[i.id] || todayISO(); return saveAg({ done }); }
  const wl = e.target.closest("a.wlink"); if (wl) { e.preventDefault(); return openNote(wl.dataset.note); }
  const ca = e.target.closest("[data-cact]");
  if (ca) {
    const c = ca.dataset.course, its = itemsOn(Agenda.sel, { every: true }).filter(i => i.course === c && i.kind !== "off");
    const list = its.map(i => `- ${KIND_LABEL[i.kind] && i.kind !== "mine" ? KIND_LABEL[i.kind] + ": " : ""}${stripMd(i.text)}`).join("\n"), when = niceDate(Agenda.sel);
    if (ca.dataset.cact === "block") return studyBlockFor(c);
    if (ca.dataset.cact === "preview") return askInChat(`Preview for ${c} on ${when}. The agenda says:\n${list}\n\nBefore I learn this, pretest me: figure out the topic from my notes and the agenda, then ask me 3 short questions on it, one at a time, and let me guess even if I don't know yet. Don't teach until I've tried each one. After the third, give me a 2-minute preview of the big idea, with a picture or animation if it helps, and tell me what to listen for in class.`);
    if (ca.dataset.cact === "recap") return askInChat(`Recap of ${c} on ${when}. The agenda says:\n${list}\n\nQuiz me from memory on what this class covered: one question at a time, starting with "what were the main ideas?". After each answer, tell me what I got right and fill in what I missed. End with the one thing I should review tonight.`);
  }
  const b = e.target.closest("[data-act]"); if (!b) return;
  const i = findItem(b.closest(".todo").dataset.id); if (!i) return;
  const text = stripMd(i.text), when = niceDate(i.date);
  if (b.dataset.act === "open") return docket.openExternal(i.url);
  if (b.dataset.act === "del") { const st = agState(); const done = { ...st.done }; delete done[i.id]; return saveAg({ custom: st.custom.filter(c => c.id !== i.id), done }); }
  if (b.dataset.act === "ask") return askInChat(`From my ${i.course} agenda for ${when}: "${text}".${i.source ? ` (Week note: [[${i.source.replace(/\.md$/, "")}]])` : ""}\nHelp me understand what this is and how to get it done. Use my notes.`);
  if (b.dataset.act === "block") return studyBlockFor(i.course, text.slice(0, 80));
  if (b.dataset.act === "calm") return calmKit(i);
  if (b.dataset.act === "quiz") { Quiz.topic = i.course; Quiz.data = null; location.hash = "quiz"; return; }
  if (b.dataset.act === "plan") { $("#pGoal").value = `${i.course}: ${text}`; $("#pDate").value = i.date; location.hash = "plan"; $("#pGoal").focus(); }
});
$("#day").addEventListener("submit", e => {
  if (e.target.id !== "addTodo") return; e.preventDefault();
  const text = $("#todoText").value.trim(); if (!text) return $("#todoText").focus();
  const course = $("#todoCourse").value;
  const st = agState();
  saveAg({ custom: [...(st.custom || []), { id: "mine_" + uid8(), date: Agenda.sel, text, course: course || "" }] });
  setTimeout(() => $("#todoText")?.focus(), 0);
});
document.addEventListener("keydown", e => {
  if ($("section[data-v=agenda]").hidden || e.target.closest("input, textarea, select") || !$("#drawer").hidden) return;
  if (e.key === "ArrowLeft") selectDay(addDays(Agenda.sel, -1));
  if (e.key === "ArrowRight") selectDay(addDays(Agenda.sel, 1));
  if (e.key === "ArrowUp") { e.preventDefault(); selectDay(addDays(Agenda.sel, -7)); }
  if (e.key === "ArrowDown") { e.preventDefault(); selectDay(addDays(Agenda.sel, 7)); }
  if (e.key.toLowerCase() === "t") selectDay(todayISO());
});

/* A short digest of the coming days, given to the tutor. withPast: also from last week's Monday to
   yesterday, so homework given earlier in the week ("Problems 1-12" on Monday) is still there. */
function agendaDigest(days = 10, withPast = false) {
  const t = todayISO(), lines = [];
  const dow = (new Date(t + "T12:00:00").getDay() + 6) % 7; // Monday = 0
  const start = withPast ? -(dow + 7) : 0;
  for (let k = start; k <= days; k++) {
    const d = addDays(t, k);
    const its = itemsOn(d, { all: true }).filter(i => i.kind !== "resource");
    if (!its.length) continue;
    lines.push(`${niceDate(d, { weekday: "short", month: "short", day: "numeric" })}${k < 0 ? " (past)" : k === 0 ? " (today)" : ""}:`);
    for (const i of its) lines.push(`  - ${i.course || "Personal"}: ${i.kind === "off" ? "No school" : (KIND_LABEL[i.kind] && i.kind !== "mine" ? KIND_LABEL[i.kind] + ": " : "") + stripMd(i.text)}${isDone(i.id) ? " (done)" : ""}`);
  }
  return lines.join("\n").slice(0, withPast ? 14000 : 8000);
}
