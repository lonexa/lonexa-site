// Kentucky craft fairs page (booth-log/craft-fairs/kentucky/): sorting, the
// "Kentucky only" filter, and redrawing the 60-day box with today's date.
// The page works without this file: the table is already sorted by deadline
// and the box is drawn for the date the list was checked.
// Sends nothing and stores nothing.

const WINDOW_DAYS = 60;
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const short = (s) => `${SHORT[Number(s.slice(5, 7)) - 1]} ${Number(s.slice(8, 10))}`;
const long = (s) => `${Number(s.slice(8, 10))} ${MONTHS[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}`;

const table = document.getElementById('fair-table');
const tbody = table.querySelector('tbody');
const select = document.getElementById('fair-sort-by');
const kyOnly = document.getElementById('fair-ky-only');

const today = iso(new Date());

// A deadline that has passed since the list was checked sorts with the closed ones.
for (const tr of tbody.rows) {
  const k = tr.dataset.deadline;
  if (k.startsWith('0-') && k.slice(2) < today) {
    tr.dataset.deadline = `9-${k.slice(2)}`;
    tr.querySelector('.dl').classList.add('dl-passed');
  }
}

const compare = {
  deadline: (a, b) => a.dataset.deadline.localeCompare(b.dataset.deadline) || a.dataset.date.localeCompare(b.dataset.date),
  date: (a, b) => a.dataset.date.localeCompare(b.dataset.date),
  fee: (a, b) => Number(a.dataset.fee) - Number(b.dataset.fee) || a.dataset.name.localeCompare(b.dataset.name),
  name: (a, b) => a.dataset.name.localeCompare(b.dataset.name),
};

function sortBy(key) {
  const rows = [...tbody.rows].sort(compare[key]);
  for (const r of rows) tbody.appendChild(r);
  select.value = key;
  for (const th of table.tHead.rows[0].cells) {
    const b = th.querySelector('button');
    if (b && b.dataset.sort === key) th.setAttribute('aria-sort', 'ascending');
    else th.removeAttribute('aria-sort');
  }
}

select.addEventListener('change', () => sortBy(select.value));
for (const b of table.tHead.querySelectorAll('button[data-sort]')) b.addEventListener('click', () => sortBy(b.dataset.sort));
kyOnly.addEventListener('change', () => {
  for (const tr of tbody.rows) tr.hidden = kyOnly.checked && tr.dataset.state !== 'KY';
});
sortBy('deadline');

// Redraw the 60-day box for today.
const fairs = JSON.parse(document.getElementById('fair-data').textContent);
const endDate = new Date();
endDate.setDate(endDate.getDate() + WINDOW_DAYS);
const end = iso(endDate);
const dated = (part) => ['confirmed', 'expected'].includes(part.kind) && part.date && part.date >= today && part.date <= end;

function fill(id, items, pick) {
  const ul = document.getElementById(id);
  ul.textContent = '';
  if (!items.length) {
    const li = document.createElement('li');
    li.textContent = 'None in this window.';
    ul.appendChild(li);
    return;
  }
  for (const f of items) {
    const part = pick(f);
    const li = document.createElement('li');
    const strong = document.createElement('strong');
    strong.textContent = short(part.date);
    const a = document.createElement('a');
    a.href = `#${f.id}`;
    a.textContent = f.name;
    li.append(strong, ': ', a, ` (${f.city}, ${f.state})`);
    if (part.kind === 'expected') {
      const s = document.createElement('span');
      s.className = 'exp';
      s.textContent = 'expected';
      li.append(' ', s);
    }
    ul.appendChild(li);
  }
}

const byDate = (pick) => (a, b) => pick(a).date.localeCompare(pick(b).date);
fill('upcoming-deadlines', fairs.filter((f) => dated(f.deadline)).sort(byDate((f) => f.deadline)), (f) => f.deadline);
fill('upcoming-openings', fairs.filter((f) => dated(f.opens)).sort(byDate((f) => f.opens)), (f) => f.opens);
document.getElementById('upcoming-asof').textContent = `From ${long(today)} to ${long(end)}.`;
