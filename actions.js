/* Everything through the tutor. Brain Tutor's other screens (quiz, flashcards, ladders, study block, study plan,
   notes, how I learn) no longer have tabs: they open inside the chat, as a panel in the conversation.

   - The tutor asks for one by writing a ```docket block holding JSON, e.g.
       {"action": "quiz", "topic": "Ch3 Vectors and Projectile Motion", "count": 5, "type": "mixed"}
     Docket runs it when the reply is done (Act.afterReply): new flashcards are saved, a quiz is written, a ladder
     is built, a study block is designed, and so on, and the panel shows up where the block was.
   - Buttons anywhere in Docket that used to switch to those tabs still set location.hash; route() sends those
     here (Act.open), which adds the panel to the current chat instead.
   - Each screen's section element is moved into the newest panel of its kind in the chat that owns it, so the
     screens' own code (renderQuiz, renderCards...) keeps working unchanged. Before the chat re-renders, the
     sections go back to a hidden dock (Act.rescue), and come back after (Act.mount). */

const HOSTED = ["quiz", "cards", "ladders", "block", "plan", "notes", "profile"];
const ACT_KIND = { quiz: "quiz", exam: "quiz", ladder_quiz: "quiz", mixed_practice: "quiz", retest_mistakes: "quiz", review: "cards", ladder: "ladders", build_ladder: "ladders", ladders: "ladders", study_block: "block", plan: "plan", notes: "notes", profile: "profile", mistakes: "profile", cards: "newcards", calm_kit: "calm" };
const ACT_TITLE = { quiz: "Quiz", cards: "Flashcards", ladders: "Ladder", block: "Study block", plan: "Study plan", notes: "Notes", profile: "How you learn" };
const Act = {
  dock: null, owner: {}, specs: new Map(),
  init() {
    this.dock = document.createElement("div"); this.dock.id = "dock"; this.dock.hidden = true; document.body.appendChild(this.dock);
    for (const k of HOSTED) { const s = document.querySelector(`main > section.view[data-v="${k}"]`); if (s) { s.hidden = false; s.classList.add("hosted"); this.dock.appendChild(s); } }
  },
  section: k => document.querySelector(`section.hosted[data-v="${k}"]`),
  key(code) { let h = 5381; for (let i = 0; i < code.length; i++) h = (h * 33 + code.charCodeAt(i)) | 0; return "a" + (h >>> 0).toString(36); },
  parse(code) { try { return JSON.parse(String(code).trim()); } catch { try { return extractJSON(code); } catch { return null; } } },
  // md(): a ```docket block becomes a placeholder; mount() fills it in.
  placeholder(code) {
    const spec = this.parse(code);
    if (!spec || (!spec.action && !spec.show)) return `<div class="dact bad">Docket couldn't read this action.</div>`;
    const kind = spec.show || ACT_KIND[spec.action] || "none", key = this.key(code);
    this.specs.set(key, spec);
    return `<div class="dact" data-kind="${kind}" data-key="${key}"></div>`;
  },
  // Put each hosted screen back in the dock before the chat's HTML is replaced.
  rescue() { if (!this.dock) return; for (const s of document.querySelectorAll("#msgInner section.hosted")) this.dock.appendChild(s); },
  // After the chat renders: the newest panel of each kind in the owning chat gets the screen; others get a stub.
  mount() {
    const inner = $("#msgInner"); if (!inner) return;
    const done = [...inner.querySelectorAll(".msg.bot:not(#liveMsg) .dact")];
    const last = {};
    for (const el of done) last[el.dataset.kind] = el;
    for (const el of done) {
      const kind = el.dataset.kind, spec = this.specs.get(el.dataset.key) || {};
      if (kind === "newcards") { el.innerHTML = this.cardsHtml(spec, el.dataset.key); this.wireCards(el, spec); continue; }
      if (kind === "calm") { el.innerHTML = `<button class="btn sm" data-calm>Open the test calm kit</button>`; el.querySelector("[data-calm]").onclick = () => this.calm(spec); continue; }
      if (!HOSTED.includes(kind)) continue;
      if (kind === "quiz" && QUIZ_ELSEWHERE()) { // quizzes open in their own window on the PC
        el.classList.remove("live");
        el.innerHTML = `<div class="dstub"><span class="muted small">Quiz: it opens in its own window.</span><button class="btn sm" data-qwin>Show the quiz window</button></div>`;
        el.querySelector("[data-qwin]").onclick = async () => { if (!(await docket.focusQuiz())) toast("The quiz window is closed. Ask the tutor for a new quiz."); };
        continue;
      }
      if (last[kind] === el && (this.owner[kind] === Chat.id || !this.owner[kind])) {
        const s = this.section(kind); if (!s) continue;
        el.innerHTML = ""; el.classList.add("live"); el.appendChild(s); this.owner[kind] = Chat.id;
      } else {
        el.classList.remove("live");
        el.innerHTML = `<div class="dstub"><span class="muted small">${ACT_TITLE[kind]}${last[kind] === el ? " (open in another chat)" : " (moved further down)"}</span>${last[kind] === el ? `<button class="btn sm" data-claim>Show it here</button>` : ""}</div>`;
        el.querySelector("[data-claim]")?.addEventListener("click", () => { this.owner[kind] = Chat.id; renderChat(); this.refresh(kind); });
      }
    }
  },
  refresh(kind) { ({ quiz: renderQuiz, cards: renderCards, ladders: renderLadders, block: renderBlock, plan: () => {}, notes: renderNotes, profile: renderProfile })[kind]?.(); },
  // A panel added to the chat by Docket itself (a button, not the tutor). Reuses the last message if it's already that panel.
  async open(kind, spec = null) {
    if (currentView() !== "chat") history.replaceState(null, "", this.lastTab || "#chat"); // back to the tutor tab it came from
    if (!Chat.id) Chat.id = "chat_" + uid8();
    const c = Store.get(Chat.id) || { kind: "chat", title: ACT_TITLE[kind] || "Study", turns: [], ...(Chat.course ? { course: Chat.course } : {}) };
    const lastTurn = c.turns[c.turns.length - 1];
    const lastKind = lastTurn?.local && /```docket/.test(lastTurn.text) ? (this.parse(lastTurn.text.replace(/^[\s\S]*?```docket\n|```[\s\S]*$/g, ""))?.show) : null;
    if (lastKind !== kind) {
      const code = JSON.stringify({ show: kind, at: Date.now() });
      await Store.put(Chat.id, { ...c, kind: "chat", turns: [...c.turns, { role: "assistant", local: true, text: "```docket\n" + code + "\n```" }].slice(-80), updated: new Date().toISOString() });
    }
    this.owner[kind] = Chat.id;
    route();
    this.refresh(kind);
  },
  // Run the tutor's actions once its reply is finished.
  afterReply(text) {
    const blocks = [...String(text).matchAll(/```docket[^\n]*\n([\s\S]*?)```/gi)].map(m => ({ code: m[1], spec: this.parse(m[1]) })).filter(b => b.spec?.action);
    for (const { code, spec } of blocks.slice(0, 4)) {
      const kind = ACT_KIND[spec.action];
      if (HOSTED.includes(kind)) this.owner[kind] = Chat.id;
      try { this.run(spec, this.key(code)); } catch (e) { console.warn("action failed", spec, e); toast("Docket couldn't do that: " + (e.message || e)); }
    }
  },
  run(a, key) {
    const n = (x, lo, hi, d) => Math.max(lo, Math.min(hi, +x || d));
    switch (a.action) {
      case "cards": return this.saveCards(a, key);
      case "quiz": case "exam": case "ladder_quiz": case "mixed_practice": case "retest_mistakes": {
        Quiz.exam = null; Quiz.ladder = null; Quiz.data = null;
        if (a.action === "retest_mistakes") { setTimeout(() => retestMistakes(), 0); return; }
        if (a.action === "ladder_quiz") { const l = Store.get(a.ladder) || Ladders.find(a.topic); if (!l) throw new Error("no ladder for that topic yet"); Quiz.ladder = l.id; Quiz.topic = l.topic; }
        else if (a.action === "mixed_practice") { Quiz.ladder = "mix:" + (a.course || ""); Quiz.topic = a.course ? `Mixed ladders: ${a.course}` : "Mixed review"; }
        else {
          Quiz.topic = String(a.topic || "mixed review");
          Quiz.kinds = ["mc", "short", "mixed", "frq", "concept", "rank"].includes(a.type) ? a.type : "mixed";
          Quiz.count = Quiz.kinds === "frq" ? n(a.count, 1, 3, 1) : [5, 10, 15].includes(+a.count) ? +a.count : 5;
          if (a.action === "exam") { const q = +a.count === 20 ? 20 : 10; Quiz.exam = { n: q, minutes: q * 2 }; }
        }
        return setTimeout(makeQuiz, 0);
      }
      case "review": {
        const list = a.deck ? allCards().filter(c => c.deck === a.deck) : dueCards();
        Cards.review = null;
        if (list.length) startReview(list); else toast(a.deck ? `No cards in "${a.deck}".` : "No flashcards are due right now.");
        return;
      }
      case "ladder": case "build_ladder": case "ladders": {
        const course = Notes.courses().find(c => c.toLowerCase() === String(a.course || "").toLowerCase()) || a.course || LV.course;
        if (course) LV.course = course;
        if (a.action === "ladders" || !a.topic) { LV.open = null; return renderLadders(); }
        const l = a.action === "ladder" && (Store.get(Ladders.idFor(course, a.topic)) || Ladders.find(a.topic));
        if (l) { LV.open = l.id; return renderLadders(); }
        if (PHONE) { toast("Ladders are built in Docket on your PC."); return; }
        const note = Notes.list.find(x => x.t.toLowerCase() === String(a.topic).toLowerCase() && x.p.includes(`/${course}/`));
        LB.thenTeach = Chat.id;
        return buildLadder(course, note ? note.t : String(a.topic), note ? note.p : "");
      }
      case "study_block": {
        Block.course = Notes.courses().find(c => c.toLowerCase() === String(a.course || "").toLowerCase()) || a.course || Block.course;
        Block.focus = String(a.focus || ""); if (+a.minutes) Block.minutes = n(a.minutes, 15, 120, 45);
        if (GOALS.some(g => g[0] === a.goal)) Block.goal = a.goal; if (+a.level) Block.level = n(a.level, 1, 5, 3);
        return a.design === false ? renderBlock() : setTimeout(() => designBlock(), 0);
      }
      case "mistakes": case "profile": case "notes": case "plan": return setTimeout(() => this.refresh(ACT_KIND[a.action]), 0);
      case "calm_kit": return;
    }
  },
  calm(a) {
    const t = (Agenda.data.items || []).filter(i => i.kind === "test" && i.date >= todayISO() && (!a.course || i.course === a.course)).sort((x, y) => x.date.localeCompare(y.date))[0];
    calmKit(t || { course: a.course || "your test", date: todayISO() });
  },
  /* New flashcards the tutor wrote. Saved once (cards remember which action made them). */
  saveCards(a, key) {
    if (allCards().some(c => c.act === key)) return;
    const deck = String(a.deck || "From the tutor").slice(0, 80);
    let n = 0;
    for (const c of (a.cards || []).slice(0, 60)) if (c && c.front && c.back) { Store.put("card_" + uid8(), { kind: "card", deck, front: String(c.front), back: String(c.back), source: String(c.source || ""), reps: 0, interval: 0, ease: 2.5, due: todayISO(), created: new Date().toISOString(), act: key }); n++; }
    if (n) { toast(`Saved ${n} flashcard${n > 1 ? "s" : ""} to "${deck}".`); renderDue?.(); }
  },
  cardsHtml(a, key) {
    const saved = allCards().filter(c => c.act === key), cards = (a.cards || []).filter(c => c && c.front);
    return `<div class="dcards"><div class="row" style="justify-content:space-between;align-items:center"><b>${cards.length} flashcard${cards.length === 1 ? "" : "s"} · ${esc(a.deck || "From the tutor")}</b><span class="muted small">${saved.length ? "Saved to your flashcards" : "Saving…"}</span></div>
      <details><summary class="muted small">See the cards</summary><ol>${cards.map(c => `<li><span class="md">${md(String(c.front))}</span><div class="muted small md">${md(String(c.back))}</div></li>`).join("")}</ol></details>
      <div class="row">${saved.length ? `<button class="btn sm primary" data-rev>Review them now</button>` : ""}</div></div>`;
  },
  wireCards(el, a) { el.querySelector("[data-rev]")?.addEventListener("click", () => { const saved = allCards().filter(c => c.act === el.dataset.key); Act.open("cards"); startReview(saved); }); },
};

// What the tutor needs to know to use these (added to its rules).
const ACTIONS_RULES = () => `
- You can open Docket's study tools right here in the chat. Micah doesn't use separate tabs anymore, so when he asks for flashcards, a quiz, a practice exam, a ladder, a study block, a plan, his mistakes or his profile, or when one would help, do it with a Docket action: a fenced code block with the language "docket" holding one JSON object. Docket runs it when your reply is done and shows the panel in the chat where the block is. One or two short sentences around it are enough; don't describe the panel. Actions:
  - {"action": "cards", "deck": "<deck name, e.g. the topic>", "cards": [{"front": "...", "back": "...", "source": "<exact note title>"}]}: you write the flashcards (from his notes; atomic, one idea each, front asks for recall, LaTeX in $...$). They're saved right away.
  - {"action": "review"} reviews flashcards that are due; add "deck" for one deck.
  - {"action": "quiz", "topic": "<exact note title, class name, 'my weak spots', 'mixed review' or 'my mistakes'>", "count": 5, "type": "mixed" | "mc" | "short" | "frq" | "concept" | "rank"} (frq = AP free response, concept = misconception check, rank = ranking tasks).
  - {"action": "exam", "topic": "...", "count": 10 | 20}: a timed practice exam.
  - On his PC, quizzes, exams, mistake re-tests and ladder quizzes open in their own full-screen window, one question at a time, not in this chat. Say so in a few words ("Your quiz is opening in its own window") instead of writing questions here. When he finishes, his results come back to you through the quiz log and mistake log, and "Explain what I missed" sends the misses here.
  - {"action": "ladder_quiz", "ladder": "<ladder id>"}: a quiz up one ladder from where he is. {"action": "mixed_practice", "course": "<class, or empty for all>"}: interleaved, unlabeled problems from his ladders.
  - {"action": "ladder", "course": "<class>", "topic": "<topic or note title>"} shows the ladder (and builds it from his materials if it doesn't exist yet; that takes a few minutes, and Docket tells you when it's ready). {"action": "build_ladder", ...} rebuilds it. {"action": "ladders", "course": "..."} lists a class's ladders.
  - {"action": "study_block", "course": "...", "minutes": 45, "focus": "<topic>", "goal": "learn" | "homework" | "test" | "review"}: designs a timed study session and runs it here.
  - {"action": "retest_mistakes"} re-asks his open mistakes. {"action": "mistakes"} shows his mistake log and profile. {"action": "calm_kit", "course": "..."} before a test.
  - {"action": "plan"} opens the study planner; {"action": "notes"} his notes browser.
- Prefer teaching in the conversation (ladder problems one at a time, Socratic hints). Use a quiz or exam action when he asks for one or wants a scored check, and cards when he asks for flashcards or there's something he needs to memorize.`;
