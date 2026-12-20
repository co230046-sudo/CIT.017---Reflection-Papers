(function () {
  var root = document.documentElement, body = document.body;
  var board = document.querySelector('.board'), col = document.querySelector('.col'), sheet = document.querySelector('.sheet');
  var papers = window.CIT018 || [];
  var here = location.pathname.split('/').pop() || 'index.html';
  if (here.indexOf('.') < 0) here += '.html';
  var at = papers.findIndex(function (p) { return p.file === here; });
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LOOP = '<svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path class="draw" pathLength="1" vector-effect="none" d="M62 4C28 1 3 10 3 26s26 21 50 20 44-9 44-22S76 5 44 8"/></svg>';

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
    '<button class="menu" type="button" aria-expanded="false">menu</button>' +
    '<div class="panel-in"><a class="home" href="index.html">&larr; all subjects</a>' +
    '<p class="course">CIT.018</p><p class="course-name">Social and Professional Issues</p>' +
    '<nav aria-label="Papers"><ol class="papers">' +
    papers.map(function (p, i) {
      return '<li><a href="' + p.file + '"' + (i === at ? ' aria-current="page"' : '') + '><span class="n">' + (i + 1) + '.</span><span>' + safe(p.title) + '</span>' + LOOP + '</a></li>';
    }).join('') +
    '<li aria-hidden="true"><span class="blank"><span class="n">' + (papers.length + 1) + '.</span><i></i></span></li></ol></nav>' +
    '<div class="reading-tools"><button type="button" data-size="-1" aria-label="Smaller text">A&minus;</button><span class="size"></span>' +
    '<button type="button" data-size="1" aria-label="Larger text">A+</button><button type="button" class="type" title="Switch the paper between written and typed"></button><button type="button" class="lights"></button></div>' +
    '<p class="who">David De Jesus</p></div>' +
    '<button class="handle" type="button" aria-label="Slide the panel"></button>';
  body.insertBefore(panel, body.firstChild);

  var menu = panel.querySelector('.menu');
  menu.addEventListener('click', function () {
    var open = panel.classList.toggle('open');
    menu.textContent = open ? 'close' : 'menu';
    menu.setAttribute('aria-expanded', open);
  });
  panel.querySelector('.handle').addEventListener('click', function () {
    var shut = root.classList.toggle('panel-shut');
    store(localStorage, 'cit018PanelShut', shut ? '1' : '0');
    setTimeout(layout, 480);
  });
  if (store(localStorage, 'cit018PanelShut') === '1') root.classList.add('panel-shut');

  /* text size and lights share the CIT.017 settings */
  var size = parseInt(store(localStorage, 'cit017FontPx') || '20', 10) || 20;
  function setSize(v) {
    size = Math.max(16, Math.min(24, v));
    root.style.setProperty('--font-px', size + 'px');
    root.style.setProperty('--line', Math.round(size * 1.75) + 'px');
    panel.querySelector('.size').textContent = size + 'px';
    store(localStorage, 'cit017FontPx', String(size));
  }
  setSize(size);
  var type = panel.querySelector('.type');
  function setTyped(on) {
    root.classList.toggle('typed', on);
    type.textContent = on ? 'written' : 'typed';
    store(localStorage, 'cit018Typed', on ? '1' : '0');
  }
  setTyped(store(localStorage, 'cit018Typed') === '1');
  var lights = panel.querySelector('.lights');
  function setDark(on) {
    root.classList.toggle('dark', on);
    lights.textContent = on ? 'lights on' : 'lights off';
    store(localStorage, 'cit017DarkMode', on ? '1' : '0');
  }
  setDark(store(localStorage, 'cit017DarkMode') === '1');
  panel.querySelector('.reading-tools').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b === lights) { setDark(!root.classList.contains('dark')); setCursor(); redraw(); }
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
  function fit() {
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
    canvas.classList.toggle('live', !!tool);
    tray.querySelectorAll('.tool').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tool === tool); });
    hint.textContent = !tool ? '' : tool === 'eraser' ? 'double-click the eraser to wipe everything' : 'click the marker again to put it back';
    hint.classList.toggle('show', !!tool);
    clearTimeout(pick.t);
    pick.t = setTimeout(function () { hint.classList.remove('show'); }, 3500);
    store(localStorage, 'cit018Hint', '1');
    setCursor();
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

  /* ---------- cursor: a marker, or the eraser when you hold it ---------- */
  function svgCursor(svg, x, y) {
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27') + '") ' + x + ' ' + y + ', auto';
  }
  function markerCursor(color, down) {
    var dark = root.classList.contains('dark');
    return svgCursor('<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36"><g transform="translate(3 3) rotate(' + (down ? -52 : -42) + ')" stroke="' + (dark ? '#10201a' : '#2f3336') + '" stroke-width="1.3" stroke-linejoin="round">' +
      '<path d="M-2 0h4l2.5 7h-9z" fill="' + color + '"/><rect x="-5.5" y="7" width="11" height="22" rx="2" fill="#fbfbf8"/><rect x="-5.5" y="22" width="11" height="9" rx="2.5" fill="' + color + '"/></g></svg>', 3, 3);
  }
  function setCursor() {
    var up, down;
    if (tool === 'eraser') {
      up = down = svgCursor('<svg xmlns="http://www.w3.org/2000/svg" width="56" height="34"><rect x="1" y="1" width="54" height="32" rx="5" fill="#26282a"/><rect x="1" y="1" width="54" height="22" rx="5" fill="#4b7b60"/></svg>', 28, 17);
    } else {
      var c = ink(tool || 'ink');
      up = markerCursor(c, false);
      down = markerCursor(c, true);
    }
    root.style.setProperty('--cur', up);
    root.style.setProperty('--cur-down', down);
  }

  /* ---------- sketches ---------- */
  var drawn = window.CIT018_SKETCHES || {}, art = [];
  body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="a"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="B" yChannelSelector="R" result="b"/><feComponentTransfer in="b" result="c"><feFuncA type="linear" slope=".45"/></feComponentTransfer><feMerge><feMergeNode in="c"/><feMergeNode in="a"/></feMerge></filter></svg>');
  document.querySelectorAll('[data-sketch]').forEach(function (n) {
    var d = drawn[n.dataset.sketch];
    if (!d) return;
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', d[0]);
    s.setAttribute('class', 'sketch' + (n.classList.contains('end') ? ' end' : ''));
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = d[1];
    s.querySelectorAll('.k, .r').forEach(function (x) { x.setAttribute('pathLength', '1'); });
    if (n.classList.contains('end')) n.replaceWith(s); else n.appendChild(s);
    art.push(s);
  });

  /* ---------- reading ---------- */
  var paras = [].slice.call(document.querySelectorAll('.sheet p[data-topic]')), current = null, rest;
  var sticky = el('aside', 'sticky', '<b></b><span></span>');
  sticky.setAttribute('aria-hidden', 'true');
  body.appendChild(sticky);

  function layout() {
    fit();
    read();
  }
  function read() {
    var h = innerHeight, now = null;
    if (root.classList.contains('written')) art.forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (r.height && r.top < h * .82) s.classList.add('on');
    });
    paras.forEach(function (p) { if (p.getBoundingClientRect().top < h * .45) now = p; });
    if (now && sheet.getBoundingClientRect().bottom < h * .3) now = null;
    if (now !== current) {
      current = now;
      clearTimeout(rest);
      sticky.classList.remove('show');
      if (now) setTimeout(function () {
        if (current !== now) return;
        sticky.firstChild.textContent = now.dataset.topic;
        sticky.lastChild.textContent = now.dataset.note || '';
        sticky.classList.add('show');
        /* plain topics fade like the CIT.017 tag, scenarios stay while you read them */
        if (!now.dataset.note) rest = setTimeout(function () { sticky.classList.remove('show'); }, 5000);
      }, 220);
    }
    var max = root.scrollHeight - h;
    magnet.style.left = (max > 0 ? Math.min(1, scrollY / max) : 0) * 100 + '%';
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

  paras.forEach(function (p) {
    p.addEventListener('click', function () {
      if (!String(getSelection())) p.classList.toggle('marked');
    });
  });

  /* ---------- next / previous paper ---------- */
  if (at >= 0 && papers.length > 1) {
    var pager = el('nav', 'pager');
    pager.setAttribute('aria-label', 'More papers');
    if (papers[at - 1]) pager.innerHTML += '<a href="' + papers[at - 1].file + '">&larr; ' + safe(papers[at - 1].title) + '</a>';
    if (papers[at + 1]) pager.innerHTML += '<a href="' + papers[at + 1].file + '">' + safe(papers[at + 1].title) + ' &rarr;</a>';
    col.appendChild(pager);
  }

  /* ---------- eraser wipe ---------- */
  function wiper() {
    var w = el('div', 'wipe', '<canvas></canvas><div class="big-eraser"></div>'), c = w.firstChild, g = c.getContext('2d');
    c.width = innerWidth;
    c.height = innerHeight;
    g.lineCap = g.lineJoin = 'round';
    body.appendChild(w);
    return { box: w, ctx: g, w: c.width, h: c.height, eraser: w.lastChild };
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
    sweep(wiper(), 'cover', 950, function () { location.href = a.href; });
  });
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    leaving = false;
    document.querySelectorAll('.wipe').forEach(function (w) { w.remove(); });
  });

  /* ---------- opening ---------- */
  document.querySelectorAll('h1').forEach(function (h) {
    h.innerHTML = h.textContent.trim().split(/\s+/).map(function (w, i) { return '<span class="w" style="--i:' + i + '">' + safe(w) + '</span>'; }).join(' ');
  });
  function start() {
    root.classList.add('ready', 'written');
    read();
    if (!store(localStorage, 'cit018Hint')) setTimeout(function () {
      hint.classList.add('show');
      store(localStorage, 'cit018Hint', '1');
      setTimeout(function () { hint.classList.remove('show'); }, 6000);
    }, 2600);
  }

  setCursor();
  layout();

  if (calm || store(sessionStorage, 'cit018Seen') || store(sessionStorage, 'cit018Seen', '1') === null) { start(); return; }

  var o = wiper(), finished = false;
  o.ctx.fillStyle = ink('board');
  o.ctx.fillRect(0, 0, o.w, o.h);
  var skip = el('p', 'skip', 'click to skip');
  var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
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
