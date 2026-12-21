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
      save();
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
      add(i ? "Bézier B" : "Bézier A", c.curve?.[i] ?? i, 0, 1, 0.01, (v) => {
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
  if (!i) return list[0].points;
  const a = list[i - 1],
    b = list[i],
    f = (time - a.time) / (b.time - a.time);
  return a.points.map((point, j) =>
    point.map((v, d) => v + (b.points[j][d] - v) * f),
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
              Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
          ),
      ))
  );
}
function maskEditor(c = current()) {
  if (!c || c.kind === "audio") throw Error("Select a visual layer");
  pause();
  modal(
    "Animated polygon",
    '<section id="maskDesk"><canvas id="maskPad"></canvas><label>Time<input id="maskClock" type="range" min="0" step=".001"><output></output></label><p>Tap to draw. Save the first shape, then scrub, drag its vertices and save another. Apply includes the current shape.</p><div class="row"><button id="undoPoint">Undo point</button><button id="redrawMask">Start over</button><button id="storeShape">Save shape</button></div><div id="maskStops"></div><button class="primary wide" id="finishMask">Apply</button></section>',
  );
  const pad = $("#maskPad"),
    g = pad.getContext("2d"),
    slider = $("#maskClock"),
    draft = structuredClone(c);
  pad.width = canvas.width;
  pad.height = canvas.height;
  slider.max = Math.max(0, c.len - 0.001);
  slider.value = clamp(t - c.at, 0, +slider.max);
  let points = [],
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
  function repaint() {
    g.drawImage(canvas, 0, 0);
    g.strokeStyle = "#48d9ff";
    g.lineWidth = 3;
    g.beginPath();
    for (const p of points) {
      const [x, y] = transform(p);
      g.lineTo(x * pad.width, y * pad.height);
      g.fillStyle = "white";
      g.fillRect(x * pad.width - 6, y * pad.height - 6, 12, 12);
    }
    g.closePath();
    g.stroke();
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
    let index = points.findIndex((p) => {
      const [x, y] = transform(p);
      return Math.hypot((x - q[0]) * rect.width, (y - q[1]) * rect.height) < 16;
    });
    if (index < 0) {
      if (draft.maskKeys.length) return;
      index = points.push(transform(q, true)) - 1;
      dirty = true;
    }
    pad.setPointerCapture(e.pointerId);
    pad.onpointermove = (ev) => {
      points[index] = transform(pos(ev), true);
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
