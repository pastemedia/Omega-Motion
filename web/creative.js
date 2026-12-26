// SPDX-License-Identifier: GPL-3.0-or-later
function changeRate(c, start, finish) {
  const duration = sourceTime(c, c.len) - c.offset,
    old = c.len;
  c.len = (2 * duration) / (start + finish);
  delete c.rates;
  c.speed = start;
  c.ramp = (finish - start) / c.len;
  for (const k of c.keyframes) k.time *= c.len / old;
  delete c.beats;
}
function bezier(c, x) {
  const [p, q] = c.curve || [0, 1];
  return timelineCore
    ? timelineCore.ease_curve(x, p, q)
    : 3 * (1 - x) ** 2 * x * p + 3 * (1 - x) * x * x * q + x ** 3;
}
function creativeUI(c) {
  const details = document.createElement("details");
  details.innerHTML = "<summary>Motion & timing</summary>";
  const add = (label, value, min, max, step, update) => {
    const row = document.createElement("label");
    row.innerHTML =
      "<span>" +
      label +
      '</span><input type="range" aria-label="' +
      label +
      '" min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '"><output></output>';
    const field = row.children[1];
    field.value = value;
    const show = () =>
      (row.lastChild.textContent = Number(field.value).toFixed(2));
    show();
    field.oninput = () => {
      if (!field.dataset.drag) {
        checkpoint();
        field.dataset.drag = 1;
      }
      update(+field.value);
      show();
      compactFootage();
      timeline();
      draw();
      scheduleSave();
    };
    field.onchange = () => {
      delete field.dataset.drag;
      if (c.keyframes.length) {
        inspector();
        $("#creative").open = true;
      }
    };
    details.append(row);
  };
  details.id = "creative";
  if (!c.freeze && !c.rates && ["audio", "video"].includes(c.kind))
    add("End speed", c.speed + (c.ramp || 0) * c.len, 0.25, 3, 0.05, (v) =>
      changeRate(c, c.speed, v),
    );
  if (c.kind !== "audio") {
    add("Entrance", c.intro ?? 0.55, 0.05, 3, 0.05, (v) => (c.intro = v));
    add("Shutter", c.shutter || 0, 0, 1, 0.05, (v) => (c.shutter = v));
    for (let i = 0; i < 2; i++)
      add(i ? "Bézier B" : "Bézier A", c.curve?.[i] ?? i, -0.5, 1.5, 0.01, (v) => {
        c.smooth = true;
        c.curve ??= [0, 1];
        c.curve[i] = v;
      });
    const polygon = document.createElement("button");
    polygon.textContent = "Draw polygon mask";
    polygon.onclick = () => maskEditor(c);
    details.append(polygon);
    if (["video", "image"].includes(c.kind)) {
      const pip = document.createElement("button");
      pip.textContent = "Picture in picture";
      pip.onclick = () =>
        edit(() =>
          Object.assign(c, {
            track: 1,
            scale: 32,
            x: 30,
            y: 28,
            fit: "Fit",
            keyframes: [],
          }),
        );
      details.append(pip);
    }
  }
  $("#inspector").append(details);
}
function maskClock(c, local) {
  return c.freeze ? c.offset + local : sourceTime(c, local);
}
function polygonAt(c, local) {
  const list = c.maskKeys,
    time = maskClock(c, local);
  if (!list?.length) return c.polygon;
  const i = list.findIndex((k) => k.time >= time);
  if (i < 0) return list.at(-1).points;
  if (!i || list[i].time === time) return list[i].points;
  const a = list[i - 1],
    b = list[i],
    f = (time - a.time) / (b.time - a.time);
  return a.points.map((point, j) =>
    Array.from(
      { length: Math.max(point.length, b.points[j].length) },
      (_, d) => (point[d] ?? 0) * (1 - f) + (b.points[j][d] ?? 0) * f,
    ),
  );
}
function validMaskKeys(c) {
  const keys = c.maskKeys;
  return (
    keys === undefined ||
    (Array.isArray(keys) &&
      keys.length <= 2000 &&
      keys.every(
        (k, i) =>
          k &&
          Number.isFinite(k.time) &&
          (!i || k.time > keys[i - 1].time) &&
          Array.isArray(k.points) &&
          k.points.length >= 3 &&
          k.points.length === c.polygon?.length &&
          k.points.every(
            (p) =>
              Array.isArray(p) &&
              [2, 6].includes(p.length) &&
              p.every(Number.isFinite),
          ),
      ))
  );
}
function maskEditor(c = current()) {
  if (!c || c.kind === "audio") throw Error("Select a visual layer");
  pause();
  modal(
    "Animated polygon",
    '<section id="maskDesk"><canvas id="maskPad"></canvas><label>Time<input id="maskClock" type="range" min="0" step=".001"><output></output></label><p>Tap to draw. Select a point and drag its gold handles to bend the edge. Save a shape before scrubbing to animate.</p><div class="row"><button id="curvePoint">Curve point</button><button id="mirrorPoint" aria-pressed="true">Linked handles</button><button id="undoPoint">Undo point</button><button id="redrawMask">Start over</button><button id="storeShape">Save shape</button></div><div id="maskStops"></div><button class="primary wide" id="finishMask">Apply</button></section>',
  );
  const pad = $("#maskPad"),
    g = pad.getContext("2d"),
    slider = $("#maskClock"),
    draft = structuredClone(c);
  pad.width = canvas.width;
  pad.height = canvas.height;
  slider.max = Math.max(0, c.len - 0.001);
  slider.value = clamp(t - c.at, 0, +slider.max);
  let vertex = 0,
    linked = true,
    points = [],
    dirty = false;
  draft.maskKeys ??= [];
  const clock = () => maskClock(c, +slider.value);
  function matrix() {
    const m = motion(c, +slider.value);
    return new DOMMatrix()
      .translate(0.5 + m.x / 100, 0.5 + m.y / 100)
      .scale(1 / pad.width, 1 / pad.height)
      .rotate(m.angle)
      .scale(m.scale / 100)
      .scale(pad.width, pad.height);
  }
  function transform(p, invert = false) {
    const mat = matrix(),
      q = (invert ? mat.inverse() : mat).transformPoint({ x: p[0], y: p[1] });
    return [q.x, q.y];
  }
  $("#mirrorPoint").onclick = () => {
    linked = !linked;
    $("#mirrorPoint").setAttribute("aria-pressed", String(linked));
    $("#mirrorPoint").textContent = linked ? "Linked handles" : "Free handles";
  };
  $("#curvePoint").onclick = () => {
    const p = points[vertex],
      a = points[(vertex + points.length - 1) % points.length],
      b = points[(vertex + 1) % points.length];
    if (p.length === 6) p.length = 2;
    else {
      const x = (b[0] - a[0]) / 6,
        y = (b[1] - a[1]) / 6;
      p.push(-x, -y, x, y);
    }
    dirty = true;
    repaint();
  };
  function repaint() {
    vertex = clamp(vertex, 0, Math.max(0, points.length - 1));
    const active = points[vertex];
    $("#curvePoint").disabled = points.length < 3;
    $("#curvePoint").textContent =
      active?.length === 6 ? "Make corner" : "Curve point";
    $("#mirrorPoint").disabled = active?.length !== 6;
    g.drawImage(canvas, 0, 0);
    g.strokeStyle = "#48d9ff";
    g.lineWidth = 3;
    const screen = (p) => {
      const [x, y] = transform(p);
      return [x * pad.width, y * pad.height];
    };
    traceMask(g, points, screen);
    g.stroke();
    const r = (5 * pad.width) / Math.max(1, pad.getBoundingClientRect().width);
    if (active?.length === 6) {
      g.strokeStyle = g.fillStyle = "#ffca5a";
      for (const i of [2, 4]) {
        const h = screen(maskControl(active, i));
        g.beginPath();
        g.moveTo(...screen(active));
        g.lineTo(...h);
        g.stroke();
        g.beginPath();
        g.arc(...h, r, 0, 2 * Math.PI);
        g.fill();
      }
    }
    for (const p of points) {
      const [x, y] = screen(p);
      g.fillStyle = p === active ? "#48d9ff" : "white";
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    $("#finishMask").disabled = $("#storeShape").disabled = points.length < 3;
    $("#undoPoint").disabled = !!draft.maskKeys.length || !points.length;
    slider.nextElementSibling.textContent = fmt(+slider.value);
  }
  function saveShape() {
    if (points.length < 3) return;
    const time = clock();
    draft.maskKeys = draft.maskKeys.filter(
      (k) => Math.abs(time - k.time) > 0.001,
    );
    draft.maskKeys.push({
      time,

      points: structuredClone(points),
    });
    draft.maskKeys.sort((a, b) => a.time - b.time);
    dirty = false;
    stops();
    repaint();
  }
  function stops() {
    const row = $("#maskStops");
    row.replaceChildren();
    for (const key of draft.maskKeys) {
      if (
        key.time < maskClock(c, 0) - 0.001 ||
        key.time > maskClock(c, c.len) + 0.001
      )
        continue;
      const b = document.createElement("button");
      let l = 0,
        r = c.len;
      for (let i = 0; i < 24; i++) {
        const m = (l + r) / 2;
        if (maskClock(c, m) < key.time) l = m;
        else r = m;
      }
      b.textContent = fmt(r);
      b.onclick = () => {
        slider.value = r;
        slider.oninput();
      };
      row.append(b);
    }
  }
  slider.oninput = () => {
    dirty = false;
    points = structuredClone(polygonAt(draft, +slider.value) || []);
    seek(c.at + Number(slider.value));
    repaint();
  };
  const video = c.kind === "video" ? media(c)?.el : null;
  if (video) {
    const ready = () => {
      if (pad.isConnected && $("#modal").open) repaint();
    };
    video.addEventListener("seeked", ready);
    $("#modal").addEventListener("close", function cleanup() {
      if (pad.isConnected && $("#modal").open) return;
      video.removeEventListener("seeked", ready);
      $("#modal").removeEventListener("close", cleanup);
    });
  }
  pad.onpointerdown = (e) => {
    const rect = pad.getBoundingClientRect(),
      pos = (ev) => [
        (ev.clientX - rect.left) / rect.width,
        (ev.clientY - rect.top) / rect.height,
      ];
    const q = pos(e);
    const distance = (p) => {
      const [x, y] = transform(p);
      return Math.hypot((x - q[0]) * rect.width, (y - q[1]) * rect.height);
    };
    let index = -1,
      handle = 0,
      nearest = 16;
    points.forEach((p, i) => {
      const d = distance(p);
      if (d < nearest) {
        index = i;
        nearest = d;
      }
    });
    if (points[vertex]?.length === 6) {
      for (const i of [2, 4]) {
        const d = distance(maskControl(points[vertex], i));
        if (d < nearest) {
          index = vertex;
          handle = i;
          nearest = d;
        }
      }
    }
    if (index < 0) {
      if (draft.maskKeys.length) return;
      index = points.push(transform(q, true)) - 1;
      dirty = true;
    }
    vertex = index;
    pad.setPointerCapture(e.pointerId);
    pad.onpointermove = (ev) => {
      const p = points[index],
        [x, y] = transform(pos(ev), true);
      if (handle) {
        p.splice(handle, 2, x - p[0], y - p[1]);
        if (linked) p.splice(6 - handle, 2, p[0] - x, p[1] - y);
      } else p.splice(0, 2, x, y);
      dirty = true;
      repaint();
    };
    pad.onlostpointercapture = () => (pad.onpointermove = null);
    repaint();
  };
  $("#undoPoint").onclick = () => {
    points.pop();
    dirty = true;
    repaint();
  };
  $("#redrawMask").onclick = () => {
    points = [];
    draft.maskKeys = [];
    delete draft.polygon;
    dirty = true;
    stops();
    repaint();
  };
  $("#storeShape").onclick = saveShape;
  $("#finishMask").onclick = () => {
    if (dirty || !draft.maskKeys.length) saveShape();
    edit(() => {
      c.mask = "Polygon";
      c.polygon = draft.maskKeys[0].points;
      c.maskKeys = draft.maskKeys;
    });
    $("#modal").close();
  };
  stops();
  slider.oninput();
}
