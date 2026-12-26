/**
 * The checklist on /nanny-payday/household-employer-w2-checklist/. Remembers
 * which steps are ticked, in this browser only: a list of step names such as
 * "ein", never anything typed. Nothing is sent. Without JavaScript the boxes
 * still tick and print; they just aren't remembered.
 */
export const KEY = 'household-w2-checklist-2026';

/** The saved step names that are still on the page; anything unreadable is no ticks. */
export function readTicks(raw, steps) {
  try {
    const saved = JSON.parse(raw);
    return Array.isArray(saved) ? steps.filter((s) => saved.includes(s)) : [];
  } catch {
    return [];
  }
}

if (typeof document !== 'undefined') {
  const boxes = [...document.querySelectorAll('#w2-steps input[data-step]')];
  const steps = boxes.map((b) => b.dataset.step);
  const count = document.getElementById('w2-count');
  // Storage can be blocked (private windows, strict settings). The page works without it.
  const load = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = (ticks) => {
    try {
      if (ticks.length) localStorage.setItem(KEY, JSON.stringify(ticks));
      else localStorage.removeItem(KEY);
    } catch { /* not remembered */ }
  };
  const ticked = () => boxes.filter((b) => b.checked).map((b) => b.dataset.step);
  const show = () => { count.textContent = `${ticked().length} of ${boxes.length} done`; };
  const restore = () => {
    const on = readTicks(load(), steps);
    for (const b of boxes) b.checked = on.includes(b.dataset.step);
    show();
  };

  restore();
  document.getElementById('w2-actions').hidden = false;
  for (const b of boxes) b.addEventListener('change', () => { save(ticked()); show(); });
  document.getElementById('w2-print').addEventListener('click', () => window.print());
  document.getElementById('w2-clear').addEventListener('click', () => {
    for (const b of boxes) b.checked = false;
    save([]);
    show();
  });
  // Another tab changed the ticks.
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) restore(); });
}
