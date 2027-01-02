// The swim time charts: the picker on /cut-chaser/times/ and the print view on
// each age-group page. Nothing typed here is sent or stored.

/** Where the picker's choices lead. */
export function chartLinks(age, gender, course) {
  const dir = `/cut-chaser/times/${gender}-${age}/`;
  return { pdf: `${dir}${gender}-${age}-${course}-swim-time-chart-2024-2028.pdf`, view: `${dir}#print-${course}` };
}

function startPicker(form) {
  const [age, gender, course] = ['p-age', 'p-gender', 'p-course'].map((id) => document.getElementById(id));
  const update = () => {
    const to = chartLinks(age.value, gender.value, course.value);
    document.getElementById('p-pdf').href = to.pdf;
    document.getElementById('p-view').href = to.view;
    document.getElementById('p-said').textContent =
      `${gender.selectedOptions[0].text} ${age.selectedOptions[0].text}, ${course.value}: every individual event, B to AAAA, on one letter page.`;
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('change', update);
  // The browser can put old choices back after Back is pressed.
  window.addEventListener('pageshow', update);
  update();
}

function startCharts(views) {
  const name = document.getElementById('chart-name');
  const fill = () => {
    for (const t of document.querySelectorAll('svg.chart [data-name]')) t.textContent = name.value.trim();
  };
  name.addEventListener('input', fill);
  window.addEventListener('pageshow', fill);

  const openFromHash = () => {
    // #print-yards and #print-meters sit above the name box, so the browser lands there by itself.
    const view = views.find((v) => v.id === location.hash.replace('#print-', 'chart-'));
    if (view) view.open = true;
  };
  window.addEventListener('hashchange', openFromHash);
  openFromHash();

  for (const button of document.querySelectorAll('[data-print]')) {
    button.addEventListener('click', () => {
      document.getElementById('chart-sheet')?.remove();
      fill();
      const sheet = document.createElement('div');
      sheet.id = 'chart-sheet';
      // Only while a chart prints: the chart has its own margins. Printing the page itself is unchanged.
      const paper = document.createElement('style');
      paper.textContent = '@page { size: letter portrait; margin: 0; }';
      sheet.append(paper, document.querySelector(`#chart-${button.dataset.print} svg.chart`).cloneNode(true));
      document.body.append(sheet);
      document.documentElement.classList.add('chart-printing');
      window.addEventListener('afterprint', () => {
        document.documentElement.classList.remove('chart-printing');
        sheet.remove();
      }, { once: true });
      window.print();
    });
  }
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('chart-picker');
  if (form) startPicker(form);
  const views = [...document.querySelectorAll('.chart-view')];
  if (views.length) startCharts(views);
}
