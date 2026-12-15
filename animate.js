"use strict";
/* Brain Tutor animations.
   ```anim   a JSON scene: shapes whose positions are math expressions of time t, played with
             play/pause, a scrubber, speed, sliders for parameters, live equation readouts,
             time graphs that trace as it plays, and "marks" that pause at key moments with a note.
   ```steps  an equation worked one step at a time ("latex :: why"), revealed with Next / Play.
   md() in core.js turns the blocks into placeholders; a MutationObserver here brings them to life.
   Nothing the tutor writes is run as code: expressions go through the small parser below (no eval),
   all text is escaped and classes are limited to letters, digits and dashes. */
const Anim = (() => {
  /* ---------------- expressions ---------------- */
  const D2R = Math.PI / 180;
  const FN = Object.assign(Object.create(null), {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sind: d => Math.sin(d * D2R), cosd: d => Math.cos(d * D2R), tand: d => Math.tan(d * D2R),
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2,
    min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, pow: Math.pow, hypot: Math.hypot,
    rad: d => d * D2R, deg: r => r / D2R,
    clamp: (x, a, b) => Math.min(Math.max(x, a), b), mod: (a, b) => ((a % b) + b) % b,
    if: (c, a, b) => (c ? a : b), step: x => (x >= 0 ? 1 : 0), lerp: (a, b, u) => a + (b - a) * u,
    smooth: u => { u = Math.min(Math.max(u, 0), 1); return u * u * (3 - 2 * u); },
  });
  const CONST = Object.assign(Object.create(null), { pi: Math.PI, PI: Math.PI, e: Math.E, tau: 2 * Math.PI, inf: Infinity });
  const BIN = {
    "||": [2, (a, b) => (a || b ? 1 : 0)], "&&": [3, (a, b) => (a && b ? 1 : 0)],
    "==": [4, (a, b) => +(Math.abs(a - b) < 1e-9)], "!=": [4, (a, b) => +(Math.abs(a - b) >= 1e-9)],
    "<": [5, (a, b) => +(a < b)], ">": [5, (a, b) => +(a > b)], "<=": [5, (a, b) => +(a <= b)], ">=": [5, (a, b) => +(a >= b)],
    "+": [6, (a, b) => a + b], "-": [6, (a, b) => a - b],
    "*": [7, (a, b) => a * b], "/": [7, (a, b) => a / b], "%": [7, (a, b) => a % b],
    "^": [9, (a, b) => Math.pow(a, b), true],
  };
  const TOK = /\s*(?:((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|!=|&&|\|\||[-+*/%^(),<>!?:]))/y;
  const cache = new Map();
  function compile(src) {
    if (typeof src === "number") return () => src;
    if (typeof src === "boolean") return () => +src;
    if (src == null) throw new Error("missing value");
    const s = String(src).replace(/−/g, "-").replace(/[×·]/g, "*").replace(/\*\*/g, "^").replace(/θ/g, "theta").replace(/ω/g, "omega").replace(/π/g, "pi").trim();
    if (!s) throw new Error("empty expression");
    if (cache.has(s)) return cache.get(s);
    const toks = [];
    for (let i = 0; i < s.length;) {
      TOK.lastIndex = i; const m = TOK.exec(s);
      if (!m) { if (/^\s*$/.test(s.slice(i))) break; throw new Error(`can't read "${s.slice(i).trim().slice(0, 12)}" in "${s}"`); }
      i = TOK.lastIndex;
      toks.push(m[1] != null ? { n: +m[1] } : m[2] != null ? { id: m[2] } : { op: m[3] });
    }
    let p = 0;
    const isOp = o => toks[p]?.op === o;
    const need = o => { if (!isOp(o)) throw new Error(`expected "${o}" in "${s}"`); p++; };
    function primary() {
      const t = toks[p++];
      if (!t) throw new Error(`"${s}" ends too soon`);
      if (t.n != null) return () => t.n;
      if (t.op === "(") { const a = expr(0); need(")"); return a; }
      if (t.op === "-") { const a = expr(8); return e => -a(e); }
      if (t.op === "+") return expr(8);
      if (t.op === "!") { const a = expr(8); return e => +!a(e); }
      if (t.id) {
        const name = t.id;
        if (isOp("(")) {
          p++; const args = [];
          if (!isOp(")")) for (;;) { args.push(expr(0)); if (isOp(",")) { p++; continue; } break; }
          need(")");
          const f = FN[name]; if (!f) throw new Error(`unknown function ${name}()`);
          return e => f(...args.map(a => a(e)));
        }
        if (name in CONST) { const v = CONST[name]; return e => (name in e ? e[name] : v); }
        return e => { const v = e[name]; if (v === undefined) throw new Error(`unknown name "${name}"`); return v; };
      }
      throw new Error(`unexpected "${t.op}" in "${s}"`);
    }
    function expr(min) {
      let left = primary();
      for (;;) {
        const t = toks[p]; if (!t) break;
        if (t.op === "?") {
          if (min > 1) break;
          p++; const a = expr(0); need(":"); const b = expr(1), c = left;
          left = e => (c(e) ? a(e) : b(e)); continue;
        }
        let op = t.op, implicit = false;
        if (!op && (t.n != null || t.id)) { op = "*"; implicit = true; } // 4.9t^2, 2pi
        else if (op === "(" ) { op = "*"; implicit = true; }              // 2(3+t)
        const b = BIN[op]; if (!b) break;
        const [prec, f, right] = b; if (prec < min) break;
        if (!implicit) p++;
        const r = expr(right ? prec : prec + 1), l = left;
        left = e => f(l(e), r(e));
      }
      return left;
    }
    const fn = expr(0);
    if (p < toks.length) throw new Error(`unexpected "${toks[p].op ?? toks[p].id ?? toks[p].n}" in "${s}"`);
    cache.set(s, fn);
    return fn;
  }

  /* ---------------- helpers ---------------- */
  const ok = (...v) => v.every(Number.isFinite);
  const r2 = v => Math.round(v * 100) / 100;
  const cls = s => String(s || "").replace(/[^\w\s-]/g, "").trim();
  function fmt(v, d) {
    if (!Number.isFinite(v)) return "—";
    if (d == null) { const a = Math.abs(v); d = a >= 100 ? 0 : a >= 10 ? 1 : 2; }
    let s = v.toFixed(d); if (/^-0\.?0*$/.test(s)) s = s.slice(1);
    return s;
  }
  function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); }
  const GREEK = { alpha: "α", beta: "β", gamma: "γ", delta: "δ", Delta: "Δ", epsilon: "ε", theta: "θ", lambda: "λ", mu: "μ", pi: "π", rho: "ρ", sigma: "σ", Sigma: "Σ", tau: "τ", phi: "φ", omega: "ω", Omega: "Ω", cdot: "·", times: "×", to: "→", deg: "°", circ: "°" };
  // Plain SVG text with v_x, v_{0y}, x^2 and \theta-style names turned into real sub/superscripts and symbols.
  function rich(t) {
    return esc(String(t ?? "").replace(/\\([A-Za-z]+)/g, (m, g) => GREEK[g] || g).replace(/\$/g, ""))
      .replace(/([_^])(?:\{([^}]*)\}|([A-Za-z0-9α-ωΔΣΩ]+|.))/g, (m, k, a, b) => `<tspan baseline-shift="${k === "_" ? "sub" : "super"}" font-size="72%">${a ?? b}</tspan>`);
  }
  // "{{expr}}" or "{{expr:2}}" in a template → the live value.
  function template(src) {
    const parts = String(src ?? "").split(/\{\{([\s\S]+?)\}\}/);
    const fns = parts.map((p, i) => {
      if (!(i % 2)) return null;
      const m = p.match(/^([\s\S]*?)(?::\.?(\d))?$/);
      return { f: compile(m[1]), d: m[2] != null ? +m[2] : null };
    });
    if (parts.length === 1) return () => parts[0];
    return e => parts.map((p, i) => (i % 2 ? fmt(fns[i].f(e), fns[i].d) : p)).join("");
  }
  // Text with $…$ math (readouts, notes).
  function mathLine(s) {
    return String(s).split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+\$)/).map(p => {
      const m = p.match(/^\$\$([\s\S]+)\$\$$/) || p.match(/^\$([\s\S]+)\$$/);
      return m ? texHTML(m[1], false) : esc(p);
    }).join("");
  }
  function niceStep(span, n = 6) {
    const raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
  }

  /* ---------------- scene spec ---------------- */
  function parseJSON(code) {
    let s = String(code).trim()
      .replace(/^\s*\/\/.*$/gm, "")
      // LaTeX written with one backslash (\theta, \, \text): double it, but leave real JSON escapes alone
      .replace(/\\\\|\\([A-Za-z]{2,})|\\([^"\\/bfnrtu])/g, (m, cmd, ch) => (cmd ? "\\\\" + cmd : ch ? "\\\\" + ch : m))
      .replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(s);
  }
  const NUM = ["x", "y", "r", "x1", "y1", "x2", "y2", "dx", "dy", "w", "h", "angle", "scale", "from", "to", "show", "opacity", "coils", "width", "trail", "size"];
  const ALIAS = { ball: "circle", dot: "circle", point: "circle", box: "rect", block: "rect", vector: "arrow", force: "arrow", label: "text", wave: "plot", function: "plot", graph: "plot", path: "curve", parametric: "curve", spring: "spring", angle: "arc", trace: "trace", segment: "line", rod: "line", string: "line", rope: "line", poly: "polygon" };
  const TYPES = new Set(["circle", "rect", "line", "arrow", "text", "plot", "curve", "polygon", "spring", "arc", "trace"]);

  function build(code) {
    const spec = parseJSON(code);
    if (!spec || typeof spec !== "object") throw new Error("the scene isn't a JSON object");
    const S = { title: String(spec.title || "Animation").slice(0, 120) };
    const size = Array.isArray(spec.size) ? spec.size : [600, 340];
    S.W = Math.min(Math.max(+size[0] || 600, 240), 900); S.H = Math.min(Math.max(+size[1] || 340, 140), 600);
    S.params = Object.entries(spec.params || {}).slice(0, 5).map(([k, v]) => {
      if (!/^[A-Za-z_]\w*$/.test(k)) throw new Error(`bad slider name "${k}"`);
      v = typeof v === "number" ? { value: v } : v || {};
      const min = +(v.min ?? 0), max = +(v.max ?? (+v.value || 1) * 2), value = +(v.value ?? (min + max) / 2);
      return { k, min, max, value: Math.min(Math.max(value, min), max), step: +(v.step || (max - min) / 100), label: String(v.label || k), unit: String(v.unit || "") };
    });
    S.vars = Object.entries(spec.vars || {}).slice(0, 40).map(([k, v]) => {
      if (!/^[A-Za-z_]\w*$/.test(k)) throw new Error(`bad variable name "${k}"`);
      return [k, compile(v)];
    });
    S.duration = compile(spec.duration ?? 5);
    S.loop = !!spec.loop; S.speed = +spec.speed || 1; S.autoplay = spec.autoplay !== false;
    const view = spec.view || {};
    S.vx = (view.x || [0, 10]).map(compile); S.vy = (view.y || [0, 10 * S.H / S.W]).map(compile);
    S.equal = (spec.equal ?? view.equal) !== false;
    S.axes = spec.axes ? (spec.axes === true ? {} : spec.axes) : null;
    S.shapes = (spec.shapes || spec.objects || []).slice(0, 80).map((sh, i) => {
      const type = ALIAS[String(sh.type || "").toLowerCase()] || String(sh.type || "").toLowerCase();
      if (!TYPES.has(type)) throw new Error(`shape ${i + 1} has an unknown type "${sh.type}"`);
      const o = { type, cls: cls(sh.class), anchor: ["start", "middle", "end"].includes(sh.anchor) ? sh.anchor : null };
      for (const k of NUM) if (sh[k] != null && sh[k] !== false) {
        try { o[k] = k === "trail" && sh[k] === true ? () => Infinity : compile(sh[k]); } catch (e) { throw new Error(`shape ${i + 1} (${type}) ${k}: ${e.message}`); }
      }
      if (sh.label != null) o.label = template(sh.label);
      if (sh.text != null) o.text = template(sh.text);
      if (Array.isArray(sh.points)) o.points = sh.points.slice(0, 60).map(pt => [compile(pt[0]), compile(pt[1])]);
      const req = { circle: ["x", "y"], rect: ["x", "y", "w", "h"], line: ["x1", "y1", "x2", "y2"], arrow: ["x", "y", "dx", "dy"], text: ["x", "y"], plot: ["y"], curve: ["x", "y"], spring: ["x1", "y1", "x2", "y2"], arc: ["x", "y"], trace: ["x", "y"], polygon: [] }[type];
      for (const k of req) if (!o[k]) throw new Error(`shape ${i + 1} (${type}) needs "${k}"`);
      if (type === "polygon" && !o.points) throw new Error(`shape ${i + 1} (polygon) needs "points"`);
      if (type === "text" && !o.text) o.text = o.label || (() => "");
      return o;
    });
    S.readouts = (spec.readouts || []).slice(0, 6).map(template);
    S.graphs = (spec.graphs || []).slice(0, 3).map(g => ({
      title: String(g.title || ""), yLabel: String(g.yLabel || ""), xLabel: String(g.xLabel || "t (s)"),
      x: g.x != null ? compile(g.x) : null,
      range: Array.isArray(g.yRange) ? g.yRange.map(Number) : null,
      series: (g.series || [{ y: g.y, class: g.class, label: g.label }]).slice(0, 4).map(se => ({ y: compile(se.y), cls: cls(se.class) || "accent", label: String(se.label || "") })),
    }));
    S.predict = spec.predict ? String(spec.predict).slice(0, 400) : "";
    S.marks = (spec.marks || spec.pauses || []).slice(0, 10).map(m => ({ t: compile(m.t), note: String(m.note || m.text || "") }));
    return S;
  }

  /* ---------------- player ---------------- */
  const SRC = new Map(), BUILT = new Map(), STATE = new Map();
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function scene(code) {
    const key = "a" + hash(code);
    try { if (!BUILT.has(key)) BUILT.set(key, build(code)); }
    catch (e) { return `<figure class="diagram anim bad"><div class="aerr">Couldn't play this animation: ${esc(e.message)}</div><details><summary>Show the scene</summary><pre><code>${esc(code)}</code></pre></details></figure>`; }
    SRC.set(key, code);
    return `<figure class="diagram anim" data-anim="${key}" tabindex="0"><div class="drawing">Loading animation…</div></figure>`;
  }

  function hydrateScene(fig) {
    const key = fig.dataset.anim, S = BUILT.get(key);
    if (!S || fig.dataset.ready) return;
    fig.dataset.ready = 1;
    const st = STATE.get(key) || { t: 0, playing: false, speed: S.speed, params: Object.fromEntries(S.params.map(p => [p.k, p.value])), started: false, passed: new Set(), prediction: "", sent: false };
    STATE.set(key, st);
    let dur = 1, M = null, raf = 0, last = 0, err = "";

    const baseEnv = () => { const e = Object.create(null); Object.assign(e, st.params); return e; };
    function envAt(t) {
      const e = baseEnv(); e.t = t;
      for (const [k, f] of S.vars) e[k] = f(e);
      return e;
    }
    function setup() {
      const pe = baseEnv(); pe.t = 0;
      for (const [k, f] of S.vars) { try { pe[k] = f(pe); } catch { /* may need t */ } }
      dur = Math.min(Math.max(S.duration(pe), 0.1), 600);
      if (!Number.isFinite(dur)) dur = 5;
      let [x0, x1] = S.vx.map(f => f(pe)), [y0, y1] = S.vy.map(f => f(pe));
      if (!(x1 > x0)) [x0, x1] = [0, 10]; if (!(y1 > y0)) [y0, y1] = [0, 10];
      const pad = S.axes ? { l: 46, r: 14, t: 12, b: 34 } : { l: 12, r: 12, t: 12, b: 12 };
      const aw = S.W - pad.l - pad.r, ah = S.H - pad.t - pad.b;
      let kx = aw / (x1 - x0), ky = ah / (y1 - y0), ox = pad.l, oy = S.H - pad.b;
      if (S.equal) { const k = Math.min(kx, ky); ox += (aw - k * (x1 - x0)) / 2; oy -= (ah - k * (y1 - y0)) / 2; kx = ky = k; }
      M = { x: x => ox + (x - x0) * kx, y: y => oy - (y - y0) * ky, kx, ky, x0, x1, y0, y1 };
      st.t = Math.min(st.t, dur);
    }

    /* ----- drawing ----- */
    const pts = arr => arr.map(([x, y]) => `${r2(x)},${r2(y)}`).join(" ");
    function polyline(arr, c, extra = "") {
      // split at gaps (NaN) so a function with a jump doesn't draw a wall
      const runs = [[]]; for (const p of arr) { if (ok(p[0], p[1]) && Math.abs(p[1]) < 1e5) runs.at(-1).push(p); else if (runs.at(-1).length) runs.push([]); }
      return runs.filter(r => r.length > 1).map(r => `<polyline points="${pts(r)}" class="${c}"${extra}/>`).join("");
    }
    function head(x, y, ang, c, size = 10) {
      const a1 = ang + 2.7, a2 = ang - 2.7;
      return `<polygon class="${c} fill ahead" points="${pts([[x, y], [x + size * Math.cos(a1), y + size * Math.sin(a1)], [x + size * Math.cos(a2), y + size * Math.sin(a2)]])}"/>`;
    }
    const labelAt = (txt, x, y, c, anchor = "start") => txt ? `<text x="${r2(x)}" y="${r2(y)}" class="${c} alabel" text-anchor="${anchor}">${rich(txt)}</text>` : "";
    const colorOnly = c => c.replace(/\b(fill|soft|paper|thick|thin|dash)\b/g, "").trim();
    function trace(o, e, c) {
      const t = e.t, span = o.trail ? o.trail(e) : Infinity, t0 = Math.max(0, t - span), n = Math.max(2, Math.min(240, Math.ceil(240 * (t - t0) / dur)));
      const arr = [];
      for (let i = 0; i <= n; i++) { const tt = t0 + (t - t0) * i / n, ee = envAt(tt); arr.push([M.x(o.x(ee)), M.y(o.y(ee))]); }
      return polyline(arr, `${c} thin trail`);
    }
    function shape(o, e) {
      if (o.show && !o.show(e)) return "";
      const c = o.cls, cc = colorOnly(c);
      const op = o.opacity ? ` opacity="${r2(Math.min(Math.max(o.opacity(e), 0), 1))}"` : "";
      let out = "";
      switch (o.type) {
        case "circle": {
          const x = M.x(o.x(e)), y = M.y(o.y(e)), r = o.r ? o.r(e) : 8;
          if (!ok(x, y, r)) return "";
          if (o.trail) out += trace(o, e, cc || "muted");
          out += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(Math.max(r, 0))}" class="${c}"${op}/>`;
          out += labelAt(o.label?.(e), x + r + 5, y - r - 3, cc);
          return out;
        }
        case "trace": return trace(o, e, c || "muted");
        case "rect": {
          const x = M.x(o.x(e)), y = M.y(o.y(e)), w = o.w(e), h = o.h(e), a = o.angle ? o.angle(e) : 0; // size in pixels, like a ball's r
          if (!ok(x, y, w, h, a)) return "";
          out += `<g transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(-a)})"${op}><rect x="${r2(-w / 2)}" y="${r2(-h / 2)}" width="${r2(Math.abs(w))}" height="${r2(Math.abs(h))}" rx="2" class="${c}"/>`;
          if (o.label) out += `<text x="0" y="5" text-anchor="middle" class="${/\bfill\b/.test(c) ? "inv" : cc} alabel">${rich(o.label(e))}</text>`;
          return out + "</g>";
        }
        case "line": {
          const a = [M.x(o.x1(e)), M.y(o.y1(e))], b = [M.x(o.x2(e)), M.y(o.y2(e))];
          if (!ok(...a, ...b)) return "";
          out += `<line x1="${r2(a[0])}" y1="${r2(a[1])}" x2="${r2(b[0])}" y2="${r2(b[1])}" class="${c}"${op}/>`;
          return out + labelAt(o.label?.(e), (a[0] + b[0]) / 2 + 6, (a[1] + b[1]) / 2 - 6, cc);
        }
        case "arrow": {
          const k = o.scale ? o.scale(e) : 1, x = M.x(o.x(e)), y = M.y(o.y(e));
          const tx = x + o.dx(e) * k * M.kx, ty = y - o.dy(e) * k * M.ky;
          if (!ok(x, y, tx, ty)) return "";
          const len = Math.hypot(tx - x, ty - y); if (len < 2) return "";
          const ang = Math.atan2(ty - y, tx - x), hs = Math.min(11, len * 0.6);
          const bx = tx - Math.cos(ang) * hs * 0.8, by = ty - Math.sin(ang) * hs * 0.8;
          out += `<g${op}><line x1="${r2(x)}" y1="${r2(y)}" x2="${r2(bx)}" y2="${r2(by)}" class="${c}"/>${head(tx, ty, ang, cc, hs)}</g>`;
          const lx = tx + Math.cos(ang) * 12, ly = ty + Math.sin(ang) * 12 + 5;
          return out + labelAt(o.label?.(e), lx, ly, cc, Math.cos(ang) < -0.3 ? "end" : Math.abs(Math.cos(ang)) <= 0.3 ? "middle" : "start");
        }
        case "text": {
          const x = M.x(o.x(e)), y = M.y(o.y(e)); if (!ok(x, y)) return "";
          return `<text x="${r2(x)}" y="${r2(y)}" class="${c}" text-anchor="${o.anchor || "start"}"${op}>${rich(o.text(e))}</text>`;
        }
        case "plot": {
          const a = o.from ? o.from(e) : M.x0, b = o.to ? o.to(e) : M.x1, n = 220, arr = [], ee = Object.create(e);
          for (let i = 0; i <= n; i++) { ee.x = a + (b - a) * i / n; arr.push([M.x(ee.x), M.y(o.y(ee))]); }
          return `<g${op}>${polyline(arr, c)}</g>` + (o.label ? labelAt(o.label(e), arr.at(-1)[0] - 4, arr.at(-1)[1] - 8, cc, "end") : "");
        }
        case "curve": {
          const a = o.from ? o.from(e) : 0, b = o.to ? o.to(e) : 1, n = 220, arr = [], ee = Object.create(e);
          for (let i = 0; i <= n; i++) { ee.s = a + (b - a) * i / n; arr.push([M.x(o.x(ee)), M.y(o.y(ee))]); }
          return `<g${op}>${polyline(arr, c)}</g>`;
        }
        case "polygon": {
          const arr = o.points.map(([fx, fy]) => [M.x(fx(e)), M.y(fy(e))]);
          if (!arr.every(p => ok(...p))) return "";
          return `<polygon points="${pts(arr)}" class="${c}"${op}/>` + (o.label ? labelAt(o.label(e), arr.reduce((s, p) => s + p[0], 0) / arr.length, arr.reduce((s, p) => s + p[1], 0) / arr.length + 5, cc, "middle") : "");
        }
        case "spring": {
          const a = [M.x(o.x1(e)), M.y(o.y1(e))], b = [M.x(o.x2(e)), M.y(o.y2(e))];
          if (!ok(...a, ...b)) return "";
          const n = Math.round(o.coils ? o.coils(e) : 10), w = o.width ? o.width(e) : 9, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, lead = Math.min(12, L * 0.12), arr = [a, [a[0] + ux * lead, a[1] + uy * lead]];
          for (let i = 0; i < n * 2; i++) { const d = lead + (L - 2 * lead) * (i + 0.5) / (n * 2), s = i % 2 ? -w : w; arr.push([a[0] + ux * d - uy * s, a[1] + uy * d + ux * s]); }
          arr.push([b[0] - ux * lead, b[1] - uy * lead], b);
          return `<polyline points="${pts(arr)}" class="${c}"${op}/>`;
        }
        case "arc": {
          const x = M.x(o.x(e)), y = M.y(o.y(e)), r = o.r ? o.r(e) : 30, f = (o.from ? o.from(e) : 0) * D2R, t = (o.to ? o.to(e) : 90) * D2R;
          if (!ok(x, y, r, f, t)) return "";
          const p1 = [x + r * Math.cos(f), y - r * Math.sin(f)], p2 = [x + r * Math.cos(t), y - r * Math.sin(t)];
          const large = Math.abs(t - f) > Math.PI ? 1 : 0, sweep = t > f ? 0 : 1, mid = (f + t) / 2;
          out += `<path d="M${r2(p1[0])},${r2(p1[1])} A${r2(r)},${r2(r)} 0 ${large} ${sweep} ${r2(p2[0])},${r2(p2[1])}" class="${c || "thin"}"${op}/>`;
          return out + labelAt(o.label?.(e), x + (r + 12) * Math.cos(mid), y - (r + 12) * Math.sin(mid) + 5, cc, "middle");
        }
      }
      return "";
    }
    function axes() {
      if (!S.axes) return "";
      const A = S.axes, { x0, x1, y0, y1 } = M;
      const ax = M.y(Math.min(Math.max(0, y0), y1)), ay = M.x(Math.min(Math.max(0, x0), x1));
      let h = "";
      const sx = A.xStep || niceStep(x1 - x0), sy = A.yStep || niceStep(y1 - y0);
      for (let v = Math.ceil(x0 / sx) * sx; v <= x1 + 1e-9; v += sx) {
        const X = M.x(v);
        if (A.grid) h += `<line x1="${r2(X)}" y1="${r2(M.y(y0))}" x2="${r2(X)}" y2="${r2(M.y(y1))}" class="grid"/>`;
        h += `<line x1="${r2(X)}" y1="${r2(ax)}" x2="${r2(X)}" y2="${r2(ax + 5)}" class="muted thin"/><text x="${r2(X)}" y="${r2(ax + 17)}" text-anchor="middle" class="tick">${fmt(v, sx < 1 ? 1 : 0)}</text>`;
      }
      for (let v = Math.ceil(y0 / sy) * sy; v <= y1 + 1e-9; v += sy) {
        const Y = M.y(v);
        if (A.grid) h += `<line x1="${r2(M.x(x0))}" y1="${r2(Y)}" x2="${r2(M.x(x1))}" y2="${r2(Y)}" class="grid"/>`;
        h += `<line x1="${r2(ay - 5)}" y1="${r2(Y)}" x2="${r2(ay)}" y2="${r2(Y)}" class="muted thin"/><text x="${r2(ay - 8)}" y="${r2(Y + 4)}" text-anchor="end" class="tick">${fmt(v, sy < 1 ? 1 : 0)}</text>`;
      }
      h += `<line x1="${r2(M.x(x0))}" y1="${r2(ax)}" x2="${r2(M.x(x1))}" y2="${r2(ax)}" class="muted thin"/><line x1="${r2(ay)}" y1="${r2(M.y(y0))}" x2="${r2(ay)}" y2="${r2(M.y(y1))}" class="muted thin"/>`;
      if (A.x) h += `<text x="${r2(M.x(x1))}" y="${r2(ax - 7)}" text-anchor="end" class="small muted">${rich(A.x)}</text>`;
      if (A.y) h += `<text x="${r2(ay + 7)}" y="${r2(M.y(y1) + 12)}" class="small muted">${rich(A.y)}</text>`;
      return h;
    }

    /* graphs: value vs time, traced up to now */
    const GW = 300, GH = 156, GP = { l: 44, r: 10, t: 28, b: 26 };
    let G = [];
    function setupGraphs() {
      G = S.graphs.map(g => {
        let lo = Infinity, hi = -Infinity, xlo = 0, xhi = dur;
        const n = 160;
        if (g.x) { xlo = Infinity; xhi = -Infinity; }
        for (let i = 0; i <= n; i++) {
          let e; try { e = envAt(dur * i / n); } catch { continue; }
          for (const se of g.series) { const v = se.y(e); if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
          if (g.x) { const xv = g.x(e); if (Number.isFinite(xv)) { xlo = Math.min(xlo, xv); xhi = Math.max(xhi, xv); } }
        }
        if (g.range) [lo, hi] = g.range;
        else { lo = Math.min(lo, 0); hi = Math.max(hi, 0); const pad = (hi - lo) * 0.08 || 1; lo -= lo < 0 ? pad : 0; hi += pad; }
        if (!(hi > lo)) { lo = -1; hi = 1; }
        if (!(xhi > xlo)) { xlo = 0; xhi = dur || 1; }
        const X = v => GP.l + (v - xlo) / (xhi - xlo) * (GW - GP.l - GP.r), Y = v => GH - GP.b - (v - lo) / (hi - lo) * (GH - GP.t - GP.b);
        const z = Y(Math.min(Math.max(0, lo), hi));
        const frame = `<text x="${GP.l}" y="13" class="small bold">${rich(g.title)}${g.yLabel ? `<tspan class="tick" dx="6">(${rich(g.yLabel)})</tspan>` : ""}</text>
          <line x1="${GP.l}" y1="${GP.t}" x2="${GP.l}" y2="${GH - GP.b}" class="muted thin"/><line x1="${GP.l}" y1="${r2(z)}" x2="${GW - GP.r}" y2="${r2(z)}" class="muted thin"/>
          <text x="${GP.l - 6}" y="${GP.t + 8}" text-anchor="end" class="tick">${fmt(hi)}</text><text x="${GP.l - 6}" y="${GH - GP.b}" text-anchor="end" class="tick">${fmt(lo)}</text>
          <text x="${GW - GP.r}" y="${GH - 6}" text-anchor="end" class="tick">${rich(g.xLabel)}</text>
          ${g.series.filter(se => se.label).map((se, i) => `<text x="${GW - GP.r}" y="${GP.t + 10 + i * 13}" text-anchor="end" class="leg ${se.cls}">${rich(se.label)}</text>`).join("")}`;
        return { g, X, Y, frame };
      });
    }
    function drawGraph(gg, t) {
      const n = Math.max(2, Math.ceil(160 * t / dur)), lines = gg.g.series.map(() => []), xs = [];
      for (let i = 0; i <= n; i++) {
        const tt = t * i / n, e = envAt(tt), xv = gg.g.x ? gg.g.x(e) : tt;
        gg.g.series.forEach((se, j) => lines[j].push([gg.X(xv), gg.Y(se.y(e))]));
      }
      return gg.frame + gg.g.series.map((se, j) => polyline(lines[j], se.cls) + (ok(...lines[j].at(-1)) ? `<circle cx="${r2(lines[j].at(-1)[0])}" cy="${r2(lines[j].at(-1)[1])}" r="3.5" class="${se.cls} fill"/>` : "")).join("");
    }

    /* ----- DOM ----- */
    fig.innerHTML = `<svg class="stage" viewBox="0 0 ${S.W} ${S.H}" role="img" aria-label="${esc(S.title)}"><g class="axes"></g><g class="scene"></g></svg>
      ${S.graphs.length ? `<div class="agraphs">${S.graphs.map(() => `<svg viewBox="0 0 ${GW} ${GH}" class="agraph"></svg>`).join("")}</div>` : ""}
      ${S.readouts.length ? `<div class="areadouts">${S.readouts.map(() => `<div></div>`).join("")}</div>` : ""}
      <div class="anote" hidden></div>
      ${S.predict ? `<div class="apredict"><div><b>Predict first:</b> ${mdInline(S.predict)}</div>
        <div class="apin"><input type="text" placeholder="Your prediction (a guess is fine)" aria-label="Your prediction" maxlength="300"><button type="button" class="btn primary sm" data-pr="lock">Lock it in and play</button><button type="button" class="btn ghost sm" data-pr="skip">Skip</button></div>
        <div class="apdone" hidden><span></span><button type="button" class="btn sm" data-pr="send" hidden>Was I right? Ask the tutor</button></div></div>` : ""}
      <div class="actl">
        <button type="button" class="aplay" title="Play / pause (space)" aria-label="Play">▶</button>
        <button type="button" class="arestart" title="Back to the start" aria-label="Restart">↺</button>
        <input type="range" class="ascrub" min="0" max="1000" step="1" value="0" aria-label="Time">
        <span class="atime"></span>
        <select class="aspeed" aria-label="Speed">${[0.25, 0.5, 1, 2].map(v => `<option value="${v}"${v === st.speed ? " selected" : ""}>${v}×</option>`).join("")}</select>
      </div>
      ${S.marks.length ? `<div class="amarks">${S.marks.map((m, i) => `<button type="button" data-mark="${i}">${i + 1}. ${mathLine(m.note.replace(/[*_`]/g, "").split(/[.:—]/)[0].slice(0, 40) || "Key moment")}</button>`).join("")}</div>` : ""}
      ${S.params.length ? `<div class="aparams">${S.params.map(p => `<label><span>${mathLine(p.label)}</span><input type="range" data-p="${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${st.params[p.k]}"><b data-pv="${p.k}"></b></label>`).join("")}</div>` : ""}
      <figcaption>${mathLine(S.title)}</figcaption>`;
    if (!S.speed || ![0.25, 0.5, 1, 2].includes(st.speed)) fig.querySelector(".aspeed").insertAdjacentHTML("beforeend", `<option value="${st.speed}" selected>${st.speed}×</option>`);
    const $s = sel => fig.querySelector(sel);
    const sceneG = $s(".scene"), axesG = $s(".axes"), play = $s(".aplay"), scrub = $s(".ascrub"), time = $s(".atime"), note = $s(".anote");
    const graphEls = [...fig.querySelectorAll(".agraph")], readEls = [...fig.querySelectorAll(".areadouts > div")];
    let lastRead = [], lastNote = null, markTimes = [];

    function refreshStatic() {
      setup(); setupGraphs();
      axesG.innerHTML = axes();
      const pe = envAt(0);
      markTimes = S.marks.map(m => { try { return m.t(pe); } catch { return NaN; } });
      for (const p of S.params) { const b = fig.querySelector(`[data-pv="${p.k}"]`); if (b) b.textContent = fmt(st.params[p.k]) + (p.unit ? " " + p.unit : ""); }
    }
    let draw = function () {
      const t = st.t;
      try {
        const e = envAt(t);
        sceneG.innerHTML = S.shapes.map(o => shape(o, e)).join("");
        G.forEach((gg, i) => { graphEls[i].innerHTML = drawGraph(gg, t); });
        S.readouts.forEach((f, i) => { const s = f(e); if (s !== lastRead[i]) { lastRead[i] = s; readEls[i].innerHTML = mathLine(s); } });
        err = "";
      } catch (ex) { err = ex.message; pause(); }
      // the note of the latest mark reached
      let ni = -1; markTimes.forEach((mt, i) => { if (mt <= t + 1e-6 && (ni < 0 || mt >= markTimes[ni])) ni = i; });
      const nt = err ? `<span class="aerr">This animation has a mistake: ${esc(err)}</span>` : ni >= 0 ? mdInline(S.marks[ni].note) : "";
      if (nt !== lastNote) { lastNote = nt; note.hidden = !nt; note.innerHTML = nt; fig.querySelectorAll("[data-mark]").forEach((b, i) => b.classList.toggle("on", i === ni)); }
      scrub.value = String(Math.round(t / dur * 1000));
      time.textContent = `${fmt(t, 2)} / ${fmt(dur, 2)} s`;
      play.textContent = st.playing ? "❚❚" : t >= dur - 1e-9 ? "↻" : "▶";
      play.setAttribute("aria-label", st.playing ? "Pause" : "Play");
    };
    function frame(now) {
      raf = 0;
      if (!fig.isConnected || !st.playing) return;
      const dt = Math.min(0.1, (now - last) / 1000) * st.speed; last = now;
      let nt = st.t + dt;
      for (let i = 0; i < markTimes.length; i++) {
        const mt = markTimes[i];
        if (!st.passed.has(i) && st.t < mt && nt >= mt) { st.passed.add(i); nt = mt; st.playing = false; break; }
      }
      if (nt >= dur) { if (S.loop && st.playing) { nt = 0; st.passed.clear(); } else { nt = dur; st.playing = false; } }
      st.t = nt; draw();
      if (st.playing) raf = requestAnimationFrame(frame);
    }
    function start() {
      if (err || (S.predict && !st.prediction)) return;
      if (st.t >= dur - 1e-9) { st.t = 0; st.passed.clear(); }
      st.playing = true; st.started = true; last = performance.now();
      if (!raf) raf = requestAnimationFrame(frame);
      draw();
    }
    function pause() { st.playing = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    function seek(t) { st.t = Math.min(Math.max(t, 0), dur); st.passed = new Set(markTimes.map((mt, i) => (mt <= st.t + 1e-6 ? i : -1)).filter(i => i >= 0)); draw(); }

    play.onclick = () => (st.playing ? pause() : start(), draw());
    $s(".arestart").onclick = () => { pause(); seek(0); };
    scrub.oninput = () => { pause(); seek(scrub.value / 1000 * dur); };
    $s(".aspeed").onchange = e => { st.speed = +e.target.value; };
    fig.querySelectorAll("[data-mark]").forEach(b => b.onclick = () => { pause(); seek(markTimes[+b.dataset.mark]); });
    fig.querySelectorAll("[data-p]").forEach(inp => inp.oninput = () => {
      st.params[inp.dataset.p] = +inp.value; lastRead = [];
      const frac = dur ? st.t / dur : 0; refreshStatic(); st.t = frac * dur; draw();
    });
    fig.addEventListener("keydown", e => {
      if (e.target.closest("input,select")) return;
      if (e.key === " " || e.key === "k") { e.preventDefault(); play.click(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); pause(); seek(st.t + dur / 40); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); pause(); seek(st.t - dur / 40); }
    });

    const pr = fig.querySelector(".apredict");
    function paintPredict() {
      if (!pr) return;
      const locked = st.prediction !== "";
      pr.querySelector(".apin").hidden = locked;
      pr.querySelector(".apdone").hidden = !locked;
      if (locked) {
        pr.querySelector(".apdone span").innerHTML = st.prediction === "\u0000" ? "" : `You predicted: <b>${esc(st.prediction)}</b>`;
        pr.querySelector('[data-pr="send"]').hidden = st.prediction === "\u0000" || st.sent || !(st.t >= dur - 1e-9 || st.done);
      }
      play.disabled = !locked;
      play.title = locked ? "Play / pause (space)" : "Make a prediction first";
    }
    if (pr) {
      pr.addEventListener("click", e => {
        const b = e.target.closest("[data-pr]"); if (!b) return;
        if (b.dataset.pr === "lock") { const v = pr.querySelector("input").value.trim(); if (!v) return pr.querySelector("input").focus(); st.prediction = v; paintPredict(); start(); }
        else if (b.dataset.pr === "skip") { st.prediction = "\u0000"; paintPredict(); start(); }
        else if (b.dataset.pr === "send") { st.sent = true; paintPredict(); document.dispatchEvent(new CustomEvent("anim-predict", { detail: { title: S.title, question: S.predict, prediction: st.prediction } })); }
      });
      pr.querySelector("input").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); pr.querySelector('[data-pr="lock"]').click(); } });
      const draw0 = draw;
      draw = () => { draw0(); if (st.t >= dur - 1e-9) st.done = true; paintPredict(); };
    }
    refreshStatic(); draw();
    if (st.playing) { st.playing = false; start(); }
    else if (!st.started && S.autoplay && !S.predict && !REDUCED && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); if (!st.started && fig.isConnected) start(); } }, { threshold: 0.6 });
      io.observe(fig);
    }
  }

  /* ---------------- steps ---------------- */
  const STEPS = new Map();
  function steps(code) {
    const key = "s" + hash(code);
    const lines = String(code).split("\n").map(l => l.trim()).filter(Boolean);
    let title = "";
    if (/^title\s*:/i.test(lines[0] || "")) title = lines.shift().replace(/^title\s*:\s*/i, "");
    const items = lines.slice(0, 40).map(l => {
      const mine = /^\?\s*/.test(l) && l.startsWith("?"); if (mine) l = l.slice(1).trim();
      const i = l.indexOf("::");
      let eq = (i >= 0 ? l.slice(0, i) : l).trim(), why = i >= 0 ? l.slice(i + 2).trim() : "";
      eq = eq.replace(/^\$\$?|\$?\$$/g, "").trim();
      return { eq, why, mine };
    }).filter(x => x.eq || x.why);
    if (!items.length) return "";
    const st = STEPS.get(key) || { n: 1, shown: [] }; STEPS.set(key, st);
    return `<figure class="esteps" data-steps="${key}" tabindex="0">${title ? `<div class="etitle">${mathLine(title)}</div>` : ""}
      <ol>${items.map((x, i) => `<li${i >= st.n ? " hidden" : ""}${x.mine ? ' data-mine="1"' : ""}><span class="enum">${i + 1}</span>${x.mine ? `<div class="tryit"><b>Your turn.</b> Work out this step on paper first${x.why ? "" : ""}, then reveal it. <button type="button" class="btn sm" data-e="reveal">Reveal</button></div>` : ""}<div class="eq">${x.eq ? texHTML(x.eq, true) : ""}</div>${x.why ? `<div class="why">${mdInline(x.why)}</div>` : ""}</li>`).join("")}</ol>
      <div class="ectl"><button type="button" data-e="back" aria-label="Previous step">◀</button><button type="button" class="btn primary sm" data-e="next">Next step</button><button type="button" data-e="play" title="Play through the steps">▶ Play</button><button type="button" data-e="all">Show all</button><span class="ecount"></span></div></figure>`;
  }
  function hydrateSteps(fig) {
    if (fig.dataset.ready) return; fig.dataset.ready = 1;
    const st = STEPS.get(fig.dataset.steps) || { n: 1, shown: [] }, lis = [...fig.querySelectorAll("li")];
    st.shown ||= [];
    const locked = i => lis[i]?.dataset.mine && !st.shown.includes(i);
    let timer = 0;
    const paint = (fresh) => {
      lis.forEach((li, i) => { li.hidden = i >= st.n; li.classList.toggle("cur", i === st.n - 1); li.classList.toggle("fresh", !!fresh && i === st.n - 1); li.classList.toggle("try", !!locked(i)); });
      fig.querySelector(".ecount").textContent = `Step ${st.n} of ${lis.length}`;
      fig.querySelector('[data-e="next"]').disabled = st.n >= lis.length || locked(st.n - 1);
      fig.querySelector('[data-e="back"]').disabled = st.n <= 1;
      fig.querySelector('[data-e="play"]').textContent = timer ? "❚❚ Pause" : "▶ Play";
    };
    const stop = () => { clearInterval(timer); timer = 0; };
    const next = () => {
      if (locked(st.n - 1)) { stop(); paint(); return; }
      if (st.n < lis.length) { st.n++; paint(true); }
      if (st.n >= lis.length || locked(st.n - 1)) stop(), paint();
    };
    fig.addEventListener("click", e => {
      const b = e.target.closest("[data-e]"); if (!b) return;
      const k = b.dataset.e;
      if (k === "reveal") { const i = lis.indexOf(b.closest("li")); if (!st.shown.includes(i)) st.shown.push(i); paint(true); }
      else if (k === "next") { stop(); next(); }
      else if (k === "back") { stop(); st.n = Math.max(1, st.n - 1); paint(); }
      else if (k === "all") { stop(); st.n = lis.length; lis.forEach((li, i) => { if (li.dataset.mine && !st.shown.includes(i)) st.shown.push(i); }); paint(); }
      else if (k === "play") {
        if (timer) { stop(); paint(); return; }
        if (st.n >= lis.length) st.n = 0;
        next(); timer = setInterval(() => { if (!fig.isConnected) return stop(); next(); }, 2600); paint();
      }
    });
    fig.addEventListener("keydown", e => {
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); stop(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); stop(); st.n = Math.max(1, st.n - 1); paint(); }
    });
    paint();
  }

  /* ---------------- wiring ---------------- */
  function hydrate(root = document) {
    root.querySelectorAll?.("figure[data-anim]:not([data-ready])").forEach(hydrateScene);
    root.querySelectorAll?.("figure[data-steps]:not([data-ready])").forEach(hydrateSteps);
  }
  new MutationObserver(ms => { for (const m of ms) if (m.addedNodes.length) { hydrate(m.target); } })
    .observe(document.documentElement, { childList: true, subtree: true });

  return { scene, steps, hydrate, compile, build, _state: STATE };
})();
