"use strict";
/* Study block designer: one study session built from the class, how well Micah knows it, how much time
   he has and what it's for. Claude designs it as timed segments using what works for learning (retrieval
   warm-up, worked examples while it's new, faded and interleaved practice as he improves, due flashcards,
   a closed-book wrap-up), then Docket runs it with a timer and a "Go" button per segment that opens the
   right tool (tutor chat, quiz, AP free response, flashcards). */
const Block = { course: "", focus: "", level: 0, minutes: 45, goal: "test", busy: false, ctl: null, timer: 0 };
const LEVELS = [[1, "New to me"], [2, "Shaky"], [3, "Getting it"], [4, "Solid"], [5, "Test-ready"]];
const GOALS = [["learn", "Learn something new"], ["homework", "Get homework done"], ["test", "Prepare for a test"], ["review", "Review and keep it fresh"]];
const SEG = { warmup: "Warm-up", learn: "Learn", practice: "Practice", review: "Review", break: "Break", wrap: "Wrap-up" };
const curBlock = () => Store.get("block_current");

// How well he knows a class, from his quiz and flashcard results on its notes.
function courseMastery(course) {
  const rows = Object.entries(Learner.doc.mastery || {}).map(([s, e]) => [Notes.resolve(s), e]).filter(([n]) => n && n.p.startsWith(`02 Areas/School/${course}/`));
  if (!rows.length) return null;
  const acc = rows.reduce((a, [, e]) => a + e.recent.reduce((x, y) => x + y, 0) / e.recent.length, 0) / rows.length;
  return { acc, n: rows.length, level: acc < 0.5 ? 2 : acc < 0.7 ? 3 : acc < 0.88 ? 4 : 5, rows };
}
function nextTest(course) {
  for (let k = 0; k <= 21; k++) { const d = addDays(todayISO(), k); const t = itemsOn(d).find(i => i.course === course && i.kind === "test"); if (t) return { date: d, text: stripMd(t.text), days: k }; }
  return null;
}

function renderBlock() {
  const area = $("#blockArea"), b = curBlock();
  if (Block.busy) {
    area.innerHTML = `<div class="panel empty"><p class="thinking">Designing a ${Block.minutes}-minute ${esc(Block.course)} block from your notes, results and agenda… usually under a minute.</p><button class="btn sm" id="bStop">Stop</button></div>`;
    $("#bStop").onclick = () => Block.ctl?.abort(); return;
  }
  if (b && !b.finished) return renderRun(b);
  const courses = Notes.courses();
  if (!Block.course || !courses.includes(Block.course)) Block.course = courses.find(c => nextTest(c)) || courses[0] || "";
  const m = Block.course ? courseMastery(Block.course) : null, test = Block.course ? nextTest(Block.course) : null;
  if (!Block.level) Block.level = m?.level || 3;
  area.innerHTML = `${b?.finished ? `<div class="panel"><b>Last block:</b> ${esc(b.title)} · ${esc(b.course)}${b.rating ? ` · felt ${esc(b.rating)}` : ""} <button class="btn sm" id="bAgain" style="margin-left:8px">Run it again</button></div>` : ""}
    <form class="panel" id="blockForm" style="display:flex;flex-direction:column;gap:14px">
      <div><div class="f" style="margin-bottom:6px">Class</div><div class="row" id="bCourse">${courses.map(c => `<button type="button" class="chip${c === Block.course ? " on" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        ${test ? `<p class="muted small" style="margin:6px 0 0">Next test: ${esc(test.text)} · ${test.days === 0 ? "today" : test.days === 1 ? "tomorrow" : `in ${test.days} days`}</p>` : ""}</div>
      <label class="f">Topic (optional)<input type="text" id="bFocus" placeholder="${test ? esc(test.text.slice(0, 60)) : "e.g. torque, related rates, unit 4"}" value="${esc(Block.focus)}"></label>
      <div><div class="f" style="margin-bottom:6px">How well do you know it?</div><div class="row" id="bLevel">${LEVELS.map(([v, l]) => `<button type="button" class="chip${v === Block.level ? " on" : ""}" data-l="${v}">${l}</button>`).join("")}</div>
        ${m ? `<p class="muted small" style="margin:6px 0 0">From your quizzes and cards: ${Math.round(m.acc * 100)}% right across ${m.n} note${m.n > 1 ? "s" : ""} in this class.</p>` : ""}</div>
      <div class="grid2">
        <label class="f">Time you have<select id="bMin">${[15, 25, 30, 45, 60, 90, 120].map(v => `<option value="${v}"${v === Block.minutes ? " selected" : ""}>${v < 60 ? v + " minutes" : v / 60 + (v === 60 ? " hour" : " hours")}</option>`).join("")}</select></label>
        <label class="f">What's it for?<select id="bGoal">${GOALS.map(([v, l]) => `<option value="${v}"${v === Block.goal ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      </div>
      <label class="f">What might get in the way? (optional)<input type="text" id="bObst" placeholder="e.g. phone, lacrosse runs late, getting stuck on one problem" value="${esc(Block.obstacle || "")}"></label>
      ${new Date().getHours() >= 22 ? `<p class="small" style="margin:0;color:var(--warn)">It's late. Sleep after studying is when memory locks in, so the block will stay short and end with sleep.</p>` : ""}
      <div class="row"><button class="btn primary" type="submit" data-ai>Design my study block</button><span class="muted small">${dueCards().length ? `${dueCards().length} flashcards due today will be worked in.` : ""}</span></div>
    </form>`;
  area.querySelectorAll("[data-ai]").forEach(x => x.disabled = !AI.ok);
  $("#bCourse").onclick = e => { const c = e.target.closest("[data-c]"); if (!c) return; Block.course = c.dataset.c; Block.level = 0; Block.focus = ""; renderBlock(); };
  $("#bLevel").onclick = e => { const c = e.target.closest("[data-l]"); if (!c) return; Block.level = +c.dataset.l; $("#bLevel").querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === c)); };
  $("#bFocus").oninput = e => Block.focus = e.target.value;
  $("#bMin").onchange = e => Block.minutes = +e.target.value;
  $("#bGoal").onchange = e => Block.goal = e.target.value;
  $("#bObst").oninput = e => Block.obstacle = e.target.value;
  $("#blockForm").onsubmit = e => { e.preventDefault(); designBlock(); };
  if ($("#bAgain")) $("#bAgain").onclick = () => { Store.put("block_current", { ...b, finished: false, rating: "", at: 0, left: b.segments[0].minutes * 60, running: false, done: [] }); renderBlock(); };
}

async function designBlock() {
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  const course = Block.course; if (!course) return toast("Pick a class first.");
  const focus = Block.focus.trim(), level = LEVELS.find(([v]) => v === Block.level)?.[1] || "Getting it", goal = GOALS.find(([v]) => v === Block.goal)[1];
  const m = courseMastery(course), test = nextTest(course);
  const ctx = Notes.context(focus || course, 45000);
  const titles = Notes.list.filter(n => n.p.startsWith(`02 Areas/School/${course}/Notes/`)).map(n => {
    const e = (Learner.doc.mastery || {})[n.t]; return `- ${n.t}${e ? ` (recent accuracy ${Math.round(e.recent.reduce((a, b) => a + b, 0) / e.recent.length * 100)}%, last practiced ${e.last})` : ""}`;
  }).join("\n");
  const due = dueCards(), fix = due.filter(c => c.deck === "Fix these").length;
  const saved = savedQuizzes().filter(n => n.p.startsWith(`02 Areas/School/${course}/`)).map(n => n.t);
  Block.busy = true; Block.ctl = new AbortController(); renderBlock();
  try {
    const r = await AI.json(`${Learner.systemBlock()}

Design ONE study session for Micah (high school, AP classes) right now.
- Class: ${course}${focus ? `\n- Topic: ${focus}` : ""}
- What it's for: ${goal}
- How well he says he knows it: ${level} (${Block.level}/5)${m ? `. His quiz and card results in this class: ${Math.round(m.acc * 100)}% across ${m.n} notes` : ""}
- Time: exactly ${Block.minutes} minutes in total. It's now ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.${Block.obstacle?.trim() ? `\n- What he thinks might get in the way: ${Block.obstacle.trim()}` : ""}
- ${test ? `Next ${course} test: ${test.text}, ${test.days === 0 ? "today" : `in ${test.days} day(s)`}` : "No test in the next 3 weeks"}
- Flashcards due today: ${due.length}${fix ? ` (${fix} are "Fix these" cards: confident mistakes to re-test)` : ""}
${saved.length ? `- Ready-made AP Classroom quizzes in Cortex for this class: ${saved.join("; ")}\n` : ""}
${(() => { const ls = Ladders.all().filter(l => l.course === course); return ls.length ? `- His topic ladders for this class (basics, then twists, from his materials), and where he is on each:\n${ls.map(l => { const f = Ladders.frontier(l); return `  - "${l.topic}" (ladder id ${l.id}): ${f ? (f.key === "b" ? "on the basics" : `on rung ${f.key} of ${l.rungs.length}, "${f.name}"`) : "all rungs done"}`; }).join("\n")}\n` : ""; })()}
How to design it (these come from learning research, follow them):
- Teach and practice the ladder way: basics first, then one twist at a time, starting from the rung he's on. For a topic with a ladder, a learn or practice segment is a chat prompt like "Ladder: teach me <topic> the ladder way from where I am. Ladder id <id>. One problem at a time." For a topic without one, say "basics first, then one twist at a time" in the prompt.
- Interleave: if he has two or more ladders in this class, include a mixed-practice segment ({"kind": "ladder_mix"}) where problems from different topics come shuffled and unlabeled, so he practices spotting which is which. Put it after the main practice, before the wrap-up.
- Segments add up to exactly ${Block.minutes} minutes. He works in 25-minute focus blocks: for 50 minutes or more, put a 5-minute break after about every 25 minutes of work. No segment over 25 minutes; no work segment under 3.
- Start with a 2 to 5 minute warm-up that makes him pull things from memory before looking at notes: a closed-book brain dump of what he knows, or 2 or 3 quick questions (if the topic is new, a pretest: guessing before learning still helps).
- Fit the level. New or shaky (1-2): mostly worked examples and short explanations with the tutor, then a few practice problems with feedback right away. Getting it (3): practice with feedback, faded examples where he does more of each step, "why does this step work" self-explanation. Solid or test-ready (4-5): little re-teaching; mixed, interleaved, exam-style practice under time, AP free response, and teaching it back.
- For test prep, spend most of the time on practice testing and on his weak notes, and mix problem types instead of doing one kind in a row. For homework, use the exact assigned problems from the agenda below (quote them) with the tutor as a hint-giver, not an answer key. For review, spread over several older notes, weak ones first.
- If flashcards are due, include a review segment for them (about 1 minute per 3 cards, at most 10 minutes).
- End with a 2 to 3 minute wrap-up: write the 3 main ideas from memory, rate confidence, and name the next thing to study.
- Sleep matters more than squeezing in more: after 10 pm, or the night before a test, keep work to at most 25 minutes of light review and retrieval (no new material), and end the wrap-up with going to sleep. Teens need 8 to 10 hours, and sleep after studying is when memory consolidates.
- Add one if-then plan for the most likely obstacle (his, if he named one; otherwise the most likely one for a student studying at home), in the form "If <obstacle>, then I will <specific action>". Planning for obstacles like this raised how much practice high schoolers actually did.
- For a solid topic, one segment can be teach-back: a chat prompt starting with "Teach-back:" where he explains the topic to the tutor playing a confused classmate.
- Use animations, diagrams and step-by-step math through the tutor when the topic is about motion, graphs or derivations (say so in the chat prompt).

Each segment's "action" says what Docket's "Go" button opens:
- {"kind": "chat", "prompt": "..."}: a message sent to Brain Tutor as if Micah typed it, written in first person, specific (name the note, the problems, and the format, e.g. "Walk me through one worked example of ... then give me a similar one to do myself, one step at a time"). The tutor can read all his notes and textbooks.
- {"kind": "quiz", "topic": "<exact note title, class name, 'my weak spots' or 'mixed review'>", "count": 5, "type": "mc" | "short" | "mixed"}
- {"kind": "frq", "topic": "<note title or class>", "count": 1}: AP free-response practice
- {"kind": "saved_quiz", "title": "<exact ready-made quiz title>", "count": 10}
- {"kind": "cards"}: review due flashcards
- {"kind": "ladder_mix"}: a mixed quiz across his ladders in this class (interleaved, unlabeled)
- {"kind": "none"}: breaks and paper work (textbook problems, writing from memory)

Reply with only JSON:
{"title": "short name", "if_then": "If ..., then I will ...", "why": "one or two sentences: why the session is built this way for his level and goal", "segments": [{"minutes": 5, "type": "warmup" | "learn" | "practice" | "review" | "break" | "wrap", "title": "short", "do": "what to do, 1-3 short sentences, Markdown, $LaTeX$ ok", "notes": ["exact note titles to use"], "action": {"kind": "..."}}]}

<agenda>
${agendaDigest(14, true) || "(nothing listed)"}
</agenda>

<class_notes>
${titles || "(none)"}
</class_notes>

${ctx.text}`, { signal: Block.ctl.signal });
    let segs = (r?.segments || []).filter(x => x && +x.minutes > 0).map(x => ({ minutes: Math.max(1, Math.round(+x.minutes)), type: SEG[x.type] ? x.type : "practice", title: String(x.title || SEG[x.type] || "Study"), do: String(x.do || ""), notes: (x.notes || []).map(String).slice(0, 4), action: x.action && typeof x.action === "object" ? x.action : { kind: "none" } }));
    if (!segs.length) throw { code: "invalid_json" };
    segs = [...segs.filter(x => x.type !== "wrap"), ...segs.filter(x => x.type === "wrap")]; // wrap-up always last
    // Keep the total honest: stretch or trim the longest work segment so it adds up to the time he has.
    const diff = Block.minutes - segs.reduce((a, x) => a + x.minutes, 0);
    if (diff) { const big = segs.filter(x => x.type !== "break").sort((a, b) => b.minutes - a.minutes)[0]; if (big) big.minutes = Math.max(2, big.minutes + diff); }
    await Store.put("block_current", { kind: "block", course, focus, goal: Block.goal, level: Block.level, minutes: Block.minutes, title: String(r.title || `${course} study block`), why: String(r.why || ""), ifThen: String(r.if_then || ""), segments: segs, at: 0, left: segs[0].minutes * 60, running: false, done: [], created: stamp() });
  } catch (e) { if (e.code !== "cancelled") toast(AI.errText(e)); }
  finally { Block.busy = false; renderBlock(); }
}

/* ---------------- running a block ---------------- */
const mmss = s => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;
function renderRun(b) {
  const area = $("#blockArea"), seg = b.segments[b.at], total = b.segments.reduce((a, x) => a + x.minutes, 0);
  let acc = 0;
  area.innerHTML = `<div class="panel brun">
    <div class="row" style="justify-content:space-between;align-items:flex-start"><div><div class="eyebrow">${esc(b.course)} · ${total} min</div><h3 style="margin:4px 0">${esc(b.title)}</h3>${b.why ? `<p class="muted small" style="margin:0">${mdInline(b.why)}</p>` : ""}${b.ifThen ? `<p class="small ifthen" style="margin:6px 0 0"><b>Your plan:</b> ${esc(b.ifThen)}</p>` : ""}</div>
      <button class="btn sm ghost" id="bQuit">End block</button></div>
    <div class="btrack">${b.segments.map((x, i) => { const w = x.minutes / total * 100; acc += x.minutes; return `<span class="t-${x.type}${i < b.at || b.done.includes(i) ? " done" : ""}${i === b.at ? " cur" : ""}" style="width:${w}%" title="${esc(x.title)} · ${x.minutes} min"></span>`; }).join("")}</div>
    <div class="bnow"><div><div class="eyebrow">Now · ${SEG[seg.type]} · ${b.at + 1} of ${b.segments.length}</div><h2 style="margin:4px 0">${esc(seg.title)}</h2></div>
      <div class="bclock${b.left <= 0 ? " over" : ""}" id="bClock">${mmss(Math.abs(b.left))}${b.left < 0 ? " over" : ""}</div></div>
    <div class="md">${md(seg.do)}</div>
    ${seg.notes.length ? `<div class="links">${seg.notes.map(t => { const n = Notes.resolve(t); return n ? `<a class="wl chip" data-note="${esc(n.p)}">${esc(n.t)}</a>` : ""; }).join("")}</div>` : ""}
    <div class="row">${b.running ? `<button class="btn" id="bPause">Pause</button>` : `<button class="btn primary" id="bStart">${b.left === seg.minutes * 60 ? "Start timer" : "Resume"}</button>`}
      ${actionLabel(seg.action) ? `<button class="btn primary" id="bGo" data-ai>${esc(actionLabel(seg.action))}</button>` : ""}
      <button class="btn" id="bNext">${b.at < b.segments.length - 1 ? "Done, next" : "Finish"}</button></div>
    <ol class="bsegs">${b.segments.map((x, i) => `<li class="${i === b.at ? "cur" : ""}${i < b.at ? " done" : ""}"><span class="m">${x.minutes}′</span><span class="tag t-${x.type}">${SEG[x.type]}</span> ${esc(x.title)}</li>`).join("")}</ol>
  </div>`;
  area.querySelectorAll("[data-ai]").forEach(x => x.disabled = !AI.ok);
  const save = patch => Store.put("block_current", { ...curBlock(), ...patch });
  if ($("#bStart")) $("#bStart").onclick = () => { save({ running: true, tick: Date.now() }).then(() => { tickBlock(); renderBlock(); }); };
  if ($("#bPause")) $("#bPause").onclick = () => { const c = curBlock(); save({ running: false, left: c.left - (Date.now() - c.tick) / 1000 }).then(renderBlock); };
  $("#bNext").onclick = () => nextSeg();
  $("#bQuit").onclick = () => finishBlock(true);
  if ($("#bGo")) $("#bGo").onclick = () => runAction(seg.action);
  if (b.running) tickBlock();
}
function actionLabel(a) {
  if (a?.kind === "chat" && /^Teach-back:/i.test(a.prompt || "")) return "Go: teach it back";
  if (a?.kind === "ladder_mix") return "Go: mixed practice";
  return { chat: "Go: open in tutor", quiz: "Go: start quiz", frq: "Go: AP free response", saved_quiz: "Go: start quiz", cards: "Go: review cards" }[a?.kind] || "";
}
function runAction(a) {
  if (a.kind === "ladder_mix") { const c = curBlock()?.course || ""; if (Ladders.mixPool(c).length < 2) { toast("Not enough ladder practice yet to mix. Doing a mixed review instead."); Quiz.topic = "mixed review"; } else { Quiz.ladder = "mix:" + c; Quiz.topic = `Mixed ladders: ${c}`; } Quiz.data = null; location.hash = "quiz"; setTimeout(makeQuiz, 0); return; }
  if (a.kind === "chat") return askInChat(String(a.prompt || "Help me study this."));
  if (a.kind === "cards") { const due = dueCards(); location.hash = "cards"; if (due.length) setTimeout(() => startReview(due), 0); else toast("No cards are due right now."); return; }
  if (a.kind === "saved_quiz") { const n = savedQuizzes().find(x => x.t.toLowerCase() === String(a.title || "").toLowerCase()); if (n) { location.hash = "quiz"; setTimeout(() => startSavedQuiz(n, +a.count || 10), 0); return; } }
  if (a.kind === "quiz" || a.kind === "frq" || a.kind === "saved_quiz") {
    Quiz.topic = String(a.topic || a.title || curBlock()?.course || ""); Quiz.kinds = a.kind === "frq" ? "frq" : ({ mc: "mc", short: "short" }[a.type] || "mixed");
    Quiz.count = a.kind === "frq" ? Math.max(1, Math.min(3, +a.count || 1)) : [5, 10, 15].includes(+a.count) ? +a.count : 5;
    Quiz.data = null; location.hash = "quiz"; setTimeout(makeQuiz, 0);
  }
}
function nextSeg() {
  const b = curBlock(); if (!b) return;
  if (b.at >= b.segments.length - 1) return finishBlock(false);
  const at = b.at + 1;
  Store.put("block_current", { ...b, at, done: [...new Set([...b.done, b.at])], left: b.segments[at].minutes * 60, running: b.running, tick: Date.now() }).then(renderBlock);
}
function finishBlock(early) {
  const b = curBlock(); if (!b) return;
  clearInterval(Block.timer); Block.timer = 0;
  const area = $("#blockArea");
  area.innerHTML = `<div class="panel" style="display:flex;flex-direction:column;gap:12px"><h3>${early ? "Block ended" : "Block done"}</h3>
    <p style="margin:0">How did it go? It helps the tutor plan the next one.</p>
    <div class="row">${["easy", "about right", "hard"].map(r => `<button class="btn" data-rate="${r}">${r[0].toUpperCase() + r.slice(1)}</button>`).join("")}</div>
    <label class="f">Anything that clicked or didn't (optional)<input type="text" id="bNote" placeholder="e.g. torque made sense once I drew it"></label></div>`;
  area.querySelectorAll("[data-rate]").forEach(x => x.onclick = async () => {
    const note = $("#bNote").value.trim(), done = b.at + (early ? 0 : 1);
    await Store.put("block_current", { ...b, finished: true, running: false, rating: x.dataset.rate });
    await Learner.record("study_block", { course: b.course, focus: b.focus, level: b.level, minutes: b.minutes, finished_segments: `${done}/${b.segments.length}`, felt: x.dataset.rate, ...(note ? { note } : {}) });
    if (note || x.dataset.rate !== "about right") await Learner.signal("study_block", `${b.minutes}-min ${b.course} block felt ${x.dataset.rate}${note ? `: "${note.slice(0, 200)}"` : ""}`);
    toast("Saved. Nice work."); renderBlock();
  });
}
// The timer keeps time from timestamps, so it stays right even if the window sleeps.
function tickBlock() {
  clearInterval(Block.timer);
  Block.timer = setInterval(() => {
    const b = curBlock();
    if (!b || !b.running || b.finished) { clearInterval(Block.timer); Block.timer = 0; return; }
    const left = b.left - (Date.now() - b.tick) / 1000;
    const el = $("#bClock");
    if (el) { el.textContent = mmss(Math.abs(left)) + (left < 0 ? " over" : ""); el.classList.toggle("over", left < 0); }
    if (left <= 0 && !b.chimed) {
      Store.put("block_current", { ...b, chimed: true });
      chime(); toast(b.at < b.segments.length - 1 ? `Time's up: next is ${b.segments[b.at + 1].title}` : "Time's up: that's the whole block");
      if (document.hidden && window.Notification && Notification.permission === "granted") new Notification("Docket", { body: `${b.segments[b.at].title}: time's up` });
    }
  }, 500);
}
function chime() {
  try {
    const ac = new AudioContext();
    [660, 880].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g); g.connect(ac.destination); const t = ac.currentTime + i * 0.22; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.start(t); o.stop(t + 0.45); });
  } catch { /* no audio */ }
}
function studyBlockFor(course, focus = "") { Block.course = course; Block.focus = focus; Block.level = 0; location.hash = "block"; }

/* Test calm kit: before a test. Writing about worries for 10 minutes before an exam raised anxious students'
   scores (Ramirez & Beilock 2011), and reading nerves as fuel helped too (Jamieson 2010). Offered, never pushed;
   what he writes is never saved or sent anywhere. */
function calmKit(test) {
  const d = $("#drawer");
  d.innerHTML = `<header><div><div class="src">Before ${esc(test.course)} · ${esc(niceDate(test.date))}</div><h2 style="margin-top:4px">Test calm kit</h2></div><button class="btn sm" id="ckClose">Close</button></header>
    <div class="body calm">
      <div><b>How nervous are you about it?</b><div class="row" id="ckLevel" style="margin-top:8px">${["Not at all", "A little", "Some", "A lot", "Really nervous"].map((l, i) => `<button class="chip" data-n="${i + 1}">${l}</button>`).join("")}</div></div>
      <div id="ckWrite" hidden><h3>Write it out (10 minutes)</h3><p class="muted small">Write honestly about what you're worried about with this test, and why. Spelling doesn't matter. Students who did this right before an exam did better, because the worry stopped taking up working memory. <b>This isn't saved anywhere</b> and is cleared when you close this.</p>
        <textarea id="ckText" rows="9" placeholder="What I'm worried about is…"></textarea><div class="row"><span class="exclock" id="ckClock">10:00</span><button class="btn sm" id="ckStart">Start 10-minute timer</button></div></div>
      <div class="card"><h3>Nerves are fuel</h3><p>A racing heart and sweaty hands before a test are your body getting ready: more blood and oxygen going to your brain. In studies, students told this before a test scored higher than students who tried to calm down. You don't need to feel calm to do well. Let the energy help you focus.</p></div>
      <div class="card"><h3>Tonight</h3><p>Do a short review of retrieval only (quiz yourself, flashcards, your mistake log) and stop by your usual bedtime. Teens need 8 to 10 hours, and sleep after studying is when memory locks in. An all-nighter costs more than it gains.</p></div>
      <div class="card"><h3>In the test</h3><p>Do a quick brain dump of key equations at the start. Skip and come back to anything taking more than 2 minutes. On free response, write the principle you're using first, then the math.</p></div>
    </div>`;
  d.hidden = false;
  let t = 0;
  const close = () => { clearInterval(t); d.hidden = true; d.innerHTML = ""; };
  $("#ckClose").onclick = close;
  $("#ckLevel").onclick = e => { const b = e.target.closest("[data-n]"); if (!b) return; $("#ckLevel").querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === b)); $("#ckWrite").hidden = +b.dataset.n < 3; };
  $("#ckStart").onclick = () => { clearInterval(t); const end = Date.now() + 600000; $("#ckText").focus(); t = setInterval(() => { const ms = end - Date.now(); if (!$("#ckClock")) return clearInterval(t); if (ms <= 0) { clearInterval(t); $("#ckClock").textContent = "Done"; chime(); return; } $("#ckClock").textContent = `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`; }, 500); };
}
