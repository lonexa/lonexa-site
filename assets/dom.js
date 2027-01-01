/** Small helpers for the calculators' results. Text only: nothing typed is ever read as HTML. */
export const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });

/** A paragraph from strings, with **bold** parts given as ['b', text]. */
export function para(parts, cls = '') {
  const p = el('p', '', cls);
  for (const part of parts) p.append(Array.isArray(part) ? el('strong', part[1]) : part);
  return p;
}

/** Two-column rows. */
export function rows(list) {
  const table = document.createElement('table');
  const body = table.appendChild(document.createElement('tbody'));
  for (const cells of list) {
    const tr = body.appendChild(document.createElement('tr'));
    for (const c of cells) tr.append(el('td', c));
  }
  return table;
}

/** A tick or cross with words a screen reader says. ok null: neither. */
export function checks(list) {
  const ul = el('ul', '', 'check-list');
  for (const [ok, text] of list) {
    const li = el('li', '', ok === false ? 'short' : ok === null ? 'calc-note' : '');
    if (ok !== null) li.append(Object.assign(el('span', ok ? '✓ ' : '✗ '), { ariaHidden: 'true' }), el('span', ok ? 'Met: ' : 'Not met: ', 'sr-only'));
    li.append(text);
    ul.append(li);
  }
  return ul;
}

/** Redraw on every change, never submit. */
export function live(form, draw) {
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  form.addEventListener('change', draw);
  draw();
}
