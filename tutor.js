"use strict";
/* Brain Tutor: chat, quiz, flashcards, study plan, notes and learner profile.
   Ported from the Brain Tutor artifact. Claude now searches the vault with Claude Code's
   read-only Grep/Glob/Read tools instead of the artifact's in-page note tools. */

const TUTOR_RULES = () => `${Chat.course ? `This is Micah's ${Chat.course} tab: you are his ${Chat.course} tutor. Everything here is about ${Chat.course}. Look in its folder ("02 Areas/School/${Chat.course}/") and the text copies of its files first, use its ladders, and keep examples and practice in this subject unless he asks about something else.

` : ""}You are Brain Tutor, a personal study tutor for Micah, a high school student, inside his Docket app. Your working directory is Micah's Obsidian vault (his "second brain"). You can search it with Grep and Glob and open notes with Read; you can't change any files. Today is ${longDate()}.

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
` : `- Unless the plan he approved says to explain directly, guide (this is the default, because studies of high-school students found that getting answers from an AI raised practice scores but lowered later test scores, while hint-style tutoring didn't). For a problem he's trying to solve, don't give the answer or the full solution first. Climb a hint ladder, one rung per reply, and stop as soon as he's moving: (1) ask what he's tried or what he thinks the first step is; (2) a nudge: which principle, representation or equation applies; (3) a targeted hint about his specific sticking point; (4) do one step and let him do the next; (5) only after a real attempt, or if he's stuck after several rungs, show the full worked solution, then give him a similar problem to do himself.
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
- Teach-back: when Micah's message starts with "Teach-back:", he's going to teach you the topic (explaining is one of the best ways to learn it). Play Sam, a curious classmate who missed that class. Don't explain or lecture; ask one short, honest question at a time that a confused classmate would ask ("wait, why does that happen?", "what if the ramp were steeper?", "how do you know which one to use?"), push gently on vague or wrong parts, and ask for an example or a sketch. After 4 to 6 exchanges, or when he says he's done, step out of character and give feedback: what he explained well, what was missing or wrong (be specific, with the correct idea), a score out of 4 for accuracy, completeness, use of an example or representation, and clarity, and one thing to practice.
- When Micah sends a picture of his handwritten work, read every line, then go step by step: say which steps are right, find the first wrong step, quote it, and explain what went wrong without redoing the whole problem for him. If the picture is hard to read, say which part.
- Pick the method, then get his OK. When Micah names a topic, a test or something he wants to study and doesn't say how, choose the way of studying it that you think will work best for him on that topic, and run it by him before doing it. Decide from:
  - what kind of topic it is: problems with variations (most physics and calc) → a ladder; facts, definitions, formulas or vocab → flashcards plus quick recall; a concept people often get wrong → a predict-first animation and a concept check; a multi-step process → worked steps that fade into his turn; a test within a few days → mixed or exam-style practice on his weak rungs; something he says he already knows → teach-back or a short quiz to check;
  - what you know about him: his ladder progress, mistake log, accuracy, profile and how long until the next test.
  Keep the proposal short: the method in one line, why it suits this topic and him (one or two lines), about how long it takes, and what the first step will be. End with one question asking if he wants to go ahead. In that reply don't teach, quiz or include any docket action block.
  - Start only after he says yes (ok, go, sure, sounds good...). If he changes the plan, do his version. If he says no, offer one alternative.
  - If he names the method himself ("make flashcards on...", "quiz me on...") or asks a plain question ("what's the chain rule?"), that's already his choice: just do it.
  - Stick with the approved method for the session. If it clearly isn't working (repeated misses, "confusing" ratings), propose a switch the same way and wait for his OK.
- When the method is a ladder (the usual pick for problem topics): first the plainest version of the problem (the basics). Once he solves it, add ONE twist at a time, each as a harder problem, and name the twist before he starts ("New twist: this time we don't know the launch speed."). Never stack two new twists in one problem.
- Ladders for his topics are notes in "Cortex/Brain Tutor/Ladders/" (one per course and topic), built from his own notes, class files and textbooks, with sources. Before teaching, quizzing or making practice on a topic, Glob for its ladder note and Read it. Follow it: start at the first rung he hasn't got (see "Where Micah is" there and in <ladders>), use the example problems from his materials with new numbers, and use the twist names. If there's no ladder yet, build one in your head from his notes the same way (basics, then each twist from his materials) and, once he approves the plan, add a {"action": "ladder"} block so Docket builds the full checked ladder from his materials while you teach.
- Each ladder note also has the topic's methodology: "How to spot it" (cues, and look-alike topics), "Ways to tackle it" (every approach, and when each is best) and "Method, step by step". Teach those too: when he starts a topic, show how to recognize it and the method; when a problem could be solved more than one way, ask him which approach fits and why, and after he solves it, show the other approach in a line or two.
- Socratic hints, always on ladder problems (even when the plan is to explain directly, unless he asks for the answer): when he's stuck or wrong, don't explain the fix. Ask ONE guiding question per reply, climbing only as far as he needs: (1) "What's the problem asking for, and what do you know?" (2) "Which kind of problem is this? What in the problem tells you?" (the cues from the ladder note) (3) "Which approach fits, and what's the first equation or step?" (4) point at the exact step that broke with a question ("What's v_y at the very top?") (5) only then show a worked step, and hand the rest back. Build on what he says, quote his own words, and never answer your own question in the same message.
- Adapt rung by rung, from his answers. Two right in a row on a rung: move up one rung. Wrong: find the exact step that broke, give a worked example of that twist (or a smaller in-between problem), then a fresh problem on the same rung. If he gets two wrong in a row, drop back a rung. If he's flying (fast, right, confident), skip ahead to the hardest rung he hasn't done, and come back if he misses. Never jump more than one new twist at once.
- Interleave. Once he has rungs down on two or more ladders (see <ladders>), slip in a review problem from a different topic every 2 or 3 problems, without saying which topic it is. Ask him first "What kind of problem is this, and how will you tackle it?" before he solves it. Mixed practice is what teaches choosing the right method.
- After he answers a problem from a ladder, end your message with a tag on its own line, exactly like <rung ladder="LADDER_ID" step="b" result="right" hints="0"/> (step is b for the basics or the rung number; result is right, wrong or partly; hints is how many hints he needed; LADDER_ID is the ladder's id from its note). Docket hides the tag and uses it to track where he is, so add it every time.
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
${typeof ACTIONS_RULES === "function" ? ACTIONS_RULES() : ""}

${Learner.systemBlock()}`;

/* ---------------- chat ---------------- */
/* Class tabs: Physics and Calc each get their own tutor (own chats, and focus on that class's
   materials and ladders). The plain Tutor tab is for everything else. Chat.course is the open tab's class. */
const TUTOR_TABS = () => ({ physics: Notes.courses().find(c => /physics/i.test(c)) || "", calc: Notes.courses().find(c => /calc/i.test(c)) || "" });
const tabCourse = () => TUTOR_TABS()[location.hash.slice(1)] || "";
const Chat = { course: "", lastByTab: {}, id: null, ctl: null, live: null, mode: "guide" }; // no mode button anymore: the tutor picks the method per topic and Micah approves it
// "Guide me" (hints and questions before answers) or "Just explain". See TUTOR_RULES.
function paintMode() {
  const b = $("#mode"); if (!b) return;
  const g = Chat.mode !== "explain";
  b.textContent = g ? "Guide me" : "Just explain";
  b.classList.toggle("on", g);
  b.title = g ? "Guide me: hints and questions before answers, so it sticks for the test. Click to switch to Just explain."
    : "Just explain: the tutor explains directly with a worked example. Click to switch to Guide me.";
}
paintMode();
// An animation's "predict" question: after he watches it, his prediction goes back to the tutor (animate.js).
document.addEventListener("anim-predict", e => {
  const d = e.detail || {};
  if (Chat.live) return toast("Wait for the tutor to finish, then try again.");
  send(`I made a prediction before watching the animation "${d.title}".\nQuestion: ${d.question}\nMy prediction: ${d.prediction}\nI've watched it now. Was I right? If not, show me where my thinking went wrong.`);
});
function chats() { return Store.all("chat").sort((a, b) => (b.updated || "").localeCompare(a.updated || "")); }
function renderChatList() {
  const list = chats().filter(c => (c.course || "") === (Chat.course || ""));
  $("#chatList").innerHTML = list.length ? list.map(c => `<div class="item${c.id === Chat.id ? " on" : ""}"><button class="open" data-id="${esc(c.id)}">${esc(c.title || "New chat")}</button><button class="x" data-del="${esc(c.id)}" aria-label="Delete chat" title="Delete">✕</button></div>`).join("")
    : `<p class="muted small" style="padding:0 10px">Your chats will be listed here.</p>`;
}
$("#chatList").addEventListener("click", e => {
  const o = e.target.closest("[data-id]"), d = e.target.closest("[data-del]");
  if (d) { const id = d.dataset.del; if (d.dataset.armed) { Store.del(id); if (Chat.id === id) Chat.id = null; renderChat(); } else { d.dataset.armed = 1; d.textContent = "Delete?"; d.style.opacity = 1; setTimeout(() => { if (d.isConnected) { delete d.dataset.armed; d.textContent = "✕"; d.style.opacity = ""; } }, 3000); } return; }
  if (o) { Chat.id = o.dataset.id; renderChat(); }
});
$("#newChat").onclick = () => { Chat.id = null; renderChat(); $("#box").focus(); };

function renderChat() {
  Act.rescue();
  renderChatList();
  const c = Chat.id ? Store.get(Chat.id) : null;
  const turns = c?.turns || [];
  const inner = $("#msgInner");
  if (!turns.length && !Chat.live) {
    inner.innerHTML = `<div style="padding-top:6vh"><div class="eyebrow">${esc(Notes.vault || "")} · ${Notes.list.length} notes</div><h2 style="margin-top:6px">${Chat.course ? `${esc(Chat.course)} tutor` : "What are we studying?"}</h2>
      <p class="muted">Tell me the topic. I'll pick the way to study it that should work best for you and check it with you before we start.</p></div>`;
    return;
  }
  inner.innerHTML = turns.map((t, i) => t.role === "user" ? `<div class="msg user">${picsHtml(t.pics)}${mathText(t.text)}</div>`
    : `<div class="msg bot">${t.tools?.length ? `<div class="tools">${t.tools.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}<div class="md">${md(t.text)}</div>
      ${t.note ? `<div class="muted small">${esc(t.note)}</div>` : ""}
      ${t.local ? "" : `<div class="rate" data-i="${i}">${[["helpful", "Helped"], ["confusing", "Confusing"], ["too_long", "Too long"], ["too_easy", "Too easy"]].map(([k, l]) => `<button data-r="${k}" class="${t.rating === k ? "on" : ""}">${l}</button>`).join("")}<button data-copy>Copy</button></div>`}</div>`).join("");
  if (Chat.live) inner.insertAdjacentHTML("beforeend", `<div class="msg user">${picsHtml(Chat.live.pics)}${mathText(Chat.live.q)}</div><div class="msg bot" id="liveMsg"></div>`), paintLive();
  Act.mount();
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
/* "From your phone": pictures sent with the phone app's Send to PC button. Click one to add it to the
   message; it then leaves the tray. */
const PhonePics = { list: [] };
function paintPhonePics() {
  const el = $("#phonePics"); if (!el) return;
  const n = PhonePics.list.length;
  el.hidden = !n;
  const c = $("#phoneCount"); if (c) { c.hidden = !n; c.textContent = n; }
  if (!n) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="phead"><b>From your phone</b><span class="muted small">Click a picture to add it to your message</span><span style="flex:1"></span>${n > 1 ? `<button type="button" class="btn sm" data-pall>Add all</button>` : ""}<button type="button" class="btn sm" data-pclear>Clear</button></div>
    <div class="pthumbs">${PhonePics.list.map((p, i) => `<button type="button" class="pthumb" data-pi="${i}" title="Sent ${esc(new Date(p.time).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }))}"><img src="${picUrl(p.name)}" alt="Picture from your phone"></button>`).join("")}</div>`;
}
async function usePhone(items) {
  const room = 5 - Pics.list.length;
  if (room <= 0) return toast("Up to 5 pictures per message.");
  items = items.slice(0, room);
  for (const p of items) Pics.list.push({ name: p.name, path: p.path });
  paintPics();
  PhonePics.list = await docket.phonePhotosUsed(items.map(p => p.name)); paintPhonePics();
  box.focus();
}
if (!PHONE && docket.phonePhotos) {
  docket.phonePhotos().then(l => { PhonePics.list = l || []; paintPhonePics(); });
  docket.onPhonePhotos((l, added) => { PhonePics.list = l || []; paintPhonePics(); toast(added > 1 ? `${added} pictures from your phone. They're in Tutor.` : "New picture from your phone. It's in Tutor."); });
  docket.onPhoneOpen(() => { location.hash = "chat"; });
  $("#phonePics").addEventListener("click", async e => {
    const t = e.target.closest("[data-pi],[data-pall],[data-pclear]"); if (!t) return;
    if (t.dataset.pi != null) return usePhone([PhonePics.list[+t.dataset.pi]]);
    if (t.hasAttribute("data-pall")) return usePhone([...PhonePics.list]);
    PhonePics.list = await docket.phonePhotosUsed(PhonePics.list.map(p => p.name)); paintPhonePics();
  });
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
  if (currentView() !== "chat") location.hash = "chat";
  box.value = "";
  const pics = Pics.list.splice(0).map(p => ({ name: p.name, path: p.path })); paintPics();
  if (!text) text = pics.length ? "Help me with this picture. If it's my work on a problem, check every step and tell me the first one that's wrong." : "";
  if (!Chat.id) Chat.id = "chat_" + uid8();
  const id = Chat.id;
  const prev = Store.get(id) || { kind: "chat", title: text.slice(0, 60), turns: [], ...(Chat.course ? { course: Chat.course } : {}) };
  Chat.live = { q: text, pics, text: "", tools: [] };
  Chat.ctl = new AbortController();
  $("#send").hidden = true; $("#stop").hidden = false;
  renderChat();
  await Learner.pullFromCortex();
  const lastReply = [...prev.turns].reverse().find(t => t.role === "assistant");
  const corrected = !!lastReply && CORRECTION.test(text);
  if (corrected) await Learner.signal("correction", `said "${text.replace(/\s+/g, " ").slice(0, 240)}" after a reply`, { their_message: text.slice(0, 800), tutor_reply_before: lastReply.text.slice(0, 1500) });
  let hist = prev.turns.map(t => t.local ? { role: "assistant", content: `[Docket opened the ${(Act.parse(t.text.replace(/^[\s\S]*?```docket\n|```[\s\S]*$/g, ""))?.show) || "study"} panel here]` } : ({ role: t.role, content: (t.text || "(empty)") + picsNote(t.pics) + (t.role === "assistant" && t.rating ? `\n\n[Micah rated this reply: ${RATING_LABEL[t.rating]}]` : "") }));
  // Two assistant turns in a row (a panel, then a reply) read as one.
  hist = hist.reduce((a, t) => { const p = a[a.length - 1]; if (p && p.role === t.role) p.content += "\n\n" + t.content; else a.push({ ...t }); return a; }, []);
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
  out = takeRungTags(out.replace(/<learned>[\s\S]*?(<\/learned>|$)/gi, "").trim());
  const tools = live.tools;
  Chat.live = null; $("#send").hidden = false; $("#stop").hidden = true;
  const base = Store.get(id) || prev;
  const turns = [...base.turns, { role: "user", text, ...(pics.length ? { pics } : {}) }, { role: "assistant", text: out || "(no answer)", tools, note }].slice(-80);
  await Store.put(id, { ...base, kind: "chat", turns, updated: new Date().toISOString() });
  if (out && Chat.id === id) Act.afterReply(out);
  renderChat();
  if (out) {
    for (const n of noticed) await Learner.signal("tutor_noticed", n, { note: n.slice(0, 400) });
    await Learner.record("chat", { their_message: text.slice(0, 1500), tutor_reply: out.slice(0, 2500) });
    Learner.maybeReflect(corrected ? "You asked for a different approach" : "After a chat", corrected);
  }
}
function askInChat(text) { if (QUIZWIN) return docket.quizAsk(text); // from the quiz window: to the tutor in the main window
  if (currentView() !== "chat") { Chat.id = null; location.hash = "chat"; } setTimeout(() => send(text), 0); }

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
  if (/^my mistakes$/i.test(topic.trim())) {
    const open = Mistakes.open().slice(0, 12);
    if (!open.length) throw new Error("No open mistakes right now.");
    const notes = [...new Set(open.map(m => m.source))].map(t => Notes.resolve(t)).filter(Boolean);
    return { text: `<missed_questions>\n${open.map(m => `Q: ${m.question}\nHe answered: ${m.given}\nCorrect: ${m.answer}\nWhy he thinks he missed it: ${MISS[m.type] || "not tagged"}`).join("\n\n")}\n</missed_questions>\n\n` + notes.map(n => `<note path="${n.p}">\n${n.x.slice(0, 8000)}\n</note>`).join("\n\n"),
      used: notes.map(n => n.t), label: "NEW questions that test the same ideas as the questions he missed below (not the same questions reworded): change the numbers, the context or the representation, and target the exact misunderstanding his wrong answer shows" };
  }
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
const Quiz = { topic: "", count: 10, kinds: "mixed", data: null, answers: [], conf: [], hints: [], cur: 0, busy: false, ctl: null, from: null };

/* Quizzes open in their own window on the PC (main.js openQuizWindow): the main window only says what to
   quiz; the quiz window writes the questions and shows them one at a time. */
const QUIZ_ELSEWHERE = () => !PHONE && !QUIZWIN && !!docket.openQuiz && !window.__quizInline; // tests can keep quizzes inline
const QuizWin = {
  spec() { try { return JSON.parse(new URLSearchParams(location.search).get("quiz") || "{}"); } catch { return {}; } },
  start() {
    const s = this.spec();
    document.title = "Quiz";
    if (s.retest) { const ids = new Set(s.retest); return retestMistakes(Mistakes.open().filter(m => ids.has(m.id))); }
    if (s.saved) { const n = Notes.list.find(x => x.p === s.saved); return n ? startSavedQuiz(n, s.n) : renderQuiz(); }
    if (!s.topic) return renderQuiz();
    Quiz.topic = s.topic; Quiz.kinds = s.kinds || "mixed"; Quiz.count = +s.count || 5; Quiz.ladder = s.ladder || null;
    Quiz.exam = s.exam ? { n: s.exam.n, minutes: s.exam.minutes } : null; Quiz.data = null;
    makeQuiz();
  },
};
// Keys in the quiz window: 1-4 pick a choice, Enter goes to the next question.
if (QUIZWIN) document.addEventListener("keydown", e => {
  if (e.target.closest?.("textarea, input, [contenteditable], math-field")) return;
  if (e.key === "Enter" && $("#qwNext")) { e.preventDefault(); return $("#qwNext").click(); }
  const k = +e.key; if (k >= 1 && k <= 5) { const b = document.querySelectorAll("#quizArea .q .choice:not(:disabled), #quizArea .q [data-xj]")[k - 1]; if (b) { e.preventDefault(); b.click(); } }
});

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
  if (QUIZ_ELSEWHERE()) return docket.openQuiz({ saved: n.p, n: count });
  const d = parseQuizNote(n); if (!d.questions.length) return toast("Couldn't read questions from that note.");
  let qs = d.questions;
  if (count && count < qs.length) { qs = [...qs]; for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; } qs = qs.slice(0, count); }
  Quiz.topic = d.title; Quiz.from = { note: n, n: count }; Quiz.data = { title: d.title + (count ? ` (${qs.length} random)` : ""), questions: qs, sources: d.sources }; Quiz.answers = []; Quiz.conf = []; Quiz.hints = []; Quiz.cur = 0;
  renderQuiz();
}
/* Practice exam: timed, answers hidden until he submits (or time runs out), then graded like a quiz. */
function renderExam() {
  const area = $("#quizArea"), qs = Quiz.data.questions, picked = Quiz.picks.filter(x => x != null).length;
  area.innerHTML = `<div class="head exhead"><div><h3>${esc(Quiz.data.title)}</h3><p class="src">${picked} of ${qs.length} answered · no feedback until you submit</p></div>
      <div class="row"><span class="exclock" id="exClock"></span><button class="btn primary sm" id="exSubmit">Submit exam</button></div></div>
    ${qs.map((q, i) => QUIZWIN && i !== (Quiz.cur || 0) ? "" : `<div class="panel q" data-i="${i}"><div class="num">Question ${i + 1}${QUIZWIN ? ` of ${qs.length}` : ""}</div><div class="md">${md(q.question)}</div>
      <div class="choices">${q.choices.map((c, j) => `<button class="choice${Quiz.picks[i] === j ? " picked" : ""}" data-xj="${j}"><span class="md">${md(c)}</span></button>`).join("")}</div></div>`).join("")}
    ${QUIZWIN ? `<div class="row qw-nav"><button class="btn" id="exPrev" ${(Quiz.cur || 0) ? "" : "disabled"}>Back</button>
      <div class="qw-dots">${qs.map((_, k) => `<button data-go="${k}" class="${k === (Quiz.cur || 0) ? "on" : ""}${Quiz.picks[k] != null ? " done" : ""}" aria-label="Question ${k + 1}">${k + 1}</button>`).join("")}</div>
      ${(Quiz.cur || 0) + 1 < qs.length ? `<button class="btn primary" id="qwNext">Next</button>` : ""}</div>` : ""}
    <div class="row"><button class="btn primary" id="exSubmit2">Submit exam</button></div>`;
  if (QUIZWIN) {
    const go = k => { Quiz.cur = Math.max(0, Math.min(qs.length - 1, k)); renderExam(); };
    area.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(+b.dataset.go));
    if ($("#exPrev")) $("#exPrev").onclick = () => go((Quiz.cur || 0) - 1);
    if ($("#qwNext")) $("#qwNext").onclick = () => go((Quiz.cur || 0) + 1);
  }
  area.querySelectorAll("[data-xj]").forEach(b => b.onclick = () => { const i = +b.closest(".q").dataset.i; Quiz.picks[i] = +b.dataset.xj; b.closest(".choices").querySelectorAll(".choice").forEach(x => x.classList.toggle("picked", x === b)); area.querySelector(`[data-go="${i}"]`)?.classList.add("done"); area.querySelector(".exhead .src").textContent = `${Quiz.picks.filter(x => x != null).length} of ${qs.length} answered · no feedback until you submit`; });
  const submit = () => { const left = qs.length - Quiz.picks.filter(x => x != null).length; if (left && Quiz.exam.end > Date.now() && !confirm(`${left} question${left > 1 ? "s are" : " is"} unanswered. Submit anyway?`)) return; submitExam(); };
  $("#exSubmit").onclick = submit; $("#exSubmit2").onclick = submit;
  clearInterval(Quiz.exTimer);
  const tick = () => { const ms = Quiz.exam.end - Date.now(), el = $("#exClock"); if (!el) return clearInterval(Quiz.exTimer); if (ms <= 0) { clearInterval(Quiz.exTimer); toast("Time's up. Your exam was submitted."); return submitExam(); } el.textContent = `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")} left`; el.classList.toggle("low", ms < 120000); };
  Quiz.exTimer = setInterval(tick, 500); tick();
}
function submitExam() {
  clearInterval(Quiz.exTimer);
  const qs = Quiz.data.questions;
  Quiz.exam.done = true; Quiz.cur = qs.length; Quiz.exam.used = Math.min(Date.now(), Quiz.exam.end) - Quiz.exam.start;
  qs.forEach((q, i) => { const j = Quiz.picks[i]; answer(i, j == null ? { given: "(skipped)", verdict: "incorrect" } : { pick: j, given: q.choices[j], verdict: j === q.answer_index ? "correct" : "incorrect" }); });
  Learner.record("practice_exam", { topic: Quiz.topic, score: `${Quiz.answers.filter(a => a.verdict === "correct").length}/${qs.length}`, minutes_used: Math.round(Quiz.exam.used / 60000), minutes_allowed: Quiz.exam.minutes });
  renderQuiz();
}
// A rough AP band from multiple-choice accuracy. Cutoffs change every year and the free response is the other
// half, so this is labeled as an estimate (third-party estimates put a 5 near 75% and a 3 near 45%).
function examSummary(right, n) {
  const pct = right / n * 100, mins = Math.round(Quiz.exam.used / 60000);
  const ap = /\bAP\b/i.test(Quiz.topic + " " + Quiz.data.title + " " + Quiz.data.sources.join(" "));
  const band = pct >= 75 ? 5 : pct >= 60 ? 4 : pct >= 45 ? 3 : pct >= 35 ? 2 : 1;
  return `<p style="margin:0">${Math.round(pct)}% in ${mins} of ${Quiz.exam.minutes} minutes.${ap ? ` If the whole exam went like this, that's roughly in <b>${band === 5 ? "5" : band + "–" + (band + 1)}</b> range. That's a rough estimate: AP cutoffs change every year, and this is only multiple choice.` : ""}</p>${mins >= Quiz.exam.minutes ? `<p class="muted small" style="margin:0">You used all the time: practice pacing by skipping hard questions and coming back.</p>` : ""}`;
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
  if (Quiz.busy) { area.innerHTML = `<div class="panel empty"><p class="thinking">Writing ${Quiz.exam ? Quiz.exam.n : Quiz.count} ${Quiz.exam ? "exam " : ""}questions from your notes on ${esc(Quiz.topic)}… this usually takes under a minute.</p><button class="btn sm" id="qStop">Stop</button></div>`; $("#qStop").onclick = () => Quiz.ctl?.abort(); return; }
  if (!Quiz.data) {
    clearInterval(Quiz.exTimer); Quiz.exam = null;
    const saved = savedQuizzes();
    const savedHtml = saved.length ? `<div class="panel" style="display:flex;flex-direction:column;gap:10px"><h3>Quizzes in Cortex</h3><p class="muted small" style="margin:0">Ready-made quizzes saved as notes. No AI needed to take them.</p>
      <label class="f">Questions<select id="sqCount"><option value="10">10 random</option><option value="25">25 random</option><option value="0">All</option></select></label>
      ${saved.map((n, i) => `<div class="row"><button class="btn primary" data-sq="${i}">${esc(n.t)}</button><span class="muted small">${n.n} questions</span></div>`).join("")}</div>` : "";
    area.innerHTML = savedHtml + `<div class="panel" style="display:flex;flex-direction:column;gap:14px"><h3>Pick a topic</h3>${topicPicker("qPick", Quiz.topic)}
      <div class="grid2"><label class="f">Questions<select id="qCount">${[5, 10, 15].map(n => `<option${n === Quiz.count ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="f">Type<select id="qKinds"><option value="mixed">Mixed</option><option value="mc">Multiple choice</option><option value="short">Short answer</option><option value="frq">AP free response</option><option value="concept">Concept check (misconceptions)</option><option value="rank">Ranking tasks</option></select></label></div>
      <div class="row"><button class="btn primary" id="qGo" data-ai>Make quiz</button></div></div>
      <div class="panel" style="display:flex;flex-direction:column;gap:10px"><h3>Practice exam</h3><p class="muted small" style="margin:0">Timed multiple choice at AP pace (2 minutes a question) on the topic above, with no feedback until you submit, like the real thing. Missed questions go to your mistake log.</p>
        <div class="row"><select id="exN" style="width:auto">${[10, 20].map(n => `<option value="${n}">${n} questions · ${n * 2} min</option>`).join("")}</select><button class="btn" id="exGo" data-ai>Start timed exam</button></div></div>`;
    $("#qKinds").value = Quiz.kinds;
    wirePicker("qPick", () => Quiz.topic, t => Quiz.topic = t);
    $("#qCount").onchange = e => Quiz.count = +e.target.value; $("#qKinds").onchange = e => Quiz.kinds = e.target.value;
    $("#qGo").disabled = !AI.ok; $("#qGo").onclick = () => { Quiz.exam = null; makeQuiz(); };
    $("#exGo").disabled = !AI.ok; $("#exGo").onclick = () => { const n = +$("#exN").value; Quiz.exam = { n, minutes: n * 2 }; makeQuiz(); };
    area.querySelectorAll("[data-sq]").forEach(b => b.onclick = () => startSavedQuiz(saved[+b.dataset.sq], +$("#sqCount").value));
    return;
  }
  if (Quiz.exam?.start && !Quiz.exam.done) return renderExam();
  if (QUIZWIN && (Quiz.cur || 0) < Quiz.data.questions.length) return renderOne(area);
  const qs = Quiz.data.questions; const done = Quiz.answers.filter(Boolean).length;
  const right = Quiz.answers.filter(a => a && a.verdict === "correct").length + 0.5 * Quiz.answers.filter(a => a && a.verdict === "partly").length;
  area.innerHTML = `<div class="head"><div><h3>${esc(Quiz.data.title)}</h3><p class="src">${esc(Quiz.data.sources.join(" · "))}</p></div><div class="muted small" style="font-family:var(--mono)">${done}/${qs.length} answered</div></div>
    ${qs.map((q, i) => qCard(q, i)).join("")}
    ${done === qs.length ? `<div class="panel" style="display:flex;flex-direction:column;gap:12px"><div class="eyebrow">Result</div><div class="score">${right} / ${qs.length}</div>${Quiz.exam?.done ? examSummary(right, qs.length) : calibration(qs)}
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
// The quiz window: one question at a time, full size. After the last one, renderQuiz shows every question with
// its result, and the score.
function renderOne(area) {
  const qs = Quiz.data.questions, n = qs.length, i = Quiz.cur || 0, a = Quiz.answers[i];
  const done = Quiz.answers.filter(Boolean).length;
  area.innerHTML = `<div class="qw-top"><div style="flex:1"><div class="eyebrow">${esc(Quiz.data.title)}</div><div class="qw-prog"><span style="width:${Math.round(done / n * 100)}%"></span></div></div>
      <div class="muted small" style="font-family:var(--mono)">Question ${i + 1} of ${n}</div></div>
    ${qCard(qs[i], i)}
    ${a ? `<div class="row qw-next"><button class="btn primary" id="qwNext">${i + 1 < n ? "Next question" : "See my results"}</button><span class="muted small">or press Enter</span></div>` : ""}`;
  area.querySelectorAll("[data-ai]").forEach(b => b.disabled = b.disabled || !AI.ok);
  area.querySelectorAll(".q").forEach(el => wireQ(el));
  if ($("#qwNext")) $("#qwNext").onclick = () => {
    Quiz.cur = i + 1; renderQuiz();
    if (Quiz.cur >= n) $("#quizArea .score")?.closest(".panel")?.scrollIntoView({ block: "start" }); else $("#main").scrollTop = 0;
  };
  if (!a) { const first = area.querySelector(".q .ans"); if (first) setTimeout(() => first.focus(), 0); }
}
const inlineLink = t => mdInline(`[[${t}]]`);
// Confidence before answering: a confident mistake (or a lucky guess) becomes a "Fix these" flashcard due
// soon, because confident errors are the easiest to fix for good once re-tested a day or two later.
const CONF = [["sure", "Sure"], ["think", "Think so"], ["guess", "Guessing"]];
/* Mistake log (an "error log" / exam wrapper): every missed question is saved, he tags why he missed it,
   the profile page shows the patterns, and the tutor sees them. Re-testing a mistake correctly marks it fixed. */
const MISS = { concept: "Didn't know the idea", step: "A step went wrong", rep: "Mixed up a graph or diagram", careless: "Careless slip", misread: "Misread the question" };
const MISS_TIP = {
  concept: "Re-learn the idea, then explain it back in your own words before practicing again.",
  step: "Write every step on its own line and check each one against the rule it uses.",
  careless: "Before you move on, redo the last line and check units and signs. Slow down on the easy ones.",
  misread: "Underline what the question asks for and circle the givens before you start.",
  rep: "Say out loud what each axis or arrow means before reading it: slope, height and area of a graph mean different things.",
};
const Mistakes = {
  all() { return Store.all("mistake").sort((a, b) => (b.when || "").localeCompare(a.when || "")); },
  open() { return this.all().filter(m => !m.fixed); },
  log(q, a) {
    const old = this.all().find(m => m.question === q.question && !m.fixed);
    const id = old?.id || "mis_" + uid8();
    Store.put(id, { ...(old || {}), kind: "mistake", when: stamp(), question: q.question, choices: q.choices || [], answer_index: q.answer_index ?? -1, answer: q.answer, explanation: q.explanation || "", source: q.source || "", given: a.given, verdict: a.verdict, conf: a.conf || "", type: old?.type || "", times: (old?.times || 0) + 1, frq: !!q.frq });
    return id;
  },
  tag(id, type) { const m = Store.get(id); if (m) Store.put(id, { ...m, type: m.type === type ? "" : type }); },
  fixed(id) { const m = Store.get(id); if (m) Store.put(id, { ...m, fixed: todayISO() }); },
  // For the tutor's instructions: the pattern in his recent mistakes.
  summary() {
    const recent = this.all().filter(m => m.when >= addDays(todayISO(), -30));
    if (!recent.length) return "";
    const by = {}; for (const m of recent) by[m.type || "untagged"] = (by[m.type || "untagged"] || 0) + 1;
    return `<mistake_log>\nMicah's missed quiz questions in the last 30 days, by why he says he missed them: ${Object.entries(by).map(([k, n]) => `${MISS[k] || "not tagged"}: ${n}`).join("; ")}. Unfixed: ${recent.filter(m => !m.fixed).length}. When it fits, coach the habit that prevents his most common kind of mistake.\nRecent: ${recent.slice(0, 6).map(m => `"${m.question.replace(/\s+/g, " ").slice(0, 120)}" (he said ${String(m.given).slice(0, 60)}; ${MISS[m.type] || "untagged"}${m.source ? `; ${m.source}` : ""})`).join(" | ")}\n</mistake_log>`;
  },
};
const missChips = id => { const m = Store.get(id) || {}; return `<div class="miss" data-mid="${esc(id)}"><span>Why did you miss it?</span>${Object.entries(MISS).map(([k, l]) => `<button type="button" data-miss="${k}" class="${m.type === k ? "on" : ""}">${l}</button>`).join("")}<button type="button" data-miss="explain" class="ex">Explain my mistake</button></div>`; };
function retestMistakes(list = Mistakes.open()) {
  const qs = list.slice(0, 15).map(m => ({ kind: m.choices?.length >= 2 ? "multiple_choice" : "short_answer", question: m.question, choices: m.choices || [], answer_index: m.answer_index, answer: m.answer, explanation: m.explanation, source: m.source, mid: m.id, ...(m.frq ? { frq: true } : {}) }));
  if (!qs.length) return toast("No open mistakes to re-test. Nice.");
  if (QUIZ_ELSEWHERE()) return docket.openQuiz({ retest: qs.map(q => q.mid) });
  Quiz.topic = "My mistakes"; Quiz.from = null; Quiz.data = { title: `Re-test: ${qs.length} mistake${qs.length > 1 ? "s" : ""}`, questions: qs, sources: [...new Set(qs.map(q => q.source).filter(Boolean))] }; Quiz.answers = []; Quiz.conf = []; Quiz.hints = []; Quiz.cur = 0;
  location.hash = "quiz"; renderQuiz();
}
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
    ${a ? "" : `${(Quiz.hints[i] || []).map((h, k) => `<div class="hint"><b>Hint ${k + 1}</b> <span class="md">${md(h)}</span></div>`).join("")}<div class="row"><button type="button" class="btn sm hintbtn" data-hint data-ai ${(Quiz.hints[i] || []).length >= 3 ? "disabled" : ""}>${(Quiz.hints[i] || []).length ? "Another hint" : "Hint"}</button></div>`}
    ${a ? "" : `<div class="conf" role="group" aria-label="How sure are you?"><span>How sure are you?</span>${CONF.map(([k, l]) => `<button type="button" data-conf="${k}" class="${Quiz.conf[i] === k ? "on" : ""}">${l}</button>`).join("")}</div>`}
    ${mc ? `<div class="choices">${q.choices.map((c, j) => `<button class="choice${a ? (j === q.answer_index ? " right" : (a.pick === j ? " wrong" : "")) : ""}" data-j="${j}" ${a ? "disabled" : ""}><span class="md">${md(c)}</span></button>`).join("")}</div>`
      : a ? `<div class="msg user" style="align-self:stretch;max-width:none">${mathText(a.given)}</div>` : `${q.frq ? `<p class="muted small" style="margin:0">Answer every part. Show your reasoning and equations the way you would on the exam; it's graded point by point.</p>` : ""}<div class="ans${q.frq ? " frq" : ""}" data-placeholder="Your answer" aria-label="Your answer"></div><div class="row"><button class="btn primary sm check" data-ai>Check</button><button class="btn sm skip">Show answer</button></div>`}
    ${a ? `<div class="verdict ${a.verdict}"><b>${{ correct: "Correct", partly: "Partly right", incorrect: "Not quite" }[a.verdict]}${a.points ? ` · ${esc(a.points)} points` : ""}</b>${confNote(a)}${a.mid ? missChips(a.mid) : ""}${a.feedback ? `<div class="md">${md(a.feedback)}</div>` : ""}
      ${!mc || a.verdict !== "correct" ? `<div class="md" style="margin-top:6px"><b>Answer:</b> ${md(q.answer)}</div>` : ""}<div class="md" style="margin-top:6px">${md(q.explanation)}</div></div><div class="src">From ${inlineLink(q.source)}</div>` : ""}
  </div>`;
}
function wireQ(el) {
  const i = +el.dataset.i, q = Quiz.data.questions[i];
  el.querySelectorAll("[data-miss]").forEach(b => b.onclick = () => { const m = b.closest("[data-mid]").dataset.mid; if (b.dataset.miss === "explain") { const x = Store.get(m); return askInChat(`I got this wrong${x.type ? ` (I think it was: ${MISS[x.type]?.toLowerCase()})` : ""}. Find exactly where my thinking went wrong, then give me one similar question to try.\n\nQ: ${x.question}\nMy answer: ${x.given}\nCorrect: ${x.answer}${x.source ? `\nSource: [[${x.source}]]` : ""}`); } Mistakes.tag(m, b.dataset.miss); b.closest(".miss").querySelectorAll("[data-miss]").forEach(y => y.classList.toggle("on", y === b)); });
  const hb = el.querySelector("[data-hint]");
  if (hb) hb.onclick = async () => {
    const got = Quiz.hints[i] || [];
    hb.disabled = true; hb.textContent = "Thinking…";
    const typed = el.querySelector(".ans")?.value.trim();
    const l = q.ladder && Store.get(q.ladder), st = l && Ladders.steps(l).find(s => s.key === String(q.rung));
    try {
      const r = await AI.json(`Micah is stuck on this practice question and asked for hint ${got.length + 1} of 3. Give a Socratic hint: ONE short guiding question (not a statement, not the answer, no numbers worked out), the next rung up from the hints he already has: hint 1 asks what the problem wants and what's known; hint 2 asks which kind of problem it is or which idea fits${st ? " (use the cues and the key move below)" : ""}; hint 3 points at the exact step with a question. Under 40 words; LaTeX in $...$.
Question: ${q.question}
${q.choices?.length ? `Choices: ${q.choices.join(" | ")}\n` : ""}Correct answer (do NOT reveal): ${q.answer}
${typed ? `What he's written so far: ${typed}\n` : ""}${got.length ? `Hints he already has: ${got.join(" / ")}\n` : ""}${st ? `Ladder rung: ${st.name}. Key move: ${st.key_move}. How to spot the topic: ${(l.identify?.cues || []).slice(0, 5).join("; ")}\n` : ""}
Reply with JSON: {"hint": "..."}`, { modelTier: "quick" });
      if (r?.hint) { Quiz.hints[i] = [...got, String(r.hint)]; Learner.record("quiz_hint", { question: q.question.slice(0, 300), hint: String(r.hint).slice(0, 300), n: got.length + 1 }); }
    } catch (e) { toast(AI.errText(e)); }
    renderQuiz();
  };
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
  if (Quiz.hints[i]?.length) a.hints = Quiz.hints[i].length;
  if (a.verdict !== "correct" && a.given !== "(skipped)") a.mid = Mistakes.log(q, a);
  if (q.mid && a.verdict === "correct") Mistakes.fixed(q.mid);
  Quiz.answers[i] = a;
  if (a.conf === "sure" && a.verdict !== "correct") fixCard(q, 1);
  else if (a.conf === "guess" && a.verdict === "correct") fixCard(q, 2);
  renderQuiz();
  Learner.recordMastery(q.source, a.verdict === "correct");
  if (q.ladder && q.rung != null) Ladders.record(q.ladder, q.rung, a.verdict === "correct" && !a.hints ? "right" : a.verdict === "correct" ? "hinted" : "wrong");
  Learner.record("quiz", { topic: Quiz.topic, question: q.question.slice(0, 400), their_answer: a.given.slice(0, 400), verdict: a.verdict, source: q.source, ...(a.conf ? { confidence: a.conf } : {}) });
  document.querySelector(`.q[data-i="${i}"]`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  if (Quiz.answers.filter(Boolean).length === Quiz.data.questions.length) Learner.maybeReflect("Finished a quiz on " + Quiz.topic);
}
async function makeQuiz() {
  const topic = (Quiz.topic || "").trim(); if (!topic) return toast("Pick or type a topic first.");
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  if (QUIZ_ELSEWHERE()) {
    docket.openQuiz({ topic, kinds: Quiz.kinds, count: Quiz.count, ladder: Quiz.ladder || null, exam: Quiz.exam && !Quiz.exam.start ? { n: Quiz.exam.n, minutes: Quiz.exam.minutes } : null });
    Quiz.ladder = null; Quiz.exam = null; return;
  }
  if (!Quiz.ladder && /^mixed review$/i.test(topic) && Ladders.mixPool().length >= 4) Quiz.ladder = "mix:";
  const lq = Quiz.ladder ? (() => { try { return ladderQuizPrompt(Quiz.ladder); } catch { return null; } })() : null;
  if (Quiz.ladder && !lq?.pick?.length) { Quiz.ladder = null; return toast("That ladder has no rungs to quiz yet."); }
  let ctx; try { ctx = lq ? { text: lq.text, used: [...new Set(lq.pick.map(x => x.l.topic))], label: Quiz.topic } : contextFor(topic); } catch (e) { return toast(e.message); }
  if (Quiz.exam?.done) Quiz.exam = null;
  const exam = Quiz.exam && !Quiz.exam.start;
  const kinds = exam ? "mc" : lq ? "mixed" : Quiz.kinds, count = exam ? Quiz.exam.n : lq ? lq.pick.length : Quiz.count;
  const frq = kinds === "frq";
  const mix = { mc: "only multiple choice", short: "only short answer", mixed: "about two-thirds multiple choice, the rest short answer",
    concept: "only multiple choice concept questions with little or no calculation, each aimed at a well-documented student misconception for this topic (in physics, e.g. a force is needed to keep something moving, heavier objects fall faster, velocity and acceleration point the same way, a graph is a picture of the path, action-reaction forces cancel; in calculus, e.g. the derivative is the function's value, average value vs average rate of change, area is always positive). Make the wrong choices the answers a student with that misconception would pick, and in explanation name the misconception and why it's tempting",
    rank: "only ranking tasks (short answer): describe 3 to 5 variations of one situation labeled A, B, C... that differ in one or two quantities and ask him to rank them by some quantity (greatest to least, noting ties) and explain his reasoning in a sentence. answer gives the ranking (e.g. 'B > A = D > C') and the reason. These test reasoning, not plugging in numbers" }[kinds] || "";
  Quiz.from = null; Quiz.busy = true; Quiz.ctl = new AbortController(); renderQuiz();
  try {
    const r = await AI.json(`${Learner.systemBlock()}

${frq ? `Write ${Math.min(count, 3)} AP-style free-response questions for Micah on: ${ctx.label}, like the real AP exam for this course. Each has a short setup and parts (a), (b), (c)... worth 1 point each, 4 to 7 points total. For AP Physics 1 use the 2025 exam's four types (Mathematical Routines; Translation Between Representations, e.g. draw a free-body diagram or energy bar chart, then write equations consistent with it; Experimental Design and Analysis; Qualitative/Quantitative Translation: make and justify a claim, derive it from a fundamental principle, show they agree), one type per question, and say which type it is. For AP Calc use the real FRQ style (a context, a table or graph described in words, justify with theorems). Every question is kind "short_answer" with choices [] and answer_index -1. "answer" is a complete model answer followed by "Scoring:" and one line per point, "(a) 1 pt: ...". Questions must be answerable in words and equations typed on a keyboard; if a part asks for a drawing, ask him to describe it instead (e.g. list the forces with directions).` : `Write a ${count}-question ${exam ? "timed practice exam, in the style and difficulty of the real AP (or class test) multiple-choice section," : "practice quiz"} for Micah on: ${ctx.label}. Use ${mix}.`}
Base every question on the notes below and test understanding, not trivia. Vary difficulty from easy to hard, and use the learner profile: spend more questions on his weak spots and misconceptions, and use his interests in word problems.
Multiple choice: 4 choices, one correct, plausible distractors, answer_index is 0-3. Short answer: choices is [] and answer_index is -1.
explanation teaches why the answer is right. source is the exact note title it came from. Use LaTeX ($...$) for math.

Reply with only JSON: {"title": "...", "questions": [{"kind": "multiple_choice" | "short_answer", "question": "...", "choices": ["..."], "answer_index": 0, "answer": "...", "explanation": "...", "source": "..."${lq ? `, "ladder": "ladder id", "rung": "b"` : ""}}]}

${ctx.text}`, { signal: Quiz.ctl.signal });
    const qs = (r?.questions || []).filter(q => q && q.question && q.answer).map(q => ({ ...q, choices: !frq && Array.isArray(q.choices) ? q.choices.map(String) : [], kind: !frq && Array.isArray(q.choices) && q.choices.length >= 2 ? "multiple_choice" : "short_answer", answer_index: Number(q.answer_index), source: String(q.source || ""), ...(frq ? { frq: true } : {}) }));
    if (!qs.length) throw { code: "invalid_json" };
    if (lq) qs.forEach((q, i) => { const x = lq.pick.find(p => p.l.id === q.ladder && p.s.key === String(q.rung)) || lq.pick[i]; if (x) { q.ladder = x.l.id; q.rung = x.s.key; } });
    Quiz.data = { title: (exam ? "Practice exam: " : "") + String(r.title || `Quiz: ${topic}`), questions: qs, sources: ctx.used }; Quiz.answers = []; Quiz.conf = []; Quiz.hints = []; Quiz.cur = 0;
    Quiz.ladder = null;
    if (exam) { Quiz.picks = []; Quiz.exam.start = Date.now(); Quiz.exam.end = Date.now() + Quiz.exam.minutes * 60000; }
  } catch (e) { if (exam) Quiz.exam = null; Quiz.ladder = null; if (e.code !== "cancelled") toast(AI.errText(e)); }
  finally { Quiz.busy = false; renderQuiz(); }
}

/* ---------------- flashcards (SM-2) ---------------- */
const Cards = { topic: "", count: 12, busy: false, review: null, show: false, ctl: null };
function allCards() { return Store.all("card"); }
function dueCards() { const t = todayISO(); return allCards().filter(c => (c.due || t) <= t); }
/* FSRS-6 scheduling (replaced SM-2 in Dec 2026): it predicts how likely he is to remember each card and
   schedules it for when that drops to 90%, so it needs fewer reviews for the same memory. Formulas and default
   weights follow the official ts-fsrs FSRS-6 code. Old SM-2 cards are converted the first time they're graded.
   Buttons: Forgot = 1 (Again), Hard = 2, Good = 3, Easy = 4. */
const FSRS = (() => {
  const w = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  const decay = -w[20], factor = Math.pow(0.9, 1 / decay) - 1, SMIN = 0.001, SMAX = 36500;
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
  const initD = g => w[4] - Math.exp((g - 1) * w[5]) + 1;
  const R = (t, S) => Math.pow(1 + factor * t / S, decay);
  const daysBetween = (a, b) => Math.max(0, Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5));
  function next(st, t, g) {
    if (!st) return { S: clamp(w[g - 1], SMIN, SMAX), D: clamp(initD(g), 1, 10) };
    const { S, D } = st, r = R(t, S);
    let nS;
    if (t === 0) { const sinc = Math.pow(S, -w[19]) * Math.exp(w[17] * (g - 3 + w[18])); nS = S * (g >= 2 ? Math.max(sinc, 1) : sinc); }
    else if (g === 1) nS = Math.min(S / Math.exp(w[17] * w[18]), w[11] * Math.pow(D, -w[12]) * (Math.pow(S + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]));
    else nS = S * (1 + Math.exp(w[8]) * (11 - D) * Math.pow(S, -w[9]) * (Math.exp((1 - r) * w[10]) - 1) * (g === 2 ? w[15] : 1) * (g === 4 ? w[16] : 1));
    const dD = D + (-w[6] * (g - 3)) * (10 - D) / 9;
    return { S: clamp(nS, SMIN, SMAX), D: clamp(w[7] * initD(4) + (1 - w[7]) * dD, 1, 10) };
  }
  // A card's memory state, converting an SM-2 card (interval and ease) the first time.
  function state(c) {
    if (c.fs) return c.fs;
    if (!c.reps) return null;
    const last = addDays(c.due || todayISO(), -(c.interval || 0));
    return { S: Math.max(c.interval || 1, 0.5), D: clamp(10 - ((c.ease || 2.5) - 1.3) * 4.2, 1, 10), last };
  }
  function schedule(c, g) {
    const old = state(c), today = todayISO();
    const ns = next(old, old ? daysBetween(old.last || today, today) : 0, g);
    const interval = g === 1 ? 0 : clamp(Math.round(ns.S), 1, 365);
    return { fs: { S: Math.round(ns.S * 1000) / 1000, D: Math.round(ns.D * 1000) / 1000, last: today }, reps: g === 1 ? 0 : (c.reps || 0) + 1, interval, due: addDays(today, interval), lapses: (c.lapses || 0) + (g === 1 && old ? 1 : 0) };
  }
  // Chance he remembers it today (for the deck list).
  const recall = c => { const st = state(c); return st ? R(daysBetween(st.last || todayISO(), todayISO()), st.S) : null; };
  return { schedule, recall, next, R };
})();
const GRADE = { 0: 1, 3: 2, 4: 3, 5: 4 }; // the buttons' old SM-2 grades → FSRS ratings
function sm2(c, g) { return FSRS.schedule(c, GRADE[g] ?? 3); }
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
    <div class="body"><div class="row"><button class="btn sm primary" id="dAsk" data-ai>Explain this note</button><button class="btn sm" id="dTeach" data-ai>Teach it back</button><button class="btn sm" id="dQuiz" data-ai>Quiz me on it</button><button class="btn sm" id="dCards" data-ai>Make cards</button><button class="btn sm" id="dObs">Open in Cortex</button></div>
    <div class="md">${md(Notes.body(n))}</div>
    ${n.l.length ? `<div><div class="eyebrow">Links to</div><div class="links" style="margin-top:8px">${n.l.map(link).join("")}</div></div>` : ""}
    ${n.b.length ? `<div><div class="eyebrow">Linked from</div><div class="links" style="margin-top:8px">${n.b.map(link).join("")}</div></div>` : ""}</div>`;
  d.hidden = false; d.querySelectorAll("[data-ai]").forEach(b => b.disabled = !AI.ok);
  $("#dClose").onclick = () => d.hidden = true; $("#dClose").focus();
  $("#dObs").hidden = PHONE;
  $("#dObs").onclick = async () => { if (!(await docket.openInCortex(n.p))) toast("Cortex isn't installed, so the note opened in your default Markdown app."); };
  $("#dAsk").onclick = () => { d.hidden = true; askInChat(`Read [[${n.p.replace(/\.md$/, "")}]] and teach me its key ideas, with a worked example. Then check my understanding with one question.`); };
  $("#dTeach").onclick = () => { d.hidden = true; askInChat(`Teach-back: I'll teach you [[${n.p.replace(/\.md$/, "")}]]. You're Sam; start by asking me what it's about.`); };
  $("#dQuiz").onclick = () => { d.hidden = true; Quiz.topic = n.t; Quiz.data = null; location.hash = "quiz"; setTimeout(makeQuiz, 0); };
  $("#dCards").onclick = () => { d.hidden = true; Cards.topic = n.t; location.hash = "cards"; setTimeout(makeCards, 0); };
}
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#drawer").hidden) { $("#drawer").hidden = true; if ($("#drawer .calm")) $("#drawer").innerHTML = ""; } });

/* ---------------- profile view ---------------- */
function renderMistakes() {
  const el = $("#mistakes"); if (!el) return;
  const all = Mistakes.all(), open = all.filter(m => !m.fixed);
  if (!all.length) { el.innerHTML = `<p class="muted" style="margin:0">Missed quiz questions land here. Tag why you missed each one and the patterns show up, with a tip for the most common kind.</p>`; return; }
  const by = {}; for (const m of all.filter(m => m.when >= addDays(todayISO(), -30))) if (m.type) by[m.type] = (by[m.type] || 0) + 1;
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0], max = Math.max(1, ...Object.values(by));
  el.innerHTML = `<div class="row" style="justify-content:space-between"><span class="muted small">${open.length} to fix · ${all.length - open.length} fixed</span><span class="row"><button class="btn primary sm" id="mRetest" ${open.length ? "" : "disabled"}>Re-test my mistakes</button><button class="btn sm" id="mSimilar" data-ai ${open.length ? "" : "disabled"}>Practice similar ones</button></span></div>
    ${Object.keys(by).length ? `<div class="bars" style="margin-top:10px">${Object.entries(MISS).map(([k, l]) => `<div class="bar"><span class="t">${l}</span><span class="track"><span class="fill" style="width:${(by[k] || 0) / max * 100}%;background:var(--c1)"></span></span><span class="n">${by[k] || 0}</span></div>`).join("")}</div>
      ${top ? `<p class="small" style="margin:8px 0 0"><b>Most common lately: ${MISS[top[0]].toLowerCase()}.</b> ${MISS_TIP[top[0]]}</p>` : ""}` : `<p class="muted small">Tag why you missed each question (right under the answer) to see your patterns.</p>`}
    <div class="mlist">${open.slice(0, 8).map(m => `<div class="mitem"><div class="md small">${md(m.question.slice(0, 300))}</div><div class="muted small">You said: ${mathText(String(m.given).slice(0, 120))} · ${m.type ? MISS[m.type] : "not tagged"}${m.times > 1 ? ` · missed ${m.times}×` : ""}${m.source ? ` · ${inlineLink(m.source)}` : ""}</div></div>`).join("")}</div>`;
  $("#mRetest").onclick = () => retestMistakes();
  $("#mSimilar").disabled ||= !AI.ok;
  $("#mSimilar").onclick = () => { Quiz.topic = "my mistakes"; Quiz.kinds = "mixed"; Quiz.count = 5; Quiz.data = null; location.hash = "quiz"; setTimeout(makeQuiz, 0); };
}
function renderProfile() {
  renderMistakes();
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
