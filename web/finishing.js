// SPDX-License-Identifier: GPL-3.0-or-later
function wheels(c, panel) {
  const group = document.createElement("div");
  group.style = "display:flex;gap:8px";
  for (const [i, k] of ["lift", "gamma", "gain"].entries()) {
    const wheel = document.createElement("button");
    wheel.title = k + " · double-click to reset";
    wheel.setAttribute("aria-label", k + " colour wheel");
    wheel.className = "wheel";
    wheel.innerHTML = "<i></i>";
    const apply = (x, y) => {
      const r = Math.min(1, Math.hypot(x, y)),
        angle = Math.atan2(y, x);
      c[k] = [0, 1, 2].map(
        (j) =>
          (i ? 1 : 0) +
          Math.cos(angle - (j * 2 * Math.PI) / 3) * r * (i ? 0.5 : 0.2),
      );
      const sliders = panel
        .querySelectorAll(".row")
        [i].querySelectorAll("input");
      sliders.forEach((s, j) => (s.value = c[k][j]));
      wheel.firstChild.style.transform =
        "translate(" +
        Math.cos(angle) * r * 30 +
        "px," +
        Math.sin(angle) * r * 30 +
        "px)";
      draw();
    };
    const move = (e) => {
      const rect = wheel.getBoundingClientRect();
      apply(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        ((e.clientY - rect.top) / rect.height) * 2 - 1,
      );
    };
    let wx = 0,
      wy = 0,
      dragging = false,
      savedOnce = false;
    wheel.onpointerdown = (e) => {
      dragging = true;
      savedOnce = false;
      wheel.setPointerCapture(e.pointerId);
      wheel.onpointermove = (ev) => {
        if (!dragging) return;
        if (!savedOnce) {
          checkpoint();
          savedOnce = true;
        }
        move(ev);
      };
    };
    wheel.onpointerup = wheel.onpointercancel = () => {
      dragging = false;
      wheel.onpointermove = null;
      if (savedOnce) save();
    };
    wheel.onkeydown = (e) => {
      const step = e.shiftKey ? 0.01 : 0.05;
      if (["Backspace", "Delete", "Digit0"].includes(e.code)) {
        e.preventDefault();
        wx = wy = 0;
        edit(() => delete c[k]);
        wheel.firstChild.style.transform = "";
        return;
      }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code))
        return;
      e.preventDefault();
      if (e.code === "ArrowLeft") wx = clamp(wx - step, -1, 1);
      if (e.code === "ArrowRight") wx = clamp(wx + step, -1, 1);
      if (e.code === "ArrowUp") wy = clamp(wy - step, -1, 1);
      if (e.code === "ArrowDown") wy = clamp(wy + step, -1, 1);
      checkpoint();
      apply(wx, wy);
      scheduleSave();
    };
    wheel.ondblclick = () => {
      wx = wy = 0;
      edit(() => delete c[k]);
    };
    group.append(wheel);
  }
  panel.querySelector("summary").after(group);
}
function scopes(pixels, g) {
  g.fillStyle = "#7ff3d477";
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, b, c] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const y = 0.2126 * r + 0.7152 * b + 0.0722 * c;
    if (scopeMode === 1) g.fillRect(((i / 4) % 96) * 2, 63 - y * 0.24, 2, 1);
    else g.fillRect(100 + (c - y) * 0.16, 32 - (r - y) * 0.15, 1, 1);
  }
}
let scopeMode = 0;
const masteringBus = ac.createDynamicsCompressor();
const outputTrim = ac.createGain();
outputTrim.connect(meter);
let activeBus = "";
function configureBus(node, name) {
  const [threshold, ratio, attack, release] =
    name === "Dialogue"
      ? [-22, 4, 0.004, 0.2]
      : name === "Limit"
        ? [-4, 18, 0.001, 0.08]
        : [-15, 2, 0.025, 0.25];
  Object.assign(node.threshold, { value: threshold });
  node.ratio.value = ratio;
  node.attack.value = attack;
  node.release.value = release;
  node.knee.value = name === "Limit" ? 0 : 8;
}
function syncMaster() {
  outputTrim.gain.value = 10 ** ((project.trimDb || 0) / 20);
  const name = project.mastering || "Off";
  const identity = name === "Custom" ? project.dynamics : name;
  if (activeBus === identity) return;
  activeBus = identity;
  mix.disconnect();
  masteringBus.disconnect();
  if (name === "Custom" && validDynamics(project.dynamics)) {
    mix.connect(masteringBus);
    connectDynamics(ac, masteringBus, project.dynamics).connect(outputTrim);
  } else if (name === "Off") mix.connect(outputTrim);
  else {
    configureBus(masteringBus, name);
    mix.connect(masteringBus).connect(outputTrim);
  }
}
function matchAudio(a, b) {
  let peak = -1,
    best = 0;
  const minCount = Math.min(150, Math.floor(Math.min(a.length, b.length) / 2));
  if (minCount < 30) throw Error("Use a longer audio sample");
  for (
    let lag = Math.max(-1500, minCount - b.length);
    lag <= Math.min(1500, a.length - minCount);
    lag++
  ) {
    let x = 0,
      y = 0,
      xy = 0,
      xx = 0,
      yy = 0,
      n = 0;
    for (
      let i = Math.max(0, lag);
      i < Math.min(a.length, b.length + lag);
      i++
    ) {
      const u = a[i],
        v = b[i - lag];
      x += u;
      y += v;
      xy += u * v;
      xx += u * u;
      yy += v * v;
      n++;
    }
    const score =
      (n * xy - x * y) / Math.sqrt((n * xx - x * x) * (n * yy - y * y) + 1e-15);
    if (score > peak) {
      peak = score;
      best = lag;
    }
  }
  if (peak < 0.55) throw Error("No confident sync match");
  return best / 100;
}
async function syncCameras() {
  pause();
  const reference = current(),
    cameras = project.clips.filter((c) => c.kind === "video");
  if (!cameras.includes(reference) || cameras.length < 2)
    throw Error("Select a reference camera and add another video");
  async function energy(c) {
    const pcm = await decoded({ ...c, len: Math.min(c.len, 45) });
    const bins = new Float32Array(Math.floor(pcm.length / 160));
    for (let i = 0; i < bins.length * 160; i++)
      bins[Math.floor(i / 160)] += pcm[i] ** 2;
    return bins;
  }
  const ref = await energy(reference),
    starts = [];
  for (const c of cameras)
    starts.push(c === reference ? 0 : matchAudio(ref, await energy(c)));
  const shift = Math.max(reference.at, -Math.min(...starts));
  edit(() => {
    project.magnetic = false;
    cameras.forEach((c, i) => {
      c.at = shift + starts[i];
      if (c !== reference) c.volume = 0;
    });
    t = shift;
  });
  toast("Aligned cameras using their soundtracks");
}
const layerBlends = [
  "source-over",
  "screen",
  "multiply",
  "overlay",
  "difference",
  "lighter",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
];
const blends = [
  ...layerBlends,
  "destination-in",
  "Alpha matte",
  "Alpha inverted",
  "Luma matte",
  "Luma inverted",
];
const surfaces = new Map();
function layer(id) {
  let pad = surfaces.get(id);
  if (!pad) {
    pad = document.createElement("canvas");
    surfaces.set(id, pad);
  }
  if (pad.width !== canvas.width || pad.height !== canvas.height) {
    pad.width = canvas.width;
    pad.height = canvas.height;
  }
  return pad.getContext("2d");
}
function outputGraph(graph) {
  for (const [i, n] of graph.entries()) {
    const surface = layer("N" + i);
    surface.drawImage(layer(n.a).canvas, 0, 0);
    if (/^(Alpha|Luma) /.test(n.mode))
      luminanceMatte(surface, layer(n.b).canvas, n.mode, n.opacity);
    else {
      surface.globalCompositeOperation = n.mode;
      surface.globalAlpha = n.opacity;
      surface.drawImage(layer(n.b).canvas, 0, 0);
    }
    surface.globalAlpha = 1;
    surface.globalCompositeOperation = "source-over";
  }
  ctx.drawImage(layer("N" + (graph.length - 1)).canvas, 0, 0);
}
function validGraph(graph, count) {
  return (
    Array.isArray(graph) &&
    graph.length <= 10 &&
    graph.every((n, i) => {
      const refs = [
        ...Array.from({ length: count }, (_, j) => "T" + j),
        ...Array.from({ length: i }, (_, j) => "N" + j),
      ];
      return (
        refs.includes(n.a) &&
        refs.includes(n.b) &&
        blends.includes(n.mode) &&
        Number.isFinite(n.opacity) &&
        n.opacity >= 0 &&
        n.opacity <= 1
      );
    })
  );
}
function nodeStudio() {
  pause();
  const graph = structuredClone(project.graph || []);
  const hasAdj = project.clips.some((c) => c.adjustment);
  modal(
    "Layer compositor",
    (hasAdj
      ? '<p class="warnText">Enabling a layer graph disables adjustment layers until the graph is cleared.</p>'
      : "") +
      '<p>Connect two tracks or earlier nodes. The last node is the picture output. Audio tracks are mixed independently.</p><canvas class="compositeView" id="graphView" aria-label="Graph preview"></canvas><p>Matte modes use the second input to reveal the first.</p><div id="graph"></div><div class="row"><button id="more">Add blend</button><button id="less">Remove last</button><button class="primary" id="connect">Apply</button></div>',
  );
  restoreComposite();
  const preview = () => compositePreview($("#graphView"), { graph });
  const display = () => {
    const host = $("#graph");
    host.replaceChildren();
    graph.forEach((n, i) => {
      const row = document.createElement("div");
      row.className = "row";
      row.textContent = "N" + i;
      const sources = Object.fromEntries(
        project.tracks.map((s, j) => ["T" + j, s]),
      );
      for (let j = 0; j < i; j++) sources["N" + j] = "N" + j;
      for (const k of ["a", "b", "mode"]) {
        const select = document.createElement("select");
        for (const [v, label] of Object.entries(
          k === "mode"
            ? Object.fromEntries(blends.map((x) => [x, x]))
            : sources,
        ))
          select.add(new Option(label, v));
        select.value = n[k];
        select.setAttribute("aria-label", "Node " + i + " " + k);
        select.onchange = () => {
          n[k] = select.value;
          preview();
        };
        row.append(select);
      }
      const opacity = document.createElement("input");
      opacity.type = "range";
      opacity.value = n.opacity * 100;
      opacity.setAttribute("aria-label", "Node " + i + " opacity");
      opacity.oninput = () => {
        n.opacity = opacity.value / 100;
        preview();
      };
      row.append(opacity);
      host.append(row);
    });
    preview();
  };
  $("#more").onclick = () => {
    if (graph.length >= 10) return;
    graph.push({
      a: graph.length ? "N" + (graph.length - 1) : "T0",
      b: "T" + Math.min(graph.length + 1, project.tracks.length - 1),
      mode: "source-over",
      opacity: 1,
    });
    display();
  };
  $("#less").onclick = () => {
    graph.pop();
    display();
  };
  $("#connect").onclick = () => {
    edit(() => (project.graph = graph));
    $("#modal").close();
  };
  display();
}
function graphic(name) {
  const c = {
    ...baseClip("text", t, 2, 3),
    text: name,
    graphic: name,
    transition: "Slide",
    font: 5,
    y: 26,
  };
  if (name === "Countdown") {
    c.y = 0;
    c.font = 17;
    c.transition = "Zoom";
  }
  add(c);
}
function pluginImport(p) {
  if (
    !Array.isArray(p.effects) ||
    !p.effects.length ||
    p.effects.length > 24 ||
    typeof p.name !== "string" ||
    typeof p.license !== "string"
  )
    throw Error("Invalid plug-in manifest");
  for (const item of p.effects)
    if (!validateChain(item.nodes) || typeof item.name !== "string")
      throw Error("Invalid effect");
  let list = [];
  try {
    const parsed = JSON.parse(localStorage.effectPacks || "[]");
    if (Array.isArray(parsed)) list = parsed;
  } catch {}
  try {
    localStorage.effectPacks = JSON.stringify([
      ...list.filter((x) => x.name !== p.name),
      p,
    ]);
  } catch {}
  toast("Installed " + p.name);
}
function pluginMenu() {
  modal(
    "Extensions",
    '<p>Import a Motion plug-in JSON file through Media. Select a clip, then choose an effect here.</p><div id="plugins"></div>',
  );
  let packs = [];
  try {
    const parsed = JSON.parse(localStorage.effectPacks || "[]");
    if (Array.isArray(parsed)) packs = parsed;
  } catch {}
  for (const pack of packs) {
    const caption = document.createElement("h3");
    caption.textContent = pack.name + " · " + pack.license;
    $("#plugins").append(caption);
    for (const item of pack.effects) {
      const btn = document.createElement("button");
      btn.textContent = item.name;
      btn.onclick = () => {
        if (!current()) return;
        edit(() => (current().nodes = structuredClone(item.nodes)));
        $("#modal").close();
      };
      $("#plugins").append(btn);
    }
  }
}
