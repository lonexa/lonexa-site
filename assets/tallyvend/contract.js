/**
 * /tallyvend/vending-machine-contract-template/: turns the contract's blanks and
 * tick boxes into ones you can fill in on the page.
 *
 * The page itself holds the blank contract. Each blank gets a box to type in for
 * the screen, and what is typed is written into the blank for the printer; an
 * empty box leaves the printed line as it was. Nothing is sent or stored.
 */
import { parsePercent } from './domain/ledger.js';

/** What goes on paper: trimmed, and without a $ or % the contract already prints. */
export function printed(typed, kind) {
  const s = String(typed ?? '').trim();
  return kind === 'money' || kind === 'percent' ? s.replace(/[$%\s]/g, '') : s;
}

const isMoney = (s) => /^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(s) && /[1-9]/.test(s);
const isPercent = (s) => s !== '' && parsePercent(s) > 0;

/**
 * Things to look at before signing. `pay` is the ticked choice in part 3 (gross,
 * net, rent, none or null); gross, net, rent and day are what is printed there;
 * `empty` counts the blanks left.
 */
export function checks({ pay, gross, net, rent, day, empty }) {
  const out = [];
  const amounts = { gross, net, rent };
  if (!pay) out.push('Part 3: tick one of the four payment choices.');
  if ((pay === 'gross' || pay === 'net') && !isPercent(amounts[pay])) out.push('Part 3: type a percent above 0, up to 100, beside the choice you ticked.');
  if (pay === 'rent' && !isMoney(rent)) out.push('Part 3: type the rent as a plain amount, like 50.00.');
  if (pay && Object.keys(amounts).some((k) => k !== pay && amounts[k])) out.push('Part 3: a choice you didn’t tick still has a number beside it. Clear it so only one deal shows.');
  if (day && !(/^\d{1,2}$/.test(day) && day >= 1 && day <= 31)) out.push('Part 4: the payment day should be a number from 1 to 31.');
  if (empty) out.push(`${empty} ${empty === 1 ? 'blank is' : 'blanks are'} still empty. ${empty === 1 ? 'It prints as a line' : 'They print as lines'} to fill in by hand.`);
  return out;
}

if (typeof document !== 'undefined') {
  const contract = document.getElementById('contract');
  const list = document.getElementById('contract-checks');
  const blanks = [];
  const boxes = [];

  for (const span of contract.querySelectorAll('.blank[data-label]')) {
    const line = span.textContent;
    // A long line, or a table cell, grows as you type.
    const long = line.length >= 28 || span.closest('td') !== null;
    const input = document.createElement(long ? 'textarea' : 'input');
    if (long) input.rows = 1;
    else input.style.width = `${Math.max(line.length, 6)}ch`;
    input.className = 'fill';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', span.dataset.label);
    if (['percent', 'money'].includes(span.dataset.kind)) input.inputMode = 'decimal';
    if (['count', 'day'].includes(span.dataset.kind)) input.inputMode = 'numeric';
    span.after(input);
    blanks.push({ span, line, input, ...span.dataset });
  }
  for (const span of contract.querySelectorAll('.box')) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'tick';
    input.autocomplete = 'off';
    if (span.dataset.label) input.setAttribute('aria-label', span.dataset.label);
    span.after(input);
    boxes.push({ span, input, ...span.dataset });
  }
  const more = contract.querySelector('[data-more]');

  const draw = () => {
    const values = {};
    let empty = 0;
    for (const b of blanks) {
      const text = printed(b.input.value, b.kind);
      b.span.textContent = text || b.line;
      b.span.classList.toggle('filled', text !== '');
      if (b.id) values[b.id] = text;
      if (!text && b.extra === undefined && !['gross', 'net', 'rent', 'other'].includes(b.id)) empty += 1;
      if (b.input.tagName === 'TEXTAREA') {
        b.input.style.height = 'auto';
        b.input.style.height = `${b.input.scrollHeight + 2}px`;
      }
    }
    // The second ruled line under "Anything else" is only for a pen.
    more.hidden = values.other !== '';
    for (const b of boxes) b.span.textContent = b.input.checked ? '☒' : '☐';
    const pay = boxes.find((b) => b.group === 'pay' && b.input.checked)?.id.slice(4) ?? null;
    list.replaceChildren(
      ...checks({ pay, empty, ...values }).map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }),
    );
  };

  contract.addEventListener('input', (e) => {
    const box = boxes.find((b) => b.input === e.target);
    // One answer to each question; clicking a ticked box again clears it.
    if (box?.input.checked) for (const b of boxes) if (b !== box && b.group === box.group) b.input.checked = false;
    draw();
  });
  // The contract prints the $ and % itself, so drop one that was typed.
  contract.addEventListener('change', (e) => {
    const b = blanks.find((x) => x.input === e.target);
    if (b?.kind === 'money' || b?.kind === 'percent') b.input.value = printed(b.input.value, b.kind);
  });
  window.addEventListener('resize', draw);
  for (const b of document.querySelectorAll('[data-print]')) {
    b.addEventListener('click', () => window.print());
    b.hidden = false;
  }
  for (const el of document.querySelectorAll('.needs-script')) el.hidden = false;
  contract.classList.add('live');
  draw();
}
