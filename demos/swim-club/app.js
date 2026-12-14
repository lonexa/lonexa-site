import { CLUB, familyArt, seedState } from "./data.js";
import { SHEET_URL, SHEET_KEY } from "./config.js";
import {
  dayKey, searchFamilies, gateStatus, guestSplit, checkIn, undoCheckIn, adjustGuestPasses,
  daySummary, seasonGuestTotals, validateRenewal, queueRenewal, markSent, RENEWAL_TYPES, GUEST_FEE,
} from "./logic.js";

const KEY = "bramble-demo-v1";
const $ = (s, el = document) => el.querySelector(s);
const view = $("#view"), sheet = $("#sheet");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const photoOf = (f) => f.photo || familyArt(f);
const money = (n) => `$${n.toLocaleString("en-US")}`;
const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

let state = load();
let gateQuery = "", memberQuery = "";

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.version === 1) return s; } catch { /* fall through */ }
  return seedState();
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); renderSync(); }
function set(next) { state = next; save(); }

/* ---------- sync to the club's Google Sheet ---------- */
let syncing = false;
async function sync() {
  renderSync();
  if (!SHEET_URL || syncing || !navigator.onLine || !state.outbox.length) return;
  syncing = true; renderSync();
  try {
    const batch = state.outbox.slice(0, 50);
    // text/plain keeps this a "simple" request, so Apps Script doesn't need a CORS preflight.
    const res = await fetch(SHEET_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ key: SHEET_KEY, items: batch }) });
    const out = await res.json();
    if (out.ok) set(markSent(state, out.saved || batch.map((b) => b.id)));
  } catch { /* stay queued; retried on the next change or when the phone comes back online */ }
  syncing = false; renderSync();
  if (state.outbox.length && navigator.onLine) setTimeout(sync, 1500);
}
function renderSync() {
  const n = state.outbox.length, online = navigator.onLine;
  const pill = $("#sync");
  pill.dataset.state = !online ? "offline" : !SHEET_URL ? "demo" : n ? "pending" : "ok";
  $("#sync-text").textContent = !online ? `Offline · ${n} saved here` : syncing ? "Syncing…" : !SHEET_URL ? `Demo · ${n} on this phone` : n ? `${n} to sync` : "Synced";
}
$("#sync").addEventListener("click", () => {
  const n = state.outbox.length;
  openSheet(`<h2>Sync</h2>
    <p>${navigator.onLine ? "This phone is online." : "This phone is <b>offline</b>. The gate keeps working: check-ins are saved on the phone and sent when the signal comes back."}</p>
    <p>${SHEET_URL ? `${n} item${n === 1 ? "" : "s"} waiting to go to the club's Google Sheet.` : `Demo mode: this copy isn't connected to a Google Sheet, so ${n} item${n === 1 ? " stays" : "s stay"} on this phone. A real club's copy sends check-ins, guest passes and renewals to a Sheet in the club's own Google account.`}</p>
    ${state.lastSync ? `<p class="muted">Last sync ${new Date(state.lastSync).toLocaleString()}</p>` : ""}
    <div class="row"><button class="btn ghost" data-close>Close</button><button class="btn danger" id="reset">Reset demo data</button></div>`);
  $("#reset", sheet).onclick = () => { if (confirm("Put the demo back to its starting members?")) { set(seedState()); closeSheet(); route(); } };
});
addEventListener("online", sync);
addEventListener("offline", renderSync);

/* ---------- dialog helper ---------- */
function openSheet(html) {
  sheet.innerHTML = `<div class="sheet-body">${html}</div>`;
  sheet.querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeSheet));
  sheet.showModal();
}
function closeSheet() { sheet.close(); }
sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); });

function toast(msg, kind = "ok") {
  const t = document.createElement("div");
  t.className = `toast ${kind}`; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

/* ---------- views ---------- */
const badge = (f) => {
  const s = gateStatus(f, dayKey());
  return s.ok ? `<span class="badge ok">Active</span>` : `<span class="badge no">${f.status === "unpaid" ? "Unpaid" : f.status === "suspended" ? "On hold" : "Expired"}</span>`;
};

function familyRow(f, action) {
  return `<li><button class="fam" data-${action}="${f.id}" id="${action}-${f.number}">
    <img src="${photoOf(f)}" alt="Photo of the ${esc(f.name)} family" loading="lazy">
    <span class="who"><strong>${esc(f.name)}</strong><span>#${f.number} · ${esc(f.people.map((p) => p.name).join(", "))}</span></span>
    <span class="side">${badge(f)}<small>${f.guestPassesLeft} guest pass${f.guestPassesLeft === 1 ? "" : "es"}</small></span>
  </button></li>`;
}

function renderGate() {
  const today = dayKey(), sum = daySummary(state, today);
  const list = searchFamilies(state.families, gateQuery);
  const log = state.checkins.filter((c) => c.day === today).slice(0, 30);
  view.innerHTML = `<section class="gate">
    <div class="stats"><div><b>${sum.people}</b><span>in today</span></div><div><b>${sum.visits}</b><span>check-ins</span></div><div><b>${sum.guests}</b><span>guests</span></div><div><b>${money(sum.fees)}</b><span>guest fees</span></div></div>
    <label class="search"><span class="sr">Find a member</span><input id="gate-q" type="search" inputmode="search" autocomplete="off" placeholder="Name or member #" value="${esc(gateQuery)}"></label>
    <ul class="fams">${list.map((f) => familyRow(f, "checkin")).join("") || `<li class="empty">No member matches “${esc(gateQuery)}”. Check the spelling, or ask for their member number.</li>`}</ul>
    <h2 class="sub">Today at the gate</h2>
    <ul class="log">${log.map((c) => `<li><span><b>${time(c.at)}</b> ${esc(c.family)} #${c.number}</span><span>${esc(c.members.join(", "))}${c.guests ? ` + ${c.guests} guest${c.guests > 1 ? "s" : ""}${c.fee ? ` (${money(c.fee)} ${esc(c.payMethod)})` : ""}` : ""}</span><button class="link" data-undo="${c.id}">Undo</button></li>`).join("") || `<li class="empty">No one checked in yet today.</li>`}</ul>
  </section>`;
  const q = $("#gate-q");
  q.oninput = () => { gateQuery = q.value; const pos = q.selectionStart; renderGate(); const n = $("#gate-q"); n.focus(); n.setSelectionRange(pos, pos); };
  view.querySelectorAll("[data-checkin]").forEach((b) => (b.onclick = () => openCheckIn(b.dataset.checkin)));
  view.querySelectorAll("[data-undo]").forEach((b) => (b.onclick = () => { set(undoCheckIn(state, b.dataset.undo)); toast("Check-in removed"); renderGate(); }));
}

function openCheckIn(id) {
  const f = state.families.find((x) => x.id === id);
  const st = gateStatus(f, dayKey());
  if (!st.ok) {
    openSheet(`<div class="pass-mini"><img src="${photoOf(f)}" alt=""><div><h2>${esc(f.name)} #${f.number}</h2><p class="stop">${esc(st.reason)}</p></div></div>
      <p>Don't admit yet. Ask them to settle up with the board. They can renew on the Renew tab right now from their own phone.</p>
      <div class="row"><button class="btn" data-close>OK</button></div>`);
    return;
  }
  let guests = 0;
  const draw = () => {
    const split = guestSplit(f, guests);
    $("#guest-n", sheet).textContent = guests;
    $("#guest-note", sheet).innerHTML = guests ? `${split.free} free pass${split.free === 1 ? "" : "es"}${split.paid ? ` + <b>${split.paid} paid (${money(split.fee)})</b>` : ""}` : `${f.guestPassesLeft} free guest pass${f.guestPassesLeft === 1 ? "" : "es"} left`;
    $("#pay", sheet).hidden = !split.paid;
  };
  openSheet(`<div class="pass-mini"><img src="${photoOf(f)}" alt="Photo of the ${esc(f.name)} family"><div><h2>${esc(f.name)} #${f.number}</h2><p class="go">Active · ${esc(RENEWAL_TYPES[f.type]?.label || f.type)}</p></div></div>
    <fieldset class="who-here"><legend>Who's here? Match faces to the photo</legend>
      ${f.people.map((p) => `<label><input type="checkbox" name="p" value="${p.id}" checked> ${esc(p.name)} <small>${p.kind}</small></label>`).join("")}
    </fieldset>
    <div class="guests"><span>Guests</span><button type="button" class="round" id="g-minus" aria-label="One fewer guest">−</button><b id="guest-n">0</b><button type="button" class="round" id="g-plus" aria-label="One more guest">+</button></div>
    <p class="muted" id="guest-note"></p>
    <fieldset id="pay" class="pay" hidden><legend>Collected at the gate ($${GUEST_FEE} per guest)</legend>
      <label><input type="radio" name="pay" value="cash"> Cash</label><label><input type="radio" name="pay" value="venmo"> Venmo</label><label><input type="radio" name="pay" value="charge"> Bill the account</label>
    </fieldset>
    <p class="err" id="ci-err" role="alert"></p>
    <div class="row"><button class="btn ghost" data-close>Cancel</button><button class="btn big" id="ci-go">Check in</button></div>`);
  $("#g-plus", sheet).onclick = () => { guests = Math.min(20, guests + 1); draw(); };
  $("#g-minus", sheet).onclick = () => { guests = Math.max(0, guests - 1); draw(); };
  draw();
  $("#ci-go", sheet).onclick = () => {
    const present = [...sheet.querySelectorAll("input[name=p]:checked")].map((i) => i.value);
    const payMethod = sheet.querySelector("input[name=pay]:checked")?.value || "";
    try {
      const { state: next, entry } = checkIn(state, id, { present, guests, payMethod });
      set(next); closeSheet(); gateQuery = ""; renderGate(); sync();
      toast(`✓ ${entry.family}: ${entry.members.length + entry.guests} in`);
    } catch (e) { $("#ci-err", sheet).textContent = e.message; }
  };
}

function renderMembers() {
  const list = searchFamilies(state.families, memberQuery);
  const paid = state.families.filter((f) => f.status === "paid").length;
  view.innerHTML = `<section>
    <h1>Members</h1>
    <p class="muted">${state.families.length} memberships · ${paid} paid · ${state.families.reduce((n, f) => n + f.people.length, 0)} people. Tap a family to open their photo pass.</p>
    <label class="search"><span class="sr">Search members</span><input id="mem-q" type="search" autocomplete="off" placeholder="Search name or #" value="${esc(memberQuery)}"></label>
    <ul class="fams">${list.map((f) => familyRow(f, "pass")).join("")}</ul>
  </section>`;
  const q = $("#mem-q");
  q.oninput = () => { memberQuery = q.value; const pos = q.selectionStart; renderMembers(); const n = $("#mem-q"); n.focus(); n.setSelectionRange(pos, pos); };
  view.querySelectorAll("[data-pass]").forEach((b) => (b.onclick = () => (location.hash = `#pass/${b.dataset.pass}`)));
}

let clockTimer;
function renderPass(id) {
  const f = state.families.find((x) => x.id === id);
  if (!f) { location.hash = "#members"; return; }
  const st = gateStatus(f, dayKey());
  view.innerHTML = `<section class="pass-wrap">
    <a class="back" href="#members">‹ Members</a>
    <article class="pass ${st.ok ? "" : "bad"}" aria-label="Membership pass">
      <header><img src="icons/icon.svg" alt="" width="28" height="28"><span>${esc(CLUB.name)}</span><b>${CLUB.season}</b></header>
      <img class="photo" src="${photoOf(f)}" alt="Photo of the ${esc(f.name)} family">
      <h1>${esc(f.name)} family</h1>
      <p class="num">Member #${f.number} · ${esc(RENEWAL_TYPES[f.type]?.label || f.type)}</p>
      <ul class="people">${f.people.map((p) => `<li>${esc(p.name)}</li>`).join("")}</ul>
      <div class="live" aria-live="off"><span class="wave"></span><span id="clock"></span></div>
      <p class="state">${st.ok ? "Valid today" : esc(st.reason)} · ${f.guestPassesLeft} guest pass${f.guestPassesLeft === 1 ? "" : "es"} left</p>
    </article>
    <p class="muted center">The moving wave and live clock show the guard it's the real pass, not a screenshot.</p>
    <div class="row center"><button class="btn ghost" id="photo-btn">${f.photo ? "Retake" : "Take"} family photo</button>${f.photo ? `<button class="btn ghost" id="photo-clear">Use drawing</button>` : ""}</div>
  </section>`;
  const tick = () => { const c = $("#clock"); if (c) c.textContent = new Date().toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" }); };
  clearInterval(clockTimer); tick(); clockTimer = setInterval(tick, 1000);
  $("#photo-btn").onclick = () => { const inp = $("#photo-input"); inp.value = ""; inp.onchange = () => inp.files[0] && setPhoto(f.id, inp.files[0]); inp.click(); };
  const clr = $("#photo-clear"); if (clr) clr.onclick = () => { set({ ...state, families: state.families.map((x) => (x.id === f.id ? { ...x, photo: null } : x)) }); renderPass(f.id); };
}

async function setPhoto(id, file) {
  // Shrink on the phone so passes stay small and work offline.
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 480 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.8);
  set({ ...state, families: state.families.map((x) => (x.id === id ? { ...x, photo: url } : x)) });
  toast("Photo saved to the pass");
  renderPass(id);
}

function renderGuests() {
  const t = seasonGuestTotals(state), sum = daySummary(state);
  const fams = [...state.families].sort((a, b) => a.guestPassesLeft - b.guestPassesLeft || a.name.localeCompare(b.name));
  view.innerHTML = `<section>
    <h1>Guest passes</h1>
    <div class="stats"><div><b>${t.left}</b><span>free left (of ${t.allotted})</span></div><div><b>${sum.guests}</b><span>guests today</span></div><div><b>${t.paidGuests}</b><span>paid this season</span></div><div><b>${money(t.fees)}</b><span>guest fees</span></div></div>
    <p class="muted">Each membership starts the season with free guest passes. The gate uses them first, then charges ${money(GUEST_FEE)} per guest. Board members can add a pack or fix a count here.</p>
    <ul class="counter">${fams.map((f) => `<li>
      <img src="${photoOf(f)}" alt="">
      <span class="who"><strong>${esc(f.name)}</strong><span>#${f.number} · started with ${f.guestPassesStart}</span></span>
      <span class="ctl"><button class="round" data-adj="-1" data-id="${f.id}" aria-label="Remove a pass from ${esc(f.name)}">−</button><b id="gp-${f.number}" class="${f.guestPassesLeft === 0 ? "zero" : ""}">${f.guestPassesLeft}</b><button class="round" data-adj="1" data-id="${f.id}" aria-label="Add a pass for ${esc(f.name)}">+</button><button class="link" data-pack="${f.id}">+10 pack</button></span>
    </li>`).join("")}</ul>
  </section>`;
  view.querySelectorAll("[data-adj]").forEach((b) => (b.onclick = () => { set(adjustGuestPasses(state, b.dataset.id, Number(b.dataset.adj), { note: "Board adjustment" })); renderGuests(); sync(); }));
  view.querySelectorAll("[data-pack]").forEach((b) => (b.onclick = () => { set(adjustGuestPasses(state, b.dataset.pack, 10, { note: "Bought a 10-pack" })); toast("10 guest passes added"); renderGuests(); sync(); }));
}

let renewDraft = {};
function renderRenew() {
  const types = Object.entries(RENEWAL_TYPES);
  view.innerHTML = `<section class="renew">
    <h1>Renew for ${CLUB.season}</h1>
    <p class="muted">Season ${new Date(CLUB.opens + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })} – ${new Date(CLUB.closes + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}. This form goes to a row in the club's Google Sheet, and the board marks you paid when your payment arrives.</p>
    <form id="renew" novalidate>
      <div class="grid2">
        <label>Member # <small>(if you have one)</small><input name="number" inputmode="numeric" autocomplete="off"></label>
        <label>Family last name<input name="lastName" autocomplete="family-name"></label>
        <label>Email<input name="email" type="email" autocomplete="email"></label>
        <label>Phone<input name="phone" type="tel" autocomplete="tel"></label>
      </div>
      <fieldset class="types"><legend>Membership</legend>
        ${types.map(([k, t]) => `<label class="opt"><input type="radio" name="type" value="${k}"><span><b>${t.label}</b> ${money(t.price)}<small>${t.passes} guest passes</small></span></label>`).join("")}
      </fieldset>
      <label>Adults on the membership<input name="adults" placeholder="e.g. Dana Abernathy, Chris Abernathy"></label>
      <label>Children and birth years<input name="kids" placeholder="e.g. Milo 2016, June 2019"></label>
      <div class="grid2">
        <label>Emergency contact<input name="emergencyName" autocomplete="off"></label>
        <label>Their phone<input name="emergencyPhone" type="tel" autocomplete="off"></label>
      </div>
      <fieldset class="pay"><legend>How you'll pay</legend>
        <label><input type="radio" name="payMethod" value="check"> Check to the club</label><label><input type="radio" name="payMethod" value="venmo"> Venmo</label><label><input type="radio" name="payMethod" value="online"> Card link (sent by email)</label><label><input type="radio" name="payMethod" value="cash"> Cash at the clubhouse</label>
      </fieldset>
      <label>Anything the board should know? <small>(optional)</small><textarea name="notes" rows="2"></textarea></label>
      <label class="check"><input type="checkbox" name="waiver"> I've read the pool rules and agree to the club's release of liability for everyone on this membership.</label>
      <label>Type your full name to sign<input name="signature" autocomplete="name"></label>
      <button class="btn big" type="submit">Send renewal</button>
    </form>
  </section>`;
  const form = $("#renew");
  for (const [k, v] of Object.entries(renewDraft)) { const el = form.elements[k]; if (!el) continue; if (el instanceof RadioNodeList) { const r = [...el].find((x) => x.value === v); if (r) r.checked = true; } else if (el.type === "checkbox") el.checked = !!v; else el.value = v; }
  const read = () => Object.fromEntries([...new FormData(form).entries()].concat([["waiver", form.elements.waiver.checked]]));
  form.oninput = () => {
    renewDraft = read();
    // Clear an error as soon as that field is fixed.
    const { errors } = validateRenewal(renewDraft);
    form.querySelectorAll(".field-err").forEach((p) => { if (!errors[p.dataset.for]) { p.closest(".invalid")?.classList.remove("invalid"); p.remove(); } });
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const r = validateRenewal(read());
    form.querySelectorAll(".field-err").forEach((p) => p.remove());
    form.querySelectorAll(".invalid").forEach((p) => p.classList.remove("invalid"));
    if (!r.ok) {
      let first;
      for (const [k, msg] of Object.entries(r.errors)) {
        const el = form.elements[k]; const box = el instanceof RadioNodeList ? el[0].closest("fieldset") : el.closest("label");
        box.classList.add("invalid");
        box.insertAdjacentHTML("beforeend", `<p class="field-err" data-for="${k}">${esc(msg)}</p>`);
        first ??= box;
      }
      first.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    const { state: next, entry } = queueRenewal(state, r.value);
    set(next); renewDraft = {}; sync();
    view.innerHTML = `<section class="done"><div class="big-check">✓</div><h1>Thanks, ${esc(entry.lastName)} family!</h1>
      <p>Your ${esc(RENEWAL_TYPES[entry.membership].label.toLowerCase())} renewal (${money(entry.price)}) is ${!SHEET_URL ? "saved on this phone (demo copy, not connected to a Sheet)" : navigator.onLine ? "with the board" : "saved and will go to the board when this phone is back online"}.</p>
      <p class="muted">${entry.payMethod === "check" ? "Make checks out to Bramble Creek Swim Club and drop them in the clubhouse box." : entry.payMethod === "venmo" ? "Venmo @BrambleCreekPool (fictional) with your last name in the note." : entry.payMethod === "online" ? "We'll email you a card payment link." : "Pay at the clubhouse during office hours."} Your pass turns active when the board marks you paid.</p>
      <p><button class="btn ghost" id="again">Start another</button></p></section>`;
    $("#again").onclick = renderRenew;
  };
}

/* ---------- router ---------- */
function route() {
  clearInterval(clockTimer);
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const [tab, arg] = (location.hash.slice(1) || "gate").split("/");
  document.querySelectorAll(".tabs a").forEach((a) => a.toggleAttribute("aria-current", a.dataset.tab === (tab === "pass" ? "members" : tab)));
  if (tab === "members") renderMembers();
  else if (tab === "pass") renderPass(arg);
  else if (tab === "guests") renderGuests();
  else if (tab === "renew") renderRenew();
  else renderGate();
  scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
renderSync();
sync();

if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js");
