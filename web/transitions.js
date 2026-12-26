// SPDX-License-Identifier: GPL-3.0-or-later
const cutStyles = {
  Lens: ["Rack focus", "Gate slide", "Split zoom", "Solar flare"],
  Blend: ["Dissolve", "Dip to black", "Flash", "Zoom blend"],
  Push: ["Push left", "Push right", "Push up", "Push down"],
  Wipe: ["Sweep", "Diagonal", "Iris", "Diamond"],
  Cinema: ["Film burn", "Whip pan", "Letterbox", "Spin through"],
  Optics: ["Light sweep", "Lens pulse", "Prism split", "Clock wipe"],
  Geometry: ["Blinds", "Shutters", "Split", "Checker"],
};
const cutEases = ["Linear", "Smooth", "Ease in", "Ease out"];
const visualClip = (c) => ["image", "video", "scene"].includes(c.kind);
function validJoin(j) {
  return (
    j &&
    Object.values(cutStyles).flat().includes(j.style) &&
    cutEases.includes(j.ease) &&
    Number.isFinite(j.duration) &&
    j.duration >= 0.1 &&
    j.duration <= 4 &&
    (j.design === undefined ||
      (Array.isArray(j.design) &&
        j.design.length === 3 &&
        j.design.every(
          (x, i) =>
            Number.isFinite(x) && Math.abs(x) <= 100 && (i !== 0 || x >= 0),
        )))
  );
}
function cutPairs() {
  const last = new Map(),
    pairs = [];
  for (const b of project.clips
    .filter((c) => visualClip(c) && !c.angleHidden)
    .sort((x, y) => x.at - y.at)) {
    const lane = b.track + "/" + (b.sequence || "");
    const a = last.get(lane);
    if (
      a &&
      Math.abs(a.at + a.len - b.at) < 0.0001 &&
      Math.min(a.len, b.len) >= 0.1
    )
      pairs.push({ a, b });
    last.set(lane, b);
  }
  return pairs;
}
function cutEase(x, ease) {
  x = clamp(x, 0, 1);
  if (ease === "Smooth") return x * x * (3 - 2 * x);
  if (ease === "Ease in") return x * x;
  if (ease === "Ease out") return 1 - (1 - x) ** 2;
  return x;
}
// Only the incoming clip owns a join. Bound each half to half a clip so
// consecutive transitions never require three simultaneous sources.
function cutPlan(time, pairs) {
  const plan = new Map();
  if (!pairs && !project.clips.some((c) => c.join)) return plan;
  for (const { a, b } of pairs || cutPairs()) {
    if (!b.join) continue;
    // Keep the old entrance dormant only while this cut exists.
    if (!plan.has(b)) plan.set(b, null);
    const d = Math.min(b.join.duration, a.len, b.len),
      x = (time - b.at) / d + 0.5;
    if (x >= 0 && x < 1) {
      const pair = {
        a,
        b,
        style: b.join.style,
        progress: cutEase(x, b.join.ease),
      };
      plan.set(a, pair);
      plan.set(b, pair);
    }
  }
  return plan;
}
function cutLocal(c, time) {
  return clamp(time - c.at, 0, Math.max(0, c.len - 0.001));
}
const cutPads = [];
function cutLayer(i, w, h) {
  const pad = (cutPads[i] ??= document.createElement("canvas"));
  if (pad.width !== w || pad.height !== h) {
    pad.width = w;
    pad.height = h;
  }
  const g = pad.getContext("2d");
  g.clearRect(0, 0, w, h);
  return g;
}
function paintJoin(g, a, b, style, p) {
  const { width: w, height: h } = g.canvas;
  const place = (img, x = 0, y = 0) => g.drawImage(img, x, y, w, h);
  if (p <= 0 || p >= 1) return place(p <= 0 ? a : b);
  g.save();
  if (cutStyles.Lens.includes(style)) lensJoin(g, a, b, style, p, w, h);
  else if (cutStyles.Cinema.includes(style))
    cinemaJoin(g, a, b, style, p, w, h);
  else if (cutStyles.Optics.includes(style))
    opticalJoin(g, a, b, style, p, w, h);
  else if (style === "Dissolve" || style === "Zoom blend") {
    g.globalAlpha = 1 - p;
    place(a);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = p;
    if (style === "Zoom blend") {
      g.translate(w / 2, h / 2);
      g.scale(2 - p, 2 - p);
      g.translate(-w / 2, -h / 2);
    }
    place(b);
  } else if (style === "Dip to black" || style === "Flash") {
    place(p < 0.5 ? a : b);
    g.globalAlpha = 1 - Math.abs(2 * p - 1);
    g.fillStyle = style === "Flash" ? "white" : "black";
    g.fillRect(0, 0, w, h);
  } else if (style.startsWith("Push")) {
    const dx = style === "Push right" ? w : style === "Push left" ? -w : 0;
    const dy = style === "Push down" ? h : style === "Push up" ? -h : 0;
    const x = Math.round(dx * p),
      y = Math.round(dy * p);
    place(a, x, y);
    place(b, x - dx, y - dy);
  } else {
    const path = new Path2D();
    switch (style) {
      case "Sweep":
        path.rect(0, 0, w * p, h);
        break;
      case "Diagonal":
        path.lineTo(0, 0);
        path.lineTo(w * 2 * p, 0);
        path.lineTo(0, h * 2 * p);
        path.closePath();
        break;
      case "Iris":
        path.arc(w / 2, h / 2, (Math.hypot(w, h) * p) / 2, 0, Math.PI * 2);
        break;
      case "Diamond":
        path.moveTo(w / 2, h * (0.5 - p));
        path.lineTo(w * (0.5 + p), h / 2);
        path.lineTo(w / 2, h * (0.5 + p));
        path.lineTo(w * (0.5 - p), h / 2);
        path.closePath();
        break;
      case "Split":
        path.rect(((1 - p) * w) / 2, 0, w * p, h);
        break;
      case "Blinds":
        for (let i = 0; i < 8; i++) path.rect((i * w) / 8, 0, (w * p) / 8, h);
        break;
      case "Shutters":
        for (let i = 0; i < 6; i++)
          path.rect(i % 2 ? w * (1 - p) : 0, (h * i) / 6, w * p, h / 6);
        break;
      case "Checker":
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 6; j++) {
            const f = clamp(p * 2 - ((i + j) % 2), 0, 1);
            path.rect((w * i) / 8, (h * j) / 6, (w * f) / 8, h / 6);
          }
        break;
    }
    place(a);
    g.clip(path);
    g.clearRect(0, 0, w, h);
    place(b);
  }
  g.restore();
}
function designedJoin(g, a, b, join, p) {
  if (!join.design || p <= 0 || p >= 1)
    return paintJoin(g, a, b, join.style, p);
  const [zoom, x, y] = join.design;
  const amount = (zoom / 100) * Math.sin(Math.PI * p),
    { width: w, height: h } = g.canvas;
  g.save();
  g.translate(-w * amount * (0.5 + x / 200), -h * amount * (0.5 + y / 200));
  g.scale(1 + amount, 1 + amount);
  paintJoin(g, a, b, join.style, p);
  g.restore();
}
function drawCut(g, pair, w, h) {
  const result = cutLayer(2, w, h);
  designedJoin(result, cutPads[0], cutPads[1], pair.b.join, pair.progress);
  g.drawImage(result.canvas, 0, 0);
}
symbols.cutIcon =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m5 8 14 8V8L5 16z"/></svg>';
let cutSession = null;
function cutButtons() {
  for (const el of all(".cutPoint")) el.remove();
  for (const { b } of cutPairs()) {
    if ((b.sequence || null) !== insideSequence || b.angleHidden) continue;
    if (!b.join && !cutSession) continue;
    const row = $('.lane[data-track="' + b.track + '"]');
    if (!row) continue;
    const button = document.createElement("button");
    button.className = "cutPoint" + (b.join ? " applied" : "");
    button.style.left = 85 + b.at * zoom + "px";
    button.innerHTML = icon("cutIcon");
    button.title = (b.join?.style || "Add transition") + " · " + fmt(b.at);
    button.setAttribute("aria-label", button.title);
    button.onclick = () =>
      cutSession ? cutSession.apply(b) : transitionLibrary(b);
    button.ondragover = (e) => {
      if (
        !cutSession ||
        !e.dataTransfer.types.includes("application/x-omega-transition")
      )
        return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      button.classList.add("over");
    };
    button.ondragleave = () => button.classList.remove("over");
    button.ondrop = (e) => {
      e.preventDefault();
      const style = e.dataTransfer.getData("application/x-omega-transition");
      if (cutSession && Object.values(cutStyles).flat().includes(style))
        cutSession.apply(b, style);
    };
    row.append(button);
  }
}
function transitionLibrary(incoming) {
  pause();
  cutSession?.close();
  const pairs = cutPairs();
  const dialog = document.createElement("dialog");
  dialog.id = "cutLibrary";
  dialog.setAttribute("aria-label", "Transitions");
  dialog.innerHTML = `<div class="row"><h2>Transitions</h2><div class="grow" id="cutHint" role="status"></div><button id="cutClose" aria-label="Close transitions">${icon("x")}</button></div>
  <div id="cutLayout"><section><div class="row" id="cutTabs"></div><div id="cutGrid"></div></section>
  <section><canvas id="cutPreview" width="420" height="224" aria-label="Transition preview"></canvas>
  <div class="row"><strong class="grow" id="cutName"></strong><button id="cutPlay">Pause</button></div>
  <label>Duration<input type="range" id="cutDuration" step=".05" min=".1" max="4"><output id="cutSeconds"></output></label>
  <label>Easing<select id="cutEase"></select></label><details id="cutDesign"><summary>Motion designer</summary></details>
  <div class="row"><input id="presetName" class="grow" maxlength="32" placeholder="Preset name" aria-label="Preset name"><button id="storeCut">Save preset</button></div>
  <div class="row"><select id="savedCuts" class="grow" aria-label="Saved presets"></select><button id="deleteCut">Delete</button></div>
  </section></div>
  <div class="row" id="cutBottom"><select class="grow" id="cutTarget" aria-label="Timeline cut"></select><button id="removeCut">Remove</button><button id="applyCut" class="primary">Apply</button></div>`;
  const cutTrigger =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  document.body.append(dialog);
  dialog.showModal();
  $("#cutClose").focus();
  const target = $("#cutTarget"),
    duration = $("#cutDuration"),
    ease = $("#cutEase"),
    hint = $("#cutHint"),
    saved = $("#savedCuts"),
    name = $("#presetName"),
    play = $("#cutPlay");
  const sample = (i) => {
    const a = document.createElement("canvas");
    a.width = 420;
    a.height = 224;
    const g = a.getContext("2d");
    scene(g, 420, 224, i, 1);
    if (i === 1) {
      g.fillStyle = "#10283e";
      for (let j = 0; j < 29; j++) {
        const y = 100 + Math.sin(j * 1.9) * 31;
        g.fillRect(15 * j, y, 14, 224 - y);
        g.fillStyle = "#edcb8d";
        for (let k = 0; k < 4; k++)
          g.fillRect(15 * j + 3, y + 6 + k * 10, 3, 4);
        g.fillStyle = "#10283e";
      }
    }
    return a;
  };
  const a = sample(0),
    b = sample(1);
  const defaults = { style: "Dissolve", duration: 0.6, ease: "Smooth" };
  let chosen =
    incoming ||
    pairs.find((p) => p.b === current())?.b ||
    pairs.slice().sort((x, y) => Math.abs(x.b.at - t) - Math.abs(y.b.at - t))[0]
      ?.b;
  let draft = { ...defaults, ...chosen?.join },
    group = "All",
    playingThumbs = !prefersStill();
  let start = performance.now(),
    last = 0,
    tiles = [];
  const help = pairs.length
    ? "Drag a style to a timeline cut or select a cut and apply."
    : "Place two videos, images or backgrounds edge to edge on the same track to add a transition.";
  function close() {
    document.removeEventListener("keydown", escape);
    document.removeEventListener("pointerdown", outside, true);
    window.removeEventListener("resize", sizePanel);
    if (dialog.open) dialog.close();
    dialog.remove();
    cutSession = null;
    cutButtons();
    if (cutTrigger?.isConnected && typeof cutTrigger.focus === "function")
      cutTrigger.focus();
  }
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  function escape(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }
  function outside(e) {
    if (
      !dialog.contains(e.target) &&
      !e.target.closest(".cutPoint") &&
      e.target !== $("#scroll")
    )
      close();
  }
  function sizePanel() {
    const space = $("#timeline").getBoundingClientRect().top;
    dialog.style.setProperty("--cut-space", Math.max(320, space - 16) + "px");
    dialog.style.maxHeight =
      Math.min(innerHeight - 24, Math.max(320, space - 16)) + "px";
  }
  function apply(clip, style = draft.style) {
    const pair = cutPairs().find((p) => p.b === clip);
    if (!pair) return;
    const join = { ...draft, style };
    if (!validJoin(join)) return;
    close();
    checkpoint();
    clip.join = join;
    selected = clip.id;
    t = clip.at;
    refresh();
  }
  cutSession = { apply, close };
  sizePanel();
  cutButtons();
  window.addEventListener("resize", sizePanel);
  document.addEventListener("keydown", escape);
  document.addEventListener("pointerdown", outside, true);
  $("#cutClose").onclick = close;
  $("#applyCut").onclick = () => apply(chosen);
  $("#removeCut").onclick = () => {
    if (!chosen?.join) return;
    close();
    checkpoint();
    delete chosen.join;
    refresh();
  };
  for (const { a, b } of pairs)
    target.add(
      new Option(
        fmt(b.at) +
          " · " +
          project.tracks[b.track] +
          " · " +
          label(a) +
          " → " +
          label(b),
        b.id,
      ),
    );
  if (chosen) target.value = chosen.id;
  else target.add(new Option("No adjacent clips", ""));
  target.disabled = $("#applyCut").disabled = !chosen;
  target.onchange = () => {
    chosen = pairs.find((p) => p.b.id === target.value).b;
    if (chosen.join) draft = { ...chosen.join };
    group = "All";
    grid();
    update();
  };
  for (const item of cutEases) ease.add(new Option(item, item));
  duration.oninput = () => {
    draft.duration = +duration.value;
    update();
  };
  ease.onchange = () => {
    draft.ease = ease.value;
    update();
  };
  play.onclick = () => {
    playingThumbs = !playingThumbs;
    update();
    if (playingThumbs) {
      start = performance.now();
      requestAnimationFrame(tickCuts);
    }
  };
  const designControls = ["Zoom pulse", "Focus X", "Focus Y"].map((name, i) =>
    rhythmSlider(
      $("#cutDesign"),
      "design" + i,
      name,
      i ? -100 : 0,
      100,
      1,
      0,
      () => {
        draft.design = designControls.map((field) => +field.value);
        if (!draft.design.some(Boolean)) delete draft.design;
        paint(0.5);
      },
    ),
  );
  function update() {
    designControls.forEach((field, i) => {
      field.value = draft.design?.[i] || 0;
      field.nextElementSibling.textContent = field.value;
    });
    duration.value = draft.duration;
    ease.value = draft.ease;
    $("#cutName").textContent = draft.style;
    $("#cutSeconds").textContent = draft.duration.toFixed(2) + "s";
    $("#removeCut").disabled = !chosen?.join;
    play.textContent = playingThumbs ? "Pause" : "Play";
    for (const tile of tiles)
      tile.button.setAttribute("aria-pressed", tile.style === draft.style);
    const pair = pairs.find((p) => p.b === chosen);
    const bound = pair && Math.min(pair.a.len, pair.b.len);
    hint.textContent =
      bound && draft.duration > bound
        ? "Limited to " + bound.toFixed(2) + "s by the shorter clip."
        : help;
    start = performance.now();
    paint(0.42);
  }
  function grid() {
    tiles = [];
    $("#cutGrid").replaceChildren();
    for (const btn of all("#cutTabs button"))
      btn.classList.toggle("active", group === btn.textContent);
    for (const style of group === "All"
      ? Object.values(cutStyles).flat()
      : cutStyles[group]) {
      const button = document.createElement("button"),
        pad = document.createElement("canvas");
      pad.width = 200;
      pad.height = 108;
      button.draggable = true;
      button.append(pad, style);
      button.onclick = () => {
        draft.style = style;
        update();
      };
      button.ondragstart = (e) => {
        e.dataTransfer.setData("application/x-omega-transition", style);
        e.dataTransfer.effectAllowed = "copy";
      };
      $("#cutGrid").append(button);
      tiles.push({ button, style, g: pad.getContext("2d") });
    }
  }
  for (const category of ["All", ...Object.keys(cutStyles)]) {
    const btn = document.createElement("button");
    btn.textContent = category;
    btn.onclick = () => {
      group = category;
      grid();
      update();
    };
    $("#cutTabs").append(btn);
  }
  let presets = [];
  try {
    const raw = JSON.parse(localStorage.getItem("omegaCutPresets") || "[]");
    if (Array.isArray(raw))
      presets = raw.filter(
        (p) => p && typeof p.name === "string" && validJoin(p.join),
      );
  } catch {}
  function list(id = "") {
    saved.replaceChildren(new Option("Saved presets", ""));
    presets.forEach((p, i) => saved.add(new Option(p.name, i)));
    saved.value = id;
    $("#deleteCut").disabled = id === "";
  }
  function persist(next, id) {
    try {
      localStorage.setItem("omegaCutPresets", JSON.stringify(next));
    } catch {
      hint.textContent = "Could not store presets on this device.";
      return;
    }
    presets = next;
    list(id);
  }
  $("#storeCut").onclick = () => {
    const title = name.value.trim();
    if (!title) {
      name.focus();
      hint.textContent = "Enter a preset name.";
      return;
    }
    if (presets.some((p) => p.name === title)) {
      hint.textContent = "Choose a new name or delete the existing preset.";
      return;
    }
    persist(
      [...presets, { name: title, join: { ...draft } }],
      String(presets.length),
    );
  };
  saved.onchange = () => {
    $("#deleteCut").disabled = saved.value === "";
    if (saved.value === "") return;
    const preset = presets[+saved.value];
    name.value = preset.name;
    draft = { ...preset.join };
    group = "All";
    grid();
    update();
  };
  $("#deleteCut").onclick = () => {
    if (saved.value !== "") {
      persist(
        presets.filter((_, i) => i !== +saved.value),
        "",
      );
      name.value = "";
    }
  };
  function paint(f) {
    for (const tile of tiles) {
      tile.g.clearRect(0, 0, 200, 108);
      paintJoin(tile.g, a, b, tile.style, cutEase(f, draft.ease));
    }
    const g = $("#cutPreview").getContext("2d");
    g.clearRect(0, 0, 420, 224);
    designedJoin(g, a, b, draft, cutEase(f, draft.ease));
  }
  function tickCuts(now) {
    if (!dialog.isConnected || !playingThumbs) return;
    if (now - last >= 40) {
      last = now;
      const d = draft.duration * 1000;
      paint(clamp((((now - start) % (d + 600)) - 300) / d, 0, 1));
    }
    requestAnimationFrame(tickCuts);
  }
  list();
  grid();
  update();
  if (playingThumbs) requestAnimationFrame(tickCuts);
  else paint(0.5);
}
