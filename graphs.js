// Demos and quizzes for the "Drawing graphs" pages.
// Each element with data-demo="name" or data-quiz="name" is filled in by the matching function below.
(function () {
  "use strict";
  const root = document.documentElement;
  const css = n => getComputedStyle(root).getPropertyValue(n).trim();
  const redraws = [];
  let uid = 0;

  // ---------- small helpers ----------
  const MINUS = "\u2212";
  const fmtN = n => { const r = Math.round(n * 100) / 100; return (r < 0 ? MINUS : "") + String(Math.abs(r)); };
  const par = n => (n < 0 ? "(" + fmtN(n) + ")" : fmtN(n));
  const pt = (x, y) => `(${fmtN(x)}, ${fmtN(y)})`;
  const pt3 = (x, y, z) => `(${fmtN(x)}, ${fmtN(y)}, ${fmtN(z)})`;
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

  function colors() {
    return {
      ink: css("--ink"), muted: css("--muted"), line: css("--line"), surface: css("--surface"), bg: css("--bg"),
      curve: css("--curve"), accent: css("--accent"), green: css("--green"), fill: css("--fill")
    };
  }
  function surface(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 600, h = canvas.clientHeight || 375;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }
  function build(container, ar, labelText) {
    const canvas = document.createElement("canvas");
    canvas.className = "graph";
    canvas.style.aspectRatio = ar;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", labelText);
    const controls = document.createElement("div");
    controls.className = "controls";
    const out = document.createElement("p");
    out.className = "readout";
    out.setAttribute("aria-live", "polite");
    container.append(canvas, controls, out);
    return { canvas, controls, out };
  }
  function slider(controls, text, min, max, step, value, onInput) {
    const id = "graph-input-" + (++uid);
    const l = document.createElement("label");
    l.htmlFor = id;
    l.textContent = text;
    const i = document.createElement("input");
    i.type = "range"; i.id = id; i.min = min; i.max = max; i.step = step; i.value = value;
    i.addEventListener("input", onInput);
    controls.append(l, i);
    return i;
  }
  function button(controls, text, onClick, ghost) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    if (ghost) b.className = "ghost";
    b.addEventListener("click", onClick);
    controls.append(b);
    return b;
  }
  // A row of buttons where exactly one is chosen.
  function choices(container, before, items, start, onPick) {
    const row = document.createElement("div");
    row.className = "controls choices";
    row.setAttribute("role", "group");
    const btns = items.map(([key, text]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.setAttribute("aria-pressed", String(key === start));
      b.addEventListener("click", () => {
        btns.forEach(o => o.setAttribute("aria-pressed", String(o === b)));
        onPick(key);
      });
      row.append(b);
      return b;
    });
    container.insertBefore(row, before);
    return row;
  }
  function label(ctx, s, x, y, color, align, base, size) {
    ctx.fillStyle = color;
    ctx.textAlign = align || "left";
    ctx.textBaseline = base || "alphabetic";
    ctx.font = "700 " + (size || 12) + "px " + css("--font-body");
    ctx.fillText(s, x, y);
  }
  function line(ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 1; ctx.lineCap = "round"; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
  }
  function dot(ctx, x, y, r, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function cross(ctx, x, y, r, color) {
    line(ctx, x - r, y - r, x + r, y + r, color, 3);
    line(ctx, x - r, y + r, x + r, y - r, color, 3);
  }

  // ---------- 2D grid ----------
  // Equal-size squares that always contain the box [xmin..xmax] x [ymin..ymax].
  function view2d(w, h, box, pad) {
    const [xmin, xmax, ymin, ymax] = box, p = pad == null ? 14 : pad;
    const unit = Math.min((w - 2 * p) / (xmax - xmin), (h - 2 * p) / (ymax - ymin));
    const ox = (w - unit * (xmax - xmin)) / 2, oy = (h - unit * (ymax - ymin)) / 2;
    return {
      unit, w, h,
      sx: x => ox + (x - xmin) * unit,
      sy: y => h - oy - (y - ymin) * unit,
      ix: X => xmin + (X - ox) / unit,
      iy: Y => ymin + (h - oy - Y) / unit,
      x0: xmin - ox / unit, x1: xmax + ox / unit, y0: ymin - oy / unit, y1: ymax + oy / unit
    };
  }
  function grid2d(ctx, v, c) {
    const step = v.unit >= 26 ? 1 : v.unit >= 13 ? 2 : 5;
    for (let x = Math.ceil(v.x0); x <= v.x1; x++) line(ctx, v.sx(x), 0, v.sx(x), v.h, c.line, 1);
    for (let y = Math.ceil(v.y0); y <= v.y1; y++) line(ctx, 0, v.sy(y), v.w, v.sy(y), c.line, 1);
    const ax = Math.min(Math.max(v.sy(0), 0), v.h), ay = Math.min(Math.max(v.sx(0), 0), v.w);
    line(ctx, 0, ax, v.w, ax, c.muted, 2);
    line(ctx, ay, 0, ay, v.h, c.muted, 2);
    const lx = Math.min(ax + 4, v.h - 14), ly = ay - 5 < 12 ? ay + 6 : ay - 5;
    for (let x = Math.ceil(v.x0); x <= v.x1 - 0.3; x++) if (x !== 0 && x % step === 0) label(ctx, fmtN(x), v.sx(x), lx, c.muted, "center", "top", 10);
    for (let y = Math.ceil(v.y0); y <= v.y1 - 0.3; y++) if (y !== 0 && y % step === 0) label(ctx, fmtN(y), ly, v.sy(y), c.muted, ay - 5 < 12 ? "left" : "right", "middle", 10);
    label(ctx, "x", v.w - 6, ax - 6, c.ink, "right", "bottom", 14);
    label(ctx, "y", ay + 7, 4, c.ink, "left", "top", 14);
  }
  function plotFn(ctx, v, f, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 3; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.setLineDash([]);
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 400; i++) {
      const x = v.x0 + (v.x1 - v.x0) * i / 400, Y = v.sy(f(x));
      if (!isFinite(Y) || Y < -v.h || Y > 2 * v.h) { pen = false; continue; }
      pen ? ctx.lineTo(v.sx(x), Y) : ctx.moveTo(v.sx(x), Y);
      pen = true;
    }
    ctx.stroke();
  }
  function circle2d(ctx, v, r, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 3;
    ctx.beginPath(); ctx.arc(v.sx(0), v.sy(0), r * v.unit, 0, Math.PI * 2); ctx.stroke();
  }
  function snap(canvas, e, v) {
    const r = canvas.getBoundingClientRect();
    return [Math.round(v.ix(e.clientX - r.left)), Math.round(v.iy(e.clientY - r.top))];
  }
  function lineEq(m, b) {
    let s = "y = ";
    if (m === 0) return s + fmtN(b);
    s += m === 1 ? "x" : m === -1 ? MINUS + "x" : fmtN(m) + "x";
    if (b > 0) s += " + " + b; else if (b < 0) s += " " + MINUS + " " + Math.abs(b);
    return s;
  }
  function quadEq(a, k) {
    let s = "y = ";
    if (a === 0) return s + fmtN(k);
    s += a === 1 ? "x²" : a === -1 ? MINUS + "x²" : fmtN(a) + "x²";
    if (k > 0) s += " + " + k; else if (k < 0) s += " " + MINUS + " " + Math.abs(k);
    return s;
  }

  // ---------- 3D ----------
  const YAW = -2.35, PITCH = 0.42;
  function cam3(w, h, yaw, pitch, zc, scale) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return (x, y, z) => {
      const X = x * cy - y * sy, D = x * sy + y * cy;
      return [w / 2 + X * scale, h / 2 - ((z - zc) * cp + D * sp) * scale];
    };
  }
  function seg3(ctx, P, a, b, color, width, dash) {
    const p = P(...a), q = P(...b);
    line(ctx, p[0], p[1], q[0], q[1], color, width, dash);
  }
  function floor3(ctx, P, c, n) {
    for (let k = -n; k <= n; k++) {
      seg3(ctx, P, [k, -n, 0], [k, n, 0], c.line, 1);
      seg3(ctx, P, [-n, k, 0], [n, k, 0], c.line, 1);
    }
  }
  function axes3(ctx, P, c, zmin, zmax) {
    const L = 4.2;
    seg3(ctx, P, [-L, 0, 0], [L, 0, 0], c.accent, 2.5);
    seg3(ctx, P, [0, -L, 0], [0, L, 0], c.green, 2.5);
    seg3(ctx, P, [0, 0, zmin], [0, 0, zmax], c.curve, 2.5);
    const ex = P(L + 0.4, 0, 0), ey = P(0, L + 0.4, 0), ez = P(0, 0, zmax + 0.35);
    label(ctx, "x", ex[0], ex[1], c.accent, "center", "middle", 15);
    label(ctx, "y", ey[0], ey[1], c.green, "center", "middle", 15);
    label(ctx, "z", ez[0], ez[1], c.curve, "center", "middle", 15);
  }
  function mesh3(ctx, P, f, color, width, n, stepSize) {
    const s = stepSize || 0.5;
    ctx.strokeStyle = color; ctx.lineWidth = width || 1.5; ctx.setLineDash([]); ctx.lineJoin = "round";
    for (let a = -n; a <= n + 1e-9; a += s) {
      ctx.beginPath();
      for (let b = -n, i = 0; b <= n + 1e-9; b += 0.25, i++) { const q = P(a, b, f(a, b)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.stroke();
      ctx.beginPath();
      for (let b = -n, i = 0; b <= n + 1e-9; b += 0.25, i++) { const q = P(b, a, f(b, a)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.stroke();
    }
  }
  // Drag (or swipe sideways) to spin a 3D picture. Shows a "Drag me to spin" label until the
  // first spin, and adds a "Spin it" button to `controls` that turns the picture all the way round.
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function spinnable(canvas, state, draw, controls) {
    const wrap = document.createElement("div");
    wrap.className = "spin-wrap";
    canvas.replaceWith(wrap);
    const hint = document.createElement("div");
    hint.className = "spin-hint";
    hint.setAttribute("aria-hidden", "true");
    hint.textContent = "\u2194 Drag me to spin";
    wrap.append(canvas, hint);
    const spun = () => hint.classList.add("gone");
    let drag = null, anim = 0;
    canvas.style.touchAction = "pan-y";
    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", e => { anim++; drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; });
    canvas.addEventListener("pointermove", e => {
      if (!drag) return;
      state.yaw += (e.clientX - drag[0]) * 0.01;
      state.pitch = Math.max(-0.1, Math.min(1.35, state.pitch + (e.clientY - drag[1]) * 0.01));
      drag = [e.clientX, e.clientY];
      spun();
      draw();
    });
    const end = () => { drag = null; canvas.style.cursor = "grab"; };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    if (controls) {
      const b = button(controls, "Spin it", () => {
        spun();
        if (reduceMotion) { state.yaw += Math.PI / 2; draw(); return; }
        const me = ++anim, start = state.yaw, t0 = performance.now();
        (function step(now) {
          if (me !== anim) return;
          const t = Math.min(1, (now - t0) / 3000), e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
          state.yaw = start + e * Math.PI * 2;
          draw();
          if (t < 1) requestAnimationFrame(step);
        })(t0);
      });
      b.classList.add("spin-btn");
      controls.prepend(b);
    }
  }
  const SURF = {
    bowl: { title: "Bowl", eq: "z = (x² + y²) ÷ 4", f: (x, y) => (x * x + y * y) / 4,
      calc: (x, y) => `(${par(x)}² + ${par(y)}²) ÷ 4 = (${x * x} + ${y * y}) ÷ 4 = ${x * x + y * y} ÷ 4 = <b>${fmtN((x * x + y * y) / 4)}</b>` },
    ramp: { title: "Ramp", eq: "z = (x + y) ÷ 2", f: (x, y) => (x + y) / 2,
      calc: (x, y) => `(${par(x)} + ${par(y)}) ÷ 2 = ${fmtN(x + y)} ÷ 2 = <b>${fmtN((x + y) / 2)}</b>` },
    saddle: { title: "Saddle", eq: "z = (x² " + MINUS + " y²) ÷ 4", f: (x, y) => (x * x - y * y) / 4,
      calc: (x, y) => `(${par(x)}² ${MINUS} ${par(y)}²) ÷ 4 = (${x * x} ${MINUS} ${y * y}) ÷ 4 = ${fmtN(x * x - y * y)} ÷ 4 = <b>${fmtN((x * x - y * y) / 4)}</b>` },
    dome: { title: "Dome", eq: "z = 4 " + MINUS + " (x² + y²) ÷ 4", f: (x, y) => 4 - (x * x + y * y) / 4,
      calc: (x, y) => `4 ${MINUS} (${x * x} + ${y * y}) ÷ 4 = <b>${fmtN(4 - (x * x + y * y) / 4)}</b>` }
  };

  // ---------- step-by-step rules ----------
  const XS = [-3, -2, -1, 0, 1, 2, 3], XS5 = [-2, -1, 0, 1, 2];
  const times = (x, n) => Array(n).fill(par(x)).join(" × ");
  const RULES = {
    "x+1": { name: "y = x + 1", f: x => x + 1, xs: XS, box: [-5, 5, -3, 5], work: x => `${fmtN(x)} + 1 = ${fmtN(x + 1)}`, done: "All the points sit on one straight line!" },
    "x2": { name: "y = x²", f: x => x * x, xs: XS, box: [-5, 5, -1, 10], work: x => `${par(x)} × ${par(x)} = ${fmtN(x * x)}`, done: "The points make a U-shape!" },
    // The power family, with fewer points so the big numbers still fit.
    "p1": { name: "y = x", label: "y = x", f: x => x, xs: XS5, box: [-3, 3, -3, 3], work: x => fmtN(x), done: "A straight line through the middle." },
    "p2": { name: "y = x²", label: "y = x²", f: x => x * x, xs: XS5, box: [-3, 3, -1, 5], work: x => `${times(x, 2)} = ${fmtN(x ** 2)}`, done: "A U-shape. A negative x still gives a positive y." },
    "p3": { name: "y = x³", label: "y = x³", f: x => x ** 3, xs: XS5, box: [-3, 3, -9, 9], work: x => `${times(x, 3)} = ${fmtN(x ** 3)}`, done: "An S-shape. A negative x gives a negative y." },
    "p4": { name: "y = x⁴", label: "y = x⁴", f: x => x ** 4, xs: XS5, box: [-3, 3, -1, 17], work: x => `${times(x, 4)} = ${fmtN(x ** 4)}`, done: "A U-shape again, with a flatter bottom and steeper sides than x²." }
  };

  // Work out a rule one point at a time, then connect the dots.
  // With several rules, a row of choice buttons sits on top; `compare` greys in the other rules once connected.
  function stepsDemo(el, keys, compare) {
    let rule = RULES[keys[0]];
    const { canvas, controls, out } = build(el, compare ? "1 / 1" : "4 / 3", "A grid where points are added one at a time");
    if (keys.length > 1) choices(el, canvas, keys.map(k => [k, RULES[k].label || RULES[k].name]), keys[0], k => { rule = RULES[k]; reset(); });
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    el.insertBefore(wrap, controls);
    let rows, k = 0, joined = false;
    const add = button(controls, "Add next point", () => { if (k < rule.xs.length) { k++; update(); } });
    const join = button(controls, "Connect the dots", () => { joined = true; update(); });
    button(controls, "Start over", () => { k = 0; joined = false; update(); }, true);
    function reset() {
      k = 0; joined = false;
      wrap.innerHTML = `<table class="xy"><tr><th scope="row">x</th>${rule.xs.map(x => `<td>${fmtN(x)}</td>`).join("")}</tr>` +
        `<tr><th scope="row">y</th>${rule.xs.map(() => `<td class="q">?</td>`).join("")}</tr></table>`;
      rows = wrap.querySelectorAll("tr");
      canvas.setAttribute("aria-label", "A grid where points for " + rule.name + " are added one at a time");
      update();
    }
    function draw() {
      const { ctx, w, h } = surface(canvas), c = colors(), xs = rule.xs;
      const v = view2d(w, h, rule.box);
      grid2d(ctx, v, c);
      if (joined && compare) keys.forEach(key => { if (RULES[key] !== rule) plotFn(ctx, v, RULES[key].f, c.muted, 1.5); });
      if (joined) plotFn(ctx, v, rule.f, c.curve, 3.5);
      for (let i = 0; i < k; i++) {
        const x = xs[i], y = rule.f(x), latest = i === k - 1 && !joined;
        if (latest) line(ctx, v.sx(x), v.sy(0), v.sx(x), v.sy(y), c.accent, 2, [5, 5]);
        dot(ctx, v.sx(x), v.sy(y), latest ? 8 : 6, c.accent);
        if (latest) label(ctx, pt(x, y), v.sx(x) + 10, v.sy(y) - 6, c.ink, "left", "bottom", 13);
      }
    }
    function update() {
      const xs = rule.xs;
      rows.forEach(r => r.querySelectorAll("td").forEach((td, i) => td.classList.toggle("now", i === k - 1 && !joined)));
      rows[1].querySelectorAll("td").forEach((td, i) => {
        td.textContent = i < k ? fmtN(rule.f(xs[i])) : "?";
        td.classList.toggle("q", i >= k);
      });
      add.disabled = k >= xs.length;
      join.disabled = k < xs.length || joined;
      if (k === 0) out.innerHTML = `Rule: <b>${rule.name}</b>. Press "Add next point" to start.`;
      else if (joined) out.innerHTML = `That is the graph of <b>${rule.name}</b>. ${compare ? rule.done + " The grey curves are its cousins." : "Every point on it follows the rule."}`;
      else {
        const x = xs[k - 1];
        out.innerHTML = `x = ${fmtN(x)}, so y = ${rule.work(x)}. Point <b>${pt(x, rule.f(x))}</b>.` + (k === xs.length ? ` ${compare ? "" : rule.done + " "}Now connect them.` : "");
      }
      draw();
    }
    redraws.push(draw); reset();
  }

  const demos = {
    // Tap the grid to drop points and read their addresses.
    "plot-points"(el) {
      const { canvas, controls, out } = build(el, "4 / 3", "A grid where you can tap to place points");
      const box = [-6, 6, -5, 5];
      let pts = [], V = null;
      canvas.style.cursor = "crosshair";
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors();
        V = view2d(w, h, box);
        grid2d(ctx, V, c);
        const last = pts[pts.length - 1];
        if (last) {
          const [x, y] = last;
          line(ctx, V.sx(0), V.sy(0), V.sx(x), V.sy(0), c.accent, 4);
          line(ctx, V.sx(x), V.sy(0), V.sx(x), V.sy(y), c.green, 4);
        }
        pts.forEach(([x, y], i) => {
          dot(ctx, V.sx(x), V.sy(y), i === pts.length - 1 ? 8 : 6, i === pts.length - 1 ? c.ink : c.curve);
          label(ctx, pt(x, y), V.sx(x) + 9, V.sy(y) - 8, c.ink, "left", "bottom", 13);
        });
      }
      function say() {
        const last = pts[pts.length - 1];
        if (!last) { out.innerHTML = "Tap anywhere on the grid to drop a point."; return; }
        const [x, y] = last;
        out.innerHTML = `Point <b>${pt(x, y)}</b>: go ${Math.abs(x)} ${x < 0 ? "left" : "right"} (orange), then ${Math.abs(y)} ${y < 0 ? "down" : "up"} (green).`;
      }
      canvas.addEventListener("pointerdown", e => {
        if (!V) return;
        const [x, y] = snap(canvas, e, V);
        if (x < box[0] || x > box[1] || y < box[2] || y > box[3]) return;
        pts = pts.filter(p => p[0] !== x || p[1] !== y).concat([[x, y]]).slice(-5);
        draw(); say();
      });
      button(controls, "Clear", () => { pts = []; draw(); say(); }, true);
      redraws.push(draw); draw(); say();
    },

    // Work out a rule one point at a time, then connect the dots.
    steps(el) { stepsDemo(el, [RULES[el.dataset.rule] ? el.dataset.rule : "x+1"], false); },

    // y = m x + b with sliders.
    "line-sliders"(el) {
      const { canvas, controls, out } = build(el, "4 / 3", "A straight line you can tilt and move");
      const ms = slider(controls, "Steepness", -3, 3, 0.5, 1, upd);
      const bs = slider(controls, "Crossing", -4, 4, 1, 1, upd);
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), m = +ms.value, b = +bs.value;
        const v = view2d(w, h, [-6, 6, -6, 6]);
        grid2d(ctx, v, c);
        plotFn(ctx, v, x => m * x + b, c.curve, 3.5);
        line(ctx, v.sx(0), v.sy(b), v.sx(1), v.sy(b), c.accent, 4);
        if (m !== 0) line(ctx, v.sx(1), v.sy(b), v.sx(1), v.sy(b + m), c.green, 4);
        label(ctx, "1", v.sx(0.5), v.sy(b) + (m > 0 ? 6 : -6), c.accent, "center", m > 0 ? "top" : "bottom", 13);
        if (m !== 0) label(ctx, fmtN(m), v.sx(1) + 8, v.sy(b + m / 2), c.green, "left", "middle", 13);
        dot(ctx, v.sx(0), v.sy(b), 7, c.ink);
      }
      function upd() {
        const m = +ms.value, b = +bs.value;
        out.innerHTML = `<b>${lineEq(m, b)}</b> · ` +
          (m === 0 ? "Flat: it never goes up or down." : `1 step right, ${Math.abs(m)} ${m > 0 ? "up" : "down"}.`) +
          ` Crosses the y line at ${fmtN(b)}.`;
        draw();
      }
      redraws.push(draw); upd();
    },

    // y = a x² + c with sliders.
    "parabola-sliders"(el) {
      const { canvas, controls, out } = build(el, "4 / 3", "A U-shaped curve you can bend and move");
      const as = slider(controls, "Bend (a)", -2, 2, 0.5, 1, upd);
      const cs = slider(controls, "Move (c)", -4, 4, 1, 0, upd);
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), a = +as.value, k = +cs.value;
        const v = view2d(w, h, [-5, 5, -6, 8]);
        grid2d(ctx, v, c);
        plotFn(ctx, v, x => a * x * x + k, c.curve, 3.5);
        dot(ctx, v.sx(0), v.sy(k), 7, c.accent);
      }
      function upd() {
        const a = +as.value, k = +cs.value;
        let words;
        if (a === 0) words = "a is 0, so the x² part disappears. Just a flat line!";
        else words = `Opens ${a > 0 ? "up" : "down"}, ${Math.abs(a) > 1 ? "narrow" : Math.abs(a) < 1 ? "wide" : "regular width"}. The tip is at ${pt(0, k)}.`;
        out.innerHTML = `<b>${quadEq(a, k)}</b> · ${words}`;
        draw();
      }
      redraws.push(draw); upd();
    },

    // x, x², x³, x⁴: pick one at the top, then build it step by step.
    powers(el) { stepsDemo(el, ["p1", "p2", "p3", "p4"], true); },

    // Tap grid points to test x² + y² = 25.
    "circle-hunt"(el) {
      const { canvas, controls, out } = build(el, "4 / 3", "A grid where you test points for the circle x squared plus y squared equals 25");
      const box = [-6.5, 6.5, -6.5, 6.5];
      const ANSWERS = [];
      for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) if (x * x + y * y === 25) ANSWERS.push([x, y]);
      let tried = new Map(), last = null, show = false, V = null;
      canvas.style.cursor = "crosshair";
      const found = () => [...tried.values()].filter(t => t.ok).length;
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors();
        V = view2d(w, h, box);
        grid2d(ctx, V, c);
        if (show) circle2d(ctx, V, 5, c.curve, 3);
        tried.forEach(t => {
          if (t.ok) dot(ctx, V.sx(t.x), V.sy(t.y), 7, c.green);
          else cross(ctx, V.sx(t.x), V.sy(t.y), 5, c.accent);
        });
        if (last) {
          ctx.strokeStyle = c.ink; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(V.sx(last[0]), V.sy(last[1]), 12, 0, Math.PI * 2); ctx.stroke();
        }
      }
      function say(msg) {
        out.innerHTML = msg || `Tap a point where the grid lines cross. Found <b>${found()} of 12</b>.`;
      }
      canvas.addEventListener("pointerdown", e => {
        if (!V) return;
        const [x, y] = snap(canvas, e, V);
        if (Math.abs(x) > 6 || Math.abs(y) > 6) return;
        const s = x * x + y * y, ok = s === 25;
        tried.set(x + "," + y, { x, y, ok });
        last = [x, y];
        draw();
        const n = found();
        if (ok) say(`${pt(x, y)}: ${par(x)}² + ${par(y)}² = ${x * x} + ${y * y} = <b>25</b>. Yes, it's on the circle! Found <b>${n} of 12</b>.` + (n === 12 ? " You found them all!" : ""));
        else say(`${pt(x, y)}: ${par(x)}² + ${par(y)}² = ${x * x} + ${y * y} = <b>${s}</b>. ${s > 25 ? "Too big" : "Too small"}, so not on the circle. Found ${n} of 12.`);
      });
      const toggle = button(controls, "Show the circle", () => { show = !show; toggle.textContent = show ? "Hide the circle" : "Show the circle"; draw(); });
      button(controls, "Hint", () => {
        const left = ANSWERS.filter(([x, y]) => !(tried.get(x + "," + y) || {}).ok);
        say(left.length ? `Hint: try <b>${pt(...pick(left))}</b>.` : "You already found all 12!");
      }, true);
      button(controls, "Start over", () => { tried = new Map(); last = null; show = false; toggle.textContent = "Show the circle"; draw(); say(); }, true);
      redraws.push(draw); draw(); say();
    },

    // A point moving around a circle, with its right triangle.
    "circle-radius"(el) {
      const { canvas, controls, out } = build(el, "4 / 3", "A circle with a point on it and the triangle made by x, y and the radius");
      const rs = slider(controls, "Radius", 1, 6, 0.5, 5, upd);
      const as = slider(controls, "Move the point", 0, 360, 1, 53, upd);
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), r = +rs.value, t = +as.value * Math.PI / 180;
        const x = r * Math.cos(t), y = r * Math.sin(t);
        const v = view2d(w, h, [-6.5, 6.5, -6.5, 6.5]);
        grid2d(ctx, v, c);
        circle2d(ctx, v, r, c.curve, 3);
        line(ctx, v.sx(0), v.sy(0), v.sx(x), v.sy(0), c.accent, 4);
        line(ctx, v.sx(x), v.sy(0), v.sx(x), v.sy(y), c.green, 4);
        line(ctx, v.sx(0), v.sy(0), v.sx(x), v.sy(y), c.ink, 3);
        label(ctx, "x", v.sx(x / 2), v.sy(0) + (y >= 0 ? 6 : -6), c.accent, "center", y >= 0 ? "top" : "bottom", 14);
        label(ctx, "y", v.sx(x) + (x >= 0 ? 8 : -8), v.sy(y / 2), c.green, x >= 0 ? "left" : "right", "middle", 14);
        label(ctx, "r", v.sx(x / 2) - (x >= 0 ? 8 : -8), v.sy(y / 2) - 6, c.ink, x >= 0 ? "right" : "left", "bottom", 14);
        dot(ctx, v.sx(x), v.sy(y), 8, c.accent);
      }
      function upd() {
        const r = +rs.value, t = +as.value * Math.PI / 180;
        const x = r * Math.cos(t), y = r * Math.sin(t);
        const x2 = (x * x).toFixed(1), y2 = (y * y).toFixed(1);
        out.innerHTML = `x = ${fmtN(+x.toFixed(1))}, y = ${fmtN(+y.toFixed(1))} · x² + y² = ${x2} + ${y2} = <b>${fmtN(r * r)}</b> = ${fmtN(r)}²`;
        draw();
      }
      redraws.push(draw); upd();
    },

    // A point in 3D with sliders.
    point3d(el) {
      const { canvas, controls, out } = build(el, "4 / 3", "A 3D picture with x, y and z directions and one point");
      const state = { yaw: YAW, pitch: PITCH };
      const xs = slider(controls, "x", -3, 3, 1, 2, upd);
      const ys = slider(controls, "y", -3, 3, 1, 1, upd);
      const zs = slider(controls, "z (up)", -3, 3, 1, 3, upd);
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), x = +xs.value, y = +ys.value, z = +zs.value;
        const P = cam3(w, h, state.yaw, state.pitch, 0, Math.min(w / 10.5, h / 9));
        floor3(ctx, P, c, 3);
        axes3(ctx, P, c, -3.5, 3.8);
        seg3(ctx, P, [0, 0, 0], [x, 0, 0], c.accent, 5);
        seg3(ctx, P, [x, 0, 0], [x, y, 0], c.green, 5);
        seg3(ctx, P, [x, y, 0], [x, y, z], c.curve, 5);
        const s = P(x, y, 0), q = P(x, y, z);
        dot(ctx, s[0], s[1], 4, c.muted);
        dot(ctx, q[0], q[1], 9, c.ink);
        label(ctx, pt3(x, y, z), q[0] + 12, q[1] - 6, c.ink, "left", "bottom", 14);
      }
      function upd() {
        const x = +xs.value, y = +ys.value, z = +zs.value;
        out.innerHTML = `Point <b>${pt3(x, y, z)}</b>: ${fmtN(x)} along x, ${fmtN(y)} along y, ${fmtN(z)} ${z < 0 ? "(below the floor)" : "up"}. Drag the picture to spin it.`;
        draw();
      }
      spinnable(canvas, state, draw, controls);
      redraws.push(draw); upd();
    },

    // Build a surface one point at a time, showing the arithmetic for each point.
    "surface-steps"(el) {
      const { canvas, controls, out } = build(el, "4 / 3", "A 3D surface built one point at a time");
      const state = { yaw: YAW, pitch: PITCH };
      let key = "bowl", count = 0, joined = false;
      const ruleBox = document.createElement("p");
      ruleBox.className = "rule";
      el.insertBefore(ruleBox, canvas);
      choices(el, ruleBox, [["bowl", "Bowl"], ["ramp", "Ramp"], ["saddle", "Saddle"]], key, k => { key = k; count = 0; joined = false; upd(); });
      const XY = i => [3 - Math.floor(i / 7), -3 + (i % 7)];
      const addP = button(controls, "Add a point", () => { if (count < 49) { count++; upd(); } });
      const addR = button(controls, "Finish the row", () => { count = Math.min(49, Math.ceil((count + 1) / 7) * 7); upd(); }, true);
      const all = button(controls, "Fill all", () => { count = 49; upd(); }, true);
      const join = button(controls, "Connect", () => { joined = true; upd(); });
      button(controls, "Start over", () => { count = 0; joined = false; upd(); }, true);
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), f = SURF[key].f;
        const P = cam3(w, h, state.yaw, state.pitch, 0.9, Math.min(w / 11, h / 9.5));
        floor3(ctx, P, c, 3);
        axes3(ctx, P, c, -2.5, 5);
        if (joined) mesh3(ctx, P, f, c.curve, 1.5, 3);
        for (let i = 0; i < count; i++) {
          const [x, y] = XY(i), z = f(x, y), latest = i === count - 1 && !joined;
          if (latest) seg3(ctx, P, [x, y, 0], [x, y, z], c.accent, 2.5);
          else if (!joined) seg3(ctx, P, [x, y, 0], [x, y, z], c.muted, 1, [3, 3]);
          const q = P(x, y, z);
          dot(ctx, q[0], q[1], latest ? 7 : 4, latest ? c.ink : c.accent);
          if (latest) {
            const s = P(x, y, 0);
            dot(ctx, s[0], s[1], 4, c.accent);
            label(ctx, pt3(x, y, z), q[0] + 10, q[1] - 6, c.ink, "left", "bottom", 13);
          }
        }
      }
      function upd() {
        const S = SURF[key];
        ruleBox.textContent = "Rule: " + S.eq;
        addP.disabled = addR.disabled = all.disabled = count >= 49;
        join.disabled = count < 49 || joined;
        if (count === 0) out.innerHTML = `Press "Add a point". We start at the corner ${pt(3, -3)} and work across.`;
        else if (joined) out.innerHTML = `That is the ${S.title.toLowerCase()}. Every point on it follows <b>${S.eq}</b>. Drag to spin it.`;
        else {
          const [x, y] = XY(count - 1), z = S.f(x, y);
          out.innerHTML = `At ${pt(x, y)} on the floor: z = ${S.calc(x, y)}. So the point is <b>${pt3(x, y, z)}</b>. ` +
            (count === 49 ? "All 49 points are placed. Press Connect!" : `(${count} of 49)`);
        }
        draw();
      }
      spinnable(canvas, state, draw, controls);
      redraws.push(draw); upd();
    },

    // Slice the bowl flat at heights z = 0, 1, 2, ... and look from the side and from above.
    "level-slices"(el) {
      const f = SURF.bowl.f;
      const duo = document.createElement("div");
      duo.className = "duo";
      const mk = (cap, aria) => {
        const fig = document.createElement("figure");
        const cv = document.createElement("canvas");
        cv.className = "graph"; cv.style.aspectRatio = "1 / 1";
        cv.setAttribute("role", "img"); cv.setAttribute("aria-label", aria);
        const fc = document.createElement("figcaption"); fc.textContent = cap;
        fig.append(cv, fc); duo.append(fig);
        return cv;
      };
      const c3 = mk("From the side (drag to spin)", "The bowl with flat slices at different heights");
      const c2 = mk("Looking down from above", "The slices seen from above, as circles on a grid");
      const controls = document.createElement("div"); controls.className = "controls";
      const out = document.createElement("p"); out.className = "readout"; out.setAttribute("aria-live", "polite");
      const ruleBox = document.createElement("p"); ruleBox.className = "rule"; ruleBox.textContent = "Rule: " + SURF.bowl.eq;
      el.append(ruleBox, duo, controls, out);
      const MAIN = [0, 1, 2, 3, 4], EXTRA = [];
      for (let z = 0.25; z < 4; z += 0.25) if (!MAIN.includes(z)) EXTRA.push(z);
      const state = { yaw: YAW, pitch: PITCH };
      let n = 1, extra = false, bowl = false;
      const next = button(controls, "Next slice", () => { if (n < MAIN.length) { n++; upd(); } });
      const more = button(controls, "Fill in between", () => { extra = true; upd(); }, true);
      const show = button(controls, "Show the bowl", () => { bowl = !bowl; upd(); }, true);
      button(controls, "Start over", () => { n = 1; extra = false; bowl = false; upd(); }, true);
      const R = z => 2 * Math.sqrt(z);
      const cur = () => MAIN[n - 1];
      function ring3(ctx, P, z, color, width) {
        const r = R(z);
        if (r === 0) { const q = P(0, 0, 0); dot(ctx, q[0], q[1], width + 3, color); return; }
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash([]); ctx.beginPath();
        for (let i = 0; i <= 72; i++) { const t = i / 72 * Math.PI * 2, q = P(r * Math.cos(t), r * Math.sin(t), z); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        ctx.stroke();
      }
      function draw3() {
        const { ctx, w, h } = surface(c3), c = colors();
        const P = cam3(w, h, state.yaw, state.pitch, 1.6, Math.min(w, h) / 10.5);
        floor3(ctx, P, c, 3);
        axes3(ctx, P, c, -0.5, 5);
        if (bowl) mesh3(ctx, P, f, c.line, 1, 4, 1);
        const z0 = cur();
        const sq = [[-4.2, -4.2], [4.2, -4.2], [4.2, 4.2], [-4.2, 4.2]].map(([x, y]) => P(x, y, z0));
        ctx.fillStyle = c.fill; ctx.beginPath(); sq.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fill();
        if (extra) EXTRA.forEach(z => ring3(ctx, P, z, c.muted, 1));
        for (let i = 0; i < n; i++) ring3(ctx, P, MAIN[i], i === n - 1 ? c.accent : c.curve, i === n - 1 ? 4 : 2.5);
        const t = P(0, 0, z0);
        label(ctx, "z = " + fmtN(z0), Math.min(t[0] + R(z0) * Math.min(w, h) / 10.5 + 8, w - 40), t[1], c.accent, "left", "middle", 13);
      }
      function draw2() {
        const { ctx, w, h } = surface(c2), c = colors();
        const v = view2d(w, h, [-4.6, 4.6, -4.6, 4.6], 10);
        grid2d(ctx, v, c);
        if (extra) EXTRA.forEach(z => circle2d(ctx, v, R(z), c.muted, 1));
        for (let i = 0; i < n; i++) {
          const z = MAIN[i], now = i === n - 1, col = now ? c.accent : c.curve;
          if (z === 0) dot(ctx, v.sx(0), v.sy(0), now ? 7 : 5, col);
          else circle2d(ctx, v, R(z), col, now ? 4 : 2.5);
          const a = R(z) * 0.707;
          label(ctx, "z = " + z, v.sx(a) + 5, v.sy(a) - 3, col, "left", "bottom", 12);
        }
      }
      function draw() { draw3(); draw2(); }
      function upd() {
        const z = cur();
        next.disabled = n >= MAIN.length;
        more.disabled = n < MAIN.length || extra;
        show.textContent = bowl ? "Hide the bowl" : "Show the bowl";
        let msg;
        if (z === 0) msg = `<b>Slice at z = 0:</b> (x² + y²) ÷ 4 = 0, so x² + y² = 0. Only (0, 0) works, so this slice is just one point: the very bottom of the bowl.`;
        else {
          const r = R(z), rs = Number.isInteger(r) ? String(r) : "about " + r.toFixed(1);
          msg = `<b>Slice at z = ${z}:</b> (x² + y²) ÷ 4 = ${z}, so x² + y² = ${4 * z}. That's a circle with radius ${rs}!`;
        }
        if (extra) msg += " With lots of slices stacked up, you can see the bowl's shape.";
        else if (n === MAIN.length) msg += " Press Fill in between to add more slices.";
        out.innerHTML = msg;
        draw();
      }
      spinnable(c3, state, draw3, controls);
      redraws.push(draw); upd();
    },

    // Slice the bowl with a wall at y = y0.
    slice3d(el) {
      const { canvas, controls, out } = build(el, "4 / 3", "A bowl-shaped surface cut by a wall, showing a U-shaped edge");
      const state = { yaw: YAW, pitch: PITCH };
      const f = SURF.bowl.f;
      const ys = slider(controls, "Cut at y", -3, 3, 0.5, 0, upd);
      function draw() {
        const { ctx, w, h } = surface(canvas), c = colors(), y0 = +ys.value;
        const P = cam3(w, h, state.yaw, state.pitch, 0.9, Math.min(w / 11, h / 9.5));
        floor3(ctx, P, c, 3);
        axes3(ctx, P, c, -0.5, 5);
        mesh3(ctx, P, f, c.muted, 1, 3);
        const corners = [[-3.5, y0, 0], [3.5, y0, 0], [3.5, y0, 5], [-3.5, y0, 5]].map(p => P(...p));
        ctx.fillStyle = c.fill;
        ctx.beginPath(); corners.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = c.accent; ctx.lineWidth = 4.5; ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) { const x = -3 + 6 * i / 60, q = P(x, y0, f(x, y0)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        ctx.stroke();
      }
      function upd() {
        const y0 = +ys.value, k = y0 * y0;
        out.innerHTML = `At y = ${fmtN(y0)}, the edge is <b>z = (x² + ${fmtN(k)}) ÷ 4</b>. A U-shape, just like y = x²!`;
        draw();
      }
      spinnable(canvas, state, draw, controls);
      redraws.push(draw); upd();
    }
  };

  // ---------- quizzes ----------
  // A question is { text, options?, answer?, click?, box?, draw?, explain(picked) }.
  function choicesFrom(correct, others) {
    const list = [correct];
    others.forEach(o => { if (list.length < 3 && !list.includes(o)) list.push(o); });
    shuffle(list);
    return { options: list, answer: list.indexOf(correct) };
  }

  // Each quiz has five kinds of question. A run of five asks each kind once, in a random
  // order, and skips any question asked in the last few runs.
  const CIRCLES = [
    { r: 1, on: [[1, 0], [0, 1], [-1, 0], [0, -1]], off: [[1, 1], [-1, 1], [2, 0]] },
    { r: 5, on: [[5, 0], [0, -5], [3, 4], [-3, 4], [4, -3], [-4, -3]], off: [[3, 3], [4, 4], [2, 4], [5, 1], [-1, 5], [4, 2], [0, 4]] },
    { r: 10, on: [[6, 8], [-8, 6], [10, 0], [0, -10], [8, -6]], off: [[5, 5], [7, 7], [9, 2], [6, 6], [-4, 8]] },
    { r: 13, on: [[5, 12], [-12, 5], [12, -5], [0, 13]], off: [[6, 11], [10, 9], [8, 8], [13, 1]] }
  ];
  const circleEq = r => `x² + y² = ${r * r}`;

  const QUIZZES = {
    lines: {
      click() {
        let a = rand(-5, 5), b = rand(-4, 4);
        if (a === 0 && b === 0) a = 3;
        return {
          text: `Tap the point <b>${pt(a, b)}</b> on the grid.`,
          box: [-6, 6, -5, 5], click: (x, y) => x === a && y === b, target: [a, b],
          explain: p => `${pt(a, b)} means ${Math.abs(a)} ${a < 0 ? "left" : "right"}, then ${Math.abs(b)} ${b < 0 ? "down" : "up"}.` + (p && (p[0] !== a || p[1] !== b) ? ` You tapped ${pt(p[0], p[1])}.` : "")
        };
      },
      match() {
        const m = pick([-2, -1, 1, 2, 3]), b = rand(-3, 3);
        const right = lineEq(m, b);
        const { options, answer } = choicesFrom(right, shuffle([lineEq(-m, b), lineEq(m, b === 0 ? 2 : -b), lineEq(m === 1 ? 2 : 1, b), lineEq(-m, b === 0 ? -2 : -b)]));
        return {
          key: "match " + right, text: "Which rule draws this blue line?", options, answer, box: [-6, 6, -6, 6],
          plot: x => m * x + b,
          explain: () => `It crosses the y line at ${fmtN(b)}, and goes ${m > 0 ? "up" : "down"} ${Math.abs(m)} for each step right. So it's <b>${right}</b>.`
        };
      },
      value() {
        const m = rand(1, 3), b = rand(-3, 4), x = rand(-2, 4), ans = m * x + b;
        const { options, answer } = choicesFrom(fmtN(ans), shuffle([fmtN(ans + m), fmtN(ans - 1), fmtN(x + b), fmtN(ans + 2)]));
        return {
          text: `For <b>${lineEq(m, b)}</b>, what is y when x = ${fmtN(x)}?`, options, answer,
          explain: () => `${m === 1 ? "" : m + " × "}${par(x)} ${b < 0 ? MINUS : "+"} ${Math.abs(b)} = <b>${fmtN(ans)}</b>.`
        };
      },
      steep() {
        const m = pick([-3, -2, -1, 2, 3, 4]), b = pick([-5, -4, -3, -2, 1, 2, 3, 5]);
        const { options, answer } = choicesFrom(fmtN(m), shuffle([fmtN(b), fmtN(-m), fmtN(m + 1)]));
        return {
          text: `How steep is the line <b>${lineEq(m, b)}</b>?`, options, answer,
          explain: () => `The steepness is the number in front of x: <b>${fmtN(m)}</b>. ${m > 0 ? "Plus means it goes up" : "Minus means it goes down"} as you move right.`
        };
      },
      cross() {
        const m = pick([-2, -1, 2, 3]), b = pick([-4, -3, -2, -1, 1, 2, 4, 5]);
        const { options, answer } = choicesFrom(pt(0, b), shuffle([pt(b, 0), pt(0, m), pt(0, -b)]));
        return {
          text: `Where does <b>${lineEq(m, b)}</b> cross the y line?`, options, answer, box: [-6, 6, -6, 6], plot: x => m * x + b, plotAfter: true,
          explain: () => `On the y line, x = 0. So y = ${fmtN(m)} × 0 ${b < 0 ? MINUS : "+"} ${Math.abs(b)} = ${fmtN(b)}. The point is <b>${pt(0, b)}</b>.`
        };
      }
    },

    curves: {
      match() {
        const pool = [
          { eq: "y = x²", f: x => x * x }, { eq: "y = " + MINUS + "x²", f: x => -x * x },
          { eq: "y = x² + 2", f: x => x * x + 2 }, { eq: "y = x² " + MINUS + " 3", f: x => x * x - 3 },
          { eq: "y = x³", f: x => x * x * x }, { eq: "y = 2x", f: x => 2 * x },
          { eq: "y = 2x²", f: x => 2 * x * x }, { eq: "y = " + MINUS + "x² + 4", f: x => 4 - x * x }
        ];
        const right = pick(pool);
        const { options, answer } = choicesFrom(right.eq, shuffle(pool.filter(p => p !== right)).map(p => p.eq));
        return {
          key: "match " + right.eq, text: "Which rule draws this blue curve?", options, answer, box: [-4, 4, -5, 6], plot: right.f,
          explain: () => `It goes through ${pt(0, right.f(0))} and ${pt(1, right.f(1))}. Only <b>${right.eq}</b> does that.`
        };
      },
      value() {
        const x = pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]), ans = x * x;
        const { options, answer } = choicesFrom(fmtN(ans), [fmtN(-ans), fmtN(2 * x), fmtN(ans + 1)]);
        return {
          text: `For <b>y = x²</b>, what is y when x = ${fmtN(x)}?`, options, answer,
          explain: () => `${par(x)} × ${par(x)} = <b>${ans}</b>.` + (x < 0 ? " A negative times a negative is positive." : "")
        };
      },
      on() {
        const a = rand(-4, 4), on = Math.random() < 0.5, b = on ? a * a : a * a + pick([-2, -1, 1, 2]);
        return {
          text: `Is the point <b>${pt(a, b)}</b> on the curve y = x²?`, options: ["Yes", "No"], answer: on ? 0 : 1,
          explain: () => `When x = ${fmtN(a)}, y = ${par(a)}² = ${a * a}. ${on ? "That matches, so yes!" : `That's not ${fmtN(b)}, so no.`}`
        };
      },
      opens() {
        const a = pick([-3, -2, -1, 1, 2, 3]), k = rand(-3, 3);
        return {
          text: `Does <b>${quadEq(a, k)}</b> make a U that opens up or down?`, options: ["Up", "Down"], answer: a > 0 ? 0 : 1,
          explain: () => `The number in front of x² is ${fmtN(a)}. ${a > 0 ? "Plus opens up" : "Minus flips it, so it opens down"}.`
        };
      },
      tip() {
        const a = pick([-1, 1, 2]), k = pick([-4, -3, -2, -1, 1, 2, 3, 5]);
        const { options, answer } = choicesFrom(pt(0, k), shuffle([pt(k, 0), pt(0, a), pt(0, -k)]));
        return {
          text: `Where is the tip of the U for <b>${quadEq(a, k)}</b>?`, options, answer, box: [-4, 4, -6, 7], plot: x => a * x * x + k, plotAfter: true,
          explain: () => `The tip is where x = 0. Then the x² part is 0, so y = ${fmtN(k)}. The tip is <b>${pt(0, k)}</b>.`
        };
      }
    },

    circles: {
      on() {
        const C = pick(CIRCLES), on = Math.random() < 0.5;
        const [x, y] = pick(on ? C.on : C.off), s = x * x + y * y;
        return {
          text: `Is <b>${pt(x, y)}</b> on the circle ${circleEq(C.r)}?`, options: ["Yes", "No"], answer: s === C.r * C.r ? 0 : 1,
          explain: () => `${par(x)}² + ${par(y)}² = ${x * x} + ${y * y} = ${s}. ${s === C.r * C.r ? `That's ${C.r * C.r}, so yes!` : `That's not ${C.r * C.r}, so no.`}`
        };
      },
      radius() {
        const r = rand(2, 12);
        const { options, answer } = choicesFrom(String(r), [String(r * r), String(2 * r), String(r + 1)]);
        return {
          text: `What is the radius of the circle <b>${circleEq(r)}</b>?`, options, answer,
          explain: () => `${r} × ${r} = ${r * r}, so the radius is <b>${r}</b>.`
        };
      },
      rule() {
        const r = rand(2, 9);
        const { options, answer } = choicesFrom(circleEq(r), shuffle([`x² + y² = ${r}`, `x² + y² = ${2 * r}`, circleEq(r + 1)]));
        return {
          text: `A circle around the middle has radius <b>${r}</b>. What is its rule?`, options, answer,
          explain: () => `Square the radius: ${r} × ${r} = ${r * r}. So the rule is <b>${circleEq(r)}</b>.`
        };
      },
      pickOn() {
        const C = pick(CIRCLES.slice(1)), right = pick(C.on);
        const { options, answer } = choicesFrom(pt(...right), shuffle(C.off.map(p => pt(...p))));
        return {
          key: "pick " + C.r + pt(...right), text: `Which point is on the circle <b>${circleEq(C.r)}</b>?`, options, answer,
          explain: () => `${par(right[0])}² + ${par(right[1])}² = ${right[0] ** 2} + ${right[1] ** 2} = ${C.r * C.r}. So <b>${pt(...right)}</b> is on it.`
        };
      },
      click() {
        const r = pick([2, 3, 4, 5, 5, 10, 10]);
        const parts = [null, [1, 1, "top right"], [-1, 1, "top left"], [-1, -1, "bottom left"], [1, -1, "bottom right"]];
        const part = r >= 5 ? pick(parts) : null;
        const onCircle = (x, y) => x * x + y * y === r * r;
        const inPart = (x, y) => !part || (Math.sign(x) === part[0] && Math.sign(y) === part[1]);
        const where = part ? ` in the <b>${part[2]}</b> part, where x is ${part[0] > 0 ? "positive" : "negative"} and y is ${part[1] > 0 ? "positive" : "negative"}` : "";
        const m = r + 1.5;
        return {
          text: `Tap a point on the circle <b>${circleEq(r)}</b>${where}.`, box: [-m, m, -m, m],
          click: (x, y) => onCircle(x, y) && inPart(x, y), showCircle: r, onCircle,
          explain: p => {
            let t = "";
            if (p) {
              const sum = p[0] * p[0] + p[1] * p[1];
              t = `${pt(p[0], p[1])}: ${par(p[0])}² + ${par(p[1])}² = ${sum}` + (sum === r * r ? (inPart(p[0], p[1]) ? ". " : `, which is on the circle, but not in the ${part[2]} part. `) : `, not ${r * r}. `);
            }
            return t + `The green dots are the right answers${part ? "" : ": every whole-number point on the circle"}.`;
          }
        };
      }
    },

    space: {
      higher() {
        const z1 = rand(-1, 4); let z2 = rand(-1, 4); if (z2 === z1) z2 = z1 + 2;
        const A = [rand(-3, 3), rand(-3, 3), z1], B = [rand(-3, 3), rand(-3, 3), z2];
        const right = z1 > z2 ? pt3(...A) : pt3(...B);
        const options = [pt3(...A), pt3(...B)];
        return {
          text: "Which point is higher up?", options, answer: options.indexOf(right), points3: [A, B],
          explain: () => `The third number is the height. ${fmtN(Math.max(z1, z2))} is more than ${fmtN(Math.min(z1, z2))}, so <b>${right}</b> is higher.`
        };
      },
      value() {
        const rules = [
          { name: "z = x + y", f: (x, y) => x + y, show: (x, y) => `${par(x)} + ${par(y)}` },
          { name: "z = x × y", f: (x, y) => x * y, show: (x, y) => `${par(x)} × ${par(y)}` },
          { name: "z = x² + y²", f: (x, y) => x * x + y * y, show: (x, y) => `${par(x)}² + ${par(y)}²` },
          { name: "z = 2x " + MINUS + " y", f: (x, y) => 2 * x - y, show: (x, y) => `2 × ${par(x)} ${MINUS} ${par(y)}` }
        ];
        const R = pick(rules), x = rand(-2, 3), y = rand(1, 3), ans = R.f(x, y);
        const { options, answer } = choicesFrom(fmtN(ans), shuffle([fmtN(ans + 1), fmtN(x + y + 2), fmtN(x * y + 1), fmtN(ans - 2)]));
        return {
          text: `For <b>${R.name}</b>, what is z at x = ${fmtN(x)}, y = ${fmtN(y)}?`, options, answer,
          explain: () => `z = ${R.show(x, y)} = <b>${fmtN(ans)}</b>.`
        };
      },
      shape() {
        const key = pick(Object.keys(SURF)), right = SURF[key].title;
        const { options, answer } = choicesFrom(right, shuffle(Object.values(SURF).map(s => s.title)));
        return {
          key: "shape " + key, text: "Which name fits this surface?", options, answer, surface: key,
          explain: () => `It's the <b>${right.toLowerCase()}</b>, ${SURF[key].eq}.`
        };
      },
      read() {
        let p = [rand(-3, 3), rand(-3, 3), rand(1, 3)];
        if (p[0] === p[1]) p[1] = p[0] === 3 ? -2 : p[0] + 1;
        const right = pt3(...p);
        const { options, answer } = choicesFrom(right, shuffle([pt3(p[1], p[0], p[2]), pt3(p[0], p[1], -p[2]), pt3(p[2], p[1], p[0])]));
        return {
          text: "What are this point's three numbers? (x is orange, y is green, z is up.)", options, answer, points3: [p], hideLabels: true,
          explain: () => `Go ${fmtN(p[0])} along orange x, ${fmtN(p[1])} along green y, then ${p[2]} up. That's <b>${right}</b>.`
        };
      },
      level() {
        const r = rand(1, 6), z = r * r;
        const { options, answer } = choicesFrom(String(r), shuffle([String(z), String(2 * r), String(r + 1)]));
        return {
          text: `The bowl <b>z = x² + y²</b> is sliced flat at height z = ${z}. The slice is a circle. What is its radius?`, options, answer,
          explain: () => `At z = ${z}, the rule says x² + y² = ${z}. ${r} × ${r} = ${z}, so the radius is <b>${r}</b>.`
        };
      },
      floor() {
        const x = rand(-3, 3), y = rand(-3, 3), z = rand(1, 5);
        const { options, answer } = choicesFrom(pt3(x, y, 0), shuffle([pt3(x, y, z), pt3(0, 0, z), pt3(y, x, 0)]));
        return {
          text: `A ball floats at <b>${pt3(x, y, z)}</b>. It drops straight down to the floor. Where does it land?`, options, answer,
          explain: () => `Dropping straight down only changes the height, and the floor has height 0. It lands at <b>${pt3(x, y, 0)}</b>.`
        };
      }
    }
  };

  function quiz(el, bank) {
    const TOTAL = 5;
    let plan = [], recent = [];
    function newPlan() {
      plan = [];
      while (plan.length < TOTAL) plan.push(...shuffle(Object.keys(bank)));
      plan = plan.slice(0, TOTAL);
    }
    // Make a question of the planned kind that wasn't asked recently.
    function gen() {
      const make = bank[plan[n]];
      let q = make();
      for (let tries = 0; tries < 40 && recent.includes(q.key || q.text); tries++) q = make();
      recent.push(q.key || q.text);
      if (recent.length > 12) recent.shift();
      return q;
    }
    el.classList.add("demo", "quiz");
    const head = document.createElement("p"); head.className = "qhead";
    const qtext = document.createElement("p"); qtext.className = "qtext";
    const canvas = document.createElement("canvas"); canvas.className = "graph"; canvas.style.aspectRatio = "4 / 3";
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Picture for this question");
    const opts = document.createElement("div"); opts.className = "options";
    const fb = document.createElement("p"); fb.className = "feedback"; fb.setAttribute("aria-live", "polite");
    const nextRow = document.createElement("div"); nextRow.className = "controls";
    const next = document.createElement("button"); next.type = "button";
    nextRow.append(next);
    el.append(head, qtext, canvas, opts, fb, nextRow);

    let n = 0, score = 0, q = null, done = false, picked = null, V = null;

    function draw() {
      if (canvas.hidden) return;
      const { ctx, w, h } = surface(canvas), c = colors();
      if (q.box) {
        V = view2d(w, h, q.box);
        grid2d(ctx, V, c);
        if (q.plot && (!q.plotAfter || done)) plotFn(ctx, V, q.plot, c.curve, 3.5);
        if (q.showCircle && done) {
          const r = q.showCircle;
          circle2d(ctx, V, r, c.curve, 2.5);
          for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) {
            if (q.click(x, y)) dot(ctx, V.sx(x), V.sy(y), 6, c.green);
            else if (q.onCircle(x, y)) dot(ctx, V.sx(x), V.sy(y), 3.5, c.muted);
          }
        }
        if (q.target && done) dot(ctx, V.sx(q.target[0]), V.sy(q.target[1]), 8, c.green);
        if (picked && done && !q.click(picked[0], picked[1])) cross(ctx, V.sx(picked[0]), V.sy(picked[1]), 6, c.accent);
        if (picked && done && q.click(picked[0], picked[1])) dot(ctx, V.sx(picked[0]), V.sy(picked[1]), 8, c.green);
        return;
      }
      const P = cam3(w, h, YAW, PITCH, q.surface ? 0.9 : 1, Math.min(w / 11, h / 9.5));
      floor3(ctx, P, c, 3);
      axes3(ctx, P, c, -1.5, 5);
      if (q.surface) mesh3(ctx, P, SURF[q.surface].f, c.curve, 1.5, 3);
      if (q.points3) q.points3.forEach(p => {
        seg3(ctx, P, [p[0], p[1], 0], p, c.muted, 1.5, [4, 4]);
        const s = P(p[0], p[1], 0), t = P(...p);
        dot(ctx, s[0], s[1], 3.5, c.muted);
        dot(ctx, t[0], t[1], 7, c.accent);
        if (!q.hideLabels || done) label(ctx, pt3(...p), t[0] + 10, t[1] - 4, c.ink, "left", "bottom", 12);
      });
    }
    function ask() {
      q = gen(); done = false; picked = null;
      head.textContent = `Question ${n + 1} of ${TOTAL} · Score ${score}`;
      qtext.innerHTML = q.text;
      canvas.hidden = !(q.box || q.surface || q.points3);
      canvas.style.cursor = q.click ? "crosshair" : "default";
      opts.innerHTML = "";
      (q.options || []).forEach((o, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "opt"; b.innerHTML = o;
        b.addEventListener("click", () => finish(i === q.answer, i));
        opts.append(b);
      });
      fb.innerHTML = "";
      nextRow.hidden = true;
      draw();
    }
    function finish(ok, choice) {
      if (done) return;
      done = true;
      if (ok) score++;
      [...opts.children].forEach((b, i) => {
        b.disabled = true;
        if (i === q.answer) b.classList.add("right");
        else if (i === choice) b.classList.add("wrong");
      });
      head.textContent = `Question ${n + 1} of ${TOTAL} · Score ${score}`;
      fb.innerHTML = (ok ? '<b class="ok">Correct!</b> ' : '<b class="no">Not quite.</b> ') + q.explain(picked);
      next.textContent = n + 1 < TOTAL ? "Next question" : "See my score";
      nextRow.hidden = false;
      draw();
    }
    canvas.addEventListener("pointerdown", e => {
      if (!q || !q.click || done || !V) return;
      picked = snap(canvas, e, V);
      finish(q.click(picked[0], picked[1]));
    });
    next.addEventListener("click", () => {
      if (n === -1) { n = 0; score = 0; newPlan(); ask(); return; }
      n++;
      if (n < TOTAL) { ask(); return; }
      head.textContent = "Quiz finished";
      qtext.innerHTML = `You got <b>${score} of ${TOTAL}</b>! ` + (score === TOTAL ? "Perfect score!" : score >= 3 ? "Great work." : "Have another go. New questions every time.");
      canvas.hidden = true; opts.innerHTML = ""; fb.innerHTML = "";
      next.textContent = "Play again";
      n = -1;
    });
    redraws.push(() => { if (q) draw(); });
    newPlan();
    ask();
  }

  function init() {
    document.querySelectorAll("[data-demo]").forEach(el => { const fn = demos[el.dataset.demo]; if (fn) fn(el); });
    document.querySelectorAll("[data-quiz]").forEach(el => { const g = QUIZZES[el.dataset.quiz]; if (g) quiz(el, g); });
  }
  const redrawAll = () => redraws.forEach(f => f());
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(redrawAll, 60); });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redrawAll);
  new MutationObserver(redrawAll).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawAll);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
