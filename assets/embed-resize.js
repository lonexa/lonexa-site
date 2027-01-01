/** Goes on the site that shows one of our calculators: fits each frame to what is inside. No cookies, no tracking. */
(function () {
  if (window.lonexaResize) return;
  window.lonexaResize = true;
  window.addEventListener('message', function (e) {
    var h = e.origin === 'https://lonexa.ai' && e.data && e.data.lonexaHeight;
    if (!(h > 0 && h < 6000)) return;
    var frames = document.getElementsByTagName('iframe');
    for (var i = 0; i < frames.length; i++) if (frames[i].contentWindow === e.source) frames[i].style.height = h + 'px';
  });
})();
