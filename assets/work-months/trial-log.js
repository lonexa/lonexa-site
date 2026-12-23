/* /work-months/trial-work-month-log/: the print button, and the rest of the lines
   on a phone. Nothing typed into the log is read, sent or saved. */
for (const b of document.querySelectorAll('[data-print]')) {
  b.addEventListener('click', () => window.print());
  b.hidden = false;
}
const sheet = document.getElementById('sheet');
const more = document.getElementById('log-more');
sheet.classList.add('short');
more.hidden = false;
more.addEventListener('click', () => {
  sheet.classList.remove('short');
  more.hidden = true;
  sheet.querySelectorAll('[data-col="month"]')[3].focus();
});
