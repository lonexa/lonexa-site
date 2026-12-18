// Lazy-start the muted demo video on an app page: the <source> carries
// data-src, and the file is only fetched once the video nears the viewport.
// Without JavaScript the poster frame shows instead. Respects reduced motion.
(function () {
  var vids = document.querySelectorAll('video[data-demo]');
  if (!vids.length) return;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function load(v) {
    var s = v.querySelector('source[data-src]');
    if (!s) return;
    s.src = s.getAttribute('data-src');
    s.removeAttribute('data-src');
    v.load();
    if (still) { v.removeAttribute('autoplay'); v.controls = true; return; }
    var p = v.play();
    if (p && p.catch) p.catch(function () { v.controls = true; });
  }
  if (!('IntersectionObserver' in window)) { vids.forEach(load); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { io.unobserve(e.target); load(e.target); }
    });
  }, { rootMargin: '200px 0px' });
  vids.forEach(function (v) { io.observe(v); });
})();
