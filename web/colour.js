// SPDX-License-Identifier: GPL-3.0-or-later
// SDR colour adjustments in display-referred RGB. Shared by preview and export.
const toneBands = ["Shadows", "Midtones", "Highlights"],
  channels = ["Master", "Red", "Green", "Blue"];
const hueNames = ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"];
const hueControls = {
  saturation: ["Saturation", -100, 100, 1],
  light: ["Luminance", -100, 100, 1],
};
const colourControls = {
  exposure: ["Exposure", -3, 3, 0.05],
  warmth: ["Warmth", -100, 100, 1],
  tint: ["Tint", -100, 100, 1],
  vibrance: ["Vibrance", -100, 100, 1],
  mix: ["Strength", 0, 100, 1],
};
const windowControls = {
  x: ["Centre X", 0, 100, 1],
  y: ["Centre Y", 0, 100, 1],
  width: ["Width", 1, 200, 1],
  height: ["Height", 1, 200, 1],
  angle: ["Rotation", -180, 180, 1],
  soft: ["Feather", 0, 100, 1],
};
function neutralColour() {
  return {
    exposure: 0,
    warmth: 0,
    tint: 0,
    vibrance: 0,
    mix: 100,
    bands: toneBands.map(() => [0, 0, 0]),
    curves: channels.map(() => [0, 64, 128, 192, 255]),
    mask: {
      shape: "Off",
      x: 50,
      y: 50,
      width: 64,
      height: 74,
      angle: 0,
      soft: 36,
      invert: false,
    },
  };
}
function validColour(s) {
  const range = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
  const controls = (o, spec) =>
    o && Object.entries(spec).every(([k, [, lo, hi]]) => range(o[k], lo, hi));
  const matrix = (rows, n, m, min, max) =>
    Array.isArray(rows) &&
    rows.length === n &&
    rows.every(
      (r) =>
        Array.isArray(r) &&
        r.length === m &&
        r.every((v) => range(v, min, max)),
    );
  return !!(
    controls(s, colourControls) &&
    (s.light === undefined || validLight(s.light)) &&
    (s.pivot === undefined || range(s.pivot, 10, 90)) &&
    (s.isolation === undefined || range(s.isolation, 0, 100)) &&
    (s.mixer === undefined ||
      (Array.isArray(s.mixer) &&
        s.mixer.length === 6 &&
        s.mixer.every((b) => controls(b, hueControls)))) &&
    controls(s.mask, windowControls) &&
    ["Off", "Ellipse", "Box", "Gradient"].includes(s.mask.shape) &&
    typeof s.mask.invert === "boolean" &&
    matrix(s.bands, 3, 3, -1, 1) &&
    matrix(s.curves, 4, 5, 0, 255)
  );
}
// Smooth cubic interpolation with zero slopes at local extrema.
function curveTable(values) {
  const x = [0, 64, 128, 192, 255];
  const slope = x
    .slice(1)
    .map((v, i) => (values[i + 1] - values[i]) / (v - x[i]));
  const tangent = [slope[0]];
  for (let i = 1; i < 4; i++) {
    const a = slope[i - 1],
      b = slope[i];
    tangent.push(a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  tangent.push(slope[3]);
  return Uint8ClampedArray.from({ length: 256 }, (_, k) => {
    const i = Math.min(3, k >> 6),
      span = x[i + 1] - x[i],
      t = (k - x[i]) / span,
      u = 1 - t;
    return (
      (1 + 2 * t) * u * u * values[i] +
      t * u * u * span * tangent[i] +
      (1 + 2 * u) * t * t * values[i + 1] -
      t * t * u * span * tangent[i + 1]
    );
  });
}
function colourTables(s) {
  const [master, ...rgb] = s.curves.map(curveTable);
  const maps = rgb.map((channel) => master.map((v) => channel[v]));
  const shift = s.bands.map(([x, y, level]) =>
    [x, -0.5 * x + 0.8660254 * y, -0.5 * x - 0.8660254 * y].map(
      (v) => v * 76 + level * 90,
    ),
  );
  const white = [
    s.warmth * 0.42 + s.tint * 0.12,
    -s.tint * 0.33,
    -s.warmth * 0.42 + s.tint * 0.12,
  ];
  const pivot = (s.pivot ?? 50) / 100,
    power = 1 + (s.isolation ?? 0) / 50;
  const tones = white.map((base, j) =>
    Float32Array.from({ length: 256 }, (_, i) => {
      const l = i / 255,
        t =
          l < pivot
            ? (0.5 * l) / pivot
            : 0.5 + (0.5 * (l - pivot)) / (1 - pivot),
        u = 1 - t;
      return (
        base +
        shift[0][j] * (u * u) ** power +
        shift[1][j] * (4 * t * u) ** power +
        shift[2][j] * (t * t) ** power
      );
    }),
  );
  return { maps, tones };
}
function maskSampler(m, w, h) {
  const cs = Math.cos((m.angle * Math.PI) / 180),
    sn = Math.sin((m.angle * Math.PI) / 180),
    cx = (m.x * w) / 100,
    cy = (m.y * h) / 100,
    rx = (m.width * w) / 200,
    ry = (m.height * h) / 200,
    f = m.soft * 0.01;
  return (x, y) => {
    const dx = x - cx,
      dy = y - cy,
      u = (dx * cs + dy * sn) / rx,
      v = (dy * cs - dx * sn) / ry;
    const d =
      m.shape === "Gradient"
        ? -v
        : m.shape === "Box"
          ? 1 - Math.max(Math.abs(u), Math.abs(v))
          : 1 - Math.sqrt(u * u + v * v);
    const k = f ? clamp(0.5 + d / (2 * f), 0, 1) : Number(d >= 0),
      a = k * k * (3 - 2 * k);
    return m.invert ? 1 - a : a;
  };
}
function colourPixels(image, s, matte = false) {
  const { width: w, height: h, data } = image;
  const mask = s.mask.shape === "Off" ? null : maskSampler(s.mask, w, h);
  const {
    maps: [mr, mg, mb],
    tones: [tr, tg, tb],
  } = colourTables(s);
  const lightAt = s.light ? lightSampler(s.light, w, h) : null;
  const gain = 2 ** s.exposure,
    strength = s.mix * 0.01,
    vibrance = s.vibrance * 0.01;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const alpha = mask ? mask(x + 0.5, y + 0.5) : 1;
      if (matte) {
        data[i] = data[i + 1] = data[i + 2] = 255 * alpha;
        data[i + 3] = 255;
        continue;
      }
      if (!alpha) continue;
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      const l = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
      let sat = vibrance * (1 - (Math.max(r, g, b) - Math.min(r, g, b)) / 255);
      let light = 0;
      if (s.mixer) {
        const max = Math.max(r, g, b),
          d = max - Math.min(r, g, b);
        if (d) {
          const hue =
            (6 +
              (max === r
                ? (g - b) / d
                : max === g
                  ? 2 + (b - r) / d
                  : 4 + (r - g) / d)) %
            6;
          const k = Math.floor(hue),
            f = hue - k,
            a = s.mixer[k],
            next = s.mixer[(k + 1) % 6];
          sat += 0.01 * (a.saturation * (1 - f) + next.saturation * f);
          light = 0.005 * d * (a.light * (1 - f) + next.light * f);
        }
      }
      const mix = alpha * strength;
      data[i] =
        r +
        mix *
          (mr[
            clamp(
              Math.round((r + sat * (r - l)) * gain + light + tr[l]),
              0,
              255,
            )
          ] -
            r);
      data[i + 1] =
        g +
        mix *
          (mg[
            clamp(
              Math.round((g + sat * (g - l)) * gain + light + tg[l]),
              0,
              255,
            )
          ] -
            g);
      data[i + 2] =
        b +
        mix *
          (mb[
            clamp(
              Math.round((b + sat * (b - l)) * gain + light + tb[l]),
              0,
              255,
            )
          ] -
            b);
      if (lightAt) lightAt(data, i, x + 0.5, y + 0.5, mix);
    }
  return image;
}
const colourPad = document.createElement("canvas"),
  colourContext = colourPad.getContext("2d", { willReadFrequently: true });
function colourPass(source, c, w, h, local = 0) {
  if (!c.colour) return source;
  if (colourPad.width !== w || colourPad.height !== h) {
    colourPad.width = w;
    colourPad.height = h;
  }
  const g = colourContext;
  g.clearRect(0, 0, w, h);
  if (source) g.drawImage(source, 0, 0, w, h);
  else scene(g, w, h, c.scene, local);
  if (
    renderPrefs.grade !== "reference" &&
    ((playing && !rendering && !batchFrame) ||
      (rendering && renderPrefs.grade === "webgl")) &&
    !c.subject?.follow &&
    c.colour !== mattePreview &&
    !c.colour.light &&
    !c.colour.mixer &&
    c.colour.mask.shape === "Off"
  ) {
    const result = acceleratedGrade(colourPad, c.colour);
    if (result) return result;
  }
  const image = g.getImageData(0, 0, w, h);
  const settings = c.subject?.follow ? followMask(c, local) : c.colour;
  if (
    renderPrefs.grade === "reference" ||
    c.colour === mattePreview ||
    !compiledGrade(image, settings)
  )
    colourPixels(image, settings, c.colour === mattePreview);
  g.putImageData(image, 0, 0);
  return colourPad;
}
function canGrade(c) {
  return (
    !!c &&
    (["scene", "image", "video"].includes(c.kind) || c.adjustment === true)
  );
}
let copiedColour, mattePreview;
function colourStudio(initialTab = "Wheels") {
  const c = current();
  if (!canGrade(c))
    return toast("Select a video, image, background or adjustment layer.");
  if (c.adjustment && project.graph?.length)
    return toast("Disable the layer graph to use adjustment layers.");
  if (project.mute.includes(c.track))
    return toast("Unmute the selected track first.");
  pause();
  if (t < c.at || t >= c.at + c.len) seek(c.at + c.len * 0.5);
  let draft = structuredClone(c.colour || neutralColour()),
    tab = ["Looks", "Lighting", "Signal"].includes(initialTab)
      ? initialTab
      : "Wheels",
    channel = 0;
  modal(
    "Colour studio",
    `<div id="colourDesk">
 <section><div id="colourMonitor"><canvas id="colourView" aria-label="Grade preview"></canvas></div>
 <div class="row"><select id="compareMode" aria-label="Preview mode"><option>Graded</option><option>Split</option><option>Before</option><option>Mask</option></select>
 <input class="grow" id="wipeAt" aria-label="Compare split" type="range" value="50" hidden><span id="clipTime"></span></div>
 <p id="colourHelp">Before bypasses Colour Studio on this clip. Other effects remain visible.</p>
 <div class="row"><button id="copyGrade">Copy grade</button><button id="pasteGrade">Paste</button><button id="clearGrade">Reset</button></div>
 <div id="paradePanel" hidden><p>RGB parade · graded frame</p><canvas id="rgbParade" width="680" height="300" aria-label="RGB parade, levels 0 to 255"></canvas></div>
 </section><section><div class="row" id="colourTabs"></div><div id="colourFields"></div></section>
 </div><div class="row" id="gradeFooter"><button id="cancelGrade">Cancel</button><button class="primary grow" id="commitGrade">Apply grade</button></div>`,
  );
  const dialog = $("#modal"),
    view = $("#colourView"),
    g = view.getContext("2d"),
    fields = $("#colourFields"),
    mode = $("#compareMode"),
    wipe = $("#wipeAt");
  view.width = canvas.width;
  view.height = canvas.height;
  $("#clipTime").textContent = fmt(t);
  const warnings = { mode: "Off", high: 95, low: 5 };
  let refreshSource,
    matchMode = "Balanced",
    centreOnly = false;
  let queued = false;
  function update() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!view.isConnected || !dialog.open) return;
      const previous = c.colour;
      try {
        const split = mode.value === "Split";
        wipe.hidden = !split;
        if (split || mode.value === "Before") {
          delete c.colour;
          draw();
          g.drawImage(canvas, 0, 0);
        }
        if (mode.value !== "Before") {
          c.colour = draft;
          mattePreview = mode.value === "Mask" ? draft : null;
          draw();
          if (tab === "Match" && mode.value !== "Mask")
            drawParade($("#rgbParade"), sampleShot(canvas).pixels);
          g.save();
          if (split) {
            const x = Math.round((view.width * wipe.value) / 100);
            g.beginPath();
            g.rect(x, 0, view.width - x, view.height);
            g.clip();
          }
          g.drawImage(canvas, 0, 0);
          if (split) {
            g.fillStyle = "#fff";
            g.fillRect((view.width * wipe.value) / 100, 0, 2, view.height);
          }
          g.restore();
        }
        if (tab === "Signal") markSignal(g, warnings);
      } finally {
        mattePreview = null;
        if (previous) c.colour = previous;
        else delete c.colour;
        draw();
      }
    });
  }
  const video = c.kind === "video" ? media(c)?.el : null;
  function frameReady() {
    update();
    refreshSource?.();
  }
  video?.addEventListener("seeked", frameReady);
  video?.addEventListener("loadeddata", frameReady);
  dialog.addEventListener(
    "close",
    () => {
      video?.removeEventListener("seeked", frameReady);
      video?.removeEventListener("loadeddata", frameReady);
    },
    { once: true },
  );
  mode.onchange = wipe.oninput = update;
  function slider(parent, name, min, max, step, value, change) {
    const label = document.createElement("label"),
      field = document.createElement("input"),
      out = document.createElement("output"),
      title = document.createElement("span");
    title.textContent = name;
    field.type = "range";
    field.setAttribute("aria-label", name);
    Object.assign(field, { min, max, step, value });
    out.textContent = field.value;
    field.oninput = () => {
      out.textContent = field.value;
      change(+field.value);
      update();
    };
    label.append(title, field, out);
    parent.append(label);
    return field;
  }
  function rangeGroup(spec, object) {
    for (const [k, [name, min, max, step]] of Object.entries(spec))
      slider(fields, name, min, max, step, object[k], (v) => (object[k] = v));
  }
  function pointer(el, fn) {
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      fn(e, true);
      el.onpointermove = (ev) => fn(ev, false);
    };
    el.onlostpointercapture = () => (el.onpointermove = null);
  }
  function showWheels() {
    const row = document.createElement("div");
    row.id = "tonalWheels";
    fields.append(row);
    toneBands.forEach((name, i) => {
      const section = document.createElement("div"),
        b = document.createElement("button"),
        reset = document.createElement("button");
      b.className = "chroma";
      b.innerHTML = "<i></i>";
      b.setAttribute("aria-label", name + " colour balance");
      b.title = "Drag or use arrow keys";
      const band = draft.bands[i];
      function paint(x, y) {
        const len = Math.max(1, Math.hypot(x, y));
        band[0] = x / len;
        band[1] = y / len;
        b.firstChild.style.left = 50 + band[0] * 47 + "%";
        b.firstChild.style.top = 50 + band[1] * 47 + "%";
        b.setAttribute(
          "aria-description",
          "X " + band[0].toFixed(2) + " Y " + band[1].toFixed(2),
        );
        update();
      }
      pointer(b, (e) => {
        const r = b.getBoundingClientRect();
        paint(
          (2 * (e.clientX - r.left)) / r.width - 1,
          (2 * (e.clientY - r.top)) / r.height - 1,
        );
      });
      b.onkeydown = (e) => {
        const dir = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        }[e.key];
        if (dir) {
          e.preventDefault();
          paint(band[0] + dir[0] * 0.04, band[1] + dir[1] * 0.04);
        }
      };
      paint(band[0], band[1]);
      section.append(name, b);
      slider(
        section,
        name + " light",
        -100,
        100,
        1,
        band[2] * 100,
        (v) => (band[2] = v / 100),
      );
      reset.textContent = "Reset";
      reset.setAttribute("aria-label", "Reset " + name);
      reset.onclick = () => {
        draft.bands[i] = [0, 0, 0];
        show();
      };
      section.append(reset);
      row.append(section);
    });
    slider(
      fields,
      "Midtone pivot",
      10,
      90,
      1,
      draft.pivot ?? 50,
      (v) => (draft.pivot = v),
    );
    slider(
      fields,
      "Tone isolation",
      0,
      100,
      1,
      draft.isolation ?? 0,
      (v) => (draft.isolation = v),
    );
    rangeGroup(colourControls, draft);
  }
  function showCurves() {
    const select = document.createElement("select"),
      plot = document.createElement("canvas"),
      brush = plot.getContext("2d");
    select.className = "wide";
    select.setAttribute("aria-label", "Curve channel");
    channels.forEach((name) => select.add(new Option(name, name)));
    select.selectedIndex = channel;
    select.onchange = () => {
      channel = select.selectedIndex;
      show();
    };
    plot.id = "curvePlot";
    plot.width = 540;
    plot.height = 284;
    plot.setAttribute(
      "aria-label",
      "Tone curve. Drag points or use the sliders below.",
    );
    fields.append(select, plot);
    const points = draft.curves[channel],
      inputs = [];
    function paint() {
      const table = curveTable(points);
      brush.fillStyle = "#10121a";
      brush.fillRect(0, 0, 540, 284);
      brush.strokeStyle = "#353a47";
      brush.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        brush.beginPath();
        brush.moveTo(15 + i * 127.5, 14);
        brush.lineTo(15 + i * 127.5, 269);
        brush.moveTo(15, 14 + i * 63.75);
        brush.lineTo(525, 14 + i * 63.75);
        brush.stroke();
      }
      brush.strokeStyle = brush.fillStyle = [
        "#efefff",
        "#ff7a87",
        "#61e6a9",
        "#6caaff",
      ][channel];
      brush.lineWidth = 3;
      brush.beginPath();
      table.forEach((v, i) => brush.lineTo(15 + i * 2, 269 - v));
      brush.stroke();
      points.forEach((v, i) => {
        brush.beginPath();
        brush.arc(15 + 2 * Math.min(255, i * 64), 269 - v, 8, 0, Math.PI * 2);
        brush.fill();
      });
    }
    points.forEach((v, i) =>
      inputs.push(
        slider(
          fields,
          ["Black", "Low", "Mid", "High", "White"][i],
          0,
          255,
          1,
          v,
          (n) => {
            points[i] = n;
            paint();
          },
        ),
      ),
    );
    let index;
    pointer(plot, (e, first) => {
      const r = plot.getBoundingClientRect();
      if (first)
        index = clamp(
          Math.round((((e.clientX - r.left) * 540) / r.width - 15) / 128),
          0,
          4,
        );
      inputs[index].value = clamp(
        Math.round(269 - ((e.clientY - r.top) * 284) / r.height),
        0,
        255,
      );
      inputs[index].oninput();
    });
    const reset = document.createElement("button");
    reset.textContent = "Reset channel";
    reset.onclick = () => {
      draft.curves[channel] = neutralColour().curves[channel];
      show();
    };
    fields.append(reset);
    paint();
  }
  function showMask() {
    const m = draft.mask;
    fields.innerHTML =
      '<label>Shape<select id="gradeShape"><option>Off</option><option>Ellipse</option><option>Box</option><option>Gradient</option></select></label>';
    const shape = $("#gradeShape");
    shape.value = m.shape;
    shape.onchange = () => {
      m.shape = shape.value;
      show();
    };
    const note = document.createElement("p");
    note.textContent =
      m.shape === "Off"
        ? "Choose a shape to restrict the correction. The rest of the clip stays visible."
        : "Mask view shows the correction in white. For tracked masks, Centre X and Y offset the path from 50%.";
    fields.append(note);
    if (m.shape === "Off") return;
    const spec = { ...windowControls };
    if (m.shape === "Gradient") delete spec.width;
    rangeGroup(spec, m);
    const invert = document.createElement("button");
    invert.textContent = "Invert";
    invert.setAttribute("aria-pressed", m.invert);
    invert.classList.toggle("active", m.invert);
    invert.onclick = () => {
      m.invert = !m.invert;
      show();
    };
    const matte = document.createElement("button");
    matte.textContent = mode.value === "Mask" ? "View grade" : "View mask";
    matte.onclick = () => {
      mode.value = mode.value === "Mask" ? "Graded" : "Mask";
      show();
    };
    fields.append(invert, matte);
  }
  let priorGrade;
  function gradedFrame(style) {
    const previous = c.colour;
    try {
      if (style) c.colour = style;
      else delete c.colour;
      draw();
      return sampleShot(canvas);
    } finally {
      if (previous) c.colour = previous;
      else delete c.colour;
      draw();
    }
  }
  function showMatch() {
    fields.innerHTML = `
      <div id="stillSlot"></div>
      <div class="row"><button id="pinShot">Set reference</button><button id="forgetShot">Clear</button></div>
      <label>Method<select id="matchMethod"><option value="Balanced">Balanced RGB</option><option value="Tonal">Tonal RGB</option><option value="Luma">Luma · master curve</option></select></label>
      <label>Sample centre 60%<input id="centreMatch" type="checkbox"></label>
      <p>Use similar framing. Visible layers count. Matching replaces the draft with editable curves.</p>
      <div class="row"><button id="matchShot" class="primary grow">Match colours</button><button id="restoreShot">Restore</button></div>
      <div id="matchAmount"></div>`;
    $("#matchMethod").value = matchMode;
    $("#matchMethod").onchange = (e) => (matchMode = e.target.value);
    $("#centreMatch").checked = centreOnly;
    $("#centreMatch").onchange = (e) => (centreOnly = e.target.checked);
    if (shotReference) {
      const still = shotReference.still;
      still.setAttribute("aria-label", "Reference frame");
      $("#stillSlot").append(still);
      $("#pinShot").textContent = "Replace reference";
    } else
      $("#stillSlot").textContent =
        "Set this graded frame as a reference, then open Match on another shot.";
    $("#forgetShot").disabled = $("#matchShot").disabled = !shotReference;
    $("#restoreShot").disabled = !priorGrade;
    $("#pinShot").onclick = () => {
      shotReference = gradedFrame(draft);
      show();
    };
    $("#forgetShot").onclick = () => {
      shotReference = null;
      show();
    };
    $("#matchShot").onclick = () => {
      priorGrade ??= structuredClone(draft);
      const curves = tonalMatch(
        gradedFrame(null),
        shotReference,
        matchMode,
        centreOnly,
      );
      draft = neutralColour();
      if (matchMode === "Luma") draft.curves[0] = curves[0];
      else draft.curves.splice(1, 3, ...curves);
      mode.value = "Graded";
      show();
    };
    $("#restoreShot").onclick = () => {
      draft = priorGrade;
      priorGrade = null;
      show();
    };
    slider(
      $("#matchAmount"),
      "Strength",
      0,
      100,
      1,
      draft.mix,
      (v) => (draft.mix = v),
    );
  }
  function show() {
    $("#paradePanel").hidden =
      tab !== "Match" || ["Before", "Mask"].includes(mode.value);
    fields.replaceChildren();
    for (const b of all("#colourTabs button")) {
      b.classList.toggle("active", tab === b.textContent);
      b.setAttribute("aria-pressed", tab === b.textContent);
    }
    refreshSource = undefined;
    if (tab === "Signal")
      refreshSource = signalPanel(
        fields,
        draft,
        slider,
        update,
        warnings,
        video,
        assets.get(c.asset)?.proxy,
      );
    else if (tab === "Lighting")
      lightingPanel(fields, draft, slider, show, update);
    else if (tab === "Looks") {
      const strength = rhythmSlider(
        fields,
        "filmMix",
        "Strength",
        0,
        100,
        1,
        draft.mix,
        () => {
          draft.mix = +strength.value;
          update();
        },
      );
      renderLooks(fields, (grade) => {
        draft = {
          ...grade,
          light: draft.light,
          mask: draft.mask,
          mix: +strength.value,
        };
        update();
      });
    } else if (tab === "Wheels") showWheels();
    else if (tab === "Curves") showCurves();
    else if (tab === "Mixer") {
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Hue range");
      hueNames.forEach((name) => select.add(new Option(name)));
      fields.append(select);
      const controls = document.createElement("div");
      fields.append(controls);
      select.onchange = () => {
        controls.replaceChildren();
        const index = select.selectedIndex;
        for (const [key, [label, min, max, step]] of Object.entries(
          hueControls,
        )) {
          slider(
            controls,
            label,
            min,
            max,
            step,
            draft.mixer?.[index][key] || 0,
            (v) => {
              draft.mixer ??= hueNames.map(() => ({ saturation: 0, light: 0 }));
              draft.mixer[index][key] = v;
            },
          );
        }
      };
      select.onchange();
    } else if (tab === "Match") showMatch();
    else showMask();
    update();
  }
  for (const name of [
    "Wheels",
    "Curves",
    "Mask",
    "Match",
    "Mixer",
    "Looks",
    "Lighting",
    "Signal",
  ]) {
    const b = document.createElement("button");
    b.className = "grow";
    b.textContent = name;
    b.onclick = () => {
      tab = name;
      show();
    };
    $("#colourTabs").append(b);
  }
  mode.onchange = show;
  $("#pasteGrade").disabled = !copiedColour;
  $("#copyGrade").onclick = () => {
    copiedColour = structuredClone(draft);
    $("#pasteGrade").disabled = false;
    $("#copyGrade").textContent = "Copied";
  };
  $("#pasteGrade").onclick = () => {
    draft = structuredClone(copiedColour);
    show();
  };
  $("#clearGrade").onclick = () => {
    draft = neutralColour();
    mode.value = "Graded";
    show();
  };
  $("#cancelGrade").onclick = () => dialog.close();
  $("#commitGrade").onclick = () => {
    checkpoint();
    if (JSON.stringify(draft) === JSON.stringify(neutralColour()))
      delete c.colour;
    else c.colour = draft;
    dialog.close();
    refresh();
  };
  show();
}
