// Pure logic for the Bramble Creek Swim Club demo. No DOM, no storage: every function takes state and returns
// new state or a value, so it runs the same in the browser and in `node --test`.

export const GUEST_FEE = 10;

/** Local calendar day as YYYY-MM-DD (the gate's "today"). */
export function dayKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/** Search by last name, any household first name, or member number ("1042", "#1042", "BC-1042"). */
export function searchFamilies(families, query) {
  const q = norm(query).replace(/^#|^bc-?/, "");
  if (!q) return [...families].sort((a, b) => a.name.localeCompare(b.name));
  return families
    .filter((f) => String(f.number).startsWith(q) || norm(f.name).includes(q) || f.people.some((p) => norm(p.name).includes(q)))
    .sort((a, b) => {
      const ae = String(a.number) === q || norm(a.name) === q ? 0 : 1;
      const be = String(b.number) === q || norm(b.name) === q ? 0 : 1;
      return ae - be || a.name.localeCompare(b.name);
    });
}

/** Can this family come in today? Returns { ok, reason }. */
export function gateStatus(family, today = dayKey()) {
  if (!family) return { ok: false, reason: "Not found" };
  if (family.status === "suspended") return { ok: false, reason: "Membership on hold: send to the board" };
  if (family.status !== "paid") return { ok: false, reason: "Dues not paid for this season" };
  if (family.expires && family.expires < today) return { ok: false, reason: "Membership expired" };
  return { ok: true, reason: "Active" };
}

/** How the guests on one visit split between free passes and paid ones. */
export function guestSplit(family, guests) {
  const free = Math.min(Math.max(0, family.guestPassesLeft), guests);
  return { free, paid: guests - free, fee: (guests - free) * GUEST_FEE };
}

let seq = 0;
const newId = (prefix, now) => `${prefix}-${now.getTime().toString(36)}-${(seq++).toString(36)}`;

/**
 * Record a gate check-in. `present` is a list of household member ids; `guests` a count.
 * Uses free guest passes first, then charges GUEST_FEE per extra guest (paid at the gate: cash/Venmo).
 * Returns { state, entry } or throws with a message the lifeguard can read.
 */
export function checkIn(state, familyId, { present = [], guests = 0, payMethod = "", now = new Date(), by = "Gate" } = {}) {
  const family = state.families.find((f) => f.id === familyId);
  const status = gateStatus(family, dayKey(now));
  if (!status.ok) throw new Error(status.reason);
  guests = Math.max(0, Math.floor(Number(guests) || 0));
  if (!present.length && !guests) throw new Error("Pick who is here");
  if (guests && !present.length) throw new Error("Guests must come with a member");
  const split = guestSplit(family, guests);
  if (split.paid && !payMethod) throw new Error(`Collect $${split.fee} for ${split.paid} paid guest${split.paid > 1 ? "s" : ""}`);
  const names = family.people.filter((p) => present.includes(p.id)).map((p) => p.name);
  const entry = {
    id: newId("ci", now), type: "checkin", at: now.toISOString(), day: dayKey(now), familyId, number: family.number,
    family: family.name, members: names, guests, freeGuests: split.free, paidGuests: split.paid, fee: split.fee,
    payMethod: split.paid ? payMethod : "", by,
  };
  const families = state.families.map((f) => (f.id === familyId ? { ...f, guestPassesLeft: f.guestPassesLeft - split.free } : f));
  return { state: { ...state, families, checkins: [entry, ...state.checkins], outbox: [...state.outbox, entry] }, entry };
}

/** Undo a check-in made by mistake (same day): restores free guest passes, queues an "undo" for the Sheet. */
export function undoCheckIn(state, entryId, now = new Date()) {
  const entry = state.checkins.find((c) => c.id === entryId);
  if (!entry) return state;
  const families = state.families.map((f) => (f.id === entry.familyId ? { ...f, guestPassesLeft: f.guestPassesLeft + entry.freeGuests } : f));
  const stillQueued = state.outbox.some((o) => o.id === entryId);
  const outbox = stillQueued ? state.outbox.filter((o) => o.id !== entryId) : [...state.outbox, { id: newId("un", now), type: "undo", at: now.toISOString(), ref: entryId }];
  return { ...state, families, checkins: state.checkins.filter((c) => c.id !== entryId), outbox };
}

/** Board adjusts a family's free guest passes (bought a 10-pack, comped, corrected). */
export function adjustGuestPasses(state, familyId, delta, { now = new Date(), note = "" } = {}) {
  const family = state.families.find((f) => f.id === familyId);
  if (!family) return state;
  const next = Math.max(0, family.guestPassesLeft + delta);
  if (next === family.guestPassesLeft) return state;
  const change = { id: newId("gp", now), type: "guestpass", at: now.toISOString(), familyId, number: family.number, family: family.name, delta: next - family.guestPassesLeft, left: next, note };
  return {
    ...state,
    families: state.families.map((f) => (f.id === familyId ? { ...f, guestPassesLeft: next } : f)),
    outbox: [...state.outbox, change],
  };
}

/** Today's numbers for the gate header and the guest screen. */
export function daySummary(state, today = dayKey()) {
  const list = state.checkins.filter((c) => c.day === today);
  return {
    visits: list.length,
    people: list.reduce((n, c) => n + c.members.length + c.guests, 0),
    guests: list.reduce((n, c) => n + c.guests, 0),
    paidGuests: list.reduce((n, c) => n + c.paidGuests, 0),
    fees: list.reduce((n, c) => n + c.fee, 0),
  };
}

export function seasonGuestTotals(state) {
  return {
    allotted: state.families.reduce((n, f) => n + f.guestPassesStart, 0),
    left: state.families.reduce((n, f) => n + f.guestPassesLeft, 0),
    paidGuests: state.checkins.reduce((n, c) => n + c.paidGuests, 0),
    fees: state.checkins.reduce((n, c) => n + c.fee, 0),
  };
}

export const RENEWAL_TYPES = {
  family: { label: "Family", price: 525, passes: 10 },
  couple: { label: "Couple", price: 425, passes: 6 },
  single: { label: "Single adult", price: 325, passes: 4 },
  senior: { label: "Senior (65+)", price: 275, passes: 4 },
};

/** Validate the renewal form. Returns { ok, errors: {field: message}, value } with cleaned values. */
export function validateRenewal(input) {
  const v = {
    number: String(input.number || "").replace(/\D/g, ""),
    lastName: String(input.lastName || "").trim(),
    email: String(input.email || "").trim(),
    phone: String(input.phone || "").trim(),
    type: input.type,
    adults: String(input.adults || "").trim(),
    kids: String(input.kids || "").trim(),
    emergencyName: String(input.emergencyName || "").trim(),
    emergencyPhone: String(input.emergencyPhone || "").trim(),
    payMethod: input.payMethod || "",
    waiver: !!input.waiver,
    signature: String(input.signature || "").trim(),
    notes: String(input.notes || "").trim().slice(0, 500),
  };
  const e = {};
  if (!v.lastName) e.lastName = "Enter the family's last name";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) e.email = "Enter an email we can send the receipt to";
  if (v.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a 10-digit phone number";
  if (!RENEWAL_TYPES[v.type]) e.type = "Pick a membership type";
  if (!v.adults) e.adults = "List the adults on the membership";
  if (v.type === "family" && !v.kids) e.kids = "List the children and their birth years";
  if (!v.emergencyName) e.emergencyName = "Who should we call in an emergency?";
  if (v.emergencyPhone.replace(/\D/g, "").length < 10) e.emergencyPhone = "Enter a 10-digit phone number";
  if (!["check", "venmo", "cash", "online"].includes(v.payMethod)) e.payMethod = "Pick how you'll pay";
  if (!v.waiver) e.waiver = "Please agree to the pool rules and waiver";
  if (v.signature.length < 3) e.signature = "Type your full name as a signature";
  return { ok: Object.keys(e).length === 0, errors: e, value: { ...v, price: RENEWAL_TYPES[v.type]?.price ?? null } };
}

export function queueRenewal(state, value, now = new Date()) {
  // The form's membership "type" is stored as `membership`, so it can't clobber the item type the Sheet routes on.
  const { type: membership, ...rest } = value;
  const entry = { ...rest, membership, id: newId("rn", now), type: "renewal", at: now.toISOString() };
  return { state: { ...state, renewals: [entry, ...(state.renewals || [])], outbox: [...state.outbox, entry] }, entry };
}

/** Remove sent items from the outbox after the Sheet acknowledged them. */
export function markSent(state, ids) {
  const sent = new Set(ids);
  return { ...state, outbox: state.outbox.filter((o) => !sent.has(o.id)), lastSync: new Date().toISOString() };
}
