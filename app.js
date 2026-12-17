"use strict";
/* Routing, settings and startup. */
const VIEWS = ["agenda", "agent", "chat", "quiz", "cards", "block", "ladders", "plan", "notes", "profile", "settings"];
const RENDER = { agenda: renderAgenda, agent: typeof renderAgent === "function" ? renderAgent : null, chat: renderChat, quiz: renderQuiz, cards: renderCards, block: renderBlock, ladders: renderLadders, notes: renderNotes, profile: renderProfile, settings: renderSettings };
const currentView = () => QUIZWIN ? "quiz" : VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : tabCourse() ? "chat" : "agenda";
function route() {
  const v = currentView();
  if (v === "quiz" && QUIZ_ELSEWHERE()) { history.replaceState(null, "", Act.lastTab || "#chat"); docket.openQuiz({}); return route(); } // quizzes have their own window
  if (!QUIZWIN && typeof HOSTED !== "undefined" && HOSTED.includes(v)) return Act.open(v); // those screens open inside the tutor chat now
  if (v === "chat") { // a class tab (Physics, Calc) or the plain Tutor tab: each remembers its own open chat
    const course = tabCourse(); Act.lastTab = location.hash || "#chat";
    if (course !== Chat.course) { Chat.lastByTab[Chat.course || "_"] = Chat.id; Chat.course = course; Chat.id = Chat.lastByTab[course || "_"] || null; }
  }
  document.querySelectorAll("main > section.view").forEach(s => s.hidden = s.dataset.v !== v);
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.dataset.tab ? location.hash === "#" + a.dataset.tab : a.dataset.v === v && !(v === "chat" && Chat.course)));
  const tabs = TUTOR_TABS(); document.querySelectorAll("#nav a[data-tab]").forEach(a => a.hidden = !tabs[a.dataset.tab]);
  if (typeof agentShown === "function") agentShown(v === "agent");
  RENDER[v]?.();
  if (v !== "chat" && v !== "agent") $("#main").scrollTop = 0;
}
window.addEventListener("hashchange", route);

async function renderSettings() {
  const c = await docket.config();
  $("#setVault").textContent = c.vault || "No vault chosen";
  $("#setClaude").textContent = c.claude || "Claude Code not found";
  $("#setData").textContent = c.dataFile;
  await refreshFiles();
  if (!PHONE) { paintSync(); listPhones(); if (typeof renderAgentSettings === "function") renderAgentSettings(); }
}
function filesLine() {
  if (Files.state === "indexing") return `Preparing files for the tutor: ${Files.done} of ${Files.total} done${Files.current ? ` · ${Files.current.split("/").pop()}` : ""}`;
  if (Files.state === "ocr") return `Reading scanned pages for the tutor: ${Files.done} of ${Files.total} done${Files.current ? ` · ${Files.current.split("/").pop()}` : ""}`;
  if (Files.state === "error") return `File indexing stopped: ${Files.current}`;
  return `${Files.count} files ready${Files.scanned ? ` · ${Files.scanned} with scanned pages (page images saved)` : ""}${Files.failed ? ` · ${Files.failed} couldn't be read` : ""}`;
}
function paintFiles() {
  if ($("#setFiles")) $("#setFiles").textContent = filesLine();
  if ($("#setFilesDir")) $("#setFilesDir").textContent = Files.dir;
  const base = Notes.vault ? `${Notes.vault} · ${Notes.list.length} notes · ${Agenda.data.courses.length} classes` : "No vault chosen";
  $("#foot").textContent = (Files.state === "indexing" ? `${base} · indexing files ${Files.done}/${Files.total}`
    : Files.state === "ocr" ? `${base} · reading scans ${Files.done}/${Files.total}` : `${base} · ${Files.count} files`) + ` · ${canvasLine(true)}`;
}

/* Canvas recheck (src/main/canvas.js): runs when Docket opens or comes back to the front, at most every 10 minutes. */
const CanvasState = { state: "idle", checked: "", error: "" };
const clock = t => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
function canvasLine(short = false) {
  const S = CanvasState, when = S.checked ? (S.checked.slice(0, 10) === new Date().toISOString().slice(0, 10) || Date.now() - Date.parse(S.checked) < 864e5 ? clock(S.checked) : niceDate(S.checked.slice(0, 10), { month: "short", day: "numeric" })) : "";
  if (S.state === "checking" || S.state === "finding") return short ? "checking Canvas…" : S.state === "finding" ? "Finding your Canvas connector in Claude Code (first time only)…" : "Checking Canvas…";
  if (S.state === "error") return short ? `Canvas unreachable${when ? `, last checked ${when}` : ""}` : `Couldn't reach Canvas: ${S.error}${when ? ` Showing what was found at ${when}.` : ""}`;
  return when ? `Canvas checked ${when}` : short ? "Canvas not checked yet" : "Not checked yet.";
}
function paintCanvas() {
  if ($("#setCanvas")) $("#setCanvas").textContent = canvasLine() + (CanvasState.state === "ok" || CanvasState.checked ? ` · ${CanvasState.pages} weekly pages, ${CanvasState.items} assignments` : "");
  if ($("#canvasNow")) $("#canvasNow").disabled = CanvasState.state === "checking" || CanvasState.state === "finding";
  if (!/Loading/.test($("#foot").textContent)) paintFiles();
}
docket.onCanvasStatus(s => { Object.assign(CanvasState, s); paintCanvas(); });
docket.canvasStatus().then(s => { Object.assign(CanvasState, s); paintCanvas(); });
$("#canvasNow").onclick = async () => { const s = await docket.canvasCheck(); Object.assign(CanvasState, s); paintCanvas(); toast(s.state === "ok" ? "Canvas checked" : canvasLine()); };
/* Phone sync (src/main/sync.js): the cloud copy the phone app reads. */
const SyncState = { state: "idle", synced: "", error: "", detail: "" };
function syncLine() {
  const S = SyncState;
  if (S.state === "off") return "Phone sync is off.";
  if (S.state === "syncing") return S.detail || "Updating the phone copy…";
  if (S.state === "error") return `Phone sync didn't work: ${S.error}${S.synced ? ` Last updated ${clock(S.synced)}.` : ""}`;
  return S.synced ? `Phone copy updated ${clock(S.synced)}${S.files ? ` · ${S.files} file copies` : ""}` : "Not synced yet.";
}
function paintSync() { if ($("#setSync")) $("#setSync").textContent = syncLine(); if ($("#syncNow")) $("#syncNow").disabled = SyncState.state === "syncing"; }
async function listPhones(remove) {
  const r = await docket.phoneDevices(remove);
  const box = $("#phoneList"); if (!box) return;
  if (r.error) { box.textContent = ""; return; }
  box.innerHTML = r.devices.length ? "<b>Paired phones</b>" + r.devices.map(d => `<div class="row" style="justify-content:space-between"><span>${esc(d.label)} · paired ${esc(niceDate(String(d.created_at).slice(0, 10), { month: "short", day: "numeric" }))}${d.last_used ? ` · last used ${esc(niceDate(String(d.last_used).slice(0, 10), { month: "short", day: "numeric" }))}` : ""}</span><button class="btn sm" data-unpair="${esc(d.id)}">Remove</button></div>`).join("") : "No phones paired yet.";
}
if (!PHONE) {
  docket.onSyncStatus(s => { Object.assign(SyncState, s); paintSync(); });
  docket.syncStatus().then(s => { Object.assign(SyncState, s); paintSync(); });
  $("#syncNow").onclick = async () => { const s = await docket.syncNow(); Object.assign(SyncState, s); paintSync(); toast(s.state === "ok" ? "Phone copy updated" : syncLine()); };
  $("#pairPhone").onclick = async () => {
    const b = $("#pairPhone"); b.disabled = true;
    const r = await docket.pairPhone(); b.disabled = false;
    const box = $("#pairBox"); box.hidden = false;
    box.innerHTML = r.error ? `Couldn't make a code: ${esc(r.error)}`
      : `On your phone, open <b>micahkh2-wq.github.io/docket-phone</b> and type this code:<div class="code">${esc(r.code)}</div><span class="muted small">It works once, for the next 10 minutes.</span>`;
    if (!r.error) setTimeout(() => { box.hidden = true; listPhones(); }, 600000);
  };
  $("#phoneList").addEventListener("click", e => { const b = e.target.closest("[data-unpair]"); if (b) listPhones(b.dataset.unpair); });
  // The phone changed study data: reload it, and if the learner profile changed there, mirror it to Cortex.
  docket.onStoreRemote(async ids => {
    const before = Learner.profile();
    await Store.init();
    if (ids.includes("profile") && Learner.profile().trim() !== before.trim()) {
      const c = (Learner.doc.changes || [])[0];
      await Learner.pushToCortex(c ? `${c.reason} (on your phone)` : "Updated on your phone", c?.changes || []);
    }
  });
}
async function refreshFiles() { Object.assign(Files, await docket.filesStatus()); paintFiles(); }
docket.onFilesStatus(s => { Object.assign(Files, s); if (s.state === "ready") refreshFiles(); else paintFiles(); });
$("#reindex").onclick = async () => { await docket.reindexFiles(); toast("Rebuilding file copies. This can take a few minutes."); };
$("#openCortex").onclick = async e => { e.preventDefault(); if (!(await docket.openInCortex(""))) toast("Cortex isn't installed on this PC."); };
$("#pickVault").onclick = async () => { const v = await docket.pickVault(); if (v) { await reloadVault(); renderSettings(); toast("Vault changed"); } };

Store.on(() => {
  renderDue(); renderTodayCount();
  const v = currentView();
  if (v === "agenda") renderAgenda();
  if (v === "chat") { if (!Chat.live) renderChat(); else renderChatList(); }
  if (v === "cards" && !Cards.review && !Cards.busy) renderCards();
  if (v === "profile" && $("#profileEdit").hidden) renderProfile();
});

async function reloadVault() {
  await Promise.all([Notes.load().catch(e => { console.error(e); banner("Your notes couldn't be read. Check the vault folder in Settings.", "bad", "notes"); }), loadAgenda()]);
  await refreshFiles();
  const v = currentView();
  if (v === "agenda" || v === "notes") RENDER[v]();
  renderTodayCount();
}
docket.onVaultChanged(() => { reloadVault(); Learner.pullFromCortex(); });

// Refresh "today" when the app stays open past midnight.
let lastDay = todayISO();
setInterval(() => { if (todayISO() !== lastDay) { if (Agenda.sel === lastDay) Agenda.sel = todayISO(); lastDay = todayISO(); if (currentView() === "agenda") renderAgenda(); renderTodayCount(); renderDue(); } }, 60000);

if (QUIZWIN) document.body.classList.add("quizwin"); // the quiz window: just the quiz (tutor.js QuizWin)
else Act.init(); // Brain Tutor's screens live inside the chat now (actions.js)
// "Explain what I missed" from the quiz window.
docket.onQuizAsk?.(text => { Chat.id = null; location.hash = "chat"; setTimeout(() => send(text), 0); });
(async () => {
  const c = await docket.config();
  if (!c.vault) banner("Choose your Obsidian vault in Settings so Docket can read your class agendas.", "bad", "vault");
  await Store.init();
  await Learner.pullFromCortex();
  await reloadVault();
  route();
  await AI.init();
  route();
  if (QUIZWIN) QuizWin.start();
})();
