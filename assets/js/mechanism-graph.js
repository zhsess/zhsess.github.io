/* Observation-centred graph (force-directed layout).
   Edit MECH_GRAPH below: each observation (research object) lists the physical mechanisms
   and methods linked to it. Physics and methods only ever connect to observations. */
(function () {
  var MECH_GRAPH = {
    "Faults & Earthquakes": {
      physics: ["Friction", "Fluid Flow"],
      methods: ["Seismic Observation", "Laboratory Experiment", "Numerical Modeling", "Structural Geology"] },
    "Grounding Zones": {
      physics: ["Anisotropy", "Phase Transition", "Friction", "Fluid Flow"],
      methods: ["Seismic Observation", "Numerical Modeling", "Geodetic Observation"] },
    "Subduction Zones": {
      physics: ["Friction", "Phase Transition"],
      methods: ["Seismic Observation", "Laboratory Experiment", "Numerical Modeling"] },
    "Inner Core": {
      physics: ["Anisotropy", "Phase Transition"],
      methods: ["Seismic Observation", "Ab Initio Calculation", "Numerical Modeling"] },
    "Landslides": {
      physics: ["Friction", "Fluid Flow"],
      methods: ["Seismic Observation", "Geodetic Observation", "Numerical Modeling"] }
  };

  var root = document.getElementById('mech-graph');
  if (!root) return;
  var cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  var W = 0, H = 0, narrow = false, dpr = 1, nodes = [], links = [], hover = null, drag = null, alpha = 1, visible = false;
  var P = { rep: 16000, len: 190, obsBoost: 4 };

  // Layout must not depend on style.css being fresh (stale caches would otherwise
  // let the canvas feed its own size back into layout and grow without bound).
  if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
  root.style.overflow = 'hidden';
  if (root.clientHeight < 200) root.style.height = (window.innerWidth < 769 ? 640 : 680) + 'px';
  cv.style.position = 'absolute'; cv.style.left = '0'; cv.style.top = '0';
  cv.style.width = '100%'; cv.style.height = '100%'; cv.style.display = 'block';

  function build() {
    var idx = {}, add = function (label, type) {
      var id = type + ':' + label;
      if (!idx[id]) { idx[id] = { id: id, label: label, type: type, deg: 0, fixed: false,
        x: (Math.random() - .5) * 300, y: (Math.random() - .5) * 200, vx: 0, vy: 0 }; nodes.push(idx[id]); }
      return idx[id];
    };
    Object.keys(MECH_GRAPH).forEach(function (o) {
      var a = add(o, 'obs'), g = MECH_GRAPH[o];
      [['phys', g.physics], ['meth', g.methods]].forEach(function (t) {
        (t[1] || []).forEach(function (p) { var b = add(p, t[0]); links.push({ a: a, b: b }); a.deg++; b.deg++; });
      });
    });
  }
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function rad(n) { return 4 + Math.sqrt(n.deg) * 1.73; }

  function resize() {
    var r = root.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.min(r.width, 2400)); H = Math.max(1, Math.min(r.height, 1600)); narrow = W < 600; cv.width = W * dpr; cv.height = H * dpr; alpha = Math.max(alpha, .3);
  }

  function tick() {
    if (alpha < .003 && !drag) return;
    var N = nodes.length, i, j, a, b, dx, dy, d2, d, f;
    for (i = 0; i < N; i++) {
      a = nodes[i];
      for (j = i + 1; j < N; j++) {
        b = nodes[j]; dx = a.x - b.x; dy = a.y - b.y; d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = Math.random() - .5; dy = Math.random() - .5; d2 = 1; }
        d = Math.sqrt(d2); f = P.rep * (a.type === 'obs' && b.type === 'obs' ? P.obsBoost * (narrow ? 2.5 : 1) : 1) / d2 * alpha; dx /= d; dy /= d;
        a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
      }
      a.vx -= a.x * (narrow ? .02 : .004) * alpha; a.vy -= a.y * (narrow ? .003 : .008) * alpha;   // weaker horizontal pull -> wider layout
    }
    links.forEach(function (l) {
      var dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 1, f = (d - P.len) * .18 * alpha;
      dx /= d; dy /= d; l.a.vx += dx * f; l.a.vy += dy * f; l.b.vx -= dx * f; l.b.vy -= dy * f;
    });
    nodes.forEach(function (n) {
      if (n === drag || n.fixed) { n.vx = n.vy = 0; return; }
      n.vx *= .78; n.vy *= .78; n.x += n.vx; n.y += n.vy;
    });
    if (!drag) alpha *= .993;
  }

  function scale() {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    nodes.forEach(function (n) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); });
    var w = Math.max(x1 - x0, 60) + (narrow ? 170 : 220), h = Math.max(y1 - y0, 60) + 90;
    var k = Math.min(1.6, W / w, H / h);
    return { k: k, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  var T = { k: 1, cx: 0, cy: 0 };

  function nbrs(n) {
    var s = [n]; links.forEach(function (l) { if (l.a === n) s.push(l.b); else if (l.b === n) s.push(l.a); }); return s;
  }

  function draw() {
    var s = scale(); T.k += (s.k - T.k) * .15; T.cx += (s.cx - T.cx) * .15; T.cy += (s.cy - T.cy) * .15;
    var cPhys = css('--ctp-blue') || '#89b4fa', cObs = css('--ctp-peach') || '#fab387', cMeth = css('--ctp-green') || '#a6e3a1',
        cText = css('--ctp-text') || '#cdd6f4', cSub = css('--ctp-subtext0') || '#a6adc8', cLine = css('--ctp-overlay0') || '#6c7086';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(T.k, T.k); ctx.translate(-T.cx, -T.cy);
    var nb = hover ? nbrs(hover) : null;
    links.forEach(function (l) {
      var on = !nb || l.a === hover || l.b === hover;
      ctx.globalAlpha = on ? (nb ? .95 : .55) : .1; ctx.strokeStyle = cLine; ctx.lineWidth = (nb && on ? 1.8 : 1) / T.k;
      ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); ctx.stroke();
    });
    var fam = '-apple-system,"Helvetica Neue",Arial,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    nodes.forEach(function (n) {
      var dim = nb && nb.indexOf(n) < 0, r = rad(n), o = n.type === 'obs';
      ctx.globalAlpha = dim ? .2 : 1; ctx.fillStyle = n.type === 'phys' ? cPhys : o ? cObs : cMeth;
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill();
      if (narrow && !o && !(nb && !dim)) return;
      ctx.font = (o ? '600 ' + Math.max(14, 15 / T.k) : Math.max(11, 11.5 / T.k)) + 'px ' + fam;
      ctx.fillStyle = o ? cText : cSub; ctx.fillText(n.label, n.x, n.y + r + 3);
    });
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function loop() { if (visible) { tick(); draw(); } requestAnimationFrame(loop); }

  function toWorld(e) {
    var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    return { x: (x - W / 2) / T.k + T.cx, y: (y - H / 2) / T.k + T.cy };
  }
  function pick(e) {
    var w = toWorld(e), best = null, bd = 1e9;
    nodes.forEach(function (n) { var d = Math.hypot(n.x - w.x, n.y - w.y); if (d < rad(n) + 5 && d < bd) { best = n; bd = d; } });
    return best;
  }
  cv.addEventListener('pointerdown', function (e) { var n = pick(e); hover = n; if (n) { drag = n; cv.setPointerCapture(e.pointerId); alpha = Math.max(alpha, .4); } });
  cv.addEventListener('pointermove', function (e) {
    if (drag) { var w = toWorld(e); drag.x = w.x; drag.y = w.y; alpha = Math.max(alpha, .3); }
    else { hover = pick(e); cv.style.cursor = hover ? 'pointer' : 'default'; }
  });
  cv.addEventListener('pointerup', function () { drag = null; });
  cv.addEventListener('pointerleave', function (e) { if (!drag && e.pointerType === 'mouse') hover = null; });
  cv.addEventListener('touchmove', function (e) { if (drag) e.preventDefault(); }, { passive: false });

  build(); resize();
  window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) resize(); }).observe(root);
  } else visible = true;
  loop();
})();
