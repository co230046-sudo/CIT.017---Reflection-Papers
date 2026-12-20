/* Hand-drawn sketches and the parallax that moves them. Used by every subject. */
window.Sketch = (function () {
  var NS = 'http://www.w3.org/2000/svg', bench;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* redraws each line once with a slightly shaky hand */
  function shaky(svg, seed) {
    svg.querySelectorAll('path, circle, ellipse').forEach(function (s, k) {
      var path = s.tagName === 'path', bits = path ? s.getAttribute('d').split(/(?=M)/) : [null], out = '';
      var closed = bits.length === 1 && (!path || /z$/i.test(bits[0]));
      function at(x, y) { return x.toFixed(1) + ' ' + y.toFixed(1); }
      bits.forEach(function (d, m) {
        var g = s, p = [], i;
        if (d) { g = document.createElementNS(NS, 'path'); g.setAttribute('d', d); svg.appendChild(g); }
        var len = g.getTotalLength(), n = Math.max(1, Math.round(len / 8)), amp = Math.min(1.1, len / 26), q = seed + k * 3.1 + m * 1.7;
        for (i = 0; i <= n; i++) {
          var a = g.getPointAtLength(len * i / n);
          p.push([a.x + Math.sin(i * 1.3 + q) * amp + Math.sin(i * .45 + q * 2) * amp * .7, a.y + Math.cos(i * 1.1 + q * 1.4) * amp + Math.sin(i * .5 + q) * amp * .6]);
        }
        out += 'M' + at(p[0][0], p[0][1]);
        for (i = 1; i < n; i++) out += 'Q' + at(p[i][0], p[i][1]) + ' ' + at((p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        out += 'L' + at(p[n][0], p[n][1]) + (closed ? 'Z' : '');
        if (d) g.remove();
      });
      var t = document.createElementNS(NS, 'path');
      t.setAttribute('d', out);
      t.setAttribute('class', s.getAttribute('class') || 'k');
      if (!s.classList.contains('f')) t.setAttribute('pathLength', '1');
      s.replaceWith(t);
    });
  }
  function make(art, seed, cls) {
    if (!bench) {
      bench = document.createElementNS(NS, 'svg');
      bench.setAttribute('style', 'position:absolute;left:0;top:0;width:1px;height:1px;visibility:hidden');
      document.body.appendChild(bench);
    }
    bench.innerHTML = art[1];
    shaky(bench, seed);
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', art[0]);
    s.setAttribute('class', 'sketch ' + (cls || ''));
    s.setAttribute('aria-hidden', 'true');
    while (bench.firstChild) s.appendChild(bench.firstChild);
    return s;
  }

  /* parallax: each item drifts at its own speed on scroll and leans away from the mouse.
     Positions are measured once, so nothing is recalculated while scrolling. */
  var items = [], mx = 0, my = 0, cx = 0, cy = 0, sy = scrollY, awake = false;
  function measure() {
    items.forEach(function (i) { i.el.style.translate = 'none'; });
    items.forEach(function (i) {
      var r = i.el.getBoundingClientRect();
      i.mid = i.fixed ? null : r.top + scrollY + r.height / 2;
      i.show = r.height > 0;
    });
    wake();
  }
  function step() {
    cx += (mx - cx) * .09;
    cy += (my - cy) * .09;
    sy += (scrollY - sy) * .16;
    var h = innerHeight;
    items.forEach(function (i) {
      if (!i.show) return;
      var off = i.mid === null ? 0 : i.mid - sy - h / 2;
      if (Math.abs(off) > h) return;
      i.el.style.translate = (-cx * i.depth).toFixed(1) + 'px ' + (off * i.rate - cy * i.depth).toFixed(1) + 'px';
    });
    if (Math.abs(mx - cx) + Math.abs(my - cy) > .002 || Math.abs(scrollY - sy) > .3) requestAnimationFrame(step);
    else awake = false;
  }
  function wake() { if (!awake && !calm) { awake = true; requestAnimationFrame(step); } }
  function drift(el, depth, rate, fixed) {
    if (calm) return;
    el.style.willChange = 'translate';
    items.push({ el: el, depth: depth, rate: rate || 0, fixed: !!fixed, mid: null, show: false });
  }
  if (!calm) {
    addEventListener('scroll', wake, { passive: true });
    addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX / innerWidth * 2 - 1;
      my = e.clientY / innerHeight * 2 - 1;
      wake();
    }, { passive: true });
    var t;
    addEventListener('resize', function () { clearTimeout(t); t = setTimeout(measure, 200); });
    addEventListener('load', measure);
  }
  return { make: make, drift: drift, measure: calm ? function () {} : measure };
})();
