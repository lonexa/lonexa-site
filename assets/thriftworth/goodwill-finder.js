/** The state picker on /thriftworth/goodwill-donation-receipt/. It only hides and shows sections already on the page. */
(() => {
  const form = document.getElementById('gw-picker');
  const select = document.getElementById('gw-state');
  const all = document.getElementById('gw-all');
  const count = document.getElementById('gw-count');
  const sections = [...document.querySelectorAll('.gw-state')];
  let every = false;

  function show() {
    const picked = select.value;
    for (const s of sections) s.hidden = !every && s.id !== picked;
    all.setAttribute('aria-pressed', String(every));
    const section = sections.find((s) => s.id === picked);
    const n = section ? section.querySelectorAll('.gw').length : 0;
    count.textContent = every ? 'Showing every state.' : section ? `${n} ${n === 1 ? 'Goodwill' : 'Goodwills'} listed for ${section.querySelector('h3').textContent}, below.` : '';
  }
  /** A link such as #ohio opens that state. */
  function fromHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!sections.some((s) => s.id === id)) return false;
    every = false;
    select.value = id;
    show();
    document.getElementById(id).scrollIntoView();
    return true;
  }

  form.hidden = false;
  document.getElementById('gw-jump').hidden = true;
  form.addEventListener('submit', (e) => e.preventDefault());
  select.addEventListener('change', () => { every = false; show(); });
  all.addEventListener('click', () => { every = !every; show(); });
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('pageshow', () => { if (!fromHash()) show(); });
  show();

  const print = document.getElementById('gw-print');
  print.hidden = false;
  print.addEventListener('click', () => window.print());
})();
