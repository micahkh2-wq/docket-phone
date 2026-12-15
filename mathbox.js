"use strict";
/* A message box where words stay words and math formats itself as you type, like Desmos. No math mode:
   "x^2", "1/2", "sqrt", "f(x)=" and so on turn into a small MathLive field inside the sentence, and the next
   space (or the right arrow) carries on in plain text. MathBox.attach(el) gives a contenteditable element a
   textarea-like `value`, where math is written as $LaTeX$. */
const MathBox = (() => {
  if (window.MathfieldElement) {
    MathfieldElement.fontsDirectory = new URL("vendor/mathlive/fonts/", location.href).href;
    MathfieldElement.soundsDirectory = null;
  }

  /* ---------- shortcuts ---------- */
  // Desmos's "Common Symbols" list (desmos.com/graphingshortcuts). ^ _ / * ( ) | are handled by MathLive's keys.
  const DESMOS = {
    "<=": "\\le", ">=": "\\ge", "->": "\\to", "'": "^{\\prime}",
    frac: "\\frac{#?}{#?}", sqrt: "\\sqrt{#?}", cbrt: "\\sqrt[3]{#?}", nthroot: "\\sqrt[#?]{#?}",
    sum: "\\sum_{n=#?}^{#?}", int: "\\int_{#?}^{#?}", prod: "\\prod_{n=#?}^{#?}",
    pi: "\\pi", theta: "\\theta",
  };
  const GREEK = ["alpha", "beta", "gamma", "delta", "epsilon", "lambda", "mu", "rho", "sigma", "tau", "phi", "omega", "Delta", "Sigma", "Omega", "Phi"];
  const FUNCS = ["sin", "cos", "tan", "sec", "csc", "cot", "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "ln", "log", "exp", "min", "max"];
  const EXTRA = { lim: "\\lim_{#?}", infinity: "\\infty", infty: "\\infty", "!=": "\\ne", "+-": "\\pm", "~~": "\\approx" };
  const SHORTCUTS = { ...DESMOS, ...EXTRA };
  for (const g of GREEK) SHORTCUTS[g] = "\\" + g;
  for (const f of FUNCS) SHORTCUTS[f] = "\\" + f;

  /* ---------- LaTeX in and out ---------- */
  // MathLive writes \frac12 and x^2; spell them \frac{1}{2} and x^{2} so the tutor reads them cleanly.
  function braceArgs(tex) {
    let out = "", i = 0;
    const arg = () => { // one argument: {...} as is, or a single character / command
      while (tex[i] === " ") i++;
      if (tex[i] === "{") { let d = 0, j = i; do { if (tex[j] === "{") d++; else if (tex[j] === "}") d--; j++; } while (d && j < tex.length); const a = tex.slice(i, j); i = j; return braceInner(a); }
      const m = tex.slice(i).match(/^\\[a-zA-Z]+|^./); if (!m) return "{}"; i += m[0].length; return `{${m[0]}}`;
    };
    const braceInner = a => "{" + braceArgs(a.slice(1, -1)) + "}";
    while (i < tex.length) {
      const m = tex.slice(i).match(/^\\(d?frac|tfrac|binom)(?![a-zA-Z])/);
      if (m) { i += m[0].length; out += m[0] + arg() + arg(); continue; }
      const r = tex.slice(i).match(/^\\sqrt(?![a-zA-Z])(\[[^\]]*\])?/);
      if (r) { i += r[0].length; out += r[0] + arg(); continue; }
      if (tex[i] === "^" || tex[i] === "_") { out += tex[i++]; out += arg(); continue; }
      out += tex[i++];
    }
    return out;
  }
  // Empty boxes (bounds he skipped) disappear; MathLive-only commands become standard ones.
  function cleanTex(tex) {
    let t = braceArgs(String(tex || "").replace(/\\placeholder(\[[^\]]*\])?\{[^{}]*\}/g, "").replace(/\\m(left|right)(?![a-zA-Z])/g, "\\$1")
      .replace(/\\differentialD(?![a-zA-Z])/g, "d").replace(/\\exponentialE(?![a-zA-Z])/g, "e"));
    t = t.replace(/(\\(?:sum|prod)(?:\\limits)?)_\{n=\}/g, "$1");
    // "\int_{}^{}x" → "\int x": keep a space where the command would run into a letter.
    for (let p; p !== t;) { p = t; t = t.replace(/(\\[a-zA-Z]+)(?:[\^_]\{\s*\})+(?=[a-zA-Z])/g, "$1 ").replace(/[\^_]\{\s*\}/g, ""); }
    return t.replace(/\$/g, "\\$").trim();
  }
  // $...$ that is really math: no space just inside the dollars, so "$5 and $10" stays money.
  const INLINE = /(\$\$[\s\S]+?\$\$|\$(?!\s)(?:\\.|[^$\n\\])*?[^$\s\\]\$(?!\d))/;

  /* ---------- does this bit of text look like math? ---------- */
  const PRODUCTS = /^(d[a-z]|ma|mg|mgh|mv|kx|xy|ab|PE|KE|PV|nRT|vt|at)$/;
  const VAR = new RegExp(`^-?(\\d+(\\.\\d+)?|\\.\\d+)?(([A-Za-z]|pi|${GREEK.join("|")})'*)?$`);
  const CALL = new RegExp(`^\\d*([A-Za-z]'*|${FUNCS.join("|")})?\\([^()\\s]*\\)$`);
  function mathish(b) {
    b = b.replace(/^\(+(?=[^)]*$)/, ""); // an open "(" before it belongs to the math too
    return !!b && b !== "-" && (VAR.test(b) || PRODUCTS.test(b) || CALL.test(b));
  }
  const hasVar = b => /[A-Za-z]/.test(b);
  // Typing Java for Computer Science: leave = + < and "int" alone.
  const CODEY = /\b(java|public|void|boolean|String)\b|[;{}]|\[\]|==|\+\+/;
  const FN = FUNCS.join("|");

  // Text up to the caret → { start, src } for the part that should become math now, or null.
  function detect(t) {
    if ((t.match(/`/g) || []).length % 2) return null; // inside `code`
    const code = CODEY.test(t);
    const cut = s => ({ start: t.length - s.length, src: s });
    let m;
    if ((m = t.match(/[A-Za-z0-9.()[\]|']*\^$/))) return cut(m[0]);
    if ((m = t.match(/(?:^|[^A-Za-z])(\d*(?:sqrt|cbrt|nthroot|theta))$/))) return cut(m[1]);
    if ((m = t.match(/(?:^|[^A-Za-z0-9\\])(\d*pi)[\s+*/=),.?]$/)) && !code) return cut(t.slice(t.length - m[1].length - 1));
    if ((m = t.match(/(?:^|[^A-Za-z])(frac|prod|int|lim)[\s_(]$/)) && !(code && m[1] === "int")) return cut(t.slice(t.length - m[1].length - 1));
    if ((m = t.match(/(?:^|[^A-Za-z])(sum[_(]|sum n=)$/))) return cut(m[1]);
    if ((m = t.match(new RegExp(`(?:^|[^A-Za-z])(\\d*(?:${FN})(?:\\(| [0-9xyztu]))$`))) && !code) return cut(m[1]);
    if (code) return null;
    if ((m = t.match(/(?:^|[^A-Za-z0-9_])((?:[A-Za-z]|log)_)$/))) return cut(m[1]);
    if ((m = t.match(/(?:^|[^A-Za-z0-9])([A-Za-z]'*\([A-Za-z0-9]\))$/))) return cut(m[1]); // f(x)
    if ((m = t.match(/(?:^|\s)(\|[^|\s]+\|)$/))) return cut(m[1]);
    if ((m = t.match(/(?:^|\s)([^\s/]+)\/$/)) && mathish(m[1]) && !/^[wNIA]$/.test(m[1])) return cut(m[1] + "/");
    if ((m = t.match(/(?:^|\s)(([^\s=<>]+) ?(?:=|<=|>=|->))$/)) && mathish(m[2])) return cut(m[1]);
    if ((m = t.match(/(?:^|\s)(([^\s+*<>=-]+)(?:[+*<>]| [+*<>] )[A-Za-z0-9(.])$/)) && mathish(m[2]) && m[2] !== "I") return cut(m[1]);
    if ((m = t.match(/(?:^|\s)(([^\s+*<>=-]+)(?:-| - )\d)$/)) && mathish(m[2]) && (hasVar(m[2]) || / - /.test(m[1]))) return cut(m[1]);
    return null;
  }

  /* ---------- one math field inside the text ---------- */
  const ZW = "​";
  const plain = s => s.replace(/​/g, "").replace(/ /g, " ");
  const core = mf => mf._mathfield; // MathLive is pinned in vendor/, so reading its caret position is safe
  // Inside an editable box MathLive's own focus() doesn't move the keyboard, so focus its key catcher.
  function focusField(mf) { mf.shadowRoot.querySelector("[part=keyboard-sink]").focus({ preventScroll: true }); }
  const atEnd = mf => mf.position >= mf.lastOffset;

  function caret(node, offset) { const s = getSelection(); s.collapse(node, offset); }

  function makeChip(box, raw) {
    const chip = document.createElement("span"); chip.className = "mchip"; chip.contentEditable = "false";
    const mf = document.createElement("math-field"); mf.setAttribute("aria-label", "Math");
    chip.append(mf); chip.mf = mf; chip.raw = raw || ""; chip.src = raw || ""; chip.clean = true;
    return chip;
  }
  function setup(box, chip, opts) { // after it's in the page
    const mf = chip.mf;
    mf.mathVirtualKeyboardPolicy = window.DOCKET_PHONE ? "auto" : "manual";
    mf.inlineShortcuts = SHORTCUTS; mf.smartFence = true; mf.smartMode = false; mf.menuItems = [];
    mf.addEventListener("keydown", e => onKey(box, chip, e, opts), true);
    mf.addEventListener("move-out", e => {
      e.preventDefault();
      if (e.detail.direction === "backward" || e.detail.direction === "upward") leave(box, chip, "before"); else leave(box, chip, "after");
    });
    mf.addEventListener("input", e => { e.stopPropagation(); changed(box); });
    mf.addEventListener("change", e => e.stopPropagation());
    mf.addEventListener("focusout", () => setTimeout(() => { if (chip.isConnected && !mf.hasFocus() && !cleanTex(mf.value)) { chip.remove(); changed(box); } }, 0));
  }
  const changed = box => { box.classList.toggle("empty", !box.firstChild || (!box.querySelector(".mchip") && !plain(box.textContent))); box.dispatchEvent(new Event("input", { bubbles: true })); };

  // Type characters into a field as if from the keyboard, so / ^ and the shortcuts all work.
  function type(chip, text) {
    const mf = chip.mf;
    for (const c of text) {
      if (c === " ") continue;
      if ((c === "_" || c === "(") && emptyGroup(mf) && /\\(int|sum|prod|lim|frac|sqrt)/.test(mf.value)) continue; // "int_": already in the lower box
      // Same path as a real key press, one at a time, so multi-letter shortcuts are still recognized.
      if (core(mf).onKeystroke(new KeyboardEvent("keypress", { key: c }))) core(mf).onInput(c);
    }
  }
  function emptyGroup(mf) { // the caret sits in (or has selected) an empty box
    const sel = mf.selection.ranges[0];
    if (sel[0] !== sel[1]) return /^\s*\\placeholder/.test(mf.getValue(sel[0], sel[1], "latex"));
    const a = core(mf).model.at(mf.position);
    return !!a.parent && a.parent.type !== "root" && a.type === "first" && a.isLastSibling;
  }
  function inside(mf, type) { for (let a = core(mf).model.at(mf.position).parent; a; a = a.parent) if (a.type === type) return true; return false; }

  function leave(box, chip, where, text = "") {
    const mf = chip.mf, sib = where === "before" ? "previousSibling" : "nextSibling";
    if (!cleanTex(mf.value)) { // nothing in it: just go back to text
      const t = document.createTextNode(text || ZW); chip.replaceWith(t); box.focus(); caret(t, t.length); changed(box); return;
    }
    let t = chip[sib];
    if (!t || t.nodeType !== 3) { t = document.createTextNode(""); where === "before" ? chip.before(t) : chip.after(t); }
    box.focus();
    if (where === "before") { if (!t.length) t.data = ZW; caret(t, t.length); }
    else {
      if (text && !(text === " " && /^​?\s/.test(t.data))) t.data = text + t.data.replace(/^​/, "");
      if (!t.length) t.data = ZW;
      caret(t, text ? text.length : t.data.startsWith(ZW) ? 1 : 0);
    }
    changed(box);
  }
  // Back to what he typed, for things that only looked like math (a date, "n/a").
  function revert(box, chip, text) {
    const t = document.createTextNode(text); chip.replaceWith(t); box.focus(); caret(t, t.length); box.hold = true; changed(box);
  }

  const boxesAhead = mf => !atEnd(mf) && /\\placeholder/.test(mf.getValue(mf.position, mf.lastOffset, "latex"));
  function space(box, chip) {
    const mf = chip.mf;
    if (emptyGroup(mf)) {
      if (/\\int/.test(mf.value) && inside(mf, "extensible-symbol")) { mf.position = mf.lastOffset; return; } // "int " = no bounds
      mf.executeCommand("moveToNextPlaceholder"); return;
    }
    if (boxesAhead(mf)) { const p = mf.position; mf.executeCommand("moveToNextPlaceholder"); if (mf.position !== p) return; }
    if (inside(mf, "leftright")) return;
    const prev = core(mf).model.at(mf.position);
    if (/^(mbin|mrel|mopen|mop|operator|extensible-symbol)$/.test(prev.type)) return; // "3 +": more is coming
    for (let k = 0; k < 8 && !atEnd(mf); k++) { const p = mf.position; mf.executeCommand("moveAfterParent"); if (mf.position === p) break; }
    if (!atEnd(mf)) return;
    const tex = cleanTex(mf.value);
    // A word, not math ("x = the", "... = 1/3 and"): hand it back to the sentence.
    const w = (chip.raw.match(/(?:^|[^A-Za-z])([A-Za-z]{3,})$/) || [])[1];
    if (w && /[aeiouy]/i.test(w) && !isMathWord(w) && tex.endsWith(w)) {
      if (tex === w) return revert(box, chip, w + " ");
      mf.value = tex.slice(0, -w.length); chip.raw = chip.raw.slice(0, -w.length).trimEnd(); chip.clean = false;
      return leave(box, chip, "after", " " + w + " ");
    }
    const integral = tex.split("\\int").slice(1).pop();
    if (integral !== undefined && !/d(?:[a-zA-Z]|\\theta)/.test(integral.replace(/\\(?!theta)[a-zA-Z]+/g, " "))) return; // an integral runs until its dx
    if (/\\(sum|prod|lim)(_\{[^{}]*\})?(\^\{[^{}]*\})?$/.test(tex)) return; // still needs its body
    const punct = chip.raw.match(/[,.;:]$/);
    if (punct && /[,.;:]$/.test(tex)) { mf.executeCommand("deleteBackward"); chip.raw = chip.raw.slice(0, -1); return leave(box, chip, "after", punct[0] + " "); }
    leave(box, chip, "after", " ");
  }
  const isMathWord = w => {
    const names = [...Object.keys(SHORTCUTS)].filter(k => /^[A-Za-z]+$/.test(k)).sort((a, b) => b.length - a.length);
    return PRODUCTS.test(w) || w.length < 3 || names.some(n => w.includes(n) && w.length - n.length <= 1) || /^(abc|xyz|area)$/i.test(w);
  };

  function onKey(box, chip, e, opts) {
    const mf = chip.mf, mod = e.ctrlKey || e.metaKey;
    const stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.isComposing) return;
    if (e.key === "Enter") { stop(); if (e.shiftKey) leave(box, chip, "after", "\n"); else opts.onEnter?.(); return; }
    if (e.key === "Escape") { stop(); revert(box, chip, chip.clean ? chip.raw : mf.getValue("ascii-math")); return; }
    if (mod && globalKey(box, e, stop)) return;
    if (mod && e.key.toLowerCase() === "z" && !e.shiftKey && chip.clean && chip.raw.length <= chip.src.length) { stop(); revert(box, chip, chip.src); return; }
    if (mod && (e.key === "Home" || e.key === "End")) { stop(); mf.position = e.key === "Home" ? 0 : mf.lastOffset; return; }
    if (mod && e.key.toLowerCase() === "a") { // all of this math, then all of the message
      const r = mf.selection.ranges[0]; if (Math.min(...r) === 0 && Math.max(...r) === mf.lastOffset) { stop(); box.focus(); getSelection().selectAllChildren(box); } return;
    }
    if (mod || e.altKey) { if (e.key.length > 1 || /[zyxv]/i.test(e.key)) chip.clean = false; return; }
    if (e.key === " ") { stop(); if (chip.raw && !/\s$/.test(chip.raw)) { chip.raw += " "; const r = chip.raw; chip.raw = r.trimEnd(); space(box, chip); if (chip.isConnected && mf.hasFocus()) chip.raw = r; } else space(box, chip); return; }
    if (e.key === "Tab") { // out of this block, like Desmos; out of the math at the end
      const p = mf.position;
      if (!e.shiftKey && !atEnd(mf)) { stop(); chip.clean = false; const ph = boxesAhead(mf); mf.executeCommand(ph ? "moveToNextPlaceholder" : "moveAfterParent"); if (mf.position === p) mf.position = mf.lastOffset; return; }
      if (!e.shiftKey) { stop(); leave(box, chip, "after"); return; }
      chip.clean = false; return;
    }
    if (e.key === "Backspace") {
      if (!cleanTex(mf.value) && mf.position === mf.lastOffset) { stop(); leave(box, chip, "after"); return; }
      if (mf.position === 0 && mf.selectionIsCollapsed) { stop(); leave(box, chip, "before"); return; }
      chip.raw = chip.raw.slice(0, -1); if (/[A-Za-z]{2}$|[/^_]$/.test(chip.raw)) chip.clean = false; return;
    }
    if (e.key === "?" || e.key === "!" && !/[\dn)]$/.test(chip.raw)) { stop(); leave(box, chip, "after", e.key); return; } // end of the sentence
    if (/^(Arrow|Home|End|Delete|Page)/.test(e.key)) { chip.clean = false; return; }
    if (e.key.length === 1) {
      if ((e.key === "_" || e.key === "^") && emptyGroup(mf) && /\\(int|sum|prod|lim)/.test(mf.value) && inside(mf, "extensible-symbol")) { stop(); if (e.key === "^") mf.executeCommand("moveToNextPlaceholder"); return; }
      chip.raw += e.key;
    }
  }

  /* ---------- the text around it ---------- */
  function convert(box, node, hit, caretAt, opts) {
    const chip = makeChip(box, hit.src);
    const after = node.splitText(hit.start); after.data = after.data.slice(caretAt - hit.start);
    after.before(chip); if (!after.length) after.remove();
    setup(box, chip, opts);
    focusField(chip.mf);
    // "int " and "sin x": the space itself means something (no bounds), the rest is typed in.
    const m = hit.src.match(/^(int|prod|lim|frac)\s$/);
    type(chip, m ? m[1] : hit.src.replace(/^(sum) n=$/, "$1"));
    if (m && m[1] === "int") chip.mf.position = chip.mf.lastOffset;
    else if (/^\d*pi\s$/.test(hit.src)) leave(box, chip, "after", " ");
    else if (/^\d*pi[,.?]$/.test(hit.src)) { chip.mf.value = cleanTex(chip.mf.value).replace(/[,.?]$/, ""); leave(box, chip, "after", hit.src.slice(-1)); }
    changed(box);
  }
  function onInput(box, opts) {
    if (!window.MathfieldElement) return;
    const s = getSelection(); if (!s.isCollapsed || !box.contains(s.anchorNode) || s.anchorNode.nodeType !== 3) return;
    const node = s.anchorNode, at = s.anchorOffset, t = node.data.slice(0, at);
    if (node.parentElement.closest(".mchip")) return;
    if (box.hold) { if (/\s$/.test(t)) box.hold = false; else return; }
    // An operator right after math carries on in that math: "x^2 + 3".
    const prev = node.previousSibling, m = t.match(/^​?\s?([+\-=*/^_<>])$/);
    if (m && prev?.classList?.contains("mchip")) {
      node.data = node.data.slice(at); if (!node.length) node.remove();
      const mf = prev.mf; focusField(mf); mf.position = mf.lastOffset; prev.raw += (/\s/.test(t) ? " " : "") + m[1]; type(prev, m[1]); changed(box); return;
    }
    const hit = detect(t.replace(/ /g, " "));
    if (hit) convert(box, node, hit, at, opts);
  }
  // Arrow keys and Backspace step into math next to the caret.
  function neighbor(box, dir) {
    const s = getSelection(); if (!s.isCollapsed) return null;
    let n = s.anchorNode, o = s.anchorOffset;
    if (n === box) return dir < 0 ? box.childNodes[o - 1] : box.childNodes[o];
    if (n.nodeType !== 3) return null;
    const rest = dir < 0 ? n.data.slice(0, o) : n.data.slice(o);
    return plain(rest) ? null : dir < 0 ? n.previousSibling : n.nextSibling;
  }
  function globalKey(box, e, stop) {
    if (e.key === "/" || e.code === "Slash") { stop(); help(box); return true; }
    if (e.shiftKey && e.key.toLowerCase() === "l") { stop(); box.value = ""; box.focus(); changed(box); return true; }
    return false;
  }
  function help(box) {
    const old = document.querySelector(".mathhelp"); if (old) { old.remove(); return; }
    const el = document.createElement("div"); el.className = "mathhelp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Math shortcuts");
    const rows = [["x^2", "power"], ["x_1", "subscript"], ["1/2", "fraction (or frac)"], ["sqrt", "square root"], ["cbrt", "cube root"], ["nthroot", "nth root"], ["int", "integral (space skips the bounds)"], ["sum", "sum (sum_ after a word)"], ["prod", "product"], ["lim", "limit"],
      ["pi  theta", "π  θ, and other Greek names"], ["<=  >=  !=", "≤  ≥  ≠"], ["->", "→"], ["'", "prime"], ["|x|", "absolute value"], ["*", "times dot"], ["infinity", "∞"]];
    const keys = [["Space", "finish the power, then back to words"], ["Tab  →", "out of the current block"], ["Esc", "turn it back into plain text"], ["Ctrl+Z", "undo"], ["Ctrl+Shift+L", "clear the message"], ["Ctrl+/", "open or close this list"]];
    const dl = list => `<dl>${list.map(([a, b]) => `<dt>${a.replace(/</g, "&lt;")}</dt><dd>${b}</dd>`).join("")}</dl>`;
    el.innerHTML = `<b>Math shortcuts</b>${dl(rows)}${dl(keys)}`;
    document.body.append(el);
    const r = box.getBoundingClientRect(); el.style.left = Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8)) + "px"; el.style.top = Math.max(8, r.top - el.offsetHeight - 8) + "px";
    const close = e => { if (e.type === "keydown" && e.key !== "Escape") return; if (e.type === "keydown") { e.preventDefault(); e.stopPropagation(); } el.remove(); document.removeEventListener("keydown", close, true); document.removeEventListener("pointerdown", close, true); };
    document.addEventListener("keydown", close, true); document.addEventListener("pointerdown", close, true);
  }

  function read(root) {
    let out = "";
    for (const n of root.childNodes) {
      if (n.nodeType === 3) out += plain(n.data);
      else if (n.classList?.contains("mchip")) {
        const tex = cleanTex(n.mf.value); if (!tex) continue;
        const next = plain(n.nextSibling?.nodeType === 3 ? n.nextSibling.data : "");
        out += (/[\w$]$/.test(out) ? " " : "") + `$${tex}$` + (/^[\w$]/.test(next) || n.nextSibling?.classList?.contains("mchip") ? " " : "");
      } else if (n.nodeName === "BR") out += "\n";
      else out += (out && /^(DIV|P)$/.test(n.nodeName) ? "\n" : "") + read(n);
    }
    return out;
  }
  // Text with $math$ → nodes for the box.
  function nodes(box, text, opts) {
    const f = document.createDocumentFragment(), chips = [];
    for (const p of String(text).split(INLINE)) {
      const m = p && window.MathfieldElement && INLINE.test(p) && p.match(/^\$\$?([\s\S]+?)\$?\$$/);
      if (m) { const c = makeChip(box, m[1]); c.clean = false; chips.push([c, m[1]]); f.append(c); } else if (p) f.append(p);
    }
    return { f, ready: () => chips.forEach(([c, tex]) => { setup(box, c, opts); c.mf.value = tex; }) };
  }

  function attach(box, opts = {}) {
    box.contentEditable = "plaintext-only"; box.classList.add("mathbox", "empty");
    box.setAttribute("role", "textbox"); box.setAttribute("aria-multiline", "true");
    Object.defineProperty(box, "value", {
      get: () => read(box).replace(/\n$/, ""),
      set: v => { box.textContent = ""; box.hold = false; if (v) { const n = nodes(box, v, opts); box.append(n.f); n.ready(); } box.classList.toggle("empty", !v); },
    });
    box.addEventListener("input", e => { if (!e.isTrusted) return; box.classList.toggle("empty", !box.querySelector(".mchip") && !plain(box.textContent)); if (!/^(delete|history)/.test(e.inputType || "") && e.inputType !== "insertFromPaste") onInput(box, opts); });
    box.addEventListener("paste", e => {
      const t = e.clipboardData?.getData("text/plain") || ""; if (!INLINE.test(t)) return;
      e.preventDefault(); const r = getSelection().getRangeAt(0); r.deleteContents(); const n = nodes(box, t, opts), end = document.createTextNode(ZW); n.f.append(end); r.insertNode(n.f); n.ready(); caret(end, 1); changed(box);
    });
    box.addEventListener("keydown", e => {
      if (e.target !== box || e.isComposing) return;
      const stop = () => { e.preventDefault(); e.stopPropagation(); };
      if (e.key === "Enter" && !e.shiftKey) { if (opts.onEnter) { stop(); opts.onEnter(); } return; }
      if ((e.ctrlKey || e.metaKey) && globalKey(box, e, stop)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const dir = { ArrowLeft: -1, Backspace: -1, ArrowRight: 1, Delete: 1 }[e.key]; if (!dir) return;
      const chip = neighbor(box, dir); if (!chip?.classList?.contains("mchip")) return;
      stop(); const mf = chip.mf; chip.clean = false; focusField(mf); mf.position = dir < 0 ? mf.lastOffset : 0;
      if (e.key === "Backspace") mf.executeCommand("deleteBackward"); else if (e.key === "Delete") mf.executeCommand("deleteForward");
    });
    return box;
  }
  return { attach, detect, cleanTex, INLINE };
})();
