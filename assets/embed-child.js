/** On /embed/ pages: tells the page around this one how tall it is. Sends the height and nothing else. */
let last = 0;
const box = document.querySelector('.doc-inner');
const send = () => {
  const height = Math.ceil(box.getBoundingClientRect().height) + 4;
  if (height !== last) parent.postMessage({ lonexaHeight: (last = height) }, '*');
};
new ResizeObserver(send).observe(box);
send();
