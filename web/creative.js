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
function maskEditor(c) {
  pause();
  modal(
    "Polygon mask",
    '<p>Tap at least three points around the area to keep. Coordinates follow the layer.</p><canvas id="maskPad" style="position:static;width:100%;height:auto;max-width:none"></canvas><button id="undoPoint">Undo point</button> <button id="finishMask">Apply</button>',
  );
  const pad = $("#maskPad"),
    g = pad.getContext("2d"),
    points = [];
  pad.width = canvas.width;
  pad.height = canvas.height;
  const repaint = () => {
    g.drawImage(canvas, 0, 0);
    g.strokeStyle = "#48d9ff";
    g.lineWidth = 4;
    g.beginPath();
    for (const [x, y] of points) {
      g.lineTo(x * pad.width, y * pad.height);
      g.fillStyle = "#fff";
      g.fillRect(x * pad.width - 4, y * pad.height - 4, 8, 8);
    }
    g.closePath();
    g.stroke();
    $("#finishMask").disabled = points.length < 3;
  };
  pad.onclick = (e) => {
    points.push([e.offsetX / pad.clientWidth, e.offsetY / pad.clientHeight]);
    repaint();
  };
  $("#undoPoint").onclick = () => {
    points.pop();
    repaint();
  };
  $("#finishMask").onclick = () => {
    const m = motion(c, clamp(t - c.at, 0, c.len));
    const inverse = new DOMMatrix()
      .translate(0.5 + m.x / 100, 0.5 + m.y / 100)
      .scale(1 / pad.width, 1 / pad.height)
      .rotate(m.angle)
      .scale(m.scale / 100)
      .scale(pad.width, pad.height)
      .inverse();
    edit(() => {
      c.mask = "Polygon";
      c.polygon = points.map(([x, y]) => {
        const p = inverse.transformPoint({ x, y });
        return [p.x, p.y];
      });
    });
    $("#modal").close();
  };
  repaint();
}
function stabilize(c, keys) {
  const first = keys[0];
  c.keyframes = keys.map((k) => ({
    ...k,
    x: c.x + (first.x - k.x) * 1.12,
    y: c.y + (first.y - k.y) * 1.12,
    scale: c.scale * 1.12,
    angle: c.angle,
    opacity: c.opacity,
  }));
  c.smooth = true;
}
