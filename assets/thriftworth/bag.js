// Adds up a bag of clothes from the ranges printed in the page's own table.
// Nothing typed here is sent or stored.
const form = document.getElementById('bag-calc');
const out = document.getElementById('bag-out');
const usd = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

function update() {
  let items = 0, low = 0, high = 0, bad = false;
  for (const input of form.querySelectorAll('input[data-low]')) {
    const text = input.value.trim();
    const n = text === '' ? 0 : Number(text);
    const ok = Number.isInteger(n) && n >= 0 && n <= 999;
    input.setAttribute('aria-invalid', String(!ok));
    if (!ok) { bad = true; continue; }
    items += n;
    low += n * Number(input.dataset.low);
    high += n * Number(input.dataset.high);
  }
  if (bad) out.textContent = 'Use whole numbers from 0 to 999.';
  else if (!items) out.textContent = 'Type how many of each piece you gave.';
  else {
    const lines = [`${items} ${items === 1 ? 'piece' : 'pieces'}: ${usd(low)} to ${usd(high)}`,
      'Good condition sits near the low figure, like new near the high one.'];
    if (high > 500) lines.push('If your noncash gifts for the whole year come to more than $500, Form 8283 goes with your return.');
    if (high >= 250) lines.push('A single gift of $250 or more needs a written acknowledgment from the charity.');
    out.replaceChildren(...lines.map((line, i) => {
      const p = document.createElement('p');
      p.className = i ? 'calc-note' : 'calc-answer';
      p.textContent = line;
      return p;
    }));
  }
}
form.addEventListener('input', update);
form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('reset', () => setTimeout(update));
update();
