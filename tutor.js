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
${Chat.mode === "explain" ? `- Micah switched to "Just explain" mode: explain directly and completely, with a worked example. Still end with one short question that makes him use the idea (retrieval), and for homework or anything graded, still work a similar problem rather than his exact one.
` : `- Micah is in "Guide me" mode (the default, because studies of high-school students found that getting answers from an AI raised practice scores but lowered later test scores, while hint-style tutoring didn't). For a problem he's trying to solve, don't give the answer or the full solution first. Climb a hint ladder, one rung per reply, and stop as soon as he's moving: (1) ask what he's tried or what he thinks the first step is; (2) a nudge: which principle, representation or equation applies; (3) a targeted hint about his specific sticking point; (4) do one step and let him do the next; (5) only after a real attempt, or if he's stuck after several rungs, show the full worked solution, then give him a similar problem to do himself.
- For explaining a concept (not solving his problem), teach directly, keep it short, then check with one question that makes him produce something (predict, explain why, or do a small example), not "does that make sense?".
`}- When Micah shows his work (typed or in a picture), check every step, not just the final answer. Find the first step that's wrong, say which step and why, and let him fix it before going on. Praise specific good moves, not effort in general.
- Match support to how well he knows it (the learner profile and his answers tell you): full worked examples while a topic is new; as he gets it, leave more steps for him (faded examples) and ask "why is this step allowed?" self-explanation questions. Too much hand-holding slows down someone who already knows the basics.
- Keep his school's academic integrity rules in mind: don't write work he would turn in as his own.
- AP exam facts to teach toward (current as of the 2025 redesign, check the course notes if they disagree): AP Physics 1 has 8 units (kinematics, force and translational dynamics, work/energy/power, linear momentum, torque and rotational dynamics, energy and momentum of rotating systems, oscillations, fluids). Circuits moved to AP Physics 2. The exam is 40 four-choice multiple-choice questions plus 4 free-response: Mathematical Routines, Translation Between Representations, Experimental Design and Analysis, and Qualitative/Quantitative Translation (make and justify a claim, derive the result from a fundamental principle, then show the two agree, often with a limiting case). Use the representations the exam uses: free-body diagrams, motion graphs (watch for reading a graph as a picture of the path and for mixing up slope, height and area), energy bar charts (LOL diagrams) and momentum bar charts. In AP Calc, watch for using f' where f belongs, average rate of change vs average value, units on rates, and justifications that cite the wrong values.
- Keep it clear and short for a student: plain language, short paragraphs, worked examples, and math in LaTeX ($...$ inline, $$...$$ display).
- Draw whenever a picture helps more than words: free-body diagrams, levers and torque, vectors and components, projectile paths, motion and energy graphs, circuits, geometry, unit circles, number lines, function sketches, timelines, flowcharts. Docket renders SVG, so draw a real diagram in a fenced \`\`\`svg block. Never draw with ASCII or text characters.
  - Write one complete <svg viewBox="0 0 W H" xmlns="http://www.w3.org/2000/svg"> per block (about 480 to 640 wide), with a <title>. Use only lines, paths, rects, circles, ellipses, polygons, text and arrow markers; no <style>, style attributes, images, links, scripts or foreignObject.
  - Colors come from the app theme, so don't hard-code colors. By default shapes are 2px outlines in the text color and text is filled. Classes: accent, blue, orange, green, pink, good, bad, warn, muted (color), fill (solid in that color), soft or paper (light fill behind things), dash, thin, thick, small, big, bold, italic. E.g. <line class="accent thick" .../>, <rect class="soft" .../>, <text class="small muted">.
  - Arrows: define <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs> and put marker-end="url(#arr)" on the line; for a colored arrowhead give the marker the same class, e.g. <marker id="arrA" class="accent" ...>.
  - Label everything a student needs (forces with symbols and values, axes, angles, distances), keep text at least 12px, leave room so labels don't overlap, and put the math explanation in the text around the diagram, not inside it.
- Animate whenever change over time is the point: projectile and 2D motion, motion graphs building as an object moves, collisions, circular motion, oscillations (springs, pendulums), rotation and torque, waves, fluids (buoyancy, flow), related rates, limits, Riemann sums, a slope changing along a curve. Don't animate what a still picture shows just as well. Docket plays a fenced \`\`\`anim block holding one JSON object (no comments). It has play/pause, a time scrubber, speed, sliders and keyboard control.
  - Top level: "title" (may use $math$), "duration" (seconds, number or expression), "loop", "view": {"x": [min, max], "y": [min, max]} in world units with y up, "axes": {"x": "x (m)", "y": "y (m)", "grid": true} (optional), "equal": false to let x and y scales differ (graph-like scenes and waves; default keeps them equal so shapes aren't squashed), "size": [600, 340].
  - "params": sliders, {"v0": {"min": 5, "max": 25, "value": 15, "label": "Launch speed", "unit": "m/s"}}. Up to 4. Use them so he can ask "what if": changing a slider re-runs the physics.
  - "vars": named expressions, computed in order every frame from t and the params, e.g. {"g": 9.8, "vy": "v0*sind(th) - g*t", "y": "v0*sind(th)*t - 4.9*t^2"}. Use real physics: positions are exact formulas of t, so timing and graphs are true.
  - Expressions: + - * / ^, parentheses, comparisons, "c ? a : b", pi, and sin cos tan (radians), sind cosd tand (degrees), asin acos atan atan2 sqrt abs exp ln log min max floor ceil round sign mod clamp lerp smooth step rad deg if. Use only names you defined.
  - "shapes" (drawn in order; positions, line ends, arrow components and plot ranges in world units; ball r, box w and h, and spring width in pixels; every number can be an expression):
    ball {x, y, r, trail: true or seconds, label} · box {x, y (center), w, h (pixels), angle (degrees), label} · line {x1, y1, x2, y2, label} · arrow {x, y (tail), dx, dy, scale, label}: vectors and forces · text {x, y, text, anchor} · plot {y as a function of x and t, from, to}: graphs and waves · curve {x, y as functions of s, from, to} · polygon {points: [[x, y], ...]}: ramps, ground · spring {x1, y1, x2, y2, coils} · angle {x, y, r, from, to (degrees), label} · trace {x, y}: path so far.
    Every shape takes "class" (same classes as diagrams: accent, blue, orange, green, pink, muted, fill, soft, dash, thin, thick…), "show" (expression; hidden when 0, e.g. "t < 1") and "opacity". Labels and text can use v_x, v_{0y}, x^2 and \\theta-style names, and {{expr}} for a live value, e.g. "v = {{v:1}} m/s" (the :1 is decimal places).
  - "readouts": live equations under the scene, LaTeX with live values: ["$v_y = v_{0y} - gt = {{vy:1}}\\\\,\\\\text{m/s}$"]. Show the formula with the numbers plugged in so the equation and the motion are tied together.
  - "graphs": up to 3 small graphs against time that trace as it plays: [{"title": "v_y vs t", "y": "vy", "yLabel": "m/s", "class": "orange"}] or with "series": [{"y": "x", "class": "accent", "label": "x"}, ...]; add "x": "expr" to plot against something other than t. Use the same color for a quantity in the scene, the readout and the graph.
  - "marks": key moments where play pauses with a note: [{"t": "v0*sind(th)/g", "note": "Top of the path: $v_y = 0$ but $v_x$ is unchanged."}]. Break the motion into 2 to 4 meaningful pieces this way.
  - "predict": a question he answers before it plays, e.g. "If you double the launch speed, how much farther does it land?" Docket makes him type a prediction first and sends it back to you after it plays; then explain any mismatch. Use it for the main idea of a scene; research on demos shows predicting first is what makes them teach.
  - Keep it to one idea per scene, under about 12 shapes. In JSON, write LaTeX backslashes doubled ("\\\\theta").
- Show algebra and derivations as a \`\`\`steps block that Docket reveals one step at a time. One step per line: the LaTeX equation (no $), then " :: ", then a short reason ("Divide both sides by $m$"). Optional first line "title: ...". Wrap the part that changed in \\hl{...} (\\hlb{...} and \\hlg{...} for a second and third color) so his eye goes to it; keep everything else in the same place from line to line. Start a line with "?" to make it his turn: Docket hides that step behind "Try it, then reveal", so he does it before seeing it. Use more "?" steps as he gets better at a topic. Use the same \\hl colors for a quantity as in its diagram or animation. You can also use \\hl{...} in ordinary math.
${PHONE ? "" : `- To show a page of a textbook, slide deck or worksheet (a figure, a worked example, the actual problem), put its page image in your answer as a markdown image with the exact path from its "[page image: ...]" line, like ![Giancoli p. 141, Figure 6-3](C:\\...\\p0161.jpg). Docket displays it. Only use paths you saw on a page image line.`}
- When quizzing in chat, ask one question at a time and wait for his answer.
${Files.pagesDir ? `- The full text of every Canvas page in every course (weekly agendas with each day's homework problem numbers, course info, review pages) is in this folder, refreshed every 30 minutes: ${Files.pagesDir} (one folder per course, "_INDEX.md" lists them). Week pages there are newer than the vault's "Weeks/" notes, which can be out of date.
` : ""}- Never guess what's assigned. Before saying what homework, problems or readings are assigned (or whether something is homework), find the exact line: first <agenda> below (it includes the past days of this week and last week), then the course's week page in the Canvas pages folder. Quote the day and the line. If you still can't find it, say so plainly; don't present a guess as the assignment.
- Docket copies every file linked on his Canvas pages (notes, slides, homework answers, review sheets) into the course's Files folder, with a text copy in the file index. Each course folder has a "Canvas Files.md" note listing them, the Canvas page that linked each one, and any it couldn't save. Before saying a Canvas file is missing, check that note and the file index. If a file shows "not saved", say which one and link it in Canvas.
- His real AP Classroom questions are saved as quiz notes tagged "ap-classroom" in each course's Notes folder (search for "AP Classroom" or "Micah's answer"). Each one has the correct answer, his answer marked right or wrong, the explanation and the topic, and the top of the note lists what he missed. Use them for weak spots, "what did I get wrong" and practice like the real exam, and link the note.
- For study plans, use the agenda below and the relevant course notes, then give a day-by-day plan that works backward from the test date, with short focused blocks (he uses 25-minute study blocks).
- Never give medication or dosing advice.

Learn how Micah learns, and adapt as you go:
- Read <learner_profile> and <recent_reactions> below before every answer and teach the way they say works for him. If he pushes back ("confusing", "too long", "just show me", "I don't get it"), change your approach in this same reply: try a different explanation, a picture, a simpler example or fewer words, rather than repeating yourself.
- When you notice something new about how he learns (what clicked, what lost him, a preference he states, a misconception, an interest you could use in examples), add one line at the very end of your reply: <learned>short, specific note, e.g. "AP Physics 1: torque clicked once shown as a diagram with the lever arm marked"</learned>. Docket hides it from him and adds it to his learner profile. At most one per reply, and only when it's new. Never note health or medical details.

You can't change files yourself. Docket keeps his learner profile in Cortex ("Cortex/Brain Tutor/How Micah learns.md", with changes in "Learning log.md"). If another summary or plan is worth keeping, format it as a ready-to-paste note and tell him which folder it belongs in.

<agenda from="last Monday" to="10 days ahead">
${agendaDigest(10, true) || "(nothing listed)"}
</agenda>
${Notes.rules ? `\n<vault_conventions>\n${Notes.rules.slice(0, 6000)}\n</vault_conventions>\n` : ""}
${Learner.systemBlock()}`;

/* ---------------- chat ---------------- */
const Chat = { id: null, ctl: null, live: null, mode: localStorage.getItem("docket.tutorMode") === "explain" ? "explain" : "guide" };
// "Guide me" (hints and questions before answers) or "Just explain". See TUTOR_RULES.
function paintMode() {
  const b = $("#mode"); if (!b) return;
  const g = Chat.mode !== "explain";
  b.textContent = g ? "Guide me" : "Just explain";
  b.classList.toggle("on", g);
  b.title = g ? "Guide me: hints and questions before answers, so it sticks for the test. Click to switch to Just explain."
    : "Just explain: the tutor explains directly with a worked example. Click to switch to Guide me.";
}
$("#mode").onclick = () => { Chat.mode = Chat.mode === "explain" ? "guide" : "explain"; localStorage.setItem("docket.tutorMode", Chat.mode); paintMode(); toast(Chat.mode === "explain" ? "Just explain: direct answers with worked examples" : "Guide me: hints first, answers after you try"); };
paintMode();
// An animation's "predict" question: after he watches it, his prediction goes back to the tutor (animate.js).
document.addEventListener("anim-predict", e => {
  const d = e.detail || {};
  if (Chat.live) return toast("Wait for the tutor to finish, then try again.");
  send(`I made a prediction before watching the animation "${d.title}".\nQuestion: ${d.question}\nMy prediction: ${d.prediction}\nI've watched it now. Was I right? If not, show me where my thinking went wrong.`);
});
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
  inner.innerHTML = turns.map((t, i) => t.role === "user" ? `<div class="msg user">${picsHtml(t.pics)}${mathText(t.text)}</div>`
    : `<div class="msg bot">${t.tools?.length ? `<div class="tools">${t.tools.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}<div class="md">${md(t.text)}</div>
      ${t.note ? `<div class="muted small">${esc(t.note)}</div>` : ""}
      <div class="rate" data-i="${i}">${[["helpful", "Helped"], ["confusing", "Confusing"], ["too_long", "Too long"], ["too_easy", "Too easy"]].map(([k, l]) => `<button data-r="${k}" class="${t.rating === k ? "on" : ""}">${l}</button>`).join("")}<button data-copy>Copy</button></div></div>`).join("");
  if (Chat.live) inner.insertAdjacentHTML("beforeend", `<div class="msg user">${picsHtml(Chat.live.pics)}${mathText(Chat.live.q)}</div><div class="msg bot" id="liveMsg"></div>`), paintLive();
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
    Learner.signal("feedback", `rated a reply "${RATING_LABEL[rating]}" (his question: "${q}"; reply ${t.text.length} chars${/```svg/i.test(t.text) ? ", had a diagram" : ""}${/```anim/i.test(t.text) ? ", had an animation" : ""}${/```steps/i.test(t.text) ? ", had step-by-step math" : ""})`, { rating, their_question: (c.turns[i - 1]?.text || "").slice(0, 600), tutor_reply: t.text.slice(0, 1500) })
      .then(() => Learner.maybeReflect(`Rated a reply "${RATING_LABEL[rating]}"`, rating !== "helpful"));
  }
});
const RATING_LABEL = { helpful: "Helped", confusing: "Confusing", too_long: "Too long", too_easy: "Too easy" };
// Messages where Micah pushes back on how he's being taught. They're saved as "correction" evidence
// and shown to the tutor right away (Learner.signal), and they speed up the next profile rewrite.
const CORRECTION = /\b(confus|(do ?n'?t|still do ?n'?t) (get|understand)|still (lost|confused)|lost me|too (long|short|much|wordy|complicated|hard|easy|fast|slow)|simpl(er|ify)|shorter|explain (it |that |this )?(again|differently|another way)|another way|that'?s (wrong|not (right|it|what))|you'?re wrong|i prefer|i like (it )?when|i learn better|stop (using|doing|giving)|just (give|tell) me|step by step|more examples?|draw (it|me|a|this)|this (just )?(is ?n'?t|isnt) it|not helpful|makes no sense|does ?n'?t make sense)/i;
// The message box formats math as he types (see mathbox.js); box.value gives the text with math as $LaTeX$.
const box = MathBox.attach($("#box"), { onEnter: () => $("#composer").requestSubmit() });
$("#composer").addEventListener("submit", e => { e.preventDefault(); const t = box.value.trim(); if (t || Pics.list.length) send(t); });

/* ---------------- pictures in the chat (button, paste or drop) ---------------- */
// Saved by the main process; the tutor reads them with its Read tool. Not on the phone (no file tools there).
const Pics = { list: [] };
const picUrl = name => `docket-vault://u/${encodeURIComponent(name)}`;
function paintPics() {
  const el = $("#pics");
  el.hidden = !Pics.list.length;
  el.innerHTML = Pics.list.map((p, i) => `<span class="pic"><img src="${picUrl(p.name)}" alt="Picture ${i + 1}"><button type="button" data-rm="${i}" aria-label="Remove picture">×</button></span>`).join("");
}
async function addPics(files) {
  for (const f of [...files].filter(f => /^image\//.test(f.type))) {
    if (Pics.list.length >= 5) { toast("Up to 5 pictures per message."); break; }
    const ext = (f.type.split("/")[1] || "").replace("jpeg", "jpg");
    const r = await docket.saveImage(new Uint8Array(await f.arrayBuffer()), ext);
    if (r?.error) { toast(r.error); continue; }
    Pics.list.push(r);
  }
  paintPics();
}
if (PHONE || !docket.saveImage) $("#addPic").hidden = true;
else {
  $("#addPic").onclick = () => $("#picFile").click();
  $("#picFile").onchange = e => { addPics(e.target.files); e.target.value = ""; };
  $("#pics").addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (b) { Pics.list.splice(+b.dataset.rm, 1); paintPics(); } });
  box.addEventListener("paste", e => { const imgs = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type)); if (imgs.length) { e.preventDefault(); addPics(imgs); } });
  const comp = $("#composer");
  comp.addEventListener("dragover", e => { if ([...e.dataTransfer.items].some(i => i.type.startsWith("image/"))) { e.preventDefault(); comp.classList.add("drop"); } });
  comp.addEventListener("dragleave", () => comp.classList.remove("drop"));
  comp.addEventListener("drop", e => { comp.classList.remove("drop"); if (e.dataTransfer.files.length) { e.preventDefault(); addPics(e.dataTransfer.files); } });
}
const picsHtml = pics => pics?.length ? `<div class="msgpics">${pics.map(p => `<img src="${picUrl(p.name)}" alt="Picture you sent">`).join("")}</div>` : "";
// Plain text with $...$ / $$...$$ math → safe HTML (his own messages and quiz answers).
function mathText(s) {
  return String(s || "").split(MathBox.INLINE).map(p => {
    const m = MathBox.INLINE.test(p) && (p.match(/^\$\$([\s\S]+)\$\$$/) || p.match(/^\$([\s\S]+)\$$/));
    if (!m) return esc(p);
    return texHTML(m[1], p.startsWith("$$"));
  }).join("");
}
const picsNote = pics => pics?.length ? `\n\n[Micah attached ${pics.length} picture${pics.length > 1 ? "s" : ""}. Look at ${pics.length > 1 ? "each one" : "it"} with the Read tool before answering: ${pics.map(p => p.path).join(" ; ")}]` : "";
$("#stop").onclick = () => Chat.ctl?.abort();

async function send(text) {
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  if (Chat.live) return;
  if (location.hash !== "#chat") location.hash = "chat";
  box.value = "";
  const pics = Pics.list.splice(0).map(p => ({ name: p.name, path: p.path })); paintPics();
  if (!text) text = pics.length ? "Help me with this picture." : "";
  if (!Chat.id) Chat.id = "chat_" + uid8();
  const id = Chat.id;
  const prev = Store.get(id) || { kind: "chat", title: text.slice(0, 60), turns: [] };
  Chat.live = { q: text, pics, text: "", tools: [] };
  Chat.ctl = new AbortController();
  $("#send").hidden = true; $("#stop").hidden = false;
  renderChat();
  await Learner.pullFromCortex();
  const lastReply = [...prev.turns].reverse().find(t => t.role === "assistant");
  const corrected = !!lastReply && CORRECTION.test(text);
  if (corrected) await Learner.signal("correction", `said "${text.replace(/\s+/g, " ").slice(0, 240)}" after a reply`, { their_message: text.slice(0, 800), tutor_reply_before: lastReply.text.slice(0, 1500) });
  let hist = prev.turns.map(t => ({ role: t.role, content: (t.text || "(empty)") + picsNote(t.pics) + (t.role === "assistant" && t.rating ? `\n\n[Micah rated this reply: ${RATING_LABEL[t.rating]}]` : "") }));
  while (hist.length > 24 || hist.reduce((a, t) => a + t.content.length, 0) > 120000) hist = hist.slice(2);
  while (hist.length && hist[0].role !== "user") hist = hist.slice(1);
  const input = [{ role: "user", content: TUTOR_RULES() }, ...hist, { role: "user", content: text + picsNote(pics) }];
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
  const turns = [...base.turns, { role: "user", text, ...(pics.length ? { pics } : {}) }, { role: "assistant", text: out || "(no answer)", tools, note }].slice(-80);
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
  const topics = [...Notes.courses(), "my weak spots", "mixed review"];
  return `<div class="row" id="${id}">${topics.map(t => `<button type="button" class="chip${t === sel ? " on" : ""}" data-t="${esc(t)}">${t === "my weak spots" ? "My weak spots" : t === "mixed review" ? "Mixed review" : esc(t)}</button>`).join("")}</div>
    <label class="f" style="margin-top:6px">Or type a topic<input type="text" id="${id}Text" placeholder="e.g. projectile motion, integration by parts" value="${topics.includes(sel) ? "" : esc(sel || "")}"></label>`;
}
function wirePicker(id, get, set) {
  const root = $("#" + id);
  root.addEventListener("click", e => { const c = e.target.closest("[data-t]"); if (!c) return; set(c.dataset.t); root.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === c)); $("#" + id + "Text").value = ""; });
  $("#" + id + "Text").addEventListener("input", e => { set(e.target.value); root.querySelectorAll(".chip").forEach(x => x.classList.remove("on")); });
}
function contextFor(topic) {
  // Interleaved, spaced review across every class: weak spots, notes not practiced lately, and a sample of
  // each course's unit notes, mixed so consecutive questions come from different units.
  if (/^mixed review$/i.test(topic.trim())) {
    const m = Learner.doc.mastery || {}, pick = new Map();
    const add = n => { if (n && !pick.has(n.p) && pick.size < 10) pick.set(n.p, n); };
    Learner.weakSpots(4).forEach(w => add(Notes.resolve(w)));
    Object.entries(m).filter(([, e]) => e.last && e.last <= addDays(todayISO(), -5)).sort((a, b) => a[1].last.localeCompare(b[1].last)).slice(0, 3).forEach(([s]) => add(Notes.resolve(s)));
    for (const c of Notes.courses()) {
      const ns = Notes.list.filter(n => n.p.startsWith(`02 Areas/School/${c}/Notes/`) && !/ap-classroom/i.test(n.x.slice(0, 400)));
      for (let k = 0; k < 2 && ns.length; k++) add(ns.splice(Math.floor(Math.random() * ns.length), 1)[0]);
    }
    if (!pick.size) throw new Error("No course notes found to mix yet.");
    const used = [...pick.values()];
    return { text: used.map(n => `<note path="${n.p}">\n${n.x.slice(0, 7000)}\n</note>`).join("\n\n"), used: used.map(n => n.t),
      label: "a mixed review across his classes and units (interleaved practice). Spread questions across all the notes below, never two in a row from the same note or unit, favor his weak spots, and include the older units so they stay fresh" };
  }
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
const Quiz = { topic: "", count: 10, kinds: "mixed", data: null, answers: [], conf: [], busy: false, ctl: null, from: null };

/* Ready-made quizzes: vault notes with "type: quiz" in the frontmatter (question blocks as "**1.** text",
   "- A) choice" lines and a "> [!success]- Answer" callout). Graded here, no AI call needed. */
function savedQuizzes() {
  return Notes.list.filter(n => /^type:\s*quiz\s*$/m.test((n.x.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1] || "")).map(n => ({ ...n, n: (n.x.match(/^\*\*\d+\.\*\* /gm) || []).length })).filter(n => n.n);
}
function parseQuizNote(n) {
  const dir = n.p.split("/").slice(0, -2).join("/"); // .../AP Physics 1/Notes/x.md -> .../AP Physics 1
  const link = (n.x.match(/Notes for this chapter:\s*\[\[([^\]|]+)/) || [])[1];
  const source = link && Notes.resolve(link) ? Notes.resolve(link).t : n.t;
  const title = (n.x.match(/^# (.+)$/m) || [])[1] || n.t;
  const qs = [];
  for (const block of n.x.split(/^\*\*\d+\.\*\* /m).slice(1)) {
    const [head, ans = ""] = block.split(/^> \[!success\]- Answer\s*$/m);
    const lines = head.split("\n"); const stem = [], choices = []; let image = "";
    for (const l of lines) {
      const im = l.match(/^!\[\[([^\]|]+)/); if (im) { image = dir + "/Files/Images/" + im[1].trim(); continue; }
      const c = l.match(/^- ([A-E])\) (.*)$/); if (c) { choices.push(c[2]); continue; }
      if (l.startsWith("## ")) continue; // next section heading
      if (!choices.length) stem.push(l);
    }
    // First quote line is the answer; later ones (Why:, Topic:, Micah's answer:) become the explanation.
    const qlines = ans.split("\n").filter(l => l.startsWith(">")).map(l => l.replace(/^>\s?/, "").trim()).filter(Boolean);
    const answer = (qlines.shift() || "").replace(/\s*·\s*Sec\..*$/, "").trim();
    const explanation = qlines.filter(l => !/^Micah's answer:/i.test(l)).map(l => l.replace(/^Why:\s*/i, "")).join("\n\n");
    const letter = (answer.match(/^([A-E])\)\s*/) || [])[1];
    const q = { question: stem.join("\n").trim(), image, source, explanation, kind: "short_answer", choices: [], answer_index: -1, answer };
    if (choices.length >= 2 && letter) { q.kind = "multiple_choice"; q.choices = choices; q.answer_index = letter.charCodeAt(0) - 65; q.answer = answer.replace(/^[A-E]\)\s*/, ""); }
    if (q.question && q.answer) qs.push(q);
  }
  return { title, questions: qs, sources: [n.t], source };
}
function startSavedQuiz(n, count) {
  const d = parseQuizNote(n); if (!d.questions.length) return toast("Couldn't read questions from that note.");
  let qs = d.questions;
  if (count && count < qs.length) { qs = [...qs]; for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; } qs = qs.slice(0, count); }
  Quiz.topic = d.title; Quiz.from = { note: n, n: count }; Quiz.data = { title: d.title + (count ? ` (${qs.length} random)` : ""), questions: qs, sources: d.sources }; Quiz.answers = []; Quiz.conf = [];
  renderQuiz();
}
// How well his confidence matched his results (metacognition).
function calibration(qs) {
  const rows = CONF.map(([k, l]) => { const as = Quiz.answers.filter(a => a?.conf === k); return as.length ? `${l}: ${as.filter(a => a.verdict === "correct").length} of ${as.length} right` : ""; }).filter(Boolean);
  if (!rows.length) return "";
  const fix = Quiz.answers.filter(a => (a?.conf === "sure" && a.verdict !== "correct") || (a?.conf === "guess" && a.verdict === "correct")).length;
  return `<p class="muted small" style="margin:0">${rows.join(" · ")}${fix ? `. ${fix} added to <i>Fix these</i> cards.` : ""}</p>`;
}
function renderQuiz() {
  const area = $("#quizArea");
  if (Quiz.busy) { area.innerHTML = `<div class="panel empty"><p class="thinking">Writing ${Quiz.count} questions from your notes on ${esc(Quiz.topic)}… this usually takes under a minute.</p><button class="btn sm" id="qStop">Stop</button></div>`; $("#qStop").onclick = () => Quiz.ctl?.abort(); return; }
  if (!Quiz.data) {
    const saved = savedQuizzes();
    const savedHtml = saved.length ? `<div class="panel" style="display:flex;flex-direction:column;gap:10px"><h3>Quizzes in Cortex</h3><p class="muted small" style="margin:0">Ready-made quizzes saved as notes. No AI needed to take them.</p>
      <label class="f">Questions<select id="sqCount"><option value="10">10 random</option><option value="25">25 random</option><option value="0">All</option></select></label>
      ${saved.map((n, i) => `<div class="row"><button class="btn primary" data-sq="${i}">${esc(n.t)}</button><span class="muted small">${n.n} questions</span></div>`).join("")}</div>` : "";
    area.innerHTML = savedHtml + `<div class="panel" style="display:flex;flex-direction:column;gap:14px"><h3>Pick a topic</h3>${topicPicker("qPick", Quiz.topic)}
      <div class="grid2"><label class="f">Questions<select id="qCount">${[5, 10, 15].map(n => `<option${n === Quiz.count ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="f">Type<select id="qKinds"><option value="mixed">Mixed</option><option value="mc">Multiple choice</option><option value="short">Short answer</option><option value="frq">AP free response</option></select></label></div>
      <div class="row"><button class="btn primary" id="qGo" data-ai>Make quiz</button></div></div>`;
    $("#qKinds").value = Quiz.kinds;
    wirePicker("qPick", () => Quiz.topic, t => Quiz.topic = t);
    $("#qCount").onchange = e => Quiz.count = +e.target.value; $("#qKinds").onchange = e => Quiz.kinds = e.target.value;
    $("#qGo").disabled = !AI.ok; $("#qGo").onclick = makeQuiz;
    area.querySelectorAll("[data-sq]").forEach(b => b.onclick = () => startSavedQuiz(saved[+b.dataset.sq], +$("#sqCount").value));
    return;
  }
  const qs = Quiz.data.questions; const done = Quiz.answers.filter(Boolean).length;
  const right = Quiz.answers.filter(a => a && a.verdict === "correct").length + 0.5 * Quiz.answers.filter(a => a && a.verdict === "partly").length;
  area.innerHTML = `<div class="head"><div><h3>${esc(Quiz.data.title)}</h3><p class="src">${esc(Quiz.data.sources.join(" · "))}</p></div><div class="muted small" style="font-family:var(--mono)">${done}/${qs.length} answered</div></div>
    ${qs.map((q, i) => qCard(q, i)).join("")}
    ${done === qs.length ? `<div class="panel" style="display:flex;flex-direction:column;gap:12px"><div class="eyebrow">Result</div><div class="score">${right} / ${qs.length}</div>${calibration(qs)}
      <div class="row"><button class="btn primary" id="qAgain" data-ai>New quiz on the same topic</button>${right < qs.length ? `<button class="btn" id="qExplain" data-ai>Explain what I missed</button>` : ""}<button class="btn" id="qCopy">Copy results</button><button class="btn" id="qNew">Pick another topic</button></div></div>` : ""}`;
  area.querySelectorAll("[data-ai]").forEach(b => b.disabled = !AI.ok);
  area.querySelectorAll(".q").forEach(el => wireQ(el));
  if (done === qs.length) {
    $("#qAgain").onclick = Quiz.from ? () => startSavedQuiz(Quiz.from.note, Quiz.from.n) : makeQuiz; $("#qNew").onclick = () => { Quiz.data = null; renderQuiz(); };
    $("#qCopy").onclick = () => copyText(`## ${Quiz.data.title} (${todayISO()})\nScore: ${right}/${qs.length}\n\n` + qs.map((q, i) => `${i + 1}. ${q.question}\n   - ${Quiz.answers[i].verdict}: ${Quiz.answers[i].given}\n   - Answer: ${q.answer}`).join("\n"));
    if ($("#qExplain")) $("#qExplain").onclick = () => askInChat("I just took a quiz and missed these. Explain each one so I understand it, then give me one similar practice question at a time.\n\n" +
      qs.map((q, i) => [q, Quiz.answers[i]]).filter(([, a]) => a.verdict !== "correct").map(([q, a]) => `Q: ${q.question}\nMy answer: ${a.given}\nCorrect: ${q.answer}\nSource: [[${q.source}]]`).join("\n\n"));
  }
}
const inlineLink = t => mdInline(`[[${t}]]`);
// Confidence before answering: a confident mistake (or a lucky guess) becomes a "Fix these" flashcard due
// soon, because confident errors are the easiest to fix for good once re-tested a day or two later.
const CONF = [["sure", "Sure"], ["think", "Think so"], ["guess", "Guessing"]];
function confNote(a) {
  if (a.conf === "sure" && a.verdict !== "correct") return `<p class="small" style="margin:6px 0 0"><b>You were sure about this one.</b> Confident mistakes are the easiest to fix for good: it's in your <i>Fix these</i> cards for tomorrow.</p>`;
  if (a.conf === "guess" && a.verdict === "correct") return `<p class="small" style="margin:6px 0 0">Right, but you were guessing, so it's in your <i>Fix these</i> cards to make it stick.</p>`;
  return "";
}
function fixCard(q, days) {
  const front = q.question + (q.choices?.length ? "\n\n" + q.choices.map((c, j) => `${"ABCD"[j] || j + 1}) ${c}`).join("\n") : "");
  if (allCards().some(c => c.deck === "Fix these" && c.front === front)) return;
  Store.put("card_" + uid8(), { kind: "card", deck: "Fix these", front, back: `**${q.answer}**` + (q.explanation ? "\n\n" + String(q.explanation).slice(0, 900) : ""), source: q.source || "", reps: 0, interval: 0, ease: 2.3, due: addDays(todayISO(), days), created: todayISO() });
}
function qCard(q, i) {
  const a = Quiz.answers[i];
  const mc = q.kind === "multiple_choice" && q.choices?.length;
  return `<div class="panel q" data-i="${i}"><div class="num">Question ${i + 1}</div><div class="md">${md(q.question)}</div>${q.image ? `<figure class="pageimg"><img src="docket-vault://v/${encodeURIComponent(q.image)}" alt="Figure" style="max-width:420px;background:#fff;border-radius:6px"></figure>` : ""}
    ${a ? "" : `<div class="conf" role="group" aria-label="How sure are you?"><span>How sure are you?</span>${CONF.map(([k, l]) => `<button type="button" data-conf="${k}" class="${Quiz.conf[i] === k ? "on" : ""}">${l}</button>`).join("")}</div>`}
    ${mc ? `<div class="choices">${q.choices.map((c, j) => `<button class="choice${a ? (j === q.answer_index ? " right" : (a.pick === j ? " wrong" : "")) : ""}" data-j="${j}" ${a ? "disabled" : ""}><span class="md">${md(c)}</span></button>`).join("")}</div>`
      : a ? `<div class="msg user" style="align-self:stretch;max-width:none">${mathText(a.given)}</div>` : `${q.frq ? `<p class="muted small" style="margin:0">Answer every part. Show your reasoning and equations the way you would on the exam; it's graded point by point.</p>` : ""}<div class="ans${q.frq ? " frq" : ""}" data-placeholder="Your answer" aria-label="Your answer"></div><div class="row"><button class="btn primary sm check" data-ai>Check</button><button class="btn sm skip">Show answer</button></div>`}
    ${a ? `<div class="verdict ${a.verdict}"><b>${{ correct: "Correct", partly: "Partly right", incorrect: "Not quite" }[a.verdict]}${a.points ? ` · ${esc(a.points)} points` : ""}</b>${confNote(a)}${a.feedback ? `<div class="md">${md(a.feedback)}</div>` : ""}
      ${!mc || a.verdict !== "correct" ? `<div class="md" style="margin-top:6px"><b>Answer:</b> ${md(q.answer)}</div>` : ""}<div class="md" style="margin-top:6px">${md(q.explanation)}</div></div><div class="src">From ${inlineLink(q.source)}</div>` : ""}
  </div>`;
}
function wireQ(el) {
  const i = +el.dataset.i, q = Quiz.data.questions[i];
  el.querySelectorAll("[data-conf]").forEach(b => b.onclick = () => { Quiz.conf[i] = Quiz.conf[i] === b.dataset.conf ? "" : b.dataset.conf; el.querySelectorAll("[data-conf]").forEach(x => x.classList.toggle("on", x.dataset.conf === Quiz.conf[i])); });
  el.querySelectorAll(".choice:not(:disabled)").forEach(b => b.onclick = () => {
    const j = +b.dataset.j, ok = j === q.answer_index;
    answer(i, { pick: j, given: q.choices[j], verdict: ok ? "correct" : "incorrect" });
  });
  const check = el.querySelector(".check"), skip = el.querySelector(".skip"), ta = el.querySelector(".ans");
  if (ta) MathBox.attach(ta, { onEnter: () => check.click() });
  if (skip) skip.onclick = () => answer(i, { given: ta.value.trim() || "(skipped)", verdict: "incorrect" });
  if (check) check.onclick = async () => {
    const given = ta.value.trim(); if (!given) return ta.focus();
    check.disabled = true; check.textContent = "Checking…";
    try {
      if (q.frq) {
        const r = await AI.json(`Grade this AP free-response answer the way an AP reader would, point by point against the scoring guide in the model answer. Give credit for correct physics or math reached a different way, and don't take off twice for one early mistake carried through (consistent answers earn later points). Feedback in Markdown: a short list of each scoring point, earned or missed and why; for the first wrong step, say exactly what went wrong. Use LaTeX ($...$) for math. Then one sentence on what to practice.
Reply with only JSON: {"earned": 0, "possible": 0, "feedback": "..."}

Question: ${q.question}
Model answer and scoring guide: ${q.answer}
Student answer: ${given}`);
        const earned = Math.max(0, +r?.earned || 0), possible = Math.max(1, +r?.possible || 1);
        answer(i, { given, verdict: earned >= possible ? "correct" : earned > 0 ? "partly" : "incorrect", points: `${earned}/${possible}`, feedback: String(r?.feedback || "") });
        return;
      }
      const r = await AI.json(`Grade this short-answer response like a fair teacher. Accept different wording if the idea is right. Feedback: one or two encouraging sentences saying what was right and what was missing.\nReply with only JSON: {"verdict": "correct" | "partly" | "incorrect", "feedback": "..."}\n\nQuestion: ${q.question}\nModel answer: ${q.answer}\nStudent answer: ${given}`, { modelTier: "quick" });
      answer(i, { given, verdict: ["correct", "partly", "incorrect"].includes(r?.verdict) ? r.verdict : "incorrect", feedback: String(r?.feedback || "") });
    } catch (e) { toast(AI.errText(e)); check.disabled = false; check.textContent = "Check"; }
  };
}
function answer(i, a) {
  const q = Quiz.data.questions[i];
  a.conf = Quiz.conf[i] || "";
  Quiz.answers[i] = a;
  if (a.conf === "sure" && a.verdict !== "correct") fixCard(q, 1);
  else if (a.conf === "guess" && a.verdict === "correct") fixCard(q, 2);
  renderQuiz();
  Learner.recordMastery(q.source, a.verdict === "correct");
  Learner.record("quiz", { topic: Quiz.topic, question: q.question.slice(0, 400), their_answer: a.given.slice(0, 400), verdict: a.verdict, source: q.source, ...(a.conf ? { confidence: a.conf } : {}) });
  document.querySelector(`.q[data-i="${i}"]`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (Quiz.answers.filter(Boolean).length === Quiz.data.questions.length) Learner.maybeReflect("Finished a quiz on " + Quiz.topic);
}
async function makeQuiz() {
  const topic = (Quiz.topic || "").trim(); if (!topic) return toast("Pick or type a topic first.");
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  let ctx; try { ctx = contextFor(topic); } catch (e) { return toast(e.message); }
  const frq = Quiz.kinds === "frq";
  const mix = { mc: "only multiple choice", short: "only short answer", mixed: "about two-thirds multiple choice, the rest short answer" }[Quiz.kinds] || "";
  Quiz.from = null; Quiz.busy = true; Quiz.ctl = new AbortController(); renderQuiz();
  try {
    const r = await AI.json(`${Learner.systemBlock()}

${frq ? `Write ${Math.min(Quiz.count, 3)} AP-style free-response questions for Micah on: ${ctx.label}, like the real AP exam for this course. Each has a short setup and parts (a), (b), (c)... worth 1 point each, 4 to 7 points total. For AP Physics 1 use the 2025 exam's four types (Mathematical Routines; Translation Between Representations, e.g. draw a free-body diagram or energy bar chart, then write equations consistent with it; Experimental Design and Analysis; Qualitative/Quantitative Translation: make and justify a claim, derive it from a fundamental principle, show they agree), one type per question, and say which type it is. For AP Calc use the real FRQ style (a context, a table or graph described in words, justify with theorems). Every question is kind "short_answer" with choices [] and answer_index -1. "answer" is a complete model answer followed by "Scoring:" and one line per point, "(a) 1 pt: ...". Questions must be answerable in words and equations typed on a keyboard; if a part asks for a drawing, ask him to describe it instead (e.g. list the forces with directions).` : `Write a ${Quiz.count}-question practice quiz for Micah on: ${ctx.label}. Use ${mix}.`}
Base every question on the notes below and test understanding, not trivia. Vary difficulty from easy to hard, and use the learner profile: spend more questions on his weak spots and misconceptions, and use his interests in word problems.
Multiple choice: 4 choices, one correct, plausible distractors, answer_index is 0-3. Short answer: choices is [] and answer_index is -1.
explanation teaches why the answer is right. source is the exact note title it came from. Use LaTeX ($...$) for math.

Reply with only JSON: {"title": "...", "questions": [{"kind": "multiple_choice" | "short_answer", "question": "...", "choices": ["..."], "answer_index": 0, "answer": "...", "explanation": "...", "source": "..."}]}

${ctx.text}`, { signal: Quiz.ctl.signal });
    const qs = (r?.questions || []).filter(q => q && q.question && q.answer).map(q => ({ ...q, choices: !frq && Array.isArray(q.choices) ? q.choices.map(String) : [], kind: !frq && Array.isArray(q.choices) && q.choices.length >= 2 ? "multiple_choice" : "short_answer", answer_index: Number(q.answer_index), source: String(q.source || ""), ...(frq ? { frq: true } : {}) }));
    if (!qs.length) throw { code: "invalid_json" };
    Quiz.data = { title: String(r.title || `Quiz: ${topic}`), questions: qs, sources: ctx.used }; Quiz.answers = []; Quiz.conf = [];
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
