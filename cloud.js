"use strict";
/* Docket's phone app. It runs Docket's own screens (core.js, agenda.js, tutor.js, app.js, copied in by
   scripts/build-phone.mjs) over Docket's cloud copy instead of the PC: this file provides window.docket,
   the same API that src/main/preload.js gives the PC window, backed by the "docket" cloud function
   (cloud/functions/docket). It also shows the pairing screen and runs the phone's Settings panels.

   - The phone signs in once by pairing: Docket on the PC shows a code (Settings, Phone), and the cloud
     function swaps it for this phone's own key, kept in localStorage. Nothing else is a secret here; the
     Anthropic API key is sent once to the cloud and never kept on the phone.
   - Everything the phone reads (agenda, notes, study data) is cached in localStorage, so the app opens
     instantly and works offline; edits made offline are queued and sent when there's signal.
   - Canvas is rechecked from the cloud when the app opens or comes back to the front (at most every
     10 minutes), with the same code Docket uses on the PC. */
window.DOCKET_PHONE = true;
document.body.classList.add("phone");

(() => {
  const API = "https://rustljezlakdklfwevca.supabase.co/functions/v1/docket";
  const K = { key: "docket.key", store: "docket.store", notes: "docket.notes", agenda: "docket.agenda", rules: "docket.rules", meta: "docket.meta", queue: "docket.queue" };
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn("couldn't cache", k, e); } };

  let key = localStorage.getItem(K.key) || "";
  let store = load(K.store, {}), notes = load(K.notes, null), agenda = load(K.agenda, null), rules = load(K.rules, "");
  let meta = load(K.meta, { cursor: "", hashes: {}, canvas: null, hasKey: false, model: "", files: 0, synced: "" });
  let queue = load(K.queue, {}); // id -> { doc } or { deleted: true }, not yet sent
  const vaultListeners = [], canvasListeners = [], runs = new Map();

  async function api(action, body = {}) {
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json", ...(key ? { "x-docket-key": key } : {}) }, body: JSON.stringify({ action, ...body }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { unpaired(); throw Object.assign(new Error("not paired"), { code: "not_paired" }); }
    if (!r.ok) throw Object.assign(new Error(j.error || `The cloud answered ${r.status}`), { status: r.status });
    return j;
  }
  function unpaired() {
    for (const k of Object.values(K)) localStorage.removeItem(k);
    key = ""; location.reload();
  }

  /* ---------- sync ---------- */
  async function flushQueue() {
    for (const [id, q] of Object.entries(queue)) {
      try { await (q.deleted ? api("del", { id }) : api("put", { id, doc: q.doc })); delete queue[id]; save(K.queue, queue); }
      catch (e) { if (e.code === "not_paired") return; break; } // offline: try again later
    }
  }
  let pulling = null;
  function pull() {
    if (!pulling) pulling = (async () => {
      await flushQueue();
      const r = await api("pull", { since: meta.cursor, have: meta.hashes });
      let storeChanged = false;
      for (const c of r.changes || []) {
        if (queue[c.id]) continue; // this phone's newer edit is still on its way
        if (c.deleted) { if (c.id in store) { delete store[c.id]; storeChanged = true; } }
        else if (JSON.stringify(store[c.id]) !== JSON.stringify(c.doc)) { store[c.id] = c.doc; storeChanged = true; }
      }
      const b = r.blobs || {};
      if (b.notes) { notes = b.notes.data; meta.hashes.notes = b.notes.hash; save(K.notes, notes); }
      if (b.rules) { rules = b.rules.data; meta.hashes.rules = b.rules.hash; save(K.rules, rules); }
      if (b.agenda) { agenda = b.agenda.data; meta.hashes.agenda = b.agenda.hash; save(K.agenda, agenda); }
      Object.assign(meta, { cursor: r.cursor, canvas: r.canvas, hasKey: r.hasKey, model: r.model, files: r.files, synced: new Date().toISOString() });
      save(K.meta, meta); if (storeChanged) save(K.store, store);
      return { storeChanged, vaultChanged: !!(b.notes || b.rules || b.agenda) };
    })().finally(() => { pulling = null; });
    return pulling;
  }
  // After the app has started: pull, then refresh what changed on screen.
  async function refresh() {
    try {
      const r = await pull();
      if (r.storeChanged && window.Store) await Store.init();
      if (r.vaultChanged) vaultListeners.forEach(fn => fn());
      if (window.AI && AI.ok !== meta.hasKey) AI.init();
      paintPhone();
    } catch (e) { paintPhone(e); }
  }
  let canvasRun = null;
  function canvasCheck(force = false) {
    if (!canvasRun) canvasRun = (async () => {
      canvasListeners.forEach(fn => fn({ ...(meta.canvas || {}), state: "checking" }));
      try {
        const r = await api("canvas", { force });
        meta.canvas = r.status; save(K.meta, meta);
        if (r.agenda) { agenda = r.agenda.data; meta.hashes.agenda = r.agenda.hash; save(K.agenda, agenda); save(K.meta, meta); vaultListeners.forEach(fn => fn()); }
      } catch (e) { meta.canvas = { ...(meta.canvas || {}), state: "error", error: navigator.onLine ? String(e.message || e) : "You're offline." }; }
      canvasListeners.forEach(fn => fn(meta.canvas));
      return meta.canvas;
    })().finally(() => { canvasRun = null; });
    return canvasRun;
  }

  /* ---------- pairing ---------- */
  const BRAND = `<svg width="44" height="44" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill="var(--accent)"/><path d="M9 7.5h6.5a5.5 5.5 0 0 1 0 11H9z" fill="none" stroke="var(--accent-ink)" stroke-width="2.2" stroke-linejoin="round"/><path d="M12.5 21.5h7" stroke="var(--accent-ink)" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  function pairScreen() {
    return new Promise(resolve => {
      const el = document.createElement("div");
      el.className = "pair-screen";
      el.innerHTML = `<form class="panel" id="pairForm">${BRAND}<h2>Docket</h2>
        <p>To set up this phone, open <b>Docket on your PC</b>, go to <b>Settings → Phone</b> and tap <b>Pair a phone</b>. Then type the code it shows here.</p>
        <input id="pairCode" inputmode="text" autocapitalize="characters" autocomplete="one-time-code" spellcheck="false" placeholder="ABCD-EFGH" maxlength="12" aria-label="Pairing code">
        <button class="btn primary" id="pairGo">Pair this phone</button>
        <p class="small" id="pairErr" role="alert"></p></form>`;
      document.body.append(el);
      const code = el.querySelector("#pairCode"), err = el.querySelector("#pairErr"), go = el.querySelector("#pairGo");
      code.focus();
      el.querySelector("#pairForm").onsubmit = async e => {
        e.preventDefault(); err.textContent = ""; go.disabled = true; go.textContent = "Pairing…";
        try {
          const r = await api("pair", { code: code.value, label: /iphone|ipad/i.test(navigator.userAgent) ? "iPhone" : /android/i.test(navigator.userAgent) ? "Android phone" : "Phone" });
          key = r.key; localStorage.setItem(K.key, key);
          go.textContent = "Loading your agenda…";
          await pull();
          el.remove(); resolve();
        } catch (e2) { err.textContent = e2.status === 403 ? e2.message : `Couldn't pair: ${e2.message}`; go.disabled = false; go.textContent = "Pair this phone"; }
      };
    });
  }
  const ready = (async () => {
    if (!key) await pairScreen();
    else if (!agenda) { try { await pull(); } catch (e) { console.warn(e); } }
    else setTimeout(refresh, 300); // show the cached copy now, refresh behind it
    setTimeout(() => canvasCheck(false), 1200);
  })();

  /* ---------- window.docket ---------- */
  const synced = () => meta.synced ? new Date(meta.synced).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  window.docket = {
    config: async () => { await ready; return { vault: "Docket cloud copy", claude: meta.hasKey ? "Anthropic API" : "", dataFile: "Docket's cloud copy", filesDir: "Files" }; },
    pickVault: async () => null,
    notes: async () => { await ready; return { vault: "your vault (cloud copy)", notes: notes?.notes || [] }; },
    agenda: async () => { await ready; return agenda || { courses: [], items: [], weeks: [] }; },
    rules: async () => { await ready; return rules || ""; },
    openInCortex: async () => false,
    cortexInstalled: async () => false,
    learnRead: async () => null,   // Docket on the PC mirrors the profile into Cortex when it syncs
    learnWrite: async () => null,
    onVaultChanged: fn => vaultListeners.push(fn),
    store: {
      all: async () => { await ready; return store; },
      async put(id, v) {
        store[id] = v; save(K.store, store);
        queue[id] = { doc: v }; save(K.queue, queue);
        try { await api("put", { id, doc: v }); if (queue[id]?.doc === v) { delete queue[id]; save(K.queue, queue); } } catch { /* sent later */ }
        return true;
      },
      async del(id) {
        delete store[id]; save(K.store, store);
        queue[id] = { deleted: true }; save(K.queue, queue);
        try { await api("del", { id }); delete queue[id]; save(K.queue, queue); } catch { /* sent later */ }
        return true;
      },
    },
    // Same contract as the PC: resolves { text, truncated } or { error: { code, text } }; streams text and tool labels.
    async ai(id, opts, onText, onTool) {
      const ctl = new AbortController(); runs.set(id, ctl);
      let text = "", gap = false;
      try {
        const r = await fetch(API, { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", "x-docket-key": key },
          body: JSON.stringify({ action: "ai", system: opts.system, prompt: opts.prompt, tools: !!opts.tools, quick: !!opts.quick }) });
        if (r.status === 401) return { error: { code: "not_paired", text: "" } };
        if (!r.ok) return { error: { code: "failed", text: "", detail: `cloud answered ${r.status}` } };
        if (/json/.test(r.headers.get("content-type") || "")) { const j = await r.json(); return { error: j.error || { code: "failed" } }; }
        const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
            if (!line.trim()) continue;
            let ev; try { ev = JSON.parse(line); } catch { continue; }
            if (ev.t === "d") { if (gap && text) text += /\n$/.test(text) ? "\n" : "\n\n"; gap = false; text += ev.d; onText?.(text); }
            else if (ev.t === "sep") gap = true;
            else if (ev.t === "tool") onTool?.(ev.label);
            else if (ev.t === "done") return { text: (ev.text || text).trim(), truncated: !!ev.truncated };
            else if (ev.t === "error") return { error: { code: ev.code, text: ev.text || text, detail: ev.detail || "" } };
          }
        }
        return text ? { text: text.trim(), truncated: true } : { error: { code: "failed", text, detail: "the answer stopped early" } };
      } catch (e) {
        return { error: { code: ctl.signal.aborted ? "cancelled" : "offline", text } };
      } finally { runs.delete(id); }
    },
    aiCancel: async id => { runs.get(id)?.abort(); return true; },
    openExternal: async url => { if (/^https?:\/\//.test(url)) window.open(url, "_blank", "noopener"); },
    filesStatus: async () => ({ state: "ready", done: 0, total: 0, current: "", count: meta.files || 0, scanned: 0, failed: 0, dir: "Files" }),
    reindexFiles: async () => true,
    onFilesStatus: () => {},
    canvasStatus: async () => meta.canvas || { state: "idle", checked: "" },
    canvasCheck: () => canvasCheck(true),
    onCanvasStatus: fn => canvasListeners.push(fn),
  };

  /* ---------- coming back to the app ---------- */
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && key) { refresh(); canvasCheck(false); } });
  window.addEventListener("online", () => { if (key) refresh(); });
  // On a phone the day's list sits under the calendar: jump to it when a day is tapped.
  document.addEventListener("click", e => { if (e.target.closest("#cal [data-date], #upcoming [data-date]")) setTimeout(() => document.querySelector("#day")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }, true);

  /* ---------- the phone's Settings panels ---------- */
  const $ = s => document.querySelector(s);
  function paintPhone(err) {
    if (!$("#phStatus")) return;
    const q = Object.keys(queue).length;
    $("#phStatus").textContent = err ? `Couldn't reach the cloud copy${navigator.onLine ? `: ${err.message}` : " (offline)"}.${meta.synced ? ` Showing what was there at ${synced()}.` : ""}`
      : `Up to date as of ${synced()}${q ? ` · ${q} change${q > 1 ? "s" : ""} waiting to send` : ""} · ${meta.files || 0} file copies for the tutor`;
    $("#phKeyState").textContent = meta.hasKey ? "A key is saved." : "No key saved yet.";
    $("#phKeyDel").hidden = !meta.hasKey;
    if (meta.model) $("#phModel").value = meta.model;
  }
  window.addEventListener("hashchange", () => { if (location.hash === "#settings") paintPhone(); });
  ready.then(() => {
    paintPhone();
    $("#phSync").onclick = async () => { $("#phSync").disabled = true; await refresh(); await canvasCheck(true); $("#phSync").disabled = false; window.toast?.("Synced"); };
    $("#phUnpair").onclick = () => { if (confirm("Unpair this phone? Its copy of your data is cleared; your data stays on the PC and in the cloud copy.")) unpaired(); };
    $("#phKeySave").onclick = async () => {
      const v = $("#phKey").value.trim(); if (!v) return toast("Paste your API key first.");
      $("#phKeySave").disabled = true; $("#phKeyState").textContent = "Checking the key with Anthropic…";
      try { await api("setkey", { key: v }); $("#phKey").value = ""; meta.hasKey = true; save(K.meta, meta); await AI.init(); toast("Key saved. The tutor is ready."); }
      catch (e) { toast(e.message); }
      $("#phKeySave").disabled = false; paintPhone();
    };
    $("#phKeyDel").onclick = async () => {
      if (!confirm("Remove your Anthropic API key from Docket's cloud copy? The tutor stops working on the phone until you add one again.")) return;
      try { await api("setkey", { key: "" }); meta.hasKey = false; save(K.meta, meta); await AI.init(); toast("Key removed."); } catch (e) { toast(e.message); }
      paintPhone();
    };
    $("#phModel").onchange = async e => {
      try { const r = await api("settings", { model: e.target.value }); meta.model = r.model; save(K.meta, meta); toast("Tutor model changed."); } catch (err) { toast(err.message); }
    };
  });

  /* ---------- Send to PC ----------
     Pictures (from the camera roll, e.g. ones the Meta glasses saved there) go to the docket-photos cloud
     function; Docket on the PC picks them up within seconds while it's open and shows them in Tutor. They're
     shrunk to at most 2000 px on the long side first (still sharp enough for handwriting) and deleted from
     the cloud once the PC has them. No API key needed, only pairing. */
  const PHOTOS = API.replace(/\/docket$/, "/docket-photos");
  async function shrink(file) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch { const img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); src = img; }
    const w = src.width, h = src.height, k = Math.min(1, 2000 / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    const blob = await new Promise(res => c.toBlob(res, "image/jpeg", 0.85));
    const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
    return String(url).split(",")[1];
  }
  async function sendPhoto(file) {
    const data = await shrink(file);
    for (let tries = 0; ; tries++) {
      try {
        const r = await fetch(PHOTOS, { method: "POST", headers: { "content-type": "application/json", "x-docket-key": key }, body: JSON.stringify({ action: "photo_put", mime: "image/jpeg", data }) });
        const j = await r.json().catch(() => ({}));
        if (r.status === 401) { unpaired(); throw new Error("not paired"); }
        if (!r.ok) throw Object.assign(new Error(j.error || `The cloud answered ${r.status}`), { final: r.status < 500 });
        return;
      } catch (e) { if (e.final || tries >= 2) throw e; await new Promise(res => setTimeout(res, 1500 * (tries + 1))); }
    }
  }
  ready.then(() => {
    const btn = $("#sendPC"), input = $("#sendFile"); if (!btn || !input) return;
    btn.onclick = () => input.click();
    input.onchange = async () => {
      const files = [...input.files].slice(0, 10); input.value = "";
      if (!files.length) return;
      if (input.files?.length > 10) toast("Sending the first 10.");
      btn.disabled = true; let sent = 0;
      try {
        for (const f of files) { btn.textContent = `Sending ${sent + 1} of ${files.length}…`; await sendPhoto(f); sent++; }
        toast(sent > 1 ? `${sent} pictures sent. They'll show in Docket on your PC.` : "Sent. It'll show in Docket on your PC.");
      } catch (e) {
        toast(`${sent ? `${sent} sent, then: ` : "Couldn't send: "}${navigator.onLine ? e.message : "no signal"}`);
      }
      btn.disabled = false; btn.textContent = "📷 Send to PC";
    };
  });

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
