/**
 * The request note on /daycare-dollars/form-w-10/. It fills the note in as the parent
 * types, and copies or prints it. Nothing typed is sent or stored.
 */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** '2027-01-20' (what a date box holds) as 'January 20, 2027'; '' when it's empty. */
export function longDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? `${MONTHS[m[2] - 1]} ${Number(m[3])}, ${m[1]}` : '';
}

/** The note as plain text. `blocks` is [{ kind: 'p' | 'li', text }], in page order. */
export function noteText(blocks) {
  let n = 0;
  let out = '';
  blocks.forEach(({ kind, text }, i) => {
    n = kind === 'li' ? n + 1 : 0;
    if (i) out += kind === 'li' && blocks[i - 1].kind === 'li' ? '\n' : '\n\n';
    out += (n ? `${n}. ` : '') + text.replace(/\s+/g, ' ').trim();
  });
  return out;
}

if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const note = $('note');
  const status = $('q-status');

  const fill = () => {
    const values = {
      provider: $('q-provider').value.trim(),
      child: $('q-child').value.trim(),
      year: $('q-year').value.trim(),
      date: longDate($('q-date').value),
    };
    for (const el of note.querySelectorAll('[data-fill]')) el.textContent = values[el.dataset.fill];
    status.textContent = '';
  };

  // Blanks become underscores in the copied text, so it can still be finished by hand.
  const blocks = () => [...note.querySelectorAll('p:not(.sign), li')].map((el) => {
    const copy = el.cloneNode(true);
    for (const f of copy.querySelectorAll('[data-fill]')) if (!f.textContent) f.textContent = '__________';
    return { kind: el.localName, text: copy.textContent };
  });

  $('request').addEventListener('input', fill);
  $('request').addEventListener('submit', (e) => e.preventDefault());
  $('q-print').addEventListener('click', () => window.print());
  $('q-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(noteText(blocks()));
      status.textContent = 'Copied. Add your name at the end.';
    } catch {
      getSelection().selectAllChildren(note);
      status.textContent = 'Your browser blocked copying. The note is selected, so copy it from the menu.';
    }
  });
  // A browser can put typed values back after a reload.
  addEventListener('pageshow', fill);
}
