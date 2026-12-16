/* Topic ladders: how Brain Tutor teaches everything. Each topic is a ladder: the basic case first, then each
   "twist" that makes problems harder (the launch speed is unknown, then the angle, then the landing height...),
   in order, one new thing per rung. Ladders are built from Micah's own materials, and every rung has to be backed
   by a quote that Docket checks against the file, so nothing is invented.

   Building one (PC only; the tutor's ladder action or Build in the ladder panel):
     1. Search words for the topic (quick model), from its class note.
     2. docket.ladderSources: every page of his notes, class files, textbooks and Canvas pages that matches,
        with coverage numbers (src/main/ladder.js).
     3. The tutor reads those pages in batches (it can open page images of scans) and lists every problem
        situation, each with a word-for-word quote, file and page.
     4. docket.ladderVerify checks every quote. Quotes from scanned pages that the OCR text can't confirm get a
        second, separate look at the page image. Anything unconfirmed is left out (and listed).
     5. The tutor orders the confirmed situations into basics + rungs; every situation must land on a rung.
     6. Saved in the study data (synced to the phone) and as a note in "Cortex/Brain Tutor/Ladders/", which the
        tutor reads before teaching the topic.

   Each ladder also carries the topic's methodology: how to spot the topic in a problem (cues, and how to tell
   it from look-alike topics), every approach that solves it (when to use each, the steps, and which of his
   problems use it), and the step-by-step method.

   Interleaving: once he has rungs down, practice mixes rungs from different ladders without naming the topic,
   so he has to identify it and pick the approach first (Rohrer: mixed practice is what teaches choosing a
   strategy). Mixed ladder quizzes per class, review problems the tutor slips in, and study blocks use it.

   Adapting: progress per rung (right / wrong, last result) comes from ladder quizzes and from the tutor's
   <rung .../> tags in chat. A rung counts as mastered after 2 right with the last one right. The tutor starts
   at his first unmastered rung, and the learner profile carries where he is on every ladder. */

const LADDER_BATCH = 60000; // characters of source pages per reading pass
const Ladders = {
  all: () => Store.all("ladder").sort((a, b) => (a.course + a.topic).localeCompare(b.course + b.topic)),
  get: id => Store.get(id),
  idFor: (course, topic) => "ladder_" + (course + "_" + topic).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 80),
  // Which ladder a topic or note name means, if any.
  find(topic) {
    const t = String(topic || "").toLowerCase().trim(); if (!t) return null;
    const all = Ladders.all();
    return all.find(l => l.topic.toLowerCase() === t || (l.note || "").toLowerCase().endsWith("/" + t + ".md"))
      || all.find(l => t.length > 5 && (l.topic.toLowerCase().includes(t) || t.includes(l.topic.toLowerCase()))) || null;
  },
  steps: l => [{ key: "b", name: "Basics", ...l.basics }, ...l.rungs.map((r, i) => ({ key: String(i + 1), ...r }))],
  status(l, key) {
    const p = l.progress?.[key];
    if (!p) return "new";
    if (p.r >= 2 && p.lastRight) return "got";
    return p.lastRight ? "going" : "shaky";
  },
  frontier(l) { return Ladders.steps(l).find(s => Ladders.status(l, s.key) !== "got") || null; },
  async record(id, key, result) {
    const l = Store.get(id); if (!l) return;
    key = String(key).toLowerCase() === "basics" ? "b" : String(key);
    if (key !== "b" && !l.rungs[+key - 1]) return;
    const p = { r: 0, w: 0, ...(l.progress?.[key] || {}) };
    // "hinted": right, but only after hints. It keeps him on the rung (not wrong, not yet a clean right).
    if (result === "right") p.r++; else if (result === "hinted") p.h = (p.h || 0) + 1; else p.w++;
    p.lastRight = result === "right"; p.last = todayISO();
    const next = { ...l, progress: { ...(l.progress || {}), [key]: p } };
    await Store.put(id, next);
    Learner.record("ladder_step", { ladder: `${l.course}: ${l.topic}`, step: key === "b" ? "basics" : `rung ${key}: ${l.rungs[+key - 1].name}`, result: result === "hinted" ? "right with hints" : result });
    Ladders.writeNote(next);
    if (location.hash === "#ladders") renderLadders();
  },
  // One line per ladder for the learner profile, so every answer knows where he is.
  summary() {
    const ls = Ladders.all(); if (!ls.length) return "";
    return `<ladders>\nWhere Micah is on each topic ladder (notes in Cortex/Brain Tutor/Ladders/). Teach from his first rung that isn't "got it". Once he has rungs down on two or more ladders, mix in review problems from them (interleaving).\n${ls.map(l => {
      const f = Ladders.frontier(l), steps = Ladders.steps(l);
      const got = steps.filter(s => Ladders.status(l, s.key) === "got").length, shaky = steps.filter(s => Ladders.status(l, s.key) === "shaky").map(s => s.name);
      return `- ${l.course}: ${l.topic} (id ${l.id}): ${f ? `working on ${f.key === "b" ? "the basics" : `rung ${f.key} of ${l.rungs.length}, "${f.name}"`}` : "all rungs done; mix them for review"}; ${got}/${steps.length} got it${shaky.length ? `; struggling with: ${shaky.join(", ")}` : ""}`;
    }).join("\n")}\n</ladders>`;
  },
  noteText(l) {
    const ev = id => l.evidence[id];
    const srcs = ids => (ids || []).map(ev).filter(Boolean).slice(0, 4).map(e => `  - [[${e.file.replace(/^Canvas page: /, "")}]]${e.page > 1 || /\.(pdf|pptx|docx)$/i.test(e.file) ? ` p. ${e.page}` : ""}: "${e.quote.replace(/\s+/g, " ").slice(0, 220)}"${e.check === "image" ? " (checked on the page image)" : ""}`).join("\n");
    const mark = k => ({ got: "✓ got it", going: "… getting there", shaky: "✗ struggling", new: "· not tried yet" })[Ladders.status(l, k)];
    const step = (s, title) => `## ${title}\n**What changes:** ${s.changes || "This is the plain version of the problem."}\n**Key move:** ${s.key_move || ""}\n${s.equations?.length ? `**Equations:** ${s.equations.join("; ")}\n` : ""}**Example from his materials:** ${s.example || ""}\n**Where it shows up:**\n${srcs(s.evidence)}\n`;
    return `---\ntype: topic-ladder\ncourse: "${l.course}"\ntopic: "${l.topic}"\nladder_id: ${l.id}\nbuilt: ${l.built.slice(0, 10)}\ntags: [brain-tutor, ladder]\n---\n# ${l.topic}: the ladder\n> Built by Brain Tutor (Docket) from Micah's notes, class files and textbooks: ${l.coverage.pagesIncluded} pages from ${l.coverage.filesUsed} files, ${Object.keys(l.evidence).length} problems found and checked against the files. Teach in this order: the basics, then one twist at a time. Ladder id for <rung> tags: ${l.id}\n\n${Ladders.methodText(l)}\n## Where Micah is\n${Ladders.steps(l).map(s => `- ${s.key === "b" ? "Basics" : `Rung ${s.key}: ${s.name}`}: ${mark(s.key)}`).join("\n")}\n\n${step({ ...l.basics, changes: l.basics.idea }, "Basics")}\n${l.rungs.map((r, i) => step(r, `Rung ${i + 1}: ${r.name}`)).join("\n")}`;
  },
  methodText(l) {
    const id = l.identify || {}, ap = l.approaches || [];
    return `## How to spot it\n${(id.cues || []).map(c => `- ${c}`).join("\n") || "- (not found)"}\n${id.confusions?.length ? `\n**Don't confuse it with:**\n${id.confusions.map(c => `- ${c.topic}: ${c.tell}`).join("\n")}\n` : ""}\n## Ways to tackle it\n${ap.map(a => `### ${a.name}\n**When:** ${a.when}\n${a.steps.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n${a.evidence.length ? `Used in: ${a.evidence.map(e => l.evidence[e]).filter(Boolean).slice(0, 3).map(e => `[[${e.file.replace(/^Canvas page: /, "")}]] p. ${e.page}`).join(", ")}\n` : ""}`).join("\n") || "(none listed)"}\n${l.method?.length ? `\n## Method, step by step\n${l.method.map((x, i) => `${i + 1}. ${x.replace(/^\d+[.)]\s*/, "")}`).join("\n")}\n` : ""}`;
  },
  // Rungs he has down or is working on, across ladders, for mixed (interleaved) practice. Review rungs he
  // got a while ago come first (spacing), then his current rungs.
  mixPool(course) {
    const out = [];
    for (const l of Ladders.all().filter(l => !course || l.course === course)) {
      const f = Ladders.frontier(l);
      for (const s of Ladders.steps(l)) {
        const st = Ladders.status(l, s.key), p = l.progress?.[s.key];
        if (st === "got" || st === "shaky" || st === "going" || (f && f.key === s.key)) out.push({ l, s, st, last: p?.last || "" });
      }
    }
    return out.sort((a, b) => (a.st === "got" ? 0 : 1) - (b.st === "got" ? 0 : 1) || a.last.localeCompare(b.last));
  },
  async writeNote(l) { try { if (!PHONE && docket.ladderSave) await docket.ladderSave({ course: l.course, topic: l.topic, md: Ladders.noteText(l) }); } catch (e) { console.warn("couldn't save the ladder note", e); } },
};

/* ---------- building ---------- */
const LB = { busy: null, ctl: null, log: "" };
async function buildLadder(course, topic, noteRel) {
  if (LB.busy) return toast("Another ladder is being built. Wait for it to finish.");
  if (!AI.ok) return toast(AI.errText({ code: "no_claude" }));
  LB.busy = `${course}: ${topic}`; LB.ctl = new AbortController(); LB.log = "Finding search words…"; renderLadders();
  const signal = LB.ctl.signal, say = t => { LB.log = t; const el = $("#lbLog"); if (el) el.textContent = t; };
  try {
    const note = noteRel ? Notes.list.find(n => n.p === noteRel) : null;
    const chapter = (/\b(?:ch(?:apter)?|unit)\s*\.?\s*(\d+)/i.exec(topic) || [])[1] || "";
    const kw = await AI.json(`Micah is studying "${topic}" in ${course}. Give search words to find every page about this topic in his notes, class slides, worksheets, solutions, AP exam papers and textbooks: 15 to 30 words or short phrases, including the textbook terms, synonyms, the quantities and problem types (e.g. for projectile motion: projectile, launched, thrown horizontally, launch angle, range, maximum height, time of flight, trajectory, cliff). Prefer specific words over general ones (not "velocity" alone).
Reply with JSON: {"keywords": ["..."]}
${note ? `\nHis class note on it:\n${note.x.slice(0, 6000)}` : ""}`, { modelTier: "quick", signal });
    say("Searching your notes, class files and textbooks…");
    const src = await docket.ladderSources({ course, topic, chapter, keywords: [...(kw.keywords || []), ...topic.replace(/\bch(apter)?\s*\d+\b/ig, "").split(/\s+and\s+|,/)] });
    if (src.error) throw new Error(src.error);
    if (!src.sources.length) throw new Error("Nothing in your materials matched this topic.");
    // Pack pages into reading passes.
    const batches = []; let cur = [], size = 0;
    for (const s of src.sources) for (const p of s.pages) {
      const len = p.text.length + 200;
      if (size && size + len > LADDER_BATCH) { batches.push(cur); cur = []; size = 0; }
      cur.push({ file: s.file, kind: s.kind, ...p }); size += len;
    }
    if (cur.length) batches.push(cur);
    const found = [];
    for (let b = 0; b < batches.length; b++) {
      say(`Reading your materials: part ${b + 1} of ${batches.length} (${src.coverage.pagesIncluded} pages from ${src.coverage.filesUsed} files)…`);
      const r = await AI.call({ tools: true, system: "You are a careful physics and math teacher building a study map from a student's own materials. Reply with only one JSON object: no prose before or after it, no code fences.", prompt: `Topic: "${topic}" (${course}).

Below are pages from Micah's materials. List EVERY distinct problem situation about this topic that appears in them: worked examples, homework and textbook problems, quiz, test and review problems, AP free-response parts, and ideas in his notes that change how a problem is solved. Ignore pages or problems that aren't about this topic. Two problems are the same situation if they're solved the same way with the same unknown, even with different numbers or stories; list each situation once, with its clearest source.

For each situation:
- unknown: what's being found
- given: what's known
- twist: what makes it harder or different from the plainest version of this topic's problem ("none" for the plain version)
- key_move: the idea or step that handles the twist
- difficulty: 1 (plain) to 5 (hardest)
- example: the problem as written in his material (shorten long ones; LaTeX in $...$ for math)
- quote: 10 to 40 words copied EXACTLY, character for character, from the page text below (not from the image, not paraphrased), from the part that shows this situation
- file and page: exactly as given in the source tag
- from_image: true only if the page is scanned and its text below is too garbled to quote; then quote what the image shows and Docket will check it on the image

Scanned pages (scanned="yes") have OCR text that can be wrong. If it's unclear, open the page image with the Read tool to see the math.

Reply with JSON: {"situations": [{"unknown": "", "given": "", "twist": "", "key_move": "", "difficulty": 1, "example": "", "quote": "", "file": "", "page": 1, "from_image": false}]}

${batches[b].map(p => `<source file="${p.file}" page="${p.n}"${p.scanned ? ` scanned="yes" image="${p.image}"` : ""}>\n${p.text}\n</source>`).join("\n\n")}`, }, signal);
      const j = extractJSON(r.text);
      for (const s of j?.situations || []) if (s && s.quote && s.file) found.push({ ...s, page: +s.page || 1, scanned: !!batches[b].find(p => p.file === s.file && p.n === +s.page)?.scanned, image: batches[b].find(p => p.file === s.file && p.n === +s.page)?.image || "" });
    }
    if (!found.length) throw new Error("The tutor didn't find any problems on this topic in your materials.");
    say(`Checking ${found.length} quotes against your files…`);
    const checks = await docket.ladderVerify(found.map(s => ({ file: s.file, page: s.page, quote: s.quote })));
    found.forEach((s, i) => s.check = checks[i] === "none" ? "" : checks[i]);
    const toLook = found.filter(s => !s.check && s.scanned && s.image);
    if (toLook.length) {
      say(`Checking ${toLook.length} problems from scanned pages on the page images…`);
      try {
        const r = await AI.call({ tools: true, system: "You check claims about scanned pages. Reply with only one JSON object: no prose before or after it, no code fences.", prompt: `For each item, open the page image with the Read tool and say whether that page really shows that problem (same situation, not just the same topic). Be strict: answer yes only if you can see it.
Reply with JSON: {"results": [{"i": 0, "yes": true}]}

${toLook.map((s, i) => `${i}. image: ${s.image}\n   problem: ${s.example}\n   claimed text: ${s.quote}`).join("\n")}`, }, signal);
        for (const x of extractJSON(r.text)?.results || []) if (x.yes && toLook[x.i]) toLook[x.i].check = "image";
      } catch (e) { if (e.code === "cancelled") throw e; }
    }
    const good = found.filter(s => s.check), dropped = found.filter(s => !s.check);
    if (!good.length) throw new Error("None of the problems the tutor found could be confirmed in your files, so no ladder was made. Try again.");
    const evidence = {}; good.forEach((s, i) => evidence["e" + (i + 1)] = { file: s.file, page: s.page, quote: s.quote, check: s.check, example: s.example, twist: s.twist, unknown: s.unknown, given: s.given, key_move: s.key_move, difficulty: s.difficulty });
    say(`Ordering ${good.length} problems into a ladder…`);
    const list = Object.entries(evidence).map(([id, e]) => `${id}: unknown: ${e.unknown} | given: ${e.given} | twist: ${e.twist} | key move: ${e.key_move} | difficulty ${e.difficulty} | example: ${String(e.example).slice(0, 300)}`).join("\n");
    const ask = extra => AI.json(`${Learner.systemBlock()}

Build Micah's ladder for "${topic}" (${course}) from the problem situations below, all found in his own materials.
- basics: the plainest version of the problem (the one every other rung builds on): the idea in one or two sentences, the key equations, the key move, and the best plain example from the list.
- rungs: the twists, ordered from easiest to hardest so that each rung adds ONE new thing to what came before (e.g. for projectiles: launched horizontally, then launch speed unknown, then angle unknown, then landing at a different height...). A situation that combines twists goes on the rung of its newest twist, after the rungs it needs. Merge situations that are really the same twist. Usually 4 to 12 rungs.
- For each rung: name (short, e.g. "Launch speed unknown"), changes (what's different from the rung before, one sentence), key_move (how to handle it), example (the best example from its situations, as written), evidence (ids).
- EVERY id must appear in the evidence of the basics or of exactly one rung.
- identify: how to spot that a problem is this topic. cues: the words, givens and questions that signal it (e.g. "launched", "thrown at an angle", "lands", "how far"). confusions: look-alike topics in ${course} and the tell that separates them (e.g. "Free fall (1D): nothing moves sideways").
- approaches: EVERY different way to tackle problems on this topic that his materials use or that the AP exam expects (e.g. kinematics equations, splitting into components, a graph's slope or area, energy conservation, symmetry of the path), each with when (which problems it's best for), steps (short ordered list) and evidence (ids of problems solved that way; an approach may share ids with rungs).
- method: the general step-by-step method for this topic, as his class teaches it when his notes give one (e.g. "1. Draw a diagram. 2. Choose axes..."), otherwise the standard one.
${extra || ""}
Reply with JSON: {"basics": {"idea": "", "equations": [""], "key_move": "", "example": "", "evidence": ["e1"]}, "rungs": [{"name": "", "changes": "", "key_move": "", "example": "", "evidence": ["e2"]}], "identify": {"cues": [""], "confusions": [{"topic": "", "tell": ""}]}, "approaches": [{"name": "", "when": "", "steps": [""], "evidence": ["e3"]}], "method": [""]}

${note ? `His class note on this topic (for the method, cues and approaches):\n${note.x.slice(0, 8000)}\n\n` : ""}Problem situations:
${list}`, { signal });
    let lad = await ask();
    const ids = new Set(Object.keys(evidence)), placed = l => new Set([...(l.basics?.evidence || []), ...(l.rungs || []).flatMap(r => r.evidence || [])].filter(x => ids.has(x)));
    let missing = [...ids].filter(x => !placed(lad).has(x));
    if (missing.length) { say("Placing the last few problems…"); lad = await ask(`Your last answer left out ${missing.join(", ")}. Place every id this time.`); missing = [...ids].filter(x => !placed(lad).has(x)); }
    const clean = r => ({ ...r, evidence: [...new Set((r.evidence || []).filter(x => ids.has(x)))] });
    const basics = clean(lad.basics || {}), rungs = (lad.rungs || []).map(clean).filter(r => r.name && r.evidence.length);
    if (missing.length) rungs.push({ name: "Other problems in your materials", changes: "Problems the ladder didn't place on a rung.", key_move: "", example: evidence[missing[0]].example, evidence: missing });
    const id = Ladders.idFor(course, topic), old = Store.get(id);
    const identify = { cues: (lad.identify?.cues || []).map(String).filter(Boolean).slice(0, 12), confusions: (lad.identify?.confusions || []).filter(x => x?.topic && x?.tell).slice(0, 6) };
    const approaches = (lad.approaches || []).filter(a => a?.name).map(a => ({ name: String(a.name), when: String(a.when || ""), steps: (a.steps || []).map(String).filter(Boolean).slice(0, 8), evidence: [...new Set((a.evidence || []).filter(x => ids.has(x)))] })).slice(0, 8);
    const method = (lad.method || []).map(String).filter(Boolean).slice(0, 10);
    const l = { kind: "ladder", id, course, topic, note: noteRel || "", built: new Date().toISOString(), basics, rungs, evidence, identify, approaches, method,
      coverage: { ...src.coverage, found: found.length, confirmed: good.length, dropped: dropped.map(s => ({ file: s.file, page: s.page, quote: s.quote.slice(0, 200) })) },
      progress: old?.progress && old.rungs?.length === rungs.length ? old.progress : {} };
    await Store.put(id, l);
    await Ladders.writeNote(l);
    Learner.record("ladder_built", { ladder: `${course}: ${topic}`, rungs: rungs.length, problems: good.length });
    toast(`Ladder ready: ${rungs.length} twists from ${good.length} problems in your materials.`);
    LB.open = id;
    // Built because the tutor asked for it: carry on teaching in that chat.
    if (LB.thenTeach && LB.thenTeach === Chat.id && !Chat.live) setTimeout(() => send(`(Docket: the full ladder for ${topic} is built and checked.) Use it from here: keep going from where we are, following its rungs.`), 400);
  } catch (e) {
    if (e.code !== "cancelled") toast(e.message || AI.errText(e));
  } finally { LB.busy = null; LB.ctl = null; LB.thenTeach = null; renderLadders(); }
}

/* ---------- the ladder panel (shown inside the tutor chat) ---------- */
const LV = { course: "", open: null };
function ladderTopics(course) {
  const notes = Notes.list.filter(n => n.p.startsWith(`02 Areas/School/${course}/Notes/`) && !/flashcard|formula sheet|quiz\b|welcome week/i.test(n.t));
  const ts = notes.map(n => ({ topic: n.t, note: n.p }));
  for (const l of Ladders.all().filter(l => l.course === course)) if (!ts.some(t => t.topic === l.topic)) ts.push({ topic: l.topic, note: l.note });
  return ts;
}
function renderLadders() {
  const area = $("#ladderArea"); if (!area) return;
  const courses = Notes.courses();
  if (!LV.course || !courses.includes(LV.course)) LV.course = courses.find(c => Ladders.all().some(l => l.course === c)) || courses[0] || "";
  if (LB.open) { LV.open = LB.open; LB.open = null; }
  const open = LV.open && Store.get(LV.open);
  if (open) return renderLadder(area, open);
  const topics = ladderTopics(LV.course);
  area.innerHTML = `<div class="row" id="lCourses">${courses.map(c => `<button class="chip${c === LV.course ? " on" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    ${LB.busy ? `<div class="panel lbusy"><b>Building: ${esc(LB.busy)}</b><p class="thinking" id="lbLog">${esc(LB.log)}</p><p class="muted small" style="margin:0">This reads a lot of pages, so it can take several minutes. You can keep using Docket.</p><button class="btn sm" id="lbStop">Stop</button></div>` : ""}
    <div class="panel"><h3>${esc(LV.course)}</h3><p class="muted small" style="margin:4px 0 12px">Every topic as a ladder: the basics first, then each twist your notes, class files and textbooks throw at it, in order. The tutor teaches from the first rung you haven't got yet.</p>
    <div class="ltopics">${topics.map(t => { const l = Store.get(Ladders.idFor(LV.course, t.topic)), f = l && Ladders.frontier(l);
      return `<div class="ltopic"><div><b>${esc(t.topic)}</b><div class="muted small">${l ? `${l.rungs.length} twists · ${f ? `you're on ${f.key === "b" ? "the basics" : `rung ${f.key}: ${esc(f.name)}`}` : "all done"} · built ${esc(niceDate(l.built.slice(0, 10)))}` : "No ladder yet"}</div></div>
        <div class="row">${l ? `<button class="btn sm primary" data-open="${esc(l.id)}">Open</button>` : ""}<button class="btn sm pc-only" data-build="${esc(t.topic)}" data-note="${esc(t.note || "")}" data-ai ${LB.busy ? "disabled" : ""}>${l ? "Rebuild" : "Build ladder"}</button></div></div>`; }).join("") || `<p class="muted">No topic notes for this class yet.</p>`}</div>
    ${Ladders.mixPool(LV.course).length >= 3 ? `<div class="row lmix"><button class="btn primary" id="lMix" data-ai>Mixed practice: all ${esc(LV.course)} ladders</button><span class="muted small">Problems from different topics, shuffled and unlabeled, so you practice spotting which is which.</span></div>` : ""}
    <form class="row pc-only" id="lCustom" style="margin-top:12px"><input type="text" id="lTopic" placeholder="Another topic, e.g. related rates" style="flex:1"><button class="btn sm" data-ai ${LB.busy ? "disabled" : ""}>Build ladder</button></form></div>`;
  // Built because the tutor asked mid-lesson: show only the progress, not the whole class list.
  if (LB.busy && LB.thenTeach) [...area.children].forEach(el => el.hidden = !el.classList.contains("lbusy"));
  area.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { LV.course = b.dataset.c; renderLadders(); });
  area.querySelectorAll("[data-open]").forEach(b => b.onclick = () => { LV.open = b.dataset.open; renderLadders(); });
  area.querySelectorAll("[data-build]").forEach(b => b.onclick = () => buildLadder(LV.course, b.dataset.build, b.dataset.note));
  $("#lCustom").onsubmit = e => { e.preventDefault(); const t = $("#lTopic").value.trim(); if (t) buildLadder(LV.course, t, ""); };
  if ($("#lMix")) $("#lMix").onclick = () => { Quiz.ladder = "mix:" + LV.course; Quiz.topic = `Mixed ladders: ${LV.course}`; Quiz.exam = null; Quiz.data = null; location.hash = "quiz"; makeQuiz(); };
  if ($("#lbStop")) $("#lbStop").onclick = () => LB.ctl?.abort();
  area.querySelectorAll("[data-ai]").forEach(b => b.disabled = b.disabled || !AI.ok);
}
function renderLadder(area, l) {
  const STAT = { got: ["✓", "Got it"], going: ["…", "Getting there"], shaky: ["✗", "Struggling"], new: ["", "Not tried"] };
  const CHECK = { exact: "quote found in the file", near: "quote found in the scan's text", image: "checked on the page image" };
  const f = Ladders.frontier(l), c = l.coverage;
  const src = ids => (ids || []).map(id => l.evidence[id]).filter(Boolean).map(e => `<li><span class="lfile">${esc(e.file.replace(/^.*\//, ""))}${/\.(pdf|pptx|docx)$/i.test(e.file) ? `, p. ${e.page}` : ""}</span> <span class="lchk ${e.check}" title="${CHECK[e.check]}">${e.check === "image" ? "seen on page" : "quote checked"}</span><div class="muted small">“${esc(e.quote.slice(0, 240))}”</div></li>`).join("");
  const step = (s, i) => { const st = Ladders.status(l, s.key), on = f && f.key === s.key;
    return `<div class="lrung ${st}${on ? " on" : ""}"><div class="lnum">${s.key === "b" ? "B" : s.key}</div><div class="lbody">
      <div class="lhead"><b>${esc(s.name)}</b>${on ? `<span class="lyou">You're here</span>` : ""}<span class="lstat" title="${STAT[st][1]}">${STAT[st][0]} ${STAT[st][1]}</span></div>
      <div class="md">${md(`${s.key === "b" ? s.idea || "" : `**What changes:** ${s.changes || ""}`}\n\n**Key move:** ${s.key_move || ""}${s.equations?.length ? `\n\n**Equations:** ${s.equations.join(", ")}` : ""}`)}</div>
      <details><summary>Example and where it's from (${(s.evidence || []).length})</summary><div class="md lex">${md(s.example || "")}</div><ul class="lsrc">${src(s.evidence)}</ul></details>
      <div class="row"><button class="btn sm" data-learn="${s.key}" data-ai>Practice this rung</button></div></div></div>`; };
  area.innerHTML = `<div class="head"><div><button class="btn sm" id="lBack">‹ All topics</button><h2 style="margin-top:8px">${esc(l.topic)}</h2><p class="src">${esc(l.course)} · built from ${c.pagesIncluded} pages in ${c.filesUsed} files · ${c.confirmed} problems confirmed in your files</p></div>
      <div class="row"><button class="btn primary" id="lLearn" data-ai>Learn it with the tutor</button><button class="btn" id="lQuiz" data-ai>Quiz me up the ladder</button>${PHONE ? "" : `<button class="btn" id="lCortex">Open in Cortex</button>`}</div></div>
    ${l.identify || l.approaches ? `<div class="grid2 lmeth">
      <div class="panel"><h3>How to spot it</h3><ul>${(l.identify?.cues || []).map(c => `<li>${mdInline(c)}</li>`).join("")}</ul>${l.identify?.confusions?.length ? `<h4>Don't confuse it with</h4><ul>${l.identify.confusions.map(c => `<li><b>${esc(c.topic)}:</b> ${mdInline(c.tell)}</li>`).join("")}</ul>` : ""}
        ${l.method?.length ? `<h4>Method, step by step</h4><ol>${l.method.map(x => `<li>${mdInline(x.replace(/^\d+[.)]\s*/, ""))}</li>`).join("")}</ol>` : ""}</div>
      <div class="panel"><h3>Ways to tackle it</h3>${(l.approaches || []).map(a => `<details class="lap"><summary><b>${esc(a.name)}</b> <span class="muted small">${mdInline(a.when)}</span></summary><ol>${a.steps.map(x => `<li>${mdInline(x)}</li>`).join("")}</ol>${a.evidence.length ? `<p class="muted small" style="margin:0">Used in: ${a.evidence.map(e => l.evidence[e]).filter(Boolean).slice(0, 3).map(e => `${esc(e.file.replace(/^.*\//, ""))} p. ${e.page}`).join(" · ")}</p>` : ""}</details>`).join("") || `<p class="muted">None listed.</p>`}</div></div>` : ""}
    <h3 style="margin:6px 0 0">The ladder</h3>
    <div class="ladder">${Ladders.steps(l).map(step).join("")}</div>
    <details class="panel lcov"><summary>What was searched</summary><p class="small">Searched ${c.pagesSearched.toLocaleString()} pages in ${c.files} files (your notes, class files, textbooks and Canvas pages) for: ${esc(c.keywords.join(", "))}. ${c.pagesMatched} pages matched; the best ${c.pagesIncluded} were read${c.pagesDropped ? ` (${c.pagesDropped} lower-matching pages, mostly textbook, were skipped to keep it focused)` : ""}. The tutor found ${c.found} problems; ${c.confirmed} were confirmed in your files.${c.dropped.length ? ` ${c.dropped.length} couldn't be confirmed and were left out:` : ""}</p>
      ${c.dropped.length ? `<ul class="lsrc">${c.dropped.map(d => `<li><span class="lfile">${esc(d.file.replace(/^.*\//, ""))}, p. ${d.page}</span><div class="muted small">“${esc(d.quote)}”</div></li>`).join("")}</ul>` : ""}</details>`;
  $("#lBack").onclick = () => { LV.open = null; renderLadders(); };
  const learn = key => askInChat(`Ladder: teach me ${l.topic} (${l.course}) the ladder way${key ? `, starting at ${key === "b" ? "the basics" : `rung ${key}: ${Ladders.steps(l).find(s => s.key === key).name}`}` : " from where I am"}. Ladder id ${l.id}; its note is in Cortex/Brain Tutor/Ladders/. One problem at a time, and wait for my answer.`);
  $("#lLearn").onclick = () => learn("");
  area.querySelectorAll("[data-learn]").forEach(b => b.onclick = () => learn(b.dataset.learn));
  $("#lQuiz").onclick = () => { Quiz.ladder = l.id; Quiz.topic = l.topic; Quiz.exam = null; Quiz.data = null; location.hash = "quiz"; makeQuiz(); };
  if ($("#lCortex")) $("#lCortex").onclick = () => docket.openInCortex(`Cortex/Brain Tutor/Ladders/${`${l.course} - ${l.topic}`.replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120)}.md`);
  area.querySelectorAll("[data-ai]").forEach(b => b.disabled = !AI.ok);
}

// Ladder quizzes. One ladder: one question per rung from his frontier up (plus one review rung below it), in
// ladder order, plus up to 2 unlabeled review problems from his other ladders (interleaving). "mix:<course>":
// rungs from every ladder of the class, shuffled so no two in a row come from the same topic, unlabeled.
const rungTag = (l, s) => `<rung ladder="${l.id}" key="${s.key}" topic="${l.topic}" name="${s.name}">\nWhat changes: ${s.changes || s.idea || ""}\nKey move: ${s.key_move || ""}\nExample from his materials: ${s.example || ""}\n</rung>`;
function ladderQuizPrompt(id) {
  if (id.startsWith("mix:")) {
    const course = id.slice(4), pool = Ladders.mixPool(course).slice(0, 14), pick = [];
    while (pool.length && pick.length < 8) { const i = pool.findIndex(x => !pick.length || x.l.id !== pick[pick.length - 1].l.id); pick.push(pool.splice(i < 0 ? 0 : i, 1)[0]); }
    return { pick, text: `This is a MIXED ladder quiz for ${course} (interleaved practice). Write exactly one question per rung below, in this order, each a fresh problem in the style of the rung's example (new numbers and story). Do NOT name the topic or the twist in the question: part of the skill is recognizing which kind of problem it is. Start each explanation with "This was <topic>, <rung name>. You can tell because..." (the cue), then the solution. Set "rung" to the rung's key and "ladder" to its ladder id.
${pick.map(x => rungTag(x.l, x.s)).join("\n")}` };
  }
  const l = Store.get(id), steps = Ladders.steps(l), fi = Math.max(0, steps.findIndex(s => Ladders.status(l, s.key) !== "got"));
  const pick = steps.slice(Math.max(0, fi - 1), fi + 5).map(s => ({ l, s }));
  const others = Ladders.mixPool().filter(x => x.l.id !== id && x.st === "got").slice(0, 2);
  return { pick: [...pick, ...others], text: `This is a ladder quiz on "${l.topic}" (${l.course}). Write exactly one question per rung below, in this order, each a fresh problem in the style of the example from his materials (new numbers, same twist), so the questions climb from the plainer case to the harder twists. Tell him the twist in the question's first words when it's a new one (e.g. "New twist: the launch speed is unknown."). Set "rung" to the rung's key and "ladder" to its ladder id.${others.length ? `\nThe last ${others.length} rung${others.length > 1 ? "s are" : " is"} review from other topics he's learned (interleaving): put ${others.length > 1 ? "them" : "it"} at the end without naming the topic, and start the explanation with "This was <topic>. You can tell because...".` : ""}
${[...pick, ...others].map(x => rungTag(x.l, x.s)).join("\n")}` };
}

// The tutor's <rung ladder="" step="" result=""/> tags in chat replies: progress, then hidden.
function takeRungTags(text) {
  const tags = [...String(text).matchAll(/<rung\s+([^>]*?)\/?>/gi)].map(m => Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map(x => [x[1], x[2]])));
  for (const t of tags.slice(0, 3)) if (t.ladder && t.step && /^(right|wrong|partly)$/.test(t.result)) Ladders.record(t.ladder, t.step, t.result === "right" ? (+t.hints > 0 ? "hinted" : "right") : "wrong");
  return String(text).replace(/<rung\s+[^>]*\/?>(\s*<\/rung>)?/gi, "").trim();
}
