/* Adds the end-of-page buttons, margin doodles and parallax to every CIT.017 paper */
(function () {
  var root = document.documentElement, items = [].slice.call(document.querySelectorAll('.nav-item'));
  var here = items.findIndex(function (a) { return a.classList.contains('active'); });
  function name(a) { return a.querySelector('.title-ink').textContent.trim(); }

  items.forEach(function (a, i) {
    if (i !== here) a.insertAdjacentHTML('beforeend', '<span class="go" aria-hidden="true">&rarr;</span>');
  });

  /* previous / all subjects / next */
  var nav = document.createElement('nav');
  nav.className = 'page-nav';
  nav.setAttribute('aria-label', 'Where to go next');
  function link(a, word) {
    var l = document.createElement('a');
    l.className = 'paper-link';
    l.href = a.getAttribute('href');
    l.innerHTML = (word === 'Previous' ? '<span aria-hidden="true">&larr;</span>' : '') + '<span><small>' + word + '</small></span>' + (word === 'Next' ? '<span aria-hidden="true">&rarr;</span>' : '');
    l.querySelector('small').after(name(a));
    l.addEventListener('click', function (e) { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); a.click(); } });
    return l;
  }
  if (items[here - 1]) nav.appendChild(link(items[here - 1], 'Previous'));
  nav.insertAdjacentHTML('beforeend', '<a href="index.html">All subjects</a>');
  if (here >= 0 && items[here + 1]) nav.appendChild(link(items[here + 1], 'Next'));
  document.querySelector('.frame').appendChild(nav);

  /* the banner's moving colour, done with one sliding layer */
  var banner = document.querySelector('.banner');
  if (banner) banner.insertAdjacentHTML('afterbegin', '<span class="glide" aria-hidden="true"></span>');

  var ART = {
    lock: ['0 0 160 170', '<path class="k" d="M36 78c30-4 60-4 90 0 2 24 2 46 0 68-30 4-60 4-90 0-2-22-2-44 0-68z"/><path class="k" d="M54 76V52c0-36 54-36 54 0v24"/><circle class="r" cx="81" cy="104" r="8"/><path class="r" d="M81 112v16"/><path class="k" d="M16 60l-10-6M14 80H2M146 60l10-6M148 80h10"/>'],
    key: ['0 0 190 110', '<circle class="k" cx="46" cy="56" r="30"/><circle class="k" cx="38" cy="56" r="9"/><path class="k" d="M76 50h98v13h-10v15h-12V63h-12v10h-12V63H76"/><path class="r" d="M92 24c8-8 14 6 22-2s14 6 22-2"/>'],
    search: ['0 0 180 180', '<path class="k" d="M30 14h72l26 26v62M30 14v134h62"/><path class="k" d="M102 14v26h26M48 46h38M48 66h58M48 86h40"/><circle class="r" cx="112" cy="116" r="28"/><path class="r" d="M133 137l30 30M100 116c2-8 8-12 16-12"/>'],
    note: ['0 0 170 150', '<path class="k" d="M22 20c42-4 84-4 126 0 2 36 2 70 0 98l-22 18c-36 2-70 2-104 0-3-38-3-78 0-116z"/><path class="k" d="M126 136c-2-8-1-14 1-19 8 1 14 1 21 1"/><text class="t" x="84" y="60">password:</text><text class="t" x="84" y="88">1234</text><path class="r" d="M46 104c24-5 50-5 76 0"/>'],
    alert: ['0 0 170 160', '<path class="r" d="M84 18c22 36 44 74 64 112-42 5-86 5-128 0C40 92 62 54 84 18z"/><path class="r" d="M84 60v34M84 110v3"/><path class="k" d="M8 40c6-10 14-16 24-20M162 40c-6-10-14-16-24-20"/>'],
    phish: ['0 0 170 190', '<path class="k" d="M92 4v74c0 34-44 34-44 4l-12 10"/><circle class="k" cx="92" cy="8" r="5"/><path class="r" d="M30 112c40-4 80-4 116 0 2 22 2 42 0 60-38 4-78 4-116 0-2-20-2-40 0-60z"/><path class="r" d="M32 114l56 34 56-34"/>']
  };
  var SETS = { 'security-in-depth.html': ['lock', 'key', 'search'], 'beyond-technology.html': ['phish', 'note', 'alert'], 'assessing-risks.html': ['alert', 'search', 'lock'], 'adzu-nursing-review-audit.html': ['search', 'note', 'key'] };
  var file = location.pathname.split('/').pop() || '';
  if (file.indexOf('.') < 0) file += '.html';
  var main = document.querySelector('.main'), paper = document.querySelector('.paper'), art = [];
  (SETS[file] || ['lock', 'key', 'search']).forEach(function (n, i) {
    var d = document.createElement('div');
    d.className = 'margin-art';
    d.setAttribute('aria-hidden', 'true');
    d.appendChild(Sketch.make(ART[n], i * 5 + 3));
    main.insertBefore(d, main.firstChild);
    Sketch.drift(d, 12 + i * 6, [.12, -.08, .1][i]);
    art.push(d);
  });

  /* layout sizes only, so the opening zoom does not throw the positions off */
  function place() {
    var pl = 0, pt = 0, n = paper;
    while (n && n !== main) { pl += n.offsetLeft; pt += n.offsetTop; n = n.offsetParent; }
    var left = pl, right = main.offsetWidth - pl - paper.offsetWidth;
    art.forEach(function (d, i) {
      var room = i % 2 ? left : right, w = Math.min(170, room - 70);
      d.style.display = w < 90 ? 'none' : '';
      d.style.setProperty('--w', w + 'px');
      d.style.top = pt + paper.offsetHeight * [.06, .4, .74][i] + 'px';
      d.style[i % 2 ? 'left' : 'right'] = (room - w) / 2 + (i % 2 ? 8 : 0) + 'px';
    });
    Sketch.measure();
  }
  place();
  addEventListener('load', place);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  if ('ResizeObserver' in window) new ResizeObserver(place).observe(main);

  var eye = new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('on'); eye.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -15% 0px' });
  (function begin() {
    if (root.classList.contains('intro-active')) { setTimeout(begin, 200); return; }
    art.forEach(function (d) { eye.observe(d); });
  })();
})();
