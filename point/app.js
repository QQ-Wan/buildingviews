// Pointing task (ONLINE_STUDY_BUILD_PLAN.md step 2). Built from prototype v8 (user decisions 2026-11-28):
// photos -> answer map after 3 s -> "Did the building itself show you where Photo 2 was taken?" -> click the
// building in Photo 1, then Photo 2. Practice on the practice towers with feedback and a soft gate; then one list
// (57-58 pairs + 4 catch trials); data saved quietly every 15 trials (no break screens); then the questionnaire.
//
// Link parameters: Prolific  ?PROLIFIC_PID=..&STUDY_ID=..&SESSION_ID=..   SONA  ?sona=<id>
// Test links: &test=1 (never counted by the rotation; with &list=L007 a given list), &server=<url> (stand-in receiver).
"use strict";
const Q = new URLSearchParams(location.search);
const POOL = Q.has("sona") ? "sona" : "prolific";
const PID = (POOL === "sona" ? Q.get("sona") : Q.get("PROLIFIC_PID")) || "";
const TEST = Q.get("test") === "1";
const SERVER = Q.get("server") || CFG.receiver;
const OFFLINE = SERVER.indexOf("PASTE") >= 0;           // no receiver yet: test links only, nothing is sent
const SESSION = (Q.get("SESSION_ID") || "") + (Q.get("SESSION_ID") ? "" : "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
const SAVE_EVERY = 15, GATE_GOOD = 2, GATE_DEG = 45, GATE_MAX = 8, MAP_DELAY = 3000;
const app = document.getElementById("app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const nl = s => s.replace(/\n/g, "<br>");
const now = () => performance.now();
const brg = (dx, dy) => (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
const norm = d => ((d + 540) % 360 + 360) % 360 - 180;
const trueDeg = (A, B) => norm(brg(B[0], B[1]) - brg(A[0], A[1]));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- session record ----------
const D = {app: "point", build: "p1", pool: POOL, pid: PID, study: Q.get("STUDY_ID") || "", session: SESSION, test: TEST,
  consent_version: CFG.consentVersion, list_id: null, started: new Date().toISOString(), agreed: null,
  screen: {w: screen.width, h: screen.height, iw: innerWidth, ih: innerHeight, dpr: devicePixelRatio}, ua: navigator.userAgent,
  practice: [], trials: [], fullscreen_exits: [], events: [], sbsod: null, about: null, complete: false, minutes: null};
if (TEST) window.__D = D;   // test links only: lets the browser tests read the record
let agreedAt = 0, inTask = false, quitting = false, aliveTimer = null;
const ev = (what, extra) => D.events.push(Object.assign({t: Math.round(now()), what}, extra || {}));

// ---------- receiver ----------
async function send(kind){
  D.minutes = agreedAt ? Math.round((Date.now() - agreedAt) / 600) / 100 : 0;
  if (OFFLINE){ console.log("[offline] would send", kind, D); return true; }
  const r = await fetch(SERVER, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"},
    body: JSON.stringify({app: "point", pool: POOL, pid: PID, session: SESSION, kind, data: D})});
  const j = await r.json(); if (!j.ok) throw new Error(j.error || "not ok"); return true;
}
const sendQuiet = kind => send(kind).catch(e => ev("send_failed", {kind, err: String(e)}));
function alive(){
  if (OFFLINE || TEST) return;
  const m = Math.round((Date.now() - agreedAt) / 6000) / 10;
  fetch(`${SERVER}?action=alive&app=point&pool=${POOL}&pid=${encodeURIComponent(PID)}&min=${m}&trials=${D.trials.length}`).catch(() => {});
}

// ---------- data ----------
let PRACTICE = [], MASK = {}, LIST = null;
const bitsCache = {};
function onTower(key, c){
  if (!c || !MASK[key]) return false;
  const b = bitsCache[key] || (bitsCache[key] = Uint8Array.from(atob(MASK[key]), ch => ch.charCodeAt(0)));
  const gx = Math.min(159, Math.max(0, Math.floor(c[0] * 160))), gy = Math.min(89, Math.max(0, Math.floor(c[1] * 90))), i = gy * 160 + gx;
  return ((b[i >> 3] >> (7 - (i & 7))) & 1) === 1;
}
const img = k => `../img/${k}.jpg`;
function preload(keys){ keys.forEach(k => { const i = new Image(); i.src = img(k); }); }

// ---------- screens ----------
function screenMsg(html, buttons, left){
  app.innerHTML = `<div class="scroll" style="display:flex;flex:1"><div class="msg${left ? " left" : ""}">${html}<div class="row">${buttons.map((b, i) => `<button class="btn${b.ghost ? " ghost" : ""}" data-i="${i}" type="button">${esc(b.label)}</button>`).join("")}</div></div></div>`;
  app.querySelectorAll("[data-i]").forEach(el => el.onclick = () => buttons[+el.dataset.i].go());
  const f = app.querySelector(".btn:not(.ghost)"); if (f) f.focus();
}
function goFull(){ const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) return el.requestFullscreen().catch(() => {}); return Promise.resolve(); }
let overlayEl = null;
function overlay(html, buttons){
  closeOverlay();
  overlayEl = document.createElement("div"); overlayEl.className = "overlay";
  overlayEl.innerHTML = `<div class="msg">${html}<div class="row">${buttons.map((b, i) => `<button class="btn${b.ghost ? " ghost" : ""}" data-o="${i}" type="button">${esc(b.label)}</button>`).join("")}</div></div>`;
  document.body.appendChild(overlayEl);
  overlayEl.querySelectorAll("[data-o]").forEach(el => el.onclick = () => buttons[+el.dataset.o].go());
}
function closeOverlay(){ if (overlayEl){ overlayEl.remove(); overlayEl = null; } }
document.addEventListener("fullscreenchange", () => {
  if (!inTask || quitting) return;
  if (!document.fullscreenElement){
    D.fullscreen_exits.push({t: Math.round(now()), trial: D.trials.length});
    overlay(`<h1>Full screen was closed</h1><p>The study runs in full screen. Click below to go back.</p>`, [{label: "Back to full screen", go: () => { goFull(); closeOverlay(); }}]);
  } else closeOverlay();
});
document.addEventListener("keydown", e => {
  if (POOL !== "sona" || !agreedAt || quitting || D.complete) return;
  if (e.key === "q" || e.key === "Q"){
    if (e.target.closest && e.target.closest("input,textarea")) return;
    overlay(`<h1>${esc(T.quitAsk)}</h1>`, [{label: "Stop the study", go: quit}, {label: "Continue", ghost: true, go: closeOverlay}]);
  }
});
async function quit(){
  quitting = true; inTask = false; clearInterval(aliveTimer); ev("quit");
  overlay(`<p>${esc(T.saveWait)}</p>`, []);
  for (;;){ try { await send("quit"); break; } catch(e){ await new Promise(r => overlay(`<p>${esc(T.saveFailed)}</p>`, [{label: "Try again", go: r}])); } }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  closeOverlay(); app.innerHTML = `<div class="msg"><p>${nl(T.quitDone)}</p></div>`;
}

// ---------- start ----------
function start(){
  if (innerWidth < 900 && !TEST){ screenMsg(`<p>${esc(T.noComputer)}</p>`, []); return; }
  if (!TEST && (!PID || PID.indexOf("%") >= 0 || /SURVEY_CODE|\{/i.test(PID))){ screenMsg(`<p>${esc(T.badLink)}</p>`, []); return; }
  screenMsg(`<p>${nl(T.welcome(POOL === "sona"))}</p>`, [{label: "Continue", go: () => consent(0)}]);
}
function consent(i){
  const pages = T.consent(POOL === "sona"), last = i === pages.length - 1;
  const btns = [];
  if (i > 0) btns.push({label: "Back", ghost: true, go: () => consent(i - 1)});
  if (last){ btns.push({label: "I agree", go: agreed}); btns.push({label: "I do not agree", ghost: true, go: () => screenMsg(`<p>${nl(T.declined(POOL === "sona"))}</p>`, [])}); }
  else btns.push({label: "Next", go: () => consent(i + 1)});
  screenMsg(`<h1>${esc(T.consentTitle(i + 1))}</h1><div class="consent">${pages[i].split("\n\n").map(par => `<p>${par.replace(/\n/g, "<br>")}</p>`).join("")}</div>`, btns, true);
}
async function agreed(){
  agreedAt = Date.now(); D.agreed = new Date().toISOString(); ev("agreed");
  screenMsg(`<p>Loading the photos…</p>`, []);
  try {
    const idx = await (await fetch("../data/lists.json")).json();
    let listId = null;
    if (OFFLINE || (TEST && Q.get("list"))){
      listId = Q.get("list") && idx.lists.includes(Q.get("list")) ? Q.get("list") : idx.lists[Math.floor(Math.random() * idx.lists.length)];
    } else {
      const r = await (await fetch(`${SERVER}?action=start&app=point&pool=${POOL}&pid=${encodeURIComponent(PID)}&study=${encodeURIComponent(D.study)}&session=${encodeURIComponent(SESSION)}&n=${idx.n}${TEST ? "&test=1" : ""}`)).json();
      if (r.status === "returning"){ screenMsg(`<p>${esc(T.returning)}</p>`, []); return; }
      if (r.status === "other_task"){ screenMsg(`<p>${esc(T.otherTask)}</p>`, []); return; }
      listId = idx.lists[r.cell % idx.n];
    }
    D.list_id = listId;
    const [L, P, Mk] = await Promise.all([fetch(`../data/lists/${listId}.json`).then(r => r.json()), fetch("../data/practice.json").then(r => r.json()), fetch("../data/masks.json").then(r => r.json())]);
    LIST = L; PRACTICE = P.pairs; MASK = Mk;
  } catch(e){
    screenMsg(`<p>The study could not be loaded. Please check your internet connection and reload this page.</p>`, []); ev("load_failed", {err: String(e)}); return;
  }
  aliveTimer = setInterval(alive, 5 * 60 * 1000); alive();
  instructions();
}
function instructions(){
  screenMsg(`<h1>How it works</h1>
    <ol class="steps">
      <li><span>You see two photos of <b>the same building</b>, taken from two different places.</span></li>
      <li><span>A small map appears. It is a view from straight above, like a street map: the square in the middle is the building, and the dashed circle runs around it. You are standing where <b class="c1">Photo 1</b> was taken, the blue dot at the bottom, facing the building.</span></li>
      <li><span>Click on the circle to show where <b class="c2">Photo 2</b> was taken. Left and right are the same as in Photo 1.</span></li>
      <li><span>Say whether the building showed you where Photo 2 was taken. Then click <b>that one building</b>: once in Photo 1, then once in Photo 2.</span></li>
    </ol>
    <p class="note">Only the direction around the building counts, not the distance. Practise as often as you like; after each practice you see the right answer.</p>`,
    [{label: "Go full screen and practise", go: () => { goFull(); inTask = true; practiceNext(); }}]);
}

// ---------- the answer map ----------
const W = 640, H = 440, C = {x: 320, y: 205}, R = 150;   // wide enough for labels beside the dots
const pos = deg => { const a = deg * Math.PI / 180; return {x: C.x - R * Math.sin(a), y: C.y + R * Math.cos(a)}; };
function cone(p, color){
  const ang = Math.atan2(C.x - p.x, -(C.y - p.y)), h = 24 * Math.PI / 180, L = 64;
  return `<path d="M${p.x},${p.y} L${p.x + L * Math.sin(ang - h)},${p.y - L * Math.cos(ang - h)} A${L},${L} 0 0 1 ${p.x + L * Math.sin(ang + h)},${p.y - L * Math.cos(ang + h)} Z" fill="${color}"/>`;
}
// a label sits outside the circle, beside its dot: to the right of dots on the right half, to the left on the left
// half, below or above dots near the bottom or top; 'nudge' moves a second label further out when two dots are close
function camDot(p, fill, label, nudge = 0){
  const dx = p.x - C.x, dy = p.y - C.y, side = Math.abs(dx) > 30;
  const tx = side ? p.x + Math.sign(dx) * (20 + nudge) : p.x, ty = side ? p.y + 5 : p.y + Math.sign(dy || 1) * (32 + nudge);
  return `<circle cx="${p.x}" cy="${p.y}" r="13" fill="${fill}" stroke="var(--ground)" stroke-width="3"/><text x="${tx}" y="${ty}" text-anchor="${side ? (dx > 0 ? "start" : "end") : "middle"}" style="fill:${fill};font-weight:700">${label}</text>`;
}
const near = (a, b) => a && b && Math.hypot(a.x - b.x, a.y - b.y) < 60;
function mapSVG(mine = null, truth = null, interactive = false){
  const P1 = pos(0), m = mine !== null ? pos(mine) : null, t = truth !== null ? pos(truth) : null;
  return `<svg class="tri" id="tri" viewBox="0 0 ${W} ${H}" ${interactive ? 'tabindex="0" role="slider" aria-label="Where Photo 2 was taken"' : 'role="img" aria-label="Answer map"'}>
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="var(--ground)" stroke="var(--line)"/>
    <circle cx="${C.x}" cy="${C.y}" r="${R}" fill="none" stroke="var(--muted)" stroke-width="2.5" stroke-dasharray="6 7" opacity=".7"/>
    ${cone(P1, "var(--cone1)")}${m && !t ? cone(m, "var(--cone2)") : ""}${t ? cone(t, "var(--coneok)") : ""}
    <rect x="${C.x - 17}" y="${C.y - 17}" width="34" height="34" rx="4" fill="var(--bldg)"/>
    <text x="${C.x}" y="${C.y + 40}" text-anchor="middle" style="fill:var(--muted)">the building</text>
    ${camDot(P1, "var(--p1)", "Photo 1")}${t ? camDot(t, "var(--ok)", "right answer", near(t, P1) ? 22 : 0) : ""}${m ? camDot(m, "var(--p2)", t ? "your answer" : "Photo 2", (near(m, P1) || near(m, t)) ? 44 : 0) : ""}</svg>`;
}
const markHTML = (c, n) => c ? `<span class="mark m${n}" style="left:${100 * c[0]}%;top:${100 * c[1]}%"></span>` : "";
function photosHTML(t, cl, show, click){
  return `<div class="pair" id="pics">
    <div class="photo${click ? " clickable" : ""}" data-n="0"><img src="${img(t.p1)}" alt="Photo 1" draggable="false">${show ? `<img class="ol" src="../ol/${esc(t.p1)}.png" alt="">` : ""}<span class="tag">Photo 1</span>${markHTML(cl[0], 1)}</div>
    <div class="photo p2${click ? " clickable" : ""}" data-n="1"><img src="${img(t.p2)}" alt="Photo 2" draggable="false">${show ? `<img class="ol" src="../ol/${esc(t.p2)}.png" alt="">` : ""}<span class="tag">Photo 2</span>${markHTML(cl[1], 2)}</div></div>`;
}
// ---------- one trial ----------
let timers = [];
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
function runTrial(t, phase, done){
  clearTimers();
  const rec = {phase, n: t.n || null, tower: t.tower || null, p1: t.p1, p2: t.p2, cell: t.cell || null, catch: !!t.catch, true_deg: t.true_deg,
    answer_deg: null, error_deg: null, abs_error_deg: null, building_showed: null, click1: null, click2: null, hit1: null, hit2: null,
    rt_map_open: null, rt_first_map: null, rt_confirm: null, rt_question: null, rt_click1: null, rt_click2: null, map_moves: 0, fs_exits: D.fullscreen_exits.length};
  const t0 = now(), cl = [null, null];
  let ans = null, dragging = false;
  app.innerHTML = `<div class="trial">${photosHTML(t, cl, false, false)}
    <div class="answer hide" id="answer"><div class="prompt" id="prompt"></div>
      <div class="stage"><div class="mapcol"><p class="mapcap">Map seen from above. The square is the building.</p><div class="mapwrap" id="mapbox">${mapSVG(null, null, true)}</div></div>
        <div class="panel" id="act"><p class="q">Where was <span class="c2">Photo 2</span> taken?</p><p class="note">Click on the dashed circle around the building. Drag to adjust.</p>
          <div class="key"><span><i class="dot" style="background:var(--p1)"></i>Photo 1: where you stand</span><span><i class="dot" style="background:var(--p2)"></i>Photo 2: your answer</span></div>
          <div><button class="btn" id="ok" disabled type="button">Confirm</button></div></div></div></div></div>
    ${phase === "main" ? `<div class="progress">${t.n} of ${LIST.n_trials}</div>` : ""}`;
  const answer = document.getElementById("answer");
  timers.push(setTimeout(() => { answer.classList.remove("hide"); rec.rt_map_open = Math.round(now() - t0); bindMap(); }, MAP_DELAY));
  function bindMap(){
    const box = document.getElementById("mapbox"), ok = document.getElementById("ok");
    const angleFrom = e => { const r = document.getElementById("tri").getBoundingClientRect(), s = W / r.width;
      return norm(Math.atan2(-((e.clientX - r.left) * s - C.x), (e.clientY - r.top) * s - C.y) * 180 / Math.PI); };
    const set = a => { ans = a; rec.map_moves++; if (rec.rt_first_map === null) rec.rt_first_map = Math.round(now() - t0); box.innerHTML = mapSVG(ans, null, true); ok.disabled = false; attach(); };
    const attach = () => { const svg = document.getElementById("tri");
      svg.addEventListener("pointerdown", e => { e.preventDefault(); dragging = true; set(angleFrom(e)); });
      svg.addEventListener("keydown", e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight"){ e.preventDefault(); set(norm((ans ?? 0) + (e.key === "ArrowLeft" ? 2 : -2))); document.getElementById("tri").focus(); } }); };
    window.onpointermove = e => { if (dragging) set(angleFrom(e)); };
    window.onpointerup = () => { dragging = false; };
    attach();
    ok.onclick = () => { window.onpointermove = null; rec.rt_confirm = Math.round(now() - t0); question(); };
  }
  function question(){
    document.getElementById("act").innerHTML = `<p class="q">Did the building itself show you where <span class="c2">Photo 2</span> was taken?</p>
      <div class="conf">${["No, I guessed", "A little", "Fairly well", "Clearly"].map((s, i) => `<button type="button" data-c="${i + 1}">${s}</button>`).join("")}</div>`;
    app.querySelectorAll(".conf button").forEach(b => b.onclick = () => { rec.building_showed = +b.dataset.c; rec.rt_question = Math.round(now() - t0); clicks(); });
  }
  function clicks(){
    answer.classList.add("hide");
    const pr = document.getElementById("prompt");
    const say = () => { pr.innerHTML = cl[0] === null
        ? `<p class="q">Click the <u>one</u> building that is in both photos. First click it once in <span class="c1">Photo 1</span>.</p><p class="note">Clicking again moves your mark.</p>`
        : `<p class="q">Now click the same building once in <span class="c2">Photo 2</span>.</p><p class="note">Clicking again moves your mark.</p>`; };
    const pics = () => { const old = document.getElementById("pics"); old.outerHTML = photosHTML(t, cl, false, true); document.getElementById("pics").onclick = onClick; };
    function onClick(e){
      const ph = e.target.closest(".photo"); if (!ph) return;
      const n = +ph.dataset.n; if (n === 1 && cl[0] === null) return;
      const r = ph.getBoundingClientRect(); cl[n] = [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)];
      if (n === 0) rec.rt_click1 = Math.round(now() - t0); else rec.rt_click2 = Math.round(now() - t0);
      pics(); say();
      if (cl[0] && cl[1]){ clearTimers(); timers.push(setTimeout(finish, 500)); }
    }
    pics(); say();
  }
  function finish(){
    rec.answer_deg = ans === null ? null : Math.round(ans * 10) / 10;
    rec.error_deg = ans === null ? null : Math.round(norm(ans - t.true_deg) * 10) / 10;
    rec.abs_error_deg = rec.error_deg === null ? null : Math.abs(rec.error_deg);
    rec.click1 = cl[0]; rec.click2 = cl[1]; rec.hit1 = onTower(t.p1, cl[0]); rec.hit2 = onTower(t.p2, cl[1]);
    rec.fs_exits = D.fullscreen_exits.length - rec.fs_exits; rec.time_ms = Math.round(now() - t0);
    done(rec, cl);
  }
}

// ---------- practice ----------
let pqueue = [], nPrac = 0, nGood = 0;
function practicePair(){
  if (!pqueue.length){
    const idx = PRACTICE.map((_, i) => i);
    pqueue = nPrac === 0 ? shuffle(idx.filter(i => PRACTICE[i].easy)).concat(shuffle(idx.filter(i => !PRACTICE[i].easy))) : shuffle(idx);
  }
  const p = PRACTICE[pqueue.shift()], sw = Math.random() < .5;
  const A = sw ? p.B : p.A, B = sw ? p.A : p.B;
  return {p1: sw ? p.b : p.a, p2: sw ? p.a : p.b, true_deg: Math.round(trueDeg(A, B) * 10) / 10, tower: null};
}
function practiceNext(){
  const t = practicePair();
  runTrial(t, "practice", (rec, cl) => {
    D.practice.push(rec); nPrac++;
    if (rec.abs_error_deg !== null && rec.abs_error_deg <= GATE_DEG) nGood++;
    const canStart = nGood >= GATE_GOOD || nPrac >= GATE_MAX, err = rec.abs_error_deg;
    const verdict = err === null ? "No answer" : err <= 20 ? "Well done" : err <= GATE_DEG ? "Close" : "Not quite";
    const tip = err !== null && err > 120 ? `<p class="note"><b>Tip:</b> you chose the opposite side. Photo 2's camera stood at the green spot, looking across the building. Things you see <i>behind</i> the building in Photo 2 are on the far side from that camera.</p>` : "";
    const found = rec.hit1 && rec.hit2 ? `<p class="hit yes">You found the building in both photos.</p>`
      : `<p class="hit no">The shared building is outlined in yellow. Your click ${!rec.hit1 && !rec.hit2 ? "in both photos was" : !rec.hit1 ? "in Photo 1 was" : "in Photo 2 was"} on something else.</p>`;
    app.innerHTML = `<div class="trial fbk">${photosHTML(t, cl, true, false)}
      <div class="answer"><div class="mapcol"><p class="mapcap">Map seen from above. The square is the building.</p><div class="mapwrap">${mapSVG(rec.answer_deg, t.true_deg)}</div></div>
        <div class="panel"><p class="q">${verdict}${err !== null ? ` &nbsp;<span class="big">${Math.round(err)}°</span> off` : ""}</p>${found}${tip}
          <div class="key"><span><i class="dot" style="background:var(--ok)"></i>Right answer</span><span><i class="dot" style="background:var(--p2)"></i>Your answer</span></div>
          <p class="note">${canStart ? "You can start the task now, or keep practising." : `To start, get ${GATE_GOOD} answers within ${GATE_DEG}° (you have ${nGood}).`}</p>
          <div class="row" style="justify-content:flex-start"><button class="btn" id="again" type="button">Practise again</button><button class="btn ghost" id="ready" type="button" ${canStart ? "" : "disabled"}>Start the task</button></div></div></div></div>`;
    document.getElementById("again").onclick = practiceNext;
    document.getElementById("again").focus();
    document.getElementById("ready").onclick = () => {
      ev("practice_done", {n: nPrac, good: nGood}); sendQuiet("partial");
      screenMsg(`<h1>The task starts now</h1><p class="note">It works the same way, but without the right answer afterwards. Each building appears only once.</p>`,
        [{label: "Start", go: () => mainNext(0)}]);
    };
  });
}

// ---------- main trials ----------
function mainNext(i){
  if (i >= LIST.trials.length){ inTask = false; ev("trials_done"); sendQuiet("partial"); questionnaire(); return; }
  if (i > 0 && i % SAVE_EVERY === 0 && !mainNext.br?.[i]){
    (mainNext.br = mainNext.br || {})[i] = true; sendQuiet("partial");
  }   // user 2026-11-29: no break screens; the data are still saved quietly every SAVE_EVERY trials
  const t = LIST.trials[i];
  const nx = LIST.trials[i + 1]; if (nx) preload([nx.p1, nx.p2]);
  runTrial(t, "main", rec => { D.trials.push(rec); mainNext(i + 1); });
}

// ---------- questionnaire ----------
function questionnaire(){
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  app.innerHTML = `<div class="scroll" style="flex:1"><div class="msg left"><h1>Your sense of direction</h1><p>${esc(T.sbsodIntro)}</p>
    <div class="form">${T.sbsod.map((s, i) => `<div class="item" role="radiogroup" aria-label="${esc(s)}"><b>${i + 1}. ${esc(s)}</b>
      <div class="lik">${[1, 2, 3, 4, 5, 6, 7].map(v => `<label><input type="radio" name="s${i}" value="${v}">${v}</label>`).join("")}</div>
      <div class="ends"><span>strongly agree</span><span>strongly disagree</span></div></div>`).join("")}</div>
    <p class="warn" id="miss" hidden>Please answer every statement.</p><button class="btn" id="nx" type="button">Next</button></div></div>`;
  document.getElementById("nx").onclick = () => {
    const a = T.sbsod.map((_, i) => { const r = app.querySelector(`input[name=s${i}]:checked`); return r ? +r.value : null; });
    if (a.includes(null)){ document.getElementById("miss").hidden = false; return; }
    D.sbsod = a; about();
  };
}
function about(){
  app.innerHTML = `<div class="scroll" style="flex:1"><div class="msg left"><h1>About you</h1><div class="form">${T.about.map(q => `<div class="item"><b>${esc(q.q)}</b>${
      q.type === "number" ? `<input type="number" id="a_${q.id}" min="18" max="99" style="max-width:8rem">`
    : q.type === "text" ? `<textarea id="a_${q.id}" rows="3" maxlength="1000"></textarea>`
    : `<div class="opts">${q.opts.map(o => `<label><input type="radio" name="a_${q.id}" value="${esc(o)}">${esc(o)}</label>`).join("")}</div>`}</div>`).join("")}</div>
    <p class="warn" id="miss" hidden>Please answer every question on this page.</p><button class="btn" id="nx" type="button">Finish</button></div></div>`;
  document.getElementById("nx").onclick = () => {
    const out = {}; let miss = false, badAge = false;
    for (const q of T.about){
      let v = null;
      if (q.type === "number" || q.type === "text"){ v = document.getElementById("a_" + q.id).value.trim(); if (q.type === "number") v = v === "" ? null : +v; }
      else { const r = app.querySelector(`input[name=a_${q.id}]:checked`); v = r ? r.value : null; }
      if (!q.optional && (v === null || v === "")) miss = true;
      else if (q.type === "number" && v !== null && (!Number.isInteger(v) || v < 18 || v > 99)) badAge = true;   // e.g. a birth year typed as the age
      out[q.id] = v;
    }
    const mEl = document.getElementById("miss");
    if (miss || badAge){ mEl.textContent = miss ? "Please answer every question on this page." : "Please enter your age in years, as a whole number from 18 to 99."; mEl.hidden = false; return; }
    D.about = out; finishAll();
  };
}
async function finishAll(){
  D.complete = true; clearInterval(aliveTimer); ev("complete");
  screenMsg(`<p>${esc(T.saveWait)}</p>`, []);
  for (;;){ try { await send("final"); break; } catch(e){ await new Promise(r => screenMsg(`<p>${esc(T.saveFailed)}</p>${POOL === "prolific" ? `<p>Your completion code is <b>${esc(CFG.prolificCode)}</b>.</p>` : ""}`, [{label: "Try again", go: r}])); } }
  if (POOL === "sona") screenMsg(`<p>${nl(T.doneSona)}</p>`, [{label: "Return to SONA", go: () => { location.href = CFG.sonaCreditUrl + encodeURIComponent(PID); }}]);
  else screenMsg(`<p>${nl(T.doneProlific(esc(CFG.prolificCode)))}</p>`, [{label: "Return to Prolific", go: () => { location.href = "https://app.prolific.com/submissions/complete?cc=" + encodeURIComponent(CFG.prolificCode); }}]);
}
start();
