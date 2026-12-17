"use strict";
/* Shared helpers, markdown, the vault index, the save file, Claude, and the learner profile.
   Brain Tutor's code is ported from the Brain Tutor artifact; the artifact's claude.ai runtime
   calls are replaced by window.docket (see src/main/preload.js). */
const $ = s => document.querySelector(s);
// The quiz window (src/main/main.js openQuizWindow): this same page, showing only a quiz, one question at a time.
const QUIZWIN = !window.DOCKET_PHONE && new URLSearchParams(location.search).has("quiz");
const PHONE = !!window.DOCKET_PHONE; // the phone app (phone/cloud.js) runs this same code over Docket's cloud copy
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid8 = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, "").slice(0, 16);
const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayISO = () => isoOf(new Date());
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return isoOf(d); };
const longDate = () => new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const niceDate = (iso, opts = { weekday: "long", month: "long", day: "numeric" }) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", opts);
let toastT; function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2800); }
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast("Copied"); } catch { toast("Copy didn't work. Select the text and copy it yourself."); } }

function banner(text, kind = "", key = "db") {
  const box = $("#banners"); box.hidden = false;
  let el = box.querySelector(`[data-k="${key}"]`); if (!el) { el = document.createElement("div"); el.dataset.k = key; box.append(el); }
  el.className = "banner " + kind; el.textContent = text;
}
function clearBanner(key) { const el = $("#banners").querySelector(`[data-k="${key}"]`); if (el) el.remove(); if (!$("#banners").children.length) $("#banners").hidden = true; }

/* ---------------- markdown with math and wiki links ---------------- */
marked.setOptions({ gfm: true, breaks: false });
DOMPurify.addHook("afterSanitizeAttributes", node => { if (node.tagName === "A" && /^https?:/i.test(node.getAttribute("href") || "")) { node.setAttribute("target", "_blank"); node.setAttribute("rel", "noopener"); } });
// KaTeX with Docket's macros: \hl{...} and \hlb{...} highlight a term (the part that changed in a step).
// The sentinel colors are swapped for classes so the highlight follows the light/dark theme.
const TEX_MACROS = { "\\hl": "\\textcolor{##c0ffe1}{#1}", "\\hlb": "\\textcolor{##c0ffe2}{#1}", "\\hlg": "\\textcolor{##c0ffe3}{#1}" };
function texHTML(t, display = false) {
  try {
    return katex.renderToString(t, { displayMode: display, output: "mathml", throwOnError: false, macros: { ...TEX_MACROS } })
      .replace(/mathcolor="#c0ffe1"/gi, 'class="hl"').replace(/mathcolor="#c0ffe2"/gi, 'class="hl hlb"').replace(/mathcolor="#c0ffe3"/gi, 'class="hl hlg"');
  } catch { return esc(t); }
}
function md(src) {
  const keep = [];
  // Placeholders use private-use characters: marked turns NUL into U+FFFD, which broke the swap back
  // and left only the index (math showed up as "0", "1"...).
  const hold = html => `\uE000${keep.push(html) - 1}\uE001`;
  let s = String(src ?? "").replace(/<learned>[\s\S]*?(<\/learned>|$)/gi, "").replace(/<rung\s+[^>]*\/?>(\s*<\/rung>)?/gi, ""); // and its ladder progress tags // the tutor's private notes (see send() in tutor.js)
  // Animations (```anim scenes) and step-by-step equations (```steps), brought to life by animate.js.
  s = s.replace(/```anim[^\n]*\n([\s\S]*?)```/gi, (m, code) => hold(Anim.scene(code)));
  s = s.replace(/```steps[^\n]*\n([\s\S]*?)```/gi, (m, code) => hold(Anim.steps(code) || DOMPurify.sanitize(marked.parse(m))));
  s = s.replace(/```docket[^\n]*\n([\s\S]*?)```/gi, (m, code) => hold(typeof Act !== "undefined" ? Act.placeholder(code) : ""));
  s = s.replace(/```docket[^\n]*\n(?![\s\S]*```)[\s\S]*$/i, () => hold(`<div class="drawing">Setting that up…</div>`));
  s = s.replace(/```(anim|steps)[^\n]*\n(?![\s\S]*```)[\s\S]*$/i, (_, k) => hold(`<div class="drawing">${/anim/i.test(k) ? "Building an animation…" : "Writing out the steps…"}</div>`));
  // Diagrams: ```svg fences (and bare <svg> blocks) render as pictures. Unfinished ones while streaming show a note.
  s = s.replace(/```svg[^\n]*\n([\s\S]*?)```/gi, (m, code) => hold(svgFigure(code) || DOMPurify.sanitize(marked.parse(m))));
  s = s.replace(/```svg[^\n]*\n(?![\s\S]*```)[\s\S]*$/i, () => hold('<div class="drawing">Drawing a diagram…</div>'));
  s = s.replace(/```[\s\S]*?```/g, m => hold(DOMPurify.sanitize(marked.parse(m))));
  s = s.replace(/<svg[\s>][\s\S]*?<\/svg>/gi, m => hold(svgFigure(m) || esc(m)));
  // Textbook and slide pages: the file index keeps page images; show them in the chat.
  s = s.replace(/!\[([^\]\n]*)\]\(<?([A-Za-z]:[\\/][^)>\n]+?\.jpe?g)>?\)/gi, (_, cap, p) => hold(pageFigure(p, cap)));
  s = s.replace(/\[page image: ([A-Za-z]:[\\/][^\]\n]+?\.jpe?g)\]/gi, (_, p) => hold(pageFigure(p, "")));
  const tex = texHTML;
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => hold(tex(t, true)));
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => hold(tex(t, true)));
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => hold(tex(t, false)));
  s = s.replace(/(^|[^\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, (_, pre, t) => pre + hold(tex(t, false)));
  s = s.replace(/!?\[\[([^\]|#]+)(#[^\]|]*)?(?:\\?\|([^\]]*))?\]\]/g, (_, target, _h, alias) => {
    const hit = Notes.resolve(target);
    return hold(`<a class="wl${hit ? "" : " missing"}" data-note="${esc(hit ? hit.p : target)}">${esc((alias || target.split("/").pop()).trim())}</a>`);
  });
  let html = DOMPurify.sanitize(marked.parse(s), { ADD_ATTR: ["data-note", "target"] });
  html = html.replace(/\uE000(\d+)\uE001/g, (_, i) => keep[+i] ?? "");
  return html;
}
// A tutor-drawn SVG, cleaned: no scripts, styles, images, links or foreign HTML. Ids get a per-diagram
// suffix so two diagrams' arrowhead markers can't collide.
let svgSeq = 0;
function svgFigure(code) {
  const frag = DOMPurify.sanitize(String(code).trim(), {
    USE_PROFILES: { svg: true, svgFilters: true }, RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ["style", "image", "foreignObject", "a", "script", "animate", "set", "animateTransform", "animateMotion"],
    FORBID_ATTR: ["href", "xlink:href", "style"],
  });
  const svg = frag.querySelector("svg");
  if (!svg || !svg.querySelector("*")) return "";
  const n = ++svgSeq, ids = new Map();
  svg.querySelectorAll("[id]").forEach(el => { const id = `${el.id}-d${n}`; ids.set(el.id, id); el.id = id; });
  if (ids.size) svg.querySelectorAll("*").forEach(el => {
    for (const a of [...el.attributes]) if (a.value.includes("#")) el.setAttribute(a.name, a.value.replace(/url\(\s*#([^)\s]+)\s*\)/g, (m, id) => ids.has(id) ? `url(#${ids.get(id)})` : m));
  });
  svg.removeAttribute("width"); svg.removeAttribute("height");
  if (!svg.getAttribute("viewBox")) svg.setAttribute("viewBox", "0 0 480 320");
  svg.setAttribute("role", "img");
  const label = svg.querySelector("title")?.textContent || "Diagram";
  svg.setAttribute("aria-label", label);
  return `<figure class="diagram">${svg.outerHTML}</figure>`;
}
// A page image from Docket's file index, served by the docket-page: protocol (main.js only serves .jpg
// files inside the index folder).
function pageFigure(p, cap) {
  const m = p.match(/([^\\/]+)\.pages[\\/]p0*(\d+)\.jpe?g$/i);
  const label = cap.trim() || (m ? `${m[1].replace(/\.[a-z0-9]+$/i, "")}, page ${m[2]}` : "Page image");
  return `<figure class="pageimg"><img src="docket-page://p/${encodeURIComponent(p)}" alt="${esc(label)}" loading="lazy"><figcaption>${esc(label)}</figcaption></figure>`;
}
const mdInline = s => md(s).trim().replace(/^<p>([\s\S]*)<\/p>$/, "$1");
document.addEventListener("click", e => { const f = e.target.closest(".md figure.pageimg"); if (f) f.classList.toggle("big"); });
document.addEventListener("error", e => { const img = e.target; if (img?.tagName === "IMG" && img.closest("figure.pageimg")) img.closest("figure").querySelector("figcaption").textContent += " (image not found; reindex files in Settings)"; }, true);
document.addEventListener("click", e => { const a = e.target.closest("a.wl"); if (a && !a.classList.contains("missing")) { e.preventDefault(); openNote(a.dataset.note); } });

/* ---------------- the vault, read live from disk ---------------- */
const WORD = /[a-z0-9]+/g;
const STOP = new Set("the a an and or of to in on for is are was be it this that with as at by from what how why do i my me about".split(" "));
const Notes = {
  list: [], byPath: new Map(), byTitle: new Map(), rules: "", vault: "",
  async load() {
    const [d, rules] = await Promise.all([docket.notes(), docket.rules()]);
    this.rules = rules || ""; this.vault = d.vault || "";
    this.list = d.notes; this.byPath = new Map(); this.byTitle = new Map();
    for (const n of this.list) {
      n.low = n.x.toLowerCase(); n.tl = n.t.toLowerCase(); n.pl = n.p.toLowerCase();
      n.words = new Map(); for (const w of n.low.match(WORD) || []) if (!STOP.has(w)) n.words.set(w, (n.words.get(w) || 0) + 1);
      this.byPath.set(n.pl, n); if (!this.byTitle.has(n.tl)) this.byTitle.set(n.tl, n);
    }
  },
  resolve(name) {
    let s = String(name || "").trim().replace(/\\/g, "/").replace(/^\[\[|\]\]$/g, "").split("|")[0].split("#")[0].trim().replace(/^\/+/, "");
    if (!s) return null;
    const l = s.toLowerCase();
    return this.byPath.get(l) || this.byPath.get(l + ".md") || this.byTitle.get(l.replace(/\.md$/, "").split("/").pop())
      || this.list.find(n => n.pl.endsWith("/" + l) || n.pl.endsWith("/" + l + ".md")) || null;
  },
  search(query, folder = "", limit = 8) {
    const q = String(query || "").toLowerCase();
    let terms = (q.match(WORD) || []).filter(w => !STOP.has(w)); if (!terms.length) terms = q.match(WORD) || [];
    if (!terms.length) return [];
    const f = String(folder || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").toLowerCase();
    const N = this.list.length;
    const df = Object.fromEntries(terms.map(t => [t, this.list.filter(n => n.words.has(t) || n.tl.includes(t)).length]));
    const out = [];
    for (const n of this.list) {
      if (f && !n.pl.startsWith(f)) continue;
      let sc = 0;
      for (const t of terms) {
        const idf = Math.log(1 + N / (1 + df[t]));
        if (n.tl.includes(t)) sc += 6 * idf; else if (n.pl.includes(t)) sc += 2 * idf;
        const c = n.words.get(t); if (c) sc += idf * (1 + Math.log(c));
      }
      if (terms.length > 1 && n.low.includes(q.trim())) sc *= 1.6;
      if (sc > 0) out.push([sc, n]);
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, n]) => ({ path: n.p, title: n.t, snippet: this.snippet(n, terms) }));
  },
  body(n) { return n.x.startsWith("---") ? n.x.slice((n.x.indexOf("\n---", 3) + 4) || 0) : n.x; },
  snippet(n, terms) {
    const lines = this.body(n).split("\n").map(l => l.trim()).filter(Boolean);
    const best = lines.filter(l => terms.some(t => l.toLowerCase().includes(t))).slice(0, 3);
    return (best.length ? best : lines.slice(0, 2)).map(l => l.slice(0, 220)).join(" … ");
  },
  folder(folder = "") {
    const f = String(folder || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    const pre = f ? f.toLowerCase() + "/" : ""; const sub = new Set(), notes = [];
    for (const n of this.list) { if (!n.pl.startsWith(pre)) continue; const rest = n.p.slice(pre.length); if (rest.includes("/")) sub.add(rest.split("/")[0]); else notes.push(n.p); }
    return { folder: f || "(vault root)", subfolders: [...sub].sort(), notes: notes.sort() };
  },
  courses() { return this.folder("02 Areas/School").subfolders; },
  context(topic, max = 60000) {
    const course = this.courses().find(c => c.toLowerCase() === topic.trim().toLowerCase());
    let notes;
    if (course) { const all = this.list.filter(n => n.p.startsWith(`02 Areas/School/${course}/`)); notes = all.filter(n => n.p.includes("/Notes/")); if (!notes.length) notes = all; }
    else notes = this.search(topic, "", 8).map(h => this.resolve(h.path));
    const parts = [], used = []; let total = 0;
    for (const n of notes) { let b = n.x; if (total + b.length > max) b = b.slice(0, Math.max(0, max - total)); if (!b) break; parts.push(`<note path="${n.p}">\n${b}\n</note>`); used.push(n.t); total += b.length; }
    return { text: parts.join("\n\n"), used };
  }
};

/* ---------------- text copies of vault files (PDFs, slides, Word) ---------------- */
const SEP = "\\";
const Files = { dir: "", pagesDir: "", state: "idle", done: 0, total: 0, current: "", count: 0, scanned: 0, failed: 0 };

/* ---------------- save file on this PC ---------------- */
const Store = {
  docs: new Map(), listeners: [],
  on(fn) { this.listeners.push(fn); },
  emit() { for (const fn of this.listeners) try { fn(); } catch (e) { console.error(e); } },
  async init() { const all = await docket.store.all(); this.docs = new Map(Object.entries(all || {})); this.emit(); },
  get(id) { return this.docs.get(id); },
  all(kind) { return [...this.docs.entries()].filter(([, d]) => d && d.kind === kind).map(([id, d]) => ({ id, ...d })); },
  put(id, data) { const body = JSON.parse(JSON.stringify(data)); this.docs.set(id, body); this.emit(); return docket.store.put(id, body); },
  del(id) { this.docs.delete(id); this.emit(); return docket.store.del(id); }
};
// The other Docket window changed something: reload (batched).
{ let t = 0; docket.onStoreChanged?.(() => { clearTimeout(t); t = setTimeout(() => Store.init(), 250); }); }

/* ---------------- Claude (through Claude Code on this PC) ---------------- */
function extractJSON(text) {
  const s = String(text || "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  try { return JSON.parse(s); } catch {}
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch {} }
  throw { code: "invalid_json" };
}
const AI = {
  ok: false,
  async init() {
    const c = await docket.config();
    this.ok = !!c.claude;
    if (!this.ok) banner(PHONE ? "To use Brain Tutor on your phone, add your Anthropic API key in Settings. The agenda works without it." : "Brain Tutor needs Claude Code on this PC, and it wasn't found. Install it and sign in, then restart Docket. The agenda works without it.", "bad", "ai");
    else clearBanner("ai");
    document.querySelectorAll("[data-ai]").forEach(b => b.disabled = !this.ok);
  },
  errText(e) {
    return ({
      no_claude: PHONE ? "Add your Anthropic API key in Settings to use the tutor on your phone." : "Claude Code isn't installed on this PC, so the tutor can't run.",
      no_key: "Add your Anthropic API key in Settings to use the tutor on your phone.",
      bad_key: "Anthropic didn't accept your API key. Check it in Settings.",
      no_credit: "Your Anthropic account is out of credit. Add credit at console.anthropic.com (Billing), then try again.",
      overloaded: "Anthropic is busy right now. Try again in a minute.",
      refused: "The tutor couldn't answer that one. Try asking another way.",
      offline: "You're offline, or the cloud copy can't be reached. Try again when you have signal.",
      not_paired: "This phone isn't paired anymore. Pair it again from Docket on your PC (Settings, Phone).",
      not_signed_in: "Claude Code isn't signed in. Open a terminal, run claude, and sign in.",
      rate_limited: PHONE ? "Anthropic says you're sending too many requests. Wait a minute, then try again." : "You've hit your Claude usage limit. Wait a bit, then try again.",
      prompt_too_large: "That was too much text at once. Try a narrower topic.",
      invalid_json: "The answer came back in the wrong format. Try again.",
      cancelled: "Stopped."
    })[e?.code] || "Something went wrong reaching Claude. Try again." + (e?.detail ? ` (${String(e.detail).slice(0, 140)})` : "");
  },
  async call(opts, signal, onText, onTool) {
    const id = "r" + uid8();
    const stop = () => docket.aiCancel(id);
    if (signal) { if (signal.aborted) throw { code: "cancelled" }; signal.addEventListener("abort", stop, { once: true }); }
    try {
      const r = await docket.ai(id, opts, onText ? t => onText({ text: t }) : null, onTool || null);
      if (r?.error) throw r.error;
      return r;
    } finally { signal?.removeEventListener("abort", stop); }
  },
  async json(prompt, opts = {}) {
    const r = await this.call({ system: "You are a careful assistant inside a study app. Reply with only one JSON object: no prose before or after it, no code fences.", prompt, quick: opts.modelTier === "quick", tools: false }, opts.signal);
    return extractJSON(r.text);
  },
  // messages: [{role, content}] where the first is the tutor rules. The rest becomes the prompt.
  async run(messages, opts = {}) {
    const [sys, ...rest] = messages;
    const last = rest.pop();
    const prompt = rest.length
      ? `<conversation_so_far>\n${rest.map(m => `<${m.role === "user" ? "micah" : "tutor"}>\n${m.content}\n</${m.role === "user" ? "micah" : "tutor"}>`).join("\n")}\n</conversation_so_far>\n\nMicah's new message:\n${last.content}`
      : last.content;
    return this.call({ system: sys.content, prompt, tools: true }, opts.signal, opts.onText, opts.onTool);
  }
};

/* ---------------- learner profile and evidence ---------------- */
const STARTER_PROFILE = `# How Micah learns

## Learning style
- (Not enough evidence yet. Brain Tutor will fill this in as you study.)

## What works
- Short, focused study blocks (25 minutes), per his vault.

## What doesn't work

## Strengths

## Weak spots and misconceptions

## Interests to use in examples
- Lacrosse (he plays long pole defense), 3D printing, building things.

## Preferences
`;
const stamp = () => { const d = new Date(); return `${isoOf(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const Learner = {
  get doc() { return Store.get("profile") || { kind: "profile", text: STARTER_PROFILE, evidence: [], mastery: {}, history: [], changes: [] }; },
  save(patch) { return Store.put("profile", { ...this.doc, ...patch, kind: "profile" }); },
  profile() { return this.doc.text || STARTER_PROFILE; },
  record(kind, data) { const ev = [...(this.doc.evidence || []), { when: stamp(), kind, ...data }].slice(-120); return this.save({ evidence: ev }); },
  recordMastery(source, correct) {
    if (!source) return;
    const m = { ...(this.doc.mastery || {}) }; const e = { right: 0, wrong: 0, recent: [], ...(m[source] || {}) };
    e[correct ? "right" : "wrong"]++; e.recent = [...e.recent, correct ? 1 : 0].slice(-10); e.last = todayISO(); m[source] = e;
    return this.save({ mastery: m });
  },
  weakSpots(limit = 6) {
    return Object.entries(this.doc.mastery || {}).filter(([, e]) => e.recent.length >= 2).map(([s, e]) => [e.recent.reduce((a, b) => a + b, 0) / e.recent.length, s])
      .filter(([a]) => a < 0.8).sort((a, b) => a[0] - b[0]).slice(0, limit).map(([, s]) => s);
  },
  // Direct reactions (rating chips, "that's confusing", "shorter please", things the tutor noticed).
  // They reach the tutor on the very next message, before the next profile rewrite folds them in.
  signal(kind, text, data = {}) {
    const d = this.doc, cutoff = addDays(todayISO(), -14);
    const signals = [...(d.signals || []).filter(s => s.when.slice(0, 10) >= cutoff), { when: stamp(), kind, text: String(text).slice(0, 400) }].slice(-12);
    const ev = [...(d.evidence || []), { when: stamp(), kind, ...data }].slice(-120);
    return this.save({ signals, evidence: ev });
  },
  systemBlock() {
    const weak = this.weakSpots(), sig = this.doc.signals || [];
    return `<learner_profile>\nWhat you've learned so far about how Micah learns. Adapt every answer to it: match his learning style (format, length, pace, pictures vs. words, kinds of examples), lean on what works, avoid what doesn't, and revisit weak spots when relevant.\n\n${this.profile()}\n${weak.length ? `\nNotes where his recent quiz and flashcard accuracy is lowest: ${weak.join(", ")}\n` : ""}${typeof Mistakes !== "undefined" ? Mistakes.summary() : ""}${typeof Ladders !== "undefined" ? Ladders.summary() : ""}${sig.length ? `\n<recent_reactions>\nHow Micah reacted to recent tutoring, oldest first. These are newer than the profile above; where they disagree, follow these. Change your approach right away (e.g. if he found a reply confusing or too long, go simpler, shorter, more visual).\n${sig.map(s => `- ${s.when.replace("T", " ")} ${s.kind}: ${s.text}`).join("\n")}\n</recent_reactions>\n` : ""}</learner_profile>`;
  },
  /* Cortex copy: "Cortex/Brain Tutor/How Micah learns.md" in the vault (see learn:write in main.js). */
  async pushToCortex(reason, changes = []) {
    try {
      const r = await docket.learnWrite({ profile: this.profile(), when: stamp(), reason, changes });
      if (r?.mtime) await this.save({ cortexMtime: r.mtime });
    } catch (e) { console.warn("couldn't save the profile to Cortex", e); }
  },
  // Edits Micah makes to the note in Cortex win: adopt them, keeping the old text in history.
  async pullFromCortex() {
    try {
      const r = await docket.learnRead();
      if (!r) { if (Store.get("profile")) await this.pushToCortex(); return; }
      const d = this.doc;
      if (r.mtime <= (d.cortexMtime || 0) + 500) return;
      if (r.text.trim() && r.text.trim() !== this.profile().trim()) {
        await this.save({ text: r.text.trim() + "\n", cortexMtime: r.mtime, history: [{ when: stamp(), text: this.profile() }, ...(d.history || [])].slice(0, 12), changes: [{ when: stamp(), reason: "Edited in Cortex", changes: [] }, ...(d.changes || [])].slice(0, 30) });
      } else await this.save({ cortexMtime: r.mtime });
    } catch (e) { console.warn("couldn't read the profile from Cortex", e); }
  },
  busy: false,
  async reflect(reason) {
    const d = this.doc; const ev = d.evidence || [];
    if (!ev.length || this.busy || !AI.ok) return null;
    this.busy = true; renderProfile();
    try {
      const mastery = Object.entries(d.mastery || {}).sort().map(([s, e]) => `- ${s}: ${e.right} right, ${e.wrong} wrong, recent ${e.recent.reduce((a, b) => a + b, 0)}/${e.recent.length}`).join("\n") || "(none yet)";
      const prompt = `You maintain a learner profile for Micah, a high school student, so that his AI tutor teaches him better over time.

Below is his current profile and new evidence from recent study sessions. Rewrite the profile to reflect what the evidence shows.

Rules:
- Keep the same section headings. Use short bullet points with specifics: name the course and topic, e.g. "AP Physics 1: mixes up velocity and acceleration signs on motion graphs".
- Only record what the evidence supports. When one session suggests something, mark it "(tentative)". Remove "(tentative)" once it has shown up again; delete points the evidence contradicts.
- Weak spots: move a topic out once recent results show he has mastered it (and note it under Strengths).
- What works / doesn't: note which explanation styles, examples and formats got thumbs up, led to correct answers, or led to confusion.
- Learning style: describe how he learns best in practical terms the tutor can act on (e.g. "wants a diagram before the math", "likes one worked example, then tries one himself", "prefers short answers with steps").
- Weigh evidence by kind: "feedback" (his rating of a reply) and "correction" (his own words pushing back or asking for a different approach) are direct and count most; "tutor_noticed" is the tutor's own observation during a chat; "quiz" and "flashcard" show what he actually knows.
- Never record health, medication, diagnosis or other medical details, even if they appear in the evidence.
- Keep the profile under 500 words. It's read before every tutoring session, so cut anything that won't change how to teach him.
- In "changes", list each meaningful change in plain words, addressed to Micah (e.g. "Noticed you remember formulas better with a lacrosse example"). Use an empty list if nothing changed.

Reply with only a JSON object: {"profile": "<the full new profile in Markdown>", "changes": ["...", "..."]}

<current_profile>
${this.profile()}
</current_profile>

<mastery_by_note>
${mastery}
</mastery_by_note>

<new_evidence>
${ev.map(e => JSON.stringify(e)).join("\n").slice(-60000)}
</new_evidence>`;
      const r = await AI.json(prompt);
      if (typeof r?.profile !== "string" || !r.profile.trim()) throw { code: "invalid_json" };
      const cur = this.doc;
      const history = [{ when: stamp(), text: cur.text || STARTER_PROFILE }, ...(cur.history || [])].slice(0, 12);
      const changes = [{ when: stamp(), reason, changes: Array.isArray(r.changes) ? r.changes.map(String) : [] }, ...(cur.changes || [])].slice(0, 30);
      await this.save({ text: r.profile.trim() + "\n", evidence: (cur.evidence || []).slice(ev.length), history, changes });
      await this.pushToCortex(reason, changes[0].changes);
      return changes[0].changes;
    } catch (e) { toast(AI.errText(e)); return null; }
    finally { this.busy = false; renderProfile(); }
  },
  // Rewrite the profile after 8 new pieces of evidence, or after 3 when he just pushed back on something.
  maybeReflect(reason, urgent = false) {
    const n = (this.doc.evidence || []).length;
    if (n >= 8 || (urgent && n >= 3)) this.reflect(reason).then(c => c && c.length && toast("Updated how I teach you: " + c[0]));
  }
};
