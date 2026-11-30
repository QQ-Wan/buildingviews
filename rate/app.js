// Rating task (ONLINE_STUDY_BUILD_PLAN.md step 4; user 2026-11-28: one assigned question per rater, pairwise
// comparison). Built from the rater prototype v2: definition with an example pair, 3 practice pairs with feedback,
// a check pair (explanation again if missed), then about 250 (first 16 lists) or 354-367 comparisons (lists _101 on, 2026-11-30) with 8 or 12 attention checks, data saved quietly every 65 (no break screens).
//
// Link parameters as in the pointing task (Prolific / ?sona=<id>; &test=1, &list=salience_001, &server=<url>).
"use strict";
const Q = new URLSearchParams(location.search);
const POOL = Q.has("sona") ? "sona" : "prolific";
const PID = (POOL === "sona" ? Q.get("sona") : Q.get("PROLIFIC_PID")) || "";
const TEST = Q.get("test") === "1";
const SERVER = Q.get("server") || CFG.receiver;
const OFFLINE = SERVER.indexOf("PASTE") >= 0;
const SESSION = Q.get("SESSION_ID") || ("s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
const SAVE_EVERY = 65;
const app = document.getElementById("app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const nl = s => s.replace(/\n/g, "<br>");
const now = () => performance.now();
const img = k => `../img/${k}.jpg`;

const QS = {
  salience: {arrow: true, title: "Which building stands out more?",
    def: "You will see two street photos side by side. In each, a yellow arrow marks one building. Click the photo whose marked building stands out more from everything around it. A building can stand out because of its size, shape, colour or brightness, or because it rises above the skyline. Judge only what the photo shows, not whether you like the building or know it.",
    exA: "Stands out: tall, alone against the sky", exB: "Does not stand out: hidden or blending in with its surroundings"},
  clutter: {arrow: false, title: "Which scene is busier?",
    def: "You will see two street photos side by side. Click the photo whose whole scene is busier: more separate things, and more varied colours, edges and shapes. Judge the whole photo, not any one building.",
    exA: "Busy: cars, trees, signs, many facades", exB: "Plain: a few large, simple areas"},
  shape: {arrow: true, title: "Which building has the more unusual shape?",
    def: "You will see two street photos side by side. In each, a yellow arrow marks one building. Click the photo whose marked building has the more unusual shape. A plain box is the least unusual. Setbacks, slanted or curved parts, towers, spires and a distinctive top make a shape more unusual. Judge the shape only, not the colour or the size.",
    exA: "Unusual shape: spires and a gabled hall", exB: "Plain box"},
};

const D = {app: "rate", build: "r1", pool: POOL, pid: PID, study: Q.get("STUDY_ID") || "", session: SESSION, test: TEST,
  consent_version: CFG.consentVersion, list_id: null, question: null, started: new Date().toISOString(), agreed: null,
  screen: {w: screen.width, h: screen.height, iw: innerWidth, ih: innerHeight, dpr: devicePixelRatio}, ua: navigator.userAgent,
  practice: [], trials: [], fullscreen_exits: [], events: [], about: null, complete: false, minutes: null};
if (TEST) window.__D = D;
let agreedAt = 0, inTask = false, quitting = false, aliveTimer = null, LIST = null, MARKS = {}, ANCH = null, QD = null;
const ev = (what, extra) => D.events.push(Object.assign({t: Math.round(now()), what}, extra || {}));

async function send(kind){
  D.minutes = agreedAt ? Math.round((Date.now() - agreedAt) / 600) / 100 : 0;
  if (OFFLINE){ console.log("[offline] would send", kind, D); return true; }
  const r = await fetch(SERVER, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"},
    body: JSON.stringify({app: "rate", pool: POOL, pid: PID, session: SESSION, kind, data: D})});
  const j = await r.json(); if (!j.ok) throw new Error(j.error || "not ok"); return true;
}
const sendQuiet = kind => send(kind).catch(e => ev("send_failed", {kind, err: String(e)}));
function alive(){
  if (OFFLINE || TEST) return;
  fetch(`${SERVER}?action=alive&app=rate&pool=${POOL}&pid=${encodeURIComponent(PID)}&min=${Math.round((Date.now() - agreedAt) / 6000) / 10}&trials=${D.trials.length}`).catch(() => {});
}
function preload(keys){ keys.forEach(k => { const i = new Image(); i.src = img(k); }); }

function screenMsg(html, buttons, left){
  app.innerHTML = `<div class="scroll" style="display:flex;flex:1"><div class="msg${left ? " left" : ""}">${html}<div class="row">${buttons.map((b, i) => `<button class="btn${b.ghost ? " ghost" : ""}" data-i="${i}" type="button">${esc(b.label)}</button>`).join("")}</div></div></div>`;
  app.querySelectorAll("[data-i]").forEach(el => el.onclick = () => buttons[+el.dataset.i].go());
  const f = app.querySelector(".btn:not(.ghost)"); if (f) f.focus();
}
function goFull(){ const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) return el.requestFullscreen().catch(() => {}); return Promise.resolve(); }
let overlayEl = null;
function overlay(html, buttons){
  closeOverlay(); overlayEl = document.createElement("div"); overlayEl.className = "overlay";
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
let pickKey = null;
document.addEventListener("keydown", e => {
  if (pickKey && !overlayEl && (e.key === "ArrowLeft" || e.key === "ArrowRight")){ e.preventDefault(); pickKey(e.key === "ArrowLeft" ? 0 : 1); return; }
  if (POOL !== "sona" || !agreedAt || quitting || D.complete) return;
  if ((e.key === "q" || e.key === "Q") && !(e.target.closest && e.target.closest("input,textarea")))
    overlay(`<h1>${esc(T.quitAsk)}</h1>`, [{label: "Stop the study", go: quit}, {label: "Continue", ghost: true, go: closeOverlay}]);
});
async function quit(){
  quitting = true; inTask = false; clearInterval(aliveTimer); ev("quit"); overlay(`<p>${esc(T.saveWait)}</p>`, []);
  for (;;){ try { await send("quit"); break; } catch(e){ await new Promise(r => overlay(`<p>${esc(T.saveFailed)}</p>`, [{label: "Try again", go: r}])); } }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  closeOverlay(); app.innerHTML = `<div class="msg"><p>${nl(T.quitDone)}</p></div>`;
}

function start(){
  if (innerWidth < 900 && !TEST){ screenMsg(`<p>${esc(T.noComputer)}</p>`, []); return; }
  if (!TEST && (!PID || PID.indexOf("%") >= 0 || /SURVEY_CODE|\{/i.test(PID))){ screenMsg(`<p>${esc(T.badLink)}</p>`, []); return; }
  screenMsg(`<p>${nl(T.welcome(POOL === "sona"))}</p>`, [{label: "Continue", go: () => consent(0)}]);
}
function consent(i){
  const pages = T.consent(POOL === "sona"), last = i === pages.length - 1, btns = [];
  if (i > 0) btns.push({label: "Back", ghost: true, go: () => consent(i - 1)});
  if (last){ btns.push({label: "I agree", go: agreed}); btns.push({label: "I do not agree", ghost: true, go: () => screenMsg(`<p>${nl(T.declined(POOL === "sona"))}</p>`, [])}); }
  else btns.push({label: "Next", go: () => consent(i + 1)});
  screenMsg(`<h1>${esc(T.consentTitle(i + 1))}</h1><div class="consent">${pages[i].split("\n\n").map(par => `<p>${par.replace(/\n/g, "<br>")}</p>`).join("")}</div>`, btns, true);
}
async function agreed(){
  agreedAt = Date.now(); D.agreed = new Date().toISOString(); ev("agreed");
  screenMsg(`<p>Loading the photos…</p>`, []);
  try {
    const idx = await (await fetch("../data/rate/index.json")).json();
    let listId = null;
    if (OFFLINE || (TEST && Q.get("list"))){
      listId = Q.get("list") && idx.order.includes(Q.get("list")) ? Q.get("list") : idx.order[Math.floor(Math.random() * idx.order.length)];
    } else {
      const r = await (await fetch(`${SERVER}?action=start&app=rate&pool=${POOL}&pid=${encodeURIComponent(PID)}&study=${encodeURIComponent(D.study)}&session=${encodeURIComponent(SESSION)}&n=${idx.order.length}${TEST ? "&test=1" : ""}`)).json();
      if (r.status === "returning"){ screenMsg(`<p>${esc(T.returning)}</p>`, []); return; }
      if (r.status === "other_task"){ screenMsg(`<p>${esc(T.otherTask)}</p>`, []); return; }
      listId = idx.order[r.cell % idx.order.length];
    }
    const [L, Mk, An] = await Promise.all([fetch(`../data/rate/${listId}.json`).then(r => r.json()), fetch("../data/rate/marks.json").then(r => r.json()), fetch("../data/rate/anchors.json").then(r => r.json())]);
    LIST = L; MARKS = Mk; D.list_id = listId; D.question = L.question; QD = QS[L.question]; ANCH = An[L.question];
  } catch(e){ screenMsg(`<p>The study could not be loaded. Please check your internet connection and reload this page.</p>`, []); ev("load_failed", {err: String(e)}); return; }
  aliveTimer = setInterval(alive, 5 * 60 * 1000); alive();
  preload([...ANCH.low, ...ANCH.high]);
  definition();
}

function photo(k){
  const m = MARKS[k];
  return `<div class="ph"><img src="${img(k)}" alt="Street photo" draggable="false">${QD.arrow && m ? `<span class="arrow" style="left:${100 * m[0]}%;top:${Math.max(100 * m[1], 6)}%"></span>` : ""}</div>`;
}
function definition(){
  screenMsg(`<span class="eyebrow">Your question</span><h1>${esc(QD.title)}</h1><p>${esc(QD.def)}</p>
    <div class="two"><div class="ex">${photo(ANCH.high[0])}<span class="lab">${esc(QD.exA)}</span></div><div class="ex">${photo(ANCH.low[0])}<span class="lab">${esc(QD.exB)}</span></div></div>
    <p class="note">In this example the left photo is the answer.</p>`, [{label: "Go full screen and try three practice pairs", go: () => { goFull(); inTask = true; practice(0); }}], true);
}
// practice and check pairs: clear-cut pairs from the example photos; "more" is the high one
function practice(i){
  // with 4 examples per end (stands out): definition uses the first pair, practice the next three, the check mixes them;
  // with 2 per end: the four combinations
  const h = ANCH.high, l = ANCH.low;
  const P = h.length >= 4 && l.length >= 4 ? [[h[1], l[1]], [h[2], l[2]], [h[3], l[3]], [h[0], l[2]]]
    : [[h[1], l[1]], [h[0], l[1]], [h[1], l[0]], [h[0], l[0]]];
  const isCheck = i === 3, p = P[i];
  compare({a: p[0], b: p[1], more: p[0]}, isCheck ? "Quick check" : `Practice ${i + 1} of 3`, (rec, side) => {
    D.practice.push(rec);
    const right = rec.chosen === rec.more;
    const msg = isCheck ? (right ? "Right. Now the real pairs start." : "Most people pick the other photo. Here is the question again: " + QD.def)
      : (right ? "Yes. Most people pick this one." : "Most people pick the other photo, marked in green. " + QD.exA + ".");
    showFeedback(right, msg, () => {
      if (!isCheck) practice(i + 1);
      else if (right) screenMsg(`<h1>Now the real pairs</h1><p>There is no feedback from here on, and no right or wrong answer: we want your impression. If the two look about equal, pick the one that is even slightly more. Use the mouse or the arrow keys ← →.</p>`, [{label: "Start", go: () => main(0)}]);
      else practice(3);
    }, isCheck && !right ? "Try again" : "Next");
  }, true);
}
let fbCb = null;
function showFeedback(right, msg, go, label){
  const fb = document.getElementById("fb");
  fb.innerHTML = `<p class="fbk${right ? "" : " warn"}">${esc(msg)}</p><button class="btn" id="fbn" type="button">${esc(label)}</button>`;
  document.getElementById("fbn").onclick = go; document.getElementById("fbn").focus();
}
function compare(t, label, done, feedback){
  const sw = Math.random() < .5, L = sw ? t.b : t.a, Rt = sw ? t.a : t.b, t0 = now();
  app.innerHTML = `<div class="cmp"><div class="head"><span class="eyebrow">${esc(label)}</span><h1>${esc(QD.title)}</h1></div>
    <div class="two big">${[L, Rt].map((k, i) => `<button class="pick" type="button" data-i="${i}" aria-label="${i ? "Right" : "Left"} photo">${photo(k)}<span>${i ? "Right →" : "← Left"}</span></button>`).join("")}</div>
    <div id="fb" class="fbrow"></div></div>`;
  let picked = false;
  const choose = i => {
    if (picked) return; picked = true; pickKey = null;
    const chosen = i ? Rt : L;
    app.querySelectorAll(".pick")[i].classList.add("chosen");
    if (feedback && t.more){ app.querySelectorAll(".pick")[[L, Rt].indexOf(t.more)].classList.add("right"); }
    const rec = {left: L, right: Rt, chosen, side: i ? "right" : "left", rt: Math.round(now() - t0), check: !!t.check, more: t.more || null};
    done(rec, i);
  };
  app.querySelectorAll(".pick").forEach(b => b.onclick = () => choose(+b.dataset.i));
  pickKey = choose;
}
function main(i){
  const T_ = LIST.trials;
  if (i >= T_.length){ inTask = false; ev("trials_done"); sendQuiet("partial"); about(); return; }
  if (i > 0 && i % SAVE_EVERY === 0 && !(main.br || {})[i]){
    (main.br = main.br || {})[i] = true; sendQuiet("partial");
  }   // user 2026-11-29: no break screens; the data are still saved quietly every SAVE_EVERY comparisons
  const nx = T_[i + 1]; if (nx) preload([nx.a, nx.b]);
  compare(T_[i], `Pair ${i + 1} of ${T_.length}`, rec => { rec.n = i + 1; D.trials.push(rec); setTimeout(() => main(i + 1), 150); }, false);
}
function about(){
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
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
