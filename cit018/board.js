(function () {
  var root = document.documentElement, body = document.body;
  var board = document.querySelector('.board'), col = document.querySelector('.col'), sheet = document.querySelector('.sheet');
  var papers = window.CIT018 || [];
  var here = location.pathname.split('/').pop() || 'index.html';
  if (here.indexOf('.') < 0) here += '.html';
  var at = papers.findIndex(function (p) { return p.file === here; });
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function store(box, key, val) {
    try {
      if (val === undefined) return box.getItem(key);
      box.setItem(key, val);
    } catch (e) { return null; }
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html) n.innerHTML = html;
    return n;
  }
  function safe(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  /* ---------- side panel ---------- */
  var panel = el('aside', 'panel');
  panel.innerHTML =
    '<button class="menu btn" type="button" aria-expanded="false">Menu</button>' +
    '<div class="panel-in"><a class="home btn solid" href="index.html"><span aria-hidden="true">&larr;</span> All subjects</a>' +
    '<p class="course">CIT.018</p><p class="course-name">Social and Professional Issues</p>' +
    '<nav aria-label="Papers"><p class="label">Papers</p><ol class="papers">' +
    papers.map(function (p, i) {
      return '<li><a class="btn" href="' + p.file + '"' + (i === at ? ' aria-current="page"' : '') + '><span class="n">' + (i + 1) + '</span><span class="name">' + safe(p.title) + (i === at ? '<small>You are here</small>' : '') + '</span>' + (i === at ? '' : '<span class="go" aria-hidden="true">&rarr;</span>') + '</a></li>';
    }).join('') + '</ol></nav>' +
    '<div class="reading-tools"><p class="label">Reading options</p>' +
    '<div class="row" role="group" aria-label="Text size"><button class="btn" type="button" data-size="-1" aria-label="Smaller text">A&minus;</button><span class="size"></span><button class="btn" type="button" data-size="1" aria-label="Larger text">A+</button></div>' +
    '<div class="row"><button type="button" class="btn type"></button><button type="button" class="btn lights"></button></div></div>' +
    '<p class="who">David De Jesus</p></div>' +
    '<button class="handle" type="button" aria-label="Hide or show the side panel" title="Hide or show the side panel"><span aria-hidden="true"></span></button>';
  body.insertBefore(panel, body.firstChild);

  var menu = panel.querySelector('.menu');
  menu.addEventListener('click', function () {
    var open = panel.classList.toggle('open');
    menu.textContent = open ? 'Close' : 'Menu';
    menu.setAttribute('aria-expanded', open);
  });
  panel.querySelector('.handle').addEventListener('click', function () {
    root.classList.add('sliding');
    var shut = root.classList.toggle('panel-shut');
    store(localStorage, 'cit018PanelShut', shut ? '1' : '0');
    setTimeout(function () { root.classList.remove('sliding'); layout(); }, 480);
  });
  if (store(localStorage, 'cit018PanelShut') === '1') root.classList.add('panel-shut');

  /* text size and lights share the CIT.017 settings */
  var size = parseInt(store(localStorage, 'cit017FontPx') || '20', 10) || 20;
  function setSize(v) {
    size = Math.max(16, Math.min(24, v));
    root.style.setProperty('--font-px', size + 'px');
    root.style.setProperty('--line', Math.round(size * (innerWidth > 640 ? 2 : 1.8)) + 'px');
    panel.querySelector('.size').textContent = size + 'px';
    store(localStorage, 'cit017FontPx', String(size));
  }
  setSize(size);
  var type = panel.querySelector('.type');
  function setTyped(on) {
    root.classList.toggle('typed', on);
    type.textContent = on ? 'Handwritten' : 'Typed';
    store(localStorage, 'cit018Typed', on ? '1' : '0');
  }
  setTyped(store(localStorage, 'cit018Typed') === '1');
  var lights = panel.querySelector('.lights');
  function setDark(on) {
    root.classList.toggle('dark', on);
    lights.textContent = on ? 'Lights on' : 'Lights off';
    store(localStorage, 'cit017DarkMode', on ? '1' : '0');
  }
  setDark(store(localStorage, 'cit017DarkMode') === '1');
  panel.querySelector('.reading-tools').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b === lights) { setDark(!root.classList.contains('dark')); redraw(); }
    else if (b === type) { setTyped(!root.classList.contains('typed')); layout(); }
    else { setSize(size + Number(b.dataset.size)); layout(); }
  });

  /* ---------- frame and tray ---------- */
  var frame = el('div', 'frame', '<i></i><i></i><span class="progress-magnet"></span>');
  var magnet = frame.lastChild;
  var tray = el('div', 'tray',
    '<p class="tray-hint">you can write on the board, pick up a marker</p><div class="tools" role="group" aria-label="Board tools">' +
    ['red', 'blue', 'green'].map(function (c) {
      return '<button type="button" class="tool marker" data-tool="' + c + '" style="--c:var(--' + c + ')" aria-pressed="false" aria-label="' + c + ' marker" title="' + c + ' marker (Esc to put back)"></button>';
    }).join('') +
    '<button type="button" class="tool eraser" data-tool="eraser" aria-pressed="false" aria-label="Eraser" title="eraser (double-click to wipe everything)"></button></div>');
  body.appendChild(frame);
  body.appendChild(tray);
  var hint = tray.querySelector('.tray-hint');

  /* ---------- drawing on the board ---------- */
  var canvas = el('canvas', 'ink'), ctx = canvas.getContext('2d'), strokes = [], tool = null, live = null, scale = 1, shift = 0;
  canvas.setAttribute('aria-hidden', 'true');
  board.appendChild(canvas);

  function ink(name) { return getComputedStyle(root).getPropertyValue('--' + name).trim(); }
  function paint(s) {
    ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.tool === 'eraser' ? '#000' : ink(s.tool);
    ctx.lineWidth = s.tool === 'eraser' ? 46 : 3.6;
    ctx.lineCap = ctx.lineJoin = 'round';
    var p = s.pts;
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    if (p.length < 3) ctx.lineTo(p[p.length - 1][0] + .1, p[p.length - 1][1]);
    for (var i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    ctx.stroke();
  }
  function redraw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, shift * scale, 0);
    strokes.forEach(paint);
  }
  /* the drawing layer only exists while there is something to draw, so reading stays light */
  function fit() {
    if (!tool && !strokes.length) { canvas.width = canvas.height = 1; canvas.style.width = canvas.style.height = '0'; return; }
    var w = board.clientWidth, h = board.offsetHeight;
    scale = Math.min(devicePixelRatio || 1, 1.5, 16000 / h);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    /* ink is stored from the middle of the page, so it stays put when the panel slides */
    shift = col.getBoundingClientRect().left + col.offsetWidth / 2 - board.getBoundingClientRect().left;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    redraw();
  }
  function spot(e) {
    var r = canvas.getBoundingClientRect();
    return [e.clientX - r.left - shift, e.clientY - r.top];
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (!tool || e.button) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    live = { tool: tool, pts: [spot(e)] };
    strokes.push(live);
    paint(live);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!live) return;
    live.pts.push(spot(e));
    paint({ tool: live.tool, pts: live.pts.slice(-4) });
  });
  ['pointerup', 'pointercancel'].forEach(function (n) {
    canvas.addEventListener(n, function () { if (live) { live = null; redraw(); } });
  });

  function pick(name) {
    tool = tool === name ? null : name;
    if (tool) { root.dataset.tool = tool; if (canvas.width < 2) fit(); } else delete root.dataset.tool;
    canvas.classList.toggle('live', !!tool);
    tray.querySelectorAll('.tool').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tool === tool); });
    hint.textContent = !tool ? '' : tool === 'eraser' ? 'double-click the eraser to wipe everything' : 'click the marker again to put it back';
    hint.classList.toggle('show', !!tool);
    clearTimeout(pick.t);
    pick.t = setTimeout(function () { hint.classList.remove('show'); }, 3500);
    store(localStorage, 'cit018Hint', '1');
  }
  tray.addEventListener('click', function (e) {
    var b = e.target.closest('.tool');
    if (b && e.detail < 2) pick(b.dataset.tool);
  });
  tray.querySelector('.eraser').addEventListener('dblclick', function () {
    strokes = [];
    redraw();
    if (tool) pick(tool);
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && tool) pick(tool); });

  /* ---------- sketches and sticky notes beside the paper ---------- */
  var NS = 'http://www.w3.org/2000/svg', drawn = window.CIT018_SKETCHES || {}, art = [];
  function beside(n, side, cls) {
    var b = el('span', 'beside ' + side + (cls || ''));
    b.setAttribute('aria-hidden', 'true');
    n.appendChild(b);
    return b;
  }
  document.querySelectorAll('[data-sketch]').forEach(function (n, i) {
    var d = drawn[n.dataset.sketch], end = n.classList.contains('end'), side = n.dataset.side || 'left';
    if (!d) return;
    var s = Sketch.make(d, i * 7 + 2, end ? '' : side);
    (end ? n : beside(n, side)).appendChild(s);
    Sketch.drift(s, 10 + i * 5 % 13, end ? 0 : [.13, -.07, .1, -.05][i % 4]);
    art.push(s);
  });
  document.querySelectorAll('[data-note]').forEach(function (n) {
    var b = beside(n, 'right', ' hold'), k = n.dataset.note.split('|');
    b.innerHTML = '<span class="sticky" style="display:block">' + (k[1] ? '<b>' + safe(k[0].trim()) + '</b>' + safe(k[1].trim()) : safe(k[0])) + '</span>';
    Sketch.drift(b.firstChild, 14, 0, true);
    art.push(b);
  });
  var glow = el('div', 'glow');
  body.insertBefore(glow, body.firstChild);
  Sketch.drift(glow, 60, 0, true);

  /* ---------- reading ---------- */
  var watch = 'IntersectionObserver' in window && new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('on'); watch.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -18% 0px' });

  /* find where the letters sit so the ruled lines fall right under them, in any font or size */
  function rule() {
    var t = el('div', '', '<i style="display:inline-block;width:0;height:0"></i>x');
    t.style.cssText = 'position:absolute;visibility:hidden';
    sheet.appendChild(t);
    var b = t.firstChild.getBoundingClientRect().bottom - t.getBoundingClientRect().top;
    t.remove();
    root.style.setProperty('--base', Math.round(b) + 'px');
  }
  var travel = 0, far = 1;
  function layout() {
    rule();
    fit();
    travel = frame.clientWidth - 14;
    far = Math.max(1, root.scrollHeight - innerHeight);
    Sketch.measure();
    read();
  }
  function read() {
    magnet.style.transform = 'translateX(' + Math.min(1, scrollY / far) * travel + 'px)';
  }
  var due = false;
  addEventListener('scroll', function () {
    if (due) return;
    due = true;
    requestAnimationFrame(function () { due = false; read(); });
  }, { passive: true });
  var rt;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(layout, 120); });
  addEventListener('load', layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

  document.querySelectorAll('.essay p').forEach(function (p) {
    p.addEventListener('click', function () {
      if (!String(getSelection())) p.classList.toggle('marked');
    });
  });

  /* ---------- where to go next ---------- */
  var pager = el('nav', 'pager'), prev = papers[at - 1], next = at >= 0 && papers[at + 1];
  pager.setAttribute('aria-label', 'Where to go next');
  pager.innerHTML = (prev ? '<a class="btn" href="' + prev.file + '"><span aria-hidden="true">&larr;</span><span><small>Previous</small>' + safe(prev.title) + '</span></a>' : '') +
    '<a class="btn solid" href="index.html">All subjects</a>' +
    (next ? '<a class="btn" href="' + next.file + '"><span><small>Next</small>' + safe(next.title) + '</span><span aria-hidden="true">&rarr;</span></a>' : '');
  col.appendChild(pager);

  /* ---------- eraser wipe ---------- */
  function wiper() {
    var w = el('div', 'wipe', '<canvas></canvas><div class="big-eraser"></div>'), c = w.firstChild, g = c.getContext('2d');
    /* half resolution is enough for soft edges and keeps the wipe smooth */
    c.width = innerWidth / 2;
    c.height = innerHeight / 2;
    g.scale(.5, .5);
    g.lineCap = g.lineJoin = 'round';
    body.appendChild(w);
    return { box: w, ctx: g, w: innerWidth, h: innerHeight, eraser: w.lastChild };
  }
  /* runs the eraser down the screen in a zigzag; "cover" cleans the board, "reveal" wipes the cover away */
  function sweep(o, mode, ms, done) {
    var rows = Math.max(3, Math.ceil(o.h / 170)), gap = o.h / rows, pts = [], over = false;
    for (var i = 0; i <= rows; i++) pts.push([i % 2 ? o.w + 60 : -60, gap * i + (i ? 0 : gap * .3)]);
    o.ctx.globalCompositeOperation = mode === 'cover' ? 'source-over' : 'destination-out';
    o.ctx.strokeStyle = ink('board');
    o.ctx.lineWidth = gap * 1.75;
    o.eraser.style.visibility = 'visible';
    function pos(t) {
      var f = Math.min(t, .99999) * rows, k = Math.floor(f), u = f - k;
      u = u * u * (3 - 2 * u);
      return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u];
    }
    function end() { if (!over) { over = true; done(); } }
    var t0 = null, last = pos(0);
    requestAnimationFrame(function tick(now) {
      if (over) return;
      if (t0 === null) t0 = now;
      var t = Math.min(1, (now - t0) / ms), a = (last.t || 0);
      for (var s = 1; s <= 6; s++) {
        var p = pos(a + (t - a) * s / 6);
        o.ctx.beginPath();
        o.ctx.moveTo(last[0], last[1]);
        o.ctx.lineTo(p[0], p[1]);
        o.ctx.stroke();
        last = p;
      }
      last.t = t;
      o.eraser.style.transform = 'translate(' + last[0] + 'px,' + last[1] + 'px) rotate(' + (-14 + Math.sin(t * rows * 3.14) * 8) + 'deg)';
      if (t < 1) requestAnimationFrame(tick); else end();
    });
    setTimeout(end, ms + 700);
  }

  var leaving = false;
  addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
    var to = new URL(a.href, location.href);
    if (to.origin !== location.origin && to.protocol !== 'file:') return;
    if (to.pathname === location.pathname) { e.preventDefault(); scrollTo(0, 0); return; }
    if (calm) return;
    e.preventDefault();
    if (leaving) return;
    leaving = true;
    var pre = el('link');
    pre.rel = 'prefetch';
    pre.href = a.href;
    document.head.appendChild(pre);
    sweep(wiper(), 'cover', 950, function () { location.href = a.href; });
  });
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    leaving = false;
    document.querySelectorAll('.wipe').forEach(function (w) { w.remove(); });
  });

  /* ---------- opening ---------- */
  document.querySelectorAll('h1').forEach(function (h) {
    h.innerHTML = h.textContent.trim().split(/\s+/).map(function (w, i) { return '<span class="w" style="--i:' + i + '">' + safe(w) + '</span>'; }).join(' ') + '<svg viewBox="0 0 400 12" preserveAspectRatio="none" aria-hidden="true"><path class="draw" pathLength="1" d="M4 5C90 1 210 8 396 3M380 9C280 6 150 11 22 9"/></svg>';
  });
  function start() {
    root.classList.add('ready', 'written');
    if (watch) art.forEach(function (a) { watch.observe(a); }); else art.forEach(function (a) { a.classList.add('on'); });
    if (!store(localStorage, 'cit018Hint')) setTimeout(function () {
      hint.classList.add('show');
      store(localStorage, 'cit018Hint', '1');
      setTimeout(function () { hint.classList.remove('show'); }, 6000);
    }, 2600);
  }

  layout();

  if (calm || store(sessionStorage, 'cit018Seen') || store(sessionStorage, 'cit018Seen', '1') === null) { root.classList.add('arrive'); start(); return; }

  var o = wiper(), finished = false;
  o.ctx.fillStyle = ink('board');
  o.ctx.fillRect(0, 0, o.w, o.h);
  var skip = el('p', 'skip', 'click to skip');
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 500 170');
  svg.setAttribute('class', 'letters');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ['M94 42C72 20 28 34 26 82s46 66 74 38', 'M132 34c2 30-1 60 0 90', 'M162 40c24-4 48-3 72-2', 'M198 40c2 28-1 56 0 84', 'M250 120l3 3',
    'M312 34c-28-2-38 22-38 46s12 46 36 46 34-22 34-46-8-42-32-46', 'M370 54l26-22c1 30-1 62 0 94', 'M474 50c-8-24-50-20-48 6 2 24 52 22 50 48-2 28-58 26-56-2 2-24 50-24 54-52']
    .map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '<path class="u" d="M28 152c120-12 300 8 452-6"/>' +
    '<g class="nib" stroke="#2f3336" stroke-width="2.500" stroke-linejoin="round"><g transform="rotate(-38)"><path style="stroke-width:2.500;stroke:#2f3336;fill:#24282c" d="M-5 0h10l6 16h-22z"/><rect x="-13" y="16" width="26" height="84" rx="4" fill="#fbfbf8"/><rect x="-13" y="72" width="26" height="30" rx="5" fill="#24282c"/></g></g>';
  o.box.appendChild(svg);
  o.box.appendChild(skip);
  root.classList.add('ready');
  var parts = [].slice.call(svg.querySelectorAll(':scope > path')), nib = svg.querySelector('.nib');
  var lens = parts.map(function (p) { var l = p.getTotalLength(); p.style.strokeDasharray = l + 1; p.style.strokeDashoffset = l + 1; p.style.opacity = 0; return l; });
  var hop = 26, total = lens.reduce(function (a, l) { return a + l + hop; }, 0);

  function open() {
    if (finished) return;
    finished = true;
    skip.remove();
    nib.remove();
    setTimeout(function () { svg.style.transition = 'opacity .35s'; svg.style.opacity = 0; }, 220);
    sweep(o, 'reveal', 900, function () { o.box.remove(); start(); });
  }
  o.box.addEventListener('click', open);
  var t0 = null;
  requestAnimationFrame(function write(now) {
    if (finished) return;
    if (t0 === null) t0 = now;
    var d = Math.max(0, (now - t0 - 250) / 1900) * total, run = 0;
    for (var i = 0; i < parts.length; i++) {
      var l = lens[i], part = Math.max(0, Math.min(l, d - run));
      if (part > 0) { parts[i].style.opacity = 1; parts[i].style.strokeDashoffset = l + 1 - part; }
      if (d >= run && d < run + l + hop) {
        var q = parts[i].getPointAtLength(part);
        nib.setAttribute('transform', 'translate(' + q.x + ' ' + q.y + ')');
      }
      run += l + hop;
    }
    if (d < total) requestAnimationFrame(write); else setTimeout(open, 260);
  });
  setTimeout(open, 4200);
})();
