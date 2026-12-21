// SPDX-License-Identifier: GPL-3.0-or-later
const mediaRules = [
  "All media",
  "On timeline",
  "Unused",
  "Used twice or more",
  "With proxy",
  "Needs proxy",
  "Vertical",
  "Landscape",
];
let binRule = mediaRules[0];
function validBins(bins) {
  return (
    Array.isArray(bins) &&
    bins.length <= 50 &&
    bins.every(
      (b) =>
        b &&
        typeof b.name === "string" &&
        b.name.length <= 32 &&
        typeof b.query === "string" &&
        b.query.length <= 200 &&
        mediaRules.includes(b.rule) &&
        ["All", "Image", "Video", "Audio"].includes(b.kind),
    )
  );
}
function smartBin(controls, query, kind, refreshBin) {
  const box = document.createElement("div");
  box.id = "smartBin";
  box.innerHTML =
    '<select aria-label="Smart collection" id="collection"></select><button id="editBins" title="Manage smart collections" aria-label="Manage smart collections">' +
    icon("folders") +
    "</button>";
  controls.after(box);
  const choices = $("#collection");
  const rules = document.createElement("optgroup");
  rules.label = "Live filters";
  for (const name of mediaRules) rules.append(new Option(name, name));
  choices.append(rules);
  const saved = document.createElement("optgroup");
  saved.label = "Saved collections";
  for (const [i, item] of (project.collections || []).entries())
    saved.append(new Option(item.name, "saved-" + i));
  if (saved.children.length) choices.append(saved);
  choices.value = binRule;
  choices.onchange = () => {
    const v = choices.value;
    if (v.startsWith("saved-")) {
      const item = project.collections[+v.slice(6)];
      kind.value = item.kind;
      query.value = item.query;
      binRule = item.rule;
    } else binRule = v;
    refreshBin();
  };
  for (const field of [query, kind])
    field.addEventListener("input", () => (choices.value = binRule));
  $("#editBins").onclick = () => {
    modal(
      "Smart collections",
      '<p id="ruleSummary"></p><div class="row"><input class="grow" placeholder="Collection name" maxlength="32" id="binTitle"><button id="storeBin" class="primary">Save</button></div><section id="savedBins"></section>',
    );
    $("#ruleSummary").textContent = [binRule, kind.value, query.value.trim()]
      .filter(Boolean)
      .join(" · ");
    const bins = project.collections || [];
    $("#storeBin").onclick = () => {
      const name = $("#binTitle").value.trim();
      if (!name || bins.some((b) => b.name === name))
        return toast("Enter a unique name");
      if (bins.length >= 50 || query.value.length > 200)
        return toast("Limit 50 collections and 200 search characters");
      edit(
        () =>
          (project.collections = [
            ...bins,
            { name, rule: binRule, kind: kind.value, query: query.value },
          ]),
      );
      $("#modal").close();
    };
    for (const item of bins) {
      const row = document.createElement("div"),
        label = document.createElement("span"),
        remove = document.createElement("button");
      row.className = "row";
      label.className = "grow";
      label.textContent = item.name + " · " + item.rule;
      remove.textContent = "Remove";
      remove.onclick = () => {
        edit(() => (project.collections = bins.filter((b) => b !== item)));
        $("#modal").close();
      };
      row.append(label, remove);
      $("#savedBins").append(row);
    }
  };
  const uses = new Map();
  for (const c of project.clips)
    if (c.asset) uses.set(c.asset, (uses.get(c.asset) || 0) + 1);
  return (a) => {
    const n = uses.get(a.id) || 0;
    switch (binRule) {
      case "On timeline":
        return n > 0;
      case "Unused":
        return !n;
      case "Used twice or more":
        return n >= 2;
      case "With proxy":
        return !!a.preview;
      case "Needs proxy":
        return a.kind === "video" && !a.preview;
      case "Vertical":
      case "Landscape": {
        if (a.kind === "audio") return false;
        const w = a.el.videoWidth || a.el.naturalWidth,
          h = a.el.videoHeight || a.el.naturalHeight;
        return binRule === "Vertical" ? h > w : w > h;
      }
      default:
        return true;
    }
  };
}

// Two smooth ramps around a constant-speed hold. The editor integrates
// these rates to preserve the trimmed source span.
function rampPoints(outer, inner, centre, hold) {
  const a = centre - hold / 2,
    b = centre + hold / 2;
  const keys = [];
  for (let i = 0; i <= 10; i++) {
    const x = i / 10,
      f = x * x * (3 - 2 * x);
    keys.push([a * x, outer + (inner - outer) * f]);
  }
  for (let i = hold ? 0 : 1; i <= 10; i++) {
    const x = i / 10,
      f = x * x * (3 - 2 * x);
    keys.push([i === 10 ? 1 : b + x * (1 - b), inner + (outer - inner) * f]);
  }
  return keys;
}
function rampDesigner(c, build) {
  const panel = document.createElement("details");
  panel.id = "rampDesigner";
  panel.innerHTML =
    '<summary>Ramp builder</summary><section id="rampInputs"></section><button class="wide" id="buildRamp">Load into curve editor</button><section id="slowFlow"><label><input type="checkbox" id="slowEnabled">Optical flow for offline MP4</label><label>Source fps<input id="slowFPS" type="number" min="1" max="240" step=".001"></label><small>Enter the original frame rate. Preview uses standard playback.</small></section>';
  $("#speedPresets").after(panel);
  const slider = (id, title, min, max, step, value) =>
    rhythmSlider($("#rampInputs"), id, title, min, max, step, value, () => {});
  const outer = slider("outerRate", "Edge speed ×", 0.25, 3, 0.05, 1.5);
  const inner = slider("innerRate", "Centre speed ×", 0.25, 3, 0.05, 0.25);
  const centre = slider("rampCentre", "Centre (%)", 25, 75, 1, 50);
  const hold = slider("rampHold", "Hold (%)", 0, 45, 1, 20);
  $("#buildRamp").onclick = () =>
    build(
      rampPoints(
        +outer.value,
        +inner.value,
        +centre.value / 100,
        +hold.value / 100,
      ),
    );
  $("#slowFlow").hidden = c.kind !== "video";
  $("#slowFPS").value = c.flowFPS || 30;
  $("#slowEnabled").checked = !!c.flowFPS;
}

const lightLooks = {
  "Golden hour": [18, 16, 75, 60, "#ffb05e"],
  Moonlight: [80, 18, 84, 48, "#7dbaff"],
  "Studio key": [52, 34, 48, 42, "#fff2d9"],
  "Neon edge": [96, 58, 55, 74, "#fc50bf"],
  Vignette: [50, 50, 68, 68, "#000000"],
};
function validLight(v) {
  return (
    v &&
    Object.hasOwn(lightLooks, v.name) &&
    [v.x, v.y, v.amount, v.radius].every(
      (n) => Number.isFinite(n) && n >= 0 && n <= 100,
    ) &&
    v.radius >= 5 &&
    typeof v.tint === "string" &&
    /^#[0-9a-f]{6}$/i.test(v.tint)
  );
}
function lightSampler(v, w, h) {
  const cx = (w * v.x) / 100,
    cy = (h * v.y) / 100,
    r = (Math.max(w, h) * v.radius) / 100;
  const colour = parseInt(v.tint.slice(1), 16);
  const rgb = [colour >> 16, (colour >> 8) & 255, colour & 255];
  const vignette = v.name === "Vignette";
  return (data, i, x, y, mix) => {
    const q = clamp(((x - cx) ** 2 + (y - cy) ** 2) / (r * r), 0, 1);
    const f = (1 - q) ** 2;
    const strength = ((vignette ? 1 - f : f) * mix * v.amount) / 100;
    for (let j = 0; j < 3; j++) {
      const a = data[i + j];
      const target = vignette
        ? rgb[j]
        : 255 - ((255 - a) * (255 - rgb[j])) / 255;
      data[i + j] = a + (target - a) * strength;
    }
  };
}
function lightingPanel(fields, draft, slider, show, update) {
  const grid = document.createElement("div");
  grid.id = "lightLooks";
  fields.append(grid);
  for (const [name, [x, y, radius, amount, tint]] of Object.entries(
    lightLooks,
  )) {
    const button = document.createElement("button");
    button.textContent = name;
    button.setAttribute("aria-pressed", draft.light?.name === name);
    button.style.setProperty("--light", tint);
    button.onclick = () => {
      draft.light = { name, x, y, radius, amount, tint };
      show();
    };
    grid.append(button);
  }
  const v = draft.light;
  if (!v) return;
  for (const [key, label] of [
    ["amount", "Intensity"],
    ["radius", "Radius"],
    ["x", "Light X"],
    ["y", "Light Y"],
  ])
    slider(
      fields,
      label,
      key === "radius" ? 5 : 0,
      100,
      1,
      v[key],
      (n) => (v[key] = n),
    );
  const row = document.createElement("label");
  row.innerHTML =
    'Light colour<input type="color" id="lightTint"><button id="removeLight">Remove</button>';
  fields.append(row);
  $("#lightTint").value = v.tint;
  $("#lightTint").oninput = (e) => {
    v.tint = e.target.value;
    update();
  };
  $("#removeLight").onclick = () => {
    delete draft.light;
    show();
  };
}

function groupCentre(boxes) {
  if (!boxes.length) return;
  const centre = (start, size) =>
    (Math.min(...boxes.map((b) => b[start])) +
      Math.max(...boxes.map((b) => b[start] + b[size]))) /
    2;
  return { x: centre("x", "width"), y: centre("y", "height") };
}
function detectGroup(pad) {
  const boxes = faceModel
    .detect(pad)
    .detections.map(({ boundingBox: b }) => ({
      x: (100 * b.originX) / pad.width,
      y: (100 * b.originY) / pad.height,
      width: (100 * b.width) / pad.width,
      height: (100 * b.height) / pad.height,
    }));
  return groupCentre(boxes);
}
