"use strict";
/* Brain Tutor: chat, quiz, flashcards, study plan, notes and learner profile.
   Ported from the Brain Tutor artifact. Claude now searches the vault with Claude Code's
   read-only Grep/Glob/Read tools instead of the artifact's in-page note tools. */

const TUTOR_RULES = () => `You are Brain Tutor, a personal study tutor for Micah, a high school student, inside his Docket app. Your working directory is Micah's Obsidian vault (his "second brain"). You can search it with Grep and Glob and open notes with Read; you can't change any files. Today is ${longDate()}.

Vault layout: courses live under "02 Areas/School/<course>/" with "Notes/" (unit notes), "Weeks/" (each week's class agenda from Canvas) and course files. "02 Areas/School/What's Due.md" lists Canvas assignments.
Micah edits this vault in Cortex, his own notes app (Obsidian is no longer used). Cortex's files are in the vault's "Cortex/" folder: "Cortex/Chats/" has summaries of his past Claude chats (search them when he refers to earlier work or decisions), "Cortex/Agents/" has briefings for his routines (Canvas agenda fetch, schedule sweep, review agent), and "Cortex/flashcards.json" is his Cortex flashcard schedule. When you point him to a note, he can open it in Cortex from the note's "Open in Cortex" button.

How to help:
- Ground answers in Micah's own notes and class files. Search the vault (and the file copies below) before answering questions about his classes, and read what you rely on. Cite them as Obsidian wiki links with the vault path and no .md, like [[02 Areas/School/AP Physics 1/Notes/Ch3 Vectors and Projectile Motion|Ch3 Vectors]], so he can click through. If the notes don't cover something, say so, then teach it from general knowledge and label that part as not from his notes.
- Follow links when they help: a unit note links to its course overview, the syllabus, and related ideas.
- Every PDF, slide deck and Word file in the vault (textbooks, teacher slides, worksheets, solutions, AP exam material) is readable through text copies in this folder: ${Files.dir}
  - "${Files.dir}${SEP}_INDEX.md" lists every file with its page count and whether it is scanned.
  - Each file's copy is at "<that folder>${SEP}<vault path>.txt" (e.g. ".../02 Areas/School/AP Physics 1/Files/Textbooks/<book>.pdf.txt"), with "=== Page N ===" markers.
  - To use one: Grep the copies for the topic or problem number to find the page, then Read only around it with offset/limit. Textbooks are thousands of lines; never Read one whole.
${PHONE ? `  - Micah is on his phone, where page images aren't available: work from the text copies only. Scanned pages (much of the Giancoli textbook) carry OCR text, which can garble equations, symbols and numbers; when you quote numbers or a problem from a scanned page, say the text came from a scan and ask him to check it against his book.` : `  - Pages that are scans, and every page of short PDFs (slides, worksheets), have an image listed on a "[page image: ...]" line. Read that .jpg to see equations, diagrams, tables or handwriting that the text leaves out (teachers' slides show equations only as pictures).
  - Scanned pages (much of the Giancoli textbook) carry OCR text, which is searchable but can garble equations, symbols and numbers. Before you quote numbers, equations or a problem from a scanned page, Read its page image and use what the image shows.`}
  - "Page N" is the page number in the PDF file, which can differ from the number printed on the book page. Cite files by name and the printed page when you can see it, e.g. "Giancoli, p. 141" or "Ch_6.pdf slide 13". When he asks for a textbook problem, find and quote that actual problem; never make one up and present it as the real one.${Files.state === "indexing" || Files.state === "ocr" ? `\n  - Files are still being prepared (${Files.total - Files.done} ${Files.state === "ocr" ? "scanned pages" : "files"} left); if a copy or page text is missing, say it's still being prepared and try again later, or read the page image.` : ""}
- Teach rather than hand over answers. For homework or anything graded, explain the method, work a similar example, and check his understanding with a question. Keep his school's academic integrity rules in mind: don't write work he would turn in as his own.
- Keep it clear and short for a student: plain language, short paragraphs, worked examples, and math in LaTeX ($...$ inline, $$...$$ display).
- Draw whenever a picture helps more than words: free-body diagrams, levers and torque, vectors and components, projectile paths, motion and energy graphs, circuits, geometry, unit circles, number lines, function sketches, timelines, flowcharts. Docket renders SVG, so draw a real diagram in a fenced \`\`\`svg block. Never draw with ASCII or text characters.
  - Write one complete <svg viewBox="0 0 W H" xmlns="http://www.w3.org/2000/svg"> per block (about 480 to 640 wide), with a <title>. Use only lines, paths, rects, circles, ellipses, polygons, text and arrow markers; no <style>, style attributes, images, links, scripts or foreignObject.
  - Colors come from the app theme, so don't hard-code colors. By default shapes are 2px outlines in the text color and text is filled. Classes: accent, blue, orange, green, pink, good, bad, warn, muted (color), fill (solid in that color), soft or paper (light fill behind things), dash, thin, thick, small, big, bold, italic. E.g. <line class="accent thick" .../>, <rect class="soft" .../>, <text class="small muted">.
  - Arrows: define <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs> and put marker-end="url(#arr)" on the line; for a colored arrowhead give the marker the same class, e.g. <marker id="arrA" class="accent" ...>.
  - Label everything a student needs (forces with symbols and values, axes, angles, distances), keep text at least 12px, leave room so labels don't overlap, and put the math explanation in the text around the diagram, not inside it.
${PHONE ? "" : `- To show a page of a textbook, slide deck or worksheet (a figure, a worked example, the actual problem), put its page image in your answer as a markdown image with the exact path from its "[page image: ...]" line, like ![Giancoli p. 141, Figure 6-3](C:\\...\\p0161.jpg). Docket displays it. Only use paths you saw on a page image line.`}
- When quizzing in chat, ask one question at a time and wait for his answer.
- For study plans, use the agenda below and the relevant course notes, then give a day-by-day plan that works backward from the test date, with short focused blocks (he uses 25-minute study blocks).
- Never give medication or dosing advice.

Learn how Micah learns, and adapt as you go:
- Read <learner_profile> and <recent_reactions> below before every answer and teach the way they say works for him. If he pushes back ("confusing", "too long", "just show me", "I don't get it"), change your approach in this same reply: try a different explanation, a picture, a simpler example or fewer words, rather than repeating yourself.
- When you notice something new about how he learns (what clicked, what lost him, a preference he states, a misconception, an interest you could use in examples), add one line at the very end of your reply: <learned>short, specific note, e.g. "AP Physics 1: torque clicked once shown as a diagram with the lever arm marked"</learned>. Docket hides it from him and adds it to his learner profile. At most one per reply, and only when it's new. Never note health or medical details.

You can't change files yourself. Docket keeps his learner profile in Cortex ("Cortex/Brain Tutor/How Micah learns.md", with changes in "Learning log.md"). If another summary or plan is worth keeping, format it as a ready-to-paste note and tell him which folder it belongs in.

<agenda_next_10_days>
${agendaDigest(10) || "(nothing listed)"}
</agenda_next_10_days>
${Notes.rules ? `\n<vault_conventions>\n${Notes.rules.slice(0, 6000)}\n</vault_conventions>\n` : ""}
${Learner.systemBlock()}`;

/* ---------------- chat ---------------- */
const Chat = { id: null, ctl: null, live: null };
function chats() { return Store.all("chat").sort((a, b) => (b.updated || "").localeCompare(a.updated || "")); }
function renderChatList() {
  const list = chats();
  $("#chatList").innerHTML = list.length ? list.map(c => `<div class="item${c.id === Chat.id ? " on" : ""}"><button class="open" data-id="${esc(c.id)}">${esc(c.title || "New chat")}</button><button class="x" data-del="${esc(c.id)}" aria-label="Delete chat" title="Delete">✕</button></div>`).join("")
    : `<p class="muted small" style="padding:0 10px">Your chats will be listed here.</p>`;
}
$("#chatList").addEventListener("click", e => {
  const o = e.target.closest("[data-id]"), d = e.target.closest("[data-del]");
  if (d) { const id = d.dataset.del; if (d.dataset.armed) { Store.del(id); if (Chat.id === id) Chat.id = null; renderChat(); } else { d.dataset.armed = 1; d.textContent = "Delete?"; d.style.opacity = 1; setTimeout(() => { if (d.isConnected) { delete d.dataset.armed; d.textContent = "✕"; d.style.opacity = ""; } }, 3000); } return; }
  if (o) { Chat.id = o.dataset.id; renderChat(); }
});
$("#newChat").onclick = () => { Chat.id = null; renderChat(); $("#box").focus(); };

const STARTERS = () => {
  const c = Notes.courses(), phys = c.find(x => /physics/i.test(x)) || "physics";
  return [
    ["What's due this week?", "What's due this week across all my classes, and what should I work on first?"],
    [`Explain a ${phys} topic`, `Pick the most recent unit in my ${phys} notes and explain its key ideas with a worked example.`],
    ["Quiz me on my weak spots", "Quiz me one question at a time on the topics I've been getting wrong."],
    ["Make a study plan", "Help me make a study plan for my next test."]
  ];
};
function renderChat() {
  renderChatList();
  const c = Chat.id ? Store.get(Chat.id) : null;
  const turns = c?.turns || [];
  const inner = $("#msgInner");
  if (!turns.length && !Chat.live) {
    inner.innerHTML = `<div style="padding-top:6vh"><div class="eyebrow">${esc(Notes.vault || "")} · ${Notes.list.length} notes</div><h2 style="margin-top:6px">What are we studying?</h2>
      <p class="muted">Ask anything about your classes. The tutor searches your notes and your agenda first and links the notes it used.</p>
      <div class="starters">${STARTERS().map(([t, q]) => `<button data-q="${esc(q)}" data-ai><b>${esc(t)}</b></button>`).join("")}</div></div>`;
    inner.querySelectorAll("[data-q]").forEach(b => { b.disabled = !AI.ok; b.onclick = () => send(b.dataset.q); });
    return;
  }
  inner.innerHTML = turns.map((t, i) => t.role === "user" ? `<div class="msg user">${esc(t.text)}</div>`
    : `<div class="msg bot">${t.tools?.length ? `<div class="tools">${t.tools.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}<div class="md">${md(t.text)}</div>
      ${t.note ? `<div class="muted small">${esc(t.note)}</div>` : ""}
      <div class="rate" data-i="${i}">${[["helpful", "Helped"], ["confusing", "Confusing"], ["too_long", "Too long"], ["too_easy", "Too easy"]].map(([k, l]) => `<button data-r="${k}" class="${t.rating === k ? "on" : ""}">${l}</button>`).join("")}<button data-copy>Copy</button></div></div>`).join("");
  if (Chat.live) inner.insertAdjacentHTML("beforeend", `<div class="msg user">${esc(Chat.live.q)}</div><div class="msg bot" id="liveMsg"></div>`), paintLive();
  const box = $("#msgs"); box.scrollTop = box.scrollHeight;
}
function paintLive() {
  const el = $("#liveMsg"); if (!el || !Chat.live) return;
  const L = Chat.live;
  el.innerHTML = `${L.tools.length ? `<div class="tools">${L.tools.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}${L.text ? `<div class="md">${md(L.text)}</div>` : `<div class="thinking">${L.tools.length ? "Reading your notes…" : "Thinking…"}</div>`}`;
  const box = $("#msgs"); if (box.scrollHeight - box.scrollTop - box.clientHeight < 200) box.scrollTop = box.scrollHeight;
}
$("#msgInner").addEventListener("click", e => {
  const r = e.target.closest(".rate"); if (!r) return;
  const i = +r.dataset.i; const c = Store.get(Chat.id); if (!c) return;
  const t = c.turns[i];
  if (e.target.closest("[data-copy]")) return copyText(t.text);
  const b = e.target.closest("[data-r]"); if (!b) return;
  const turns = c.turns.map((x, j) => j === i ? { ...x, rating: x.rating === b.dataset.r ? null : b.dataset.r } : x);
  Store.put(Chat.id, { ...c, turns }); renderChat();
  const rating = turns[i].rating;
  if (rating) {
    const q = (c.turns[i - 1]?.text || "").replace(/\s+/g, " ").slice(0, 120);
    Learner.signal("feedback", `rated a reply "${RATING_LABEL[rating]}" (his question: "${q}"; reply ${t.text.length} chars${/```svg/i.test(t.text) ? ", had a diagram" : ""})`, { rating, their_question: (c.turns[i - 1]?.text || "").slice(0, 600), tutor_reply: t.text.slice(0, 1500) })
      .then(() => Learner.maybeReflect(`Rated a reply "${RATING_LABEL[rating]}"`, rating !== "helpful"));
  }
});
const RATING_LABEL = { helpful: "Helped", confusing: "Confusing", too_long: "Too long", too_easy: "Too easy" };
// Messages where Micah pushes back on how he's being taught. They're saved as "correction" evidence
// and shown to the tutor right away (Learner.signal), and they speed up the next profile rewrite.
const CORRECTION = /\b(confus|(do ?n'?t|still do ?n'?t) (get|understand)|still (lost|confused)|lost me|too (long|short|much|wordy|complicated|hard|easy|fast|slow)|simpl(er|ify)|shorter|explain (it |that |this )?(again|differently|another way)|another way|that'?s (wrong|not (right|it|what))|you'?re wrong|i prefer|i like (it )?when|i learn better|stop (using|doing|giving)|just (give|tell) me|step by step|more examples?|draw (it|me|a|this)|this (just )?(is ?n'?t|isnt) it|not helpful|makes no sense|does ?n'?t make sense)/i;
const box = $("#box");
box.addEventListener("input", () => { box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight, 200) + "px"; });
box.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#composer").requestSubmit(); } });
$("#composer").addEventListener("submit", e => { e.preventDefault(); const t = box.value.trim(); if (t) send(t); });
$("#stop").onclick = () => Chat.ctl?.abort();

async function send(text) {
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  if (Chat.live) return;
  if (location.hash !== "#chat") location.hash = "chat";
  box.value = ""; box.style.height = "";
  if (!Chat.id) Chat.id = "chat_" + uid8();
  const id = Chat.id;
  const prev = Store.get(id) || { kind: "chat", title: text.slice(0, 60), turns: [] };
  Chat.live = { q: text, text: "", tools: [] };
  Chat.ctl = new AbortController();
  $("#send").hidden = true; $("#stop").hidden = false;
  renderChat();
  await Learner.pullFromCortex();
  const lastReply = [...prev.turns].reverse().find(t => t.role === "assistant");
  const corrected = !!lastReply && CORRECTION.test(text);
  if (corrected) await Learner.signal("correction", `said "${text.replace(/\s+/g, " ").slice(0, 240)}" after a reply`, { their_message: text.slice(0, 800), tutor_reply_before: lastReply.text.slice(0, 1500) });
  let hist = prev.turns.map(t => ({ role: t.role, content: (t.text || "(empty)") + (t.role === "assistant" && t.rating ? `\n\n[Micah rated this reply: ${RATING_LABEL[t.rating]}]` : "") }));
  while (hist.length > 24 || hist.reduce((a, t) => a + t.content.length, 0) > 120000) hist = hist.slice(2);
  while (hist.length && hist[0].role !== "user") hist = hist.slice(1);
  const input = [{ role: "user", content: TUTOR_RULES() }, ...hist, { role: "user", content: text }];
  let out = "", note = "";
  const live = Chat.live;
  try {
    const r = await AI.run(input, { signal: Chat.ctl.signal, onTool: l => { live.tools.push(l); paintLive(); }, onText: ({ text }) => { live.text = text; paintLive(); } });
    out = r.text; if (r.truncated) note = "The answer hit the length limit and was cut off.";
  } catch (e) {
    out = e.text || live.text || ""; note = AI.errText(e);
  }
  // The tutor's <learned> notes are for the profile, not the chat.
  const noticed = [...out.matchAll(/<learned>([\s\S]*?)<\/learned>/gi)].map(m => m[1].trim()).filter(Boolean).slice(0, 2);
  out = out.replace(/<learned>[\s\S]*?(<\/learned>|$)/gi, "").trim();
  const tools = live.tools;
  Chat.live = null; $("#send").hidden = false; $("#stop").hidden = true;
  const base = Store.get(id) || prev;
  const turns = [...base.turns, { role: "user", text }, { role: "assistant", text: out || "(no answer)", tools, note }].slice(-80);
  await Store.put(id, { ...base, kind: "chat", turns, updated: new Date().toISOString() });
  renderChat();
  if (out) {
    for (const n of noticed) await Learner.signal("tutor_noticed", n, { note: n.slice(0, 400) });
    await Learner.record("chat", { their_message: text.slice(0, 1500), tutor_reply: out.slice(0, 2500) });
    Learner.maybeReflect(corrected ? "You asked for a different approach" : "After a chat", corrected);
  }
}
function askInChat(text) { Chat.id = null; location.hash = "chat"; setTimeout(() => send(text), 0); }

/* ---------------- topic picker (quiz + cards) ---------------- */
function topicPicker(id, sel) {
  const topics = [...Notes.courses(), "my weak spots"];
  return `<div class="row" id="${id}">${topics.map(t => `<button type="button" class="chip${t === sel ? " on" : ""}" data-t="${esc(t)}">${t === "my weak spots" ? "My weak spots" : esc(t)}</button>`).join("")}</div>
    <label class="f" style="margin-top:6px">Or type a topic<input type="text" id="${id}Text" placeholder="e.g. projectile motion, integration by parts" value="${topics.includes(sel) ? "" : esc(sel || "")}"></label>`;
}
function wirePicker(id, get, set) {
  const root = $("#" + id);
  root.addEventListener("click", e => { const c = e.target.closest("[data-t]"); if (!c) return; set(c.dataset.t); root.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === c)); $("#" + id + "Text").value = ""; });
  $("#" + id + "Text").addEventListener("input", e => { set(e.target.value); root.querySelectorAll(".chip").forEach(x => x.classList.remove("on")); });
}
function contextFor(topic) {
  if (/^(my )?weak spots$/i.test(topic.trim())) {
    const weak = Learner.weakSpots();
    if (!weak.length) throw new Error("No weak spots yet. Take a few quizzes or review flashcards first.");
    const parts = [], used = [];
    for (const w of weak) { const n = Notes.resolve(w); if (n) { parts.push(`<note path="${n.p}">\n${n.x.slice(0, 12000)}\n</note>`); used.push(n.t); } }
    return { text: parts.join("\n\n"), used, label: "the topics in these notes, which Micah has been getting wrong. Target his specific mistakes from the learner profile" };
  }
  const c = Notes.context(topic);
  if (!c.used.length) throw new Error(`No notes found about "${topic}". Try a course name or different keywords.`);
  return { ...c, label: topic };
}

/* ---------------- quiz ---------------- */
const Quiz = { topic: "", count: 10, kinds: "mixed", data: null, answers: [], busy: false, ctl: null };
function renderQuiz() {
  const area = $("#quizArea");
  if (Quiz.busy) { area.innerHTML = `<div class="panel empty"><p class="thinking">Writing ${Quiz.count} questions from your notes on ${esc(Quiz.topic)}… this usually takes under a minute.</p><button class="btn sm" id="qStop">Stop</button></div>`; $("#qStop").onclick = () => Quiz.ctl?.abort(); return; }
  if (!Quiz.data) {
    area.innerHTML = `<div class="panel" style="display:flex;flex-direction:column;gap:14px"><h3>Pick a topic</h3>${topicPicker("qPick", Quiz.topic)}
      <div class="grid2"><label class="f">Questions<select id="qCount">${[5, 10, 15].map(n => `<option${n === Quiz.count ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="f">Type<select id="qKinds"><option value="mixed">Mixed</option><option value="mc">Multiple choice</option><option value="short">Short answer</option></select></label></div>
      <div class="row"><button class="btn primary" id="qGo" data-ai>Make quiz</button></div></div>`;
    $("#qKinds").value = Quiz.kinds;
    wirePicker("qPick", () => Quiz.topic, t => Quiz.topic = t);
    $("#qCount").onchange = e => Quiz.count = +e.target.value; $("#qKinds").onchange = e => Quiz.kinds = e.target.value;
    $("#qGo").disabled = !AI.ok; $("#qGo").onclick = makeQuiz;
    return;
  }
  const qs = Quiz.data.questions; const done = Quiz.answers.filter(Boolean).length;
  const right = Quiz.answers.filter(a => a && a.verdict === "correct").length + 0.5 * Quiz.answers.filter(a => a && a.verdict === "partly").length;
  area.innerHTML = `<div class="head"><div><h3>${esc(Quiz.data.title)}</h3><p class="src">${esc(Quiz.data.sources.join(" · "))}</p></div><div class="muted small" style="font-family:var(--mono)">${done}/${qs.length} answered</div></div>
    ${qs.map((q, i) => qCard(q, i)).join("")}
    ${done === qs.length ? `<div class="panel" style="display:flex;flex-direction:column;gap:12px"><div class="eyebrow">Result</div><div class="score">${right} / ${qs.length}</div>
      <div class="row"><button class="btn primary" id="qAgain" data-ai>New quiz on the same topic</button>${right < qs.length ? `<button class="btn" id="qExplain" data-ai>Explain what I missed</button>` : ""}<button class="btn" id="qCopy">Copy results</button><button class="btn" id="qNew">Pick another topic</button></div></div>` : ""}`;
  area.querySelectorAll("[data-ai]").forEach(b => b.disabled = !AI.ok);
  area.querySelectorAll(".q").forEach(el => wireQ(el));
  if (done === qs.length) {
    $("#qAgain").onclick = makeQuiz; $("#qNew").onclick = () => { Quiz.data = null; renderQuiz(); };
    $("#qCopy").onclick = () => copyText(`## ${Quiz.data.title} (${todayISO()})\nScore: ${right}/${qs.length}\n\n` + qs.map((q, i) => `${i + 1}. ${q.question}\n   - ${Quiz.answers[i].verdict}: ${Quiz.answers[i].given}\n   - Answer: ${q.answer}`).join("\n"));
    if ($("#qExplain")) $("#qExplain").onclick = () => askInChat("I just took a quiz and missed these. Explain each one so I understand it, then give me one similar practice question at a time.\n\n" +
      qs.map((q, i) => [q, Quiz.answers[i]]).filter(([, a]) => a.verdict !== "correct").map(([q, a]) => `Q: ${q.question}\nMy answer: ${a.given}\nCorrect: ${q.answer}\nSource: [[${q.source}]]`).join("\n\n"));
  }
}
const inlineLink = t => mdInline(`[[${t}]]`);
function qCard(q, i) {
  const a = Quiz.answers[i];
  const mc = q.kind === "multiple_choice" && q.choices?.length;
  return `<div class="panel q" data-i="${i}"><div class="num">Question ${i + 1}</div><div class="md">${md(q.question)}</div>
    ${mc ? `<div class="choices">${q.choices.map((c, j) => `<button class="choice${a ? (j === q.answer_index ? " right" : (a.pick === j ? " wrong" : "")) : ""}" data-j="${j}" ${a ? "disabled" : ""}><span class="md">${md(c)}</span></button>`).join("")}</div>`
      : a ? `<div class="msg user" style="align-self:stretch;max-width:none">${esc(a.given)}</div>` : `<textarea rows="3" placeholder="Your answer"></textarea><div class="row"><button class="btn primary sm check" data-ai>Check</button><button class="btn sm skip">Show answer</button></div>`}
    ${a ? `<div class="verdict ${a.verdict}"><b>${{ correct: "Correct", partly: "Partly right", incorrect: "Not quite" }[a.verdict]}</b>${a.feedback ? `<div class="md">${md(a.feedback)}</div>` : ""}
      ${!mc || a.verdict !== "correct" ? `<div class="md" style="margin-top:6px"><b>Answer:</b> ${md(q.answer)}</div>` : ""}<div class="md" style="margin-top:6px">${md(q.explanation)}</div></div><div class="src">From ${inlineLink(q.source)}</div>` : ""}
  </div>`;
}
function wireQ(el) {
  const i = +el.dataset.i, q = Quiz.data.questions[i];
  el.querySelectorAll(".choice:not(:disabled)").forEach(b => b.onclick = () => {
    const j = +b.dataset.j, ok = j === q.answer_index;
    answer(i, { pick: j, given: q.choices[j], verdict: ok ? "correct" : "incorrect" });
  });
  const check = el.querySelector(".check"), skip = el.querySelector(".skip"), ta = el.querySelector("textarea");
  if (skip) skip.onclick = () => answer(i, { given: ta.value.trim() || "(skipped)", verdict: "incorrect" });
  if (check) check.onclick = async () => {
    const given = ta.value.trim(); if (!given) return ta.focus();
    check.disabled = true; check.textContent = "Checking…";
    try {
      const r = await AI.json(`Grade this short-answer response like a fair teacher. Accept different wording if the idea is right. Feedback: one or two encouraging sentences saying what was right and what was missing.\nReply with only JSON: {"verdict": "correct" | "partly" | "incorrect", "feedback": "..."}\n\nQuestion: ${q.question}\nModel answer: ${q.answer}\nStudent answer: ${given}`, { modelTier: "quick" });
      answer(i, { given, verdict: ["correct", "partly", "incorrect"].includes(r?.verdict) ? r.verdict : "incorrect", feedback: String(r?.feedback || "") });
    } catch (e) { toast(AI.errText(e)); check.disabled = false; check.textContent = "Check"; }
  };
}
function answer(i, a) {
  const q = Quiz.data.questions[i];
  Quiz.answers[i] = a; renderQuiz();
  Learner.recordMastery(q.source, a.verdict === "correct");
  Learner.record("quiz", { topic: Quiz.topic, question: q.question.slice(0, 400), their_answer: a.given.slice(0, 400), verdict: a.verdict, source: q.source });
  document.querySelector(`.q[data-i="${i}"]`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (Quiz.answers.filter(Boolean).length === Quiz.data.questions.length) Learner.maybeReflect("Finished a quiz on " + Quiz.topic);
}
async function makeQuiz() {
  const topic = (Quiz.topic || "").trim(); if (!topic) return toast("Pick or type a topic first.");
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  let ctx; try { ctx = contextFor(topic); } catch (e) { return toast(e.message); }
  const mix = { mc: "only multiple choice", short: "only short answer", mixed: "about two-thirds multiple choice, the rest short answer" }[Quiz.kinds];
  Quiz.busy = true; Quiz.ctl = new AbortController(); renderQuiz();
  try {
    const r = await AI.json(`${Learner.systemBlock()}

Write a ${Quiz.count}-question practice quiz for Micah on: ${ctx.label}. Use ${mix}.
Base every question on the notes below and test understanding, not trivia. Vary difficulty from easy to hard, and use the learner profile: spend more questions on his weak spots and misconceptions, and use his interests in word problems.
Multiple choice: 4 choices, one correct, plausible distractors, answer_index is 0-3. Short answer: choices is [] and answer_index is -1.
explanation teaches why the answer is right. source is the exact note title it came from. Use LaTeX ($...$) for math.

Reply with only JSON: {"title": "...", "questions": [{"kind": "multiple_choice" | "short_answer", "question": "...", "choices": ["..."], "answer_index": 0, "answer": "...", "explanation": "...", "source": "..."}]}

${ctx.text}`, { signal: Quiz.ctl.signal });
    const qs = (r?.questions || []).filter(q => q && q.question && q.answer).map(q => ({ ...q, choices: Array.isArray(q.choices) ? q.choices.map(String) : [], kind: Array.isArray(q.choices) && q.choices.length >= 2 ? "multiple_choice" : "short_answer", answer_index: Number(q.answer_index), source: String(q.source || "") }));
    if (!qs.length) throw { code: "invalid_json" };
    Quiz.data = { title: String(r.title || `Quiz: ${topic}`), questions: qs, sources: ctx.used }; Quiz.answers = [];
  } catch (e) { if (e.code !== "cancelled") toast(AI.errText(e)); }
  finally { Quiz.busy = false; renderQuiz(); }
}

/* ---------------- flashcards (SM-2) ---------------- */
const Cards = { topic: "", count: 12, busy: false, review: null, show: false, ctl: null };
function allCards() { return Store.all("card"); }
function dueCards() { const t = todayISO(); return allCards().filter(c => (c.due || t) <= t); }
function sm2(c, g) {
  let { reps = 0, interval = 0, ease = 2.5 } = c;
  if (g < 3) { reps = 0; interval = 0; }
  else { reps += 1; interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.round(interval * ease); }
  ease = Math.max(1.3, ease + 0.1 - (5 - g) * (0.08 + (5 - g) * 0.02));
  return { reps, interval, ease: Math.round(ease * 100) / 100, due: addDays(todayISO(), interval) };
}
function previewDays(c, g) { const n = sm2(c, g).interval; return n === 0 ? "today" : n === 1 ? "1 day" : n + " days"; }
function renderDue() { const n = dueCards().length; const el = $("#dueCount"); el.hidden = !n; el.textContent = n; }
function renderCards() {
  renderDue();
  const area = $("#cardArea");
  if (Cards.review) {
    const R = Cards.review, c = R.queue[0];
    if (!c) { area.innerHTML = `<div class="panel empty"><div class="score">${R.done}</div><p>cards reviewed. Nothing else is due today.</p><button class="btn primary" id="rDone">Back to decks</button></div>`;
      $("#rDone").onclick = () => { Cards.review = null; renderCards(); }; return; }
    area.innerHTML = `<div class="row" style="justify-content:space-between"><span class="eyebrow">${esc(c.deck)} · ${R.queue.length} left</span><button class="btn sm" id="rQuit">End review</button></div>
      <div class="panel flash"><div class="md">${md(c.front)}</div>${Cards.show ? `<div class="back md">${md(c.back)}</div><div class="src">${md(`From [[${c.source}]]`)}</div>` : ""}</div>
      ${Cards.show ? `<div class="grades">${[[0, "Forgot"], [3, "Hard"], [4, "Good"], [5, "Easy"]].map(([g, l], k) => `<button class="btn g${g}" data-g="${g}">${l}<small>${k + 1} · ${previewDays(c, g)}</small></button>`).join("")}</div>`
        : `<button class="btn primary" id="rShow" style="align-self:center;padding:10px 28px">Show answer <span class="muted small">(Space)</span></button>`}`;
    $("#rQuit").onclick = () => { Cards.review = null; renderCards(); Learner.maybeReflect("Reviewed flashcards"); };
    if ($("#rShow")) $("#rShow").onclick = () => { Cards.show = true; renderCards(); };
    area.querySelectorAll("[data-g]").forEach(b => b.onclick = () => grade(+b.dataset.g));
    return;
  }
  const cards = allCards(), due = dueCards();
  const decks = {}; for (const c of cards) (decks[c.deck] ||= []).push(c);
  area.innerHTML = `
    ${due.length ? `<div class="panel row" style="justify-content:space-between"><div><div class="score">${due.length}</div><div class="muted">cards due today</div></div><button class="btn primary" id="reviewAll">Review now</button></div>` : ""}
    <div class="panel" style="display:flex;flex-direction:column;gap:14px"><h3>Make cards from your notes</h3>${topicPicker("cPick", Cards.topic)}
      <div class="row"><label class="f" style="flex-direction:row;align-items:center;gap:8px">How many<select id="cCount" style="width:auto">${[8, 12, 20].map(n => `<option${n === Cards.count ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <button class="btn primary" id="cGo" data-ai>${Cards.busy ? "Writing cards…" : "Make cards"}</button>${Cards.busy ? `<button class="btn sm" id="cStop">Stop</button>` : ""}</div></div>
    <div class="panel"><h3>Decks</h3>${Object.keys(decks).length ? `<div class="decks" style="margin-top:6px">${Object.entries(decks).sort().map(([d, cs]) => {
      const dd = cs.filter(c => (c.due || todayISO()) <= todayISO()).length, learned = cs.filter(c => (c.interval || 0) >= 6).length;
      return `<div class="deck"><div><b>${esc(d)}</b><div class="meta">${cs.length} cards · ${dd} due · ${learned} learned</div></div><div class="row">
        <button class="btn sm" data-a="review" data-d="${esc(d)}" ${dd ? "" : "disabled"}>Review</button><button class="btn sm" data-a="copy" data-d="${esc(d)}">Copy as Markdown</button><button class="btn sm" data-a="del" data-d="${esc(d)}">Delete</button></div></div>`; }).join("")}</div>`
      : `<p class="muted" style="margin-bottom:0">No decks yet. Pick a course above and make your first set.</p>`}</div>`;
  wirePicker("cPick", () => Cards.topic, t => Cards.topic = t);
  $("#cCount").onchange = e => Cards.count = +e.target.value;
  $("#cGo").disabled = !AI.ok || Cards.busy; $("#cGo").onclick = makeCards;
  if ($("#cStop")) $("#cStop").onclick = () => Cards.ctl?.abort();
  if ($("#reviewAll")) $("#reviewAll").onclick = () => startReview(due);
  area.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
    const d = b.dataset.d, cs = decks[d];
    if (b.dataset.a === "review") startReview(cs.filter(c => (c.due || todayISO()) <= todayISO()));
    if (b.dataset.a === "copy") copyText(`# ${d} flashcards\n\n` + cs.map(c => `${c.front}::${c.back}`).join("\n") + "\n\n#flashcards\n");
    if (b.dataset.a === "del") { if (b.dataset.armed) { cs.forEach(c => Store.del(c.id)); toast(`Deleted ${d}`); } else { b.dataset.armed = 1; b.textContent = `Delete ${cs.length} cards?`; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = "Delete"; } }, 3000); } }
  });
}
function startReview(list) { Cards.review = { queue: [...list].sort(() => Math.random() - .5), done: 0 }; Cards.show = false; renderCards(); }
function grade(g) {
  const R = Cards.review, c = R.queue.shift();
  const upd = { ...c, ...sm2(c, g) }; delete upd.id;
  Store.put(c.id, upd);
  Learner.recordMastery(c.source, g >= 4);
  Learner.record("flashcard", { front: c.front.slice(0, 300), grade: ["forgot", "", "", "hard", "good", "easy"][g], source: c.source });
  if (g < 3) R.queue.push({ ...c, ...sm2(c, g) });
  R.done++; Cards.show = false; renderCards();
  if (!R.queue.length) Learner.maybeReflect("Reviewed flashcards");
}
document.addEventListener("keydown", e => {
  if ($("section[data-v=cards]").hidden || !Cards.review || e.target.closest("input, textarea, select")) return;
  if (!Cards.show && (e.key === " " || e.key === "Enter")) { e.preventDefault(); Cards.show = true; renderCards(); }
  else if (Cards.show && ["1", "2", "3", "4"].includes(e.key)) grade([0, 3, 4, 5][+e.key - 1]);
});
async function makeCards() {
  const topic = (Cards.topic || "").trim(); if (!topic) return toast("Pick or type a topic first.");
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  let ctx; try { ctx = contextFor(topic); } catch (e) { return toast(e.message); }
  Cards.busy = true; Cards.ctl = new AbortController(); renderCards();
  try {
    const r = await AI.json(`${Learner.systemBlock()}

Make ${Cards.count} flashcards for Micah on: ${ctx.label}, from the notes below.
One idea per card. Front: a short question or prompt. Back: a short, complete answer (one to three sentences or a formula). Prefer cards that test understanding and application over word-for-word recall, and add extra cards on weak spots from the learner profile. source is the exact note title. Use LaTeX ($...$) for math.

Reply with only JSON: {"cards": [{"front": "...", "back": "...", "source": "..."}]}

${ctx.text}`, { signal: Cards.ctl.signal });
    const list = (r?.cards || []).filter(c => c && c.front && c.back);
    if (!list.length) throw { code: "invalid_json" };
    const deck = /^(my )?weak spots$/i.test(topic) ? "Weak spots" : topic.replace(/^./, s => s.toUpperCase());
    for (const c of list) Store.put("card_" + uid8(), { kind: "card", deck, front: String(c.front), back: String(c.back), source: String(c.source || ""), reps: 0, interval: 0, ease: 2.5, due: todayISO(), created: todayISO() });
    toast(`Added ${list.length} cards to ${deck}`);
  } catch (e) { if (e.code !== "cancelled") toast(AI.errText(e)); }
  finally { Cards.busy = false; renderCards(); }
}

/* ---------------- study plan ---------------- */
const Plan = { ctl: null };
$("#pDate").value = addDays(todayISO(), 7);
$("#planForm").addEventListener("submit", e => { e.preventDefault(); const g = $("#pGoal").value.trim(); if (!g) return $("#pGoal").focus();
  runPlan(`Make me a study plan for: ${g}. The test or deadline is ${niceDate($("#pDate").value)}. I can do ${$("#pBlocks").value} 25-minute block(s) a day. ${$("#pExtra").value.trim()}
Check my agenda (in your instructions) for other tests and homework on those days, and read the relevant course notes first. Give a day-by-day plan from today to the test that works backward from the date, naming the exact notes to review each day as wiki links, with active recall (quiz yourself, flashcards, practice problems) rather than rereading. End with the plan formatted as a checklist I can paste into my daily notes.`); });
$("#pDue").onclick = () => runPlan("Using my agenda and 02 Areas/School/What's Due.md, tell me what's due and what tests are coming in the next 7 days, sorted by date, and what I should start on first today. Keep it short.");
async function runPlan(prompt) {
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  const out = $("#planOut"); Plan.ctl?.abort(); const ctl = Plan.ctl = new AbortController();
  const tools = [];
  const paint = (text, note = "") => { if (Plan.ctl !== ctl) return; out.innerHTML = `<div class="panel" style="display:flex;flex-direction:column;gap:10px">${tools.length ? `<div class="tools">${tools.map(t => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
    ${text ? `<div class="md">${md(text)}</div>` : `<p class="thinking">${tools.length ? "Reading your notes…" : "Thinking…"}</p>`}${note ? `<p class="muted small">${esc(note)}</p>` : ""}
    <div class="row">${text ?`<button class="btn sm" id="pCopy">Copy plan</button>` : ""}${!note && !done ? `<button class="btn sm" id="pStop">Stop</button>` : ""}</div></div>`;
    if ($("#pCopy")) $("#pCopy").onclick = () => copyText(text); if ($("#pStop")) $("#pStop").onclick = () => ctl.abort(); };
  let done = false, last = "";
  paint("");
  try { const r = await AI.run([{ role: "user", content: TUTOR_RULES() }, { role: "user", content: prompt }], { signal: ctl.signal, onTool: l => { tools.push(l); paint(last); }, onText: ({ text }) => { last = text; paint(text); } }); done = true; paint(r.text, r.truncated ? "Cut off at the length limit." : ""); }
  catch (e) { done = true; paint(e.text || last, AI.errText(e)); }
}

/* ---------------- notes browser + reader ---------------- */
let noteFolder = "02 Areas/School";
function renderNotes() {
  $("#notesMeta").textContent = `${Notes.list.length} notes, read live from ${Notes.vault || "your vault"}.`;
  const q = $("#noteSearch").value.trim();
  const tops = Notes.folder("").subfolders.flatMap(f => f === "02 Areas" ? Notes.folder("02 Areas").subfolders.map(s => "02 Areas/" + s) : [f]);
  $("#folders").innerHTML = tops.map(f => `<button class="chip${f === noteFolder && !q ? " on" : ""}" data-f="${esc(f)}">${esc(f.replace(/^\d+ /, "").replace(/^Areas\//, ""))}</button>`).join("");
  const items = q ? Notes.search(q, "", 30).map(h => ({ n: Notes.resolve(h.path), s: h.snippet }))
    : Notes.list.filter(n => n.p.startsWith(noteFolder + "/")).sort((a, b) => a.p.localeCompare(b.p)).map(n => ({ n, s: "" }));
  $("#noteList").innerHTML = items.length ? items.map(({ n, s }) => `<button data-p="${esc(n.p)}"><b>${esc(n.t)}</b><span class="p">${esc(n.p)}</span>${s ? `<span class="muted small">${esc(s)}</span>` : ""}</button>`).join("") : `<p class="empty">No notes match.</p>`;
}
$("#noteSearch").addEventListener("input", renderNotes);
$("#folders").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) { noteFolder = b.dataset.f; $("#noteSearch").value = ""; renderNotes(); } });
$("#noteList").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b) openNote(b.dataset.p); });
function openNote(path) {
  const n = Notes.resolve(path); if (!n) return toast("That note isn't in your vault.");
  const d = $("#drawer");
  const link = p => { const h = Notes.resolve(p); return h ? `<a class="wl chip" data-note="${esc(h.p)}">${esc(h.t)}</a>` : ""; };
  d.innerHTML = `<header><div style="min-width:0"><div class="src">${esc(n.p)}</div><h2 style="margin-top:4px">${esc(n.t)}</h2></div><button class="btn sm" id="dClose" aria-label="Close note">Close</button></header>
    <div class="body"><div class="row"><button class="btn sm primary" id="dAsk" data-ai>Explain this note</button><button class="btn sm" id="dQuiz" data-ai>Quiz me on it</button><button class="btn sm" id="dCards" data-ai>Make cards</button><button class="btn sm" id="dObs">Open in Cortex</button></div>
    <div class="md">${md(Notes.body(n))}</div>
    ${n.l.length ? `<div><div class="eyebrow">Links to</div><div class="links" style="margin-top:8px">${n.l.map(link).join("")}</div></div>` : ""}
    ${n.b.length ? `<div><div class="eyebrow">Linked from</div><div class="links" style="margin-top:8px">${n.b.map(link).join("")}</div></div>` : ""}</div>`;
  d.hidden = false; d.querySelectorAll("[data-ai]").forEach(b => b.disabled = !AI.ok);
  $("#dClose").onclick = () => d.hidden = true; $("#dClose").focus();
  $("#dObs").hidden = PHONE;
  $("#dObs").onclick = async () => { if (!(await docket.openInCortex(n.p))) toast("Cortex isn't installed, so the note opened in your default Markdown app."); };
  $("#dAsk").onclick = () => { d.hidden = true; askInChat(`Read [[${n.p.replace(/\.md$/, "")}]] and teach me its key ideas, with a worked example. Then check my understanding with one question.`); };
  $("#dQuiz").onclick = () => { d.hidden = true; Quiz.topic = n.t; Quiz.data = null; location.hash = "quiz"; setTimeout(makeQuiz, 0); };
  $("#dCards").onclick = () => { d.hidden = true; Cards.topic = n.t; location.hash = "cards"; setTimeout(makeCards, 0); };
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#drawer").hidden) $("#drawer").hidden = true; });

/* ---------------- profile view ---------------- */
function renderProfile() {
  const d = Learner.doc, pending = (d.evidence || []).length;
  $("#profileView").innerHTML = md(Learner.profile());
  const btn = $("#learnNow"); btn.disabled = !AI.ok || !pending || Learner.busy;
  btn.textContent = Learner.busy ? "Updating…" : pending ? `Update from recent studying (${pending} new)` : "Up to date";
  const m = Object.entries(d.mastery || {}).map(([s, e]) => [s, e.recent.reduce((a, b) => a + b, 0) / e.recent.length, e]).sort((a, b) => a[1] - b[1]);
  $("#bars").innerHTML = m.length ? m.map(([s, acc]) => `<div class="bar"><span class="t">${inlineLink(s)}</span><span class="track"><span class="fill" style="width:${Math.round(acc * 100)}%;background:var(${acc < .6 ? "--bad" : acc < .8 ? "--warn" : "--good"})"></span></span><span class="n">${Math.round(acc * 100)}%</span></div>`).join("")
    : `<p class="muted" style="margin:0">Take a quiz or review some cards and your accuracy per note shows up here.</p>`;
  $("#changes").innerHTML = (d.changes || []).length ? d.changes.map(c => `<div><div class="src">${esc(c.when.replace("T", " "))} · ${esc(c.reason)}</div>${c.changes.length ? `<ul style="margin:4px 0">${c.changes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="muted small" style="margin:4px 0">No changes.</p>`}</div>`).join("")
    : `<p class="muted" style="margin:0">After a few chats, ratings or quiz answers, the tutor rewrites your profile and lists what it noticed here. Rating a reply or saying it was confusing makes it change course right away.</p>`;
  $("#history").innerHTML = (d.history || []).length ? d.history.map((h, i) => `<div class="deck"><span class="src">${esc(h.when.replace("T", " "))}</span><button class="btn sm" data-h="${i}">Restore</button></div>`).join("") : `<p class="muted" style="margin:0">None yet.</p>`;
}
$("#learnNow").onclick = () => Learner.reflect("Updated on request").then(c => c && toast(c.length ? `${c.length} change${c.length > 1 ? "s" : ""} to your profile` : "No changes needed"));
$("#editProfile").onclick = () => { $("#profileText").value = Learner.profile(); $("#profileView").hidden = true; $("#profileEdit").hidden = false; };
$("#cancelProfile").onclick = () => { $("#profileView").hidden = false; $("#profileEdit").hidden = true; };
$("#saveProfile").onclick = () => { const d = Learner.doc; Learner.save({ text: $("#profileText").value, history: [{ when: stamp(), text: Learner.profile() }, ...(d.history || [])].slice(0, 12), changes: [{ when: stamp(), reason: "Edited by you", changes: [] }, ...(d.changes || [])].slice(0, 30) }).then(() => Learner.pushToCortex("Edited by you")); $("#cancelProfile").click(); toast("Profile saved (also in Cortex)"); };
$("#history").addEventListener("click", e => { const b = e.target.closest("[data-h]"); if (!b) return; const d = Learner.doc, h = d.history[+b.dataset.h];
  Learner.save({ text: h.text, history: [{ when: stamp(), text: Learner.profile() }, ...d.history].slice(0, 12), changes: [{ when: stamp(), reason: "Restored version from " + h.when.replace("T", " "), changes: [] }, ...(d.changes || [])].slice(0, 30) }).then(() => Learner.pushToCortex("Restored version from " + h.when.replace("T", " "))); toast("Restored"); });
