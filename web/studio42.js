// SPDX-License-Identifier: GPL-3.0-or-later
function opticalJoin(g, a, b, style, p, w, h) {
  const pulse = Math.sin(Math.PI * p);
  g.drawImage(a, 0, 0, w, h);
  if (style === "Clock wipe") {
    g.beginPath();
    g.moveTo(w / 2, h / 2);
    g.arc(
      w / 2,
      h / 2,
      Math.hypot(w, h) / 2,
      -Math.PI / 2,
      Math.PI * (2 * p - 0.5),
    );
    g.clip();
    g.clearRect(0, 0, w, h);
    g.drawImage(b, 0, 0, w, h);
  } else if (style === "Prism split") {
    for (let i = 0; i < 12; i++) {
      const y = Math.floor((i * h) / 12),
        bottom = Math.floor(((i + 1) * h) / 12);
      const f = clamp(p * 1.55 - (0.55 * i) / 11, 0, 1);
      g.save();
      g.beginPath();
      g.rect(0, y, w, bottom - y);
      g.clip();
      g.drawImage(b, (i % 2 ? 1 : -1) * (1 - f) * w, 0, w, h);
      g.restore();
    }
  } else if (style === "Lens pulse") {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      const scale = 1 + pulse * (0.08 + i * 0.04);
      g.globalAlpha = (1 - p) / (i + 1 - p);
      g.drawImage(
        a,
        (w * (1 - scale)) / 2,
        (h * (1 - scale)) / 2,
        w * scale,
        h * scale,
      );
      g.globalAlpha = p / (i + 1);
      g.drawImage(
        b,
        (w * (1 - scale)) / 2,
        (h * (1 - scale)) / 2,
        w * scale,
        h * scale,
      );
    }
  } else {
    const x = (1.6 * p - 0.3) * w;
    g.save();
    g.beginPath();
    g.rect(0, 0, w * p, h);
    g.clip();
    g.drawImage(b, 0, 0, w, h);
    g.restore();
    const light = g.createLinearGradient(x - 0.3 * w, 0, x + 0.3 * w, 0);
    light.addColorStop(0, "#507bff00");
    light.addColorStop(0.5, "#fffbe5");
    light.addColorStop(1, "#ff907000");
    g.fillStyle = light;
    g.globalAlpha = pulse;
    g.fillRect(0, 0, w, h);
  }
}
// Suppress isolated confidence spikes without averaging across a straight edge.
function cleanMatte(score, amount) {
  if (!amount) return score;
  const out = score.slice(),
    n = 256;
  for (let y = 1; y < n - 1; y++)
    for (let x = 1; x < n - 1; x++) {
      const i = y * n + x,
        a = score[i - 1],
        b = score[i + 1],
        c = score[i - n],
        d = score[i + n];
      const mid =
        (a + b + c + d - Math.min(a, b, c, d) - Math.max(a, b, c, d)) / 2;
      out[i] += ((mid - score[i]) * amount) / 100;
    }
  return out;
}

function motionGraph(c) {
  const draft = structuredClone(c);
  const keys = draft.keyframes;
  modal(
    "Motion graph",
    '<label>Property<select id="graphProp"></select></label><canvas id="graphPad" width="800" height="360" aria-label="Motion over clip time"></canvas><p>Drag a point to change its time and value. Use the fields for precise adjustments.</p><label>Key<select id="graphIndex"></select></label><label>Time (s)<input type="number" step=".01" id="graphTime"></label><label>Value<input type="number" step=".01" id="graphValue"></label><div class="row"><button id="graphBack">Cancel</button><button class="primary grow" id="graphApply">Apply motion</button></div>',
  );
  const pad = $("#graphPad"),
    g = pad.getContext("2d"),
    prop = $("#graphProp"),
    index = $("#graphIndex"),
    time = $("#graphTime"),
    value = $("#graphValue");
  const ranges = {
    x: ["Position X", -200, 200],
    y: ["Position Y", -200, 200],
    scale: ["Scale", 1, 500],
    angle: ["Rotation", -360, 360],
    opacity: ["Opacity", 0, 100],
  };
  for (const [id, [label]] of Object.entries(ranges))
    prop.add(new Option(label, id));
  keys.forEach((k, i) => index.add(new Option(String(i + 1), i)));
  const x = (k) => 24 + (752 * k.time) / c.len;
  function paint() {
    const name = prop.value,
      [, lo, hi] = ranges[name],
      key = keys[+index.value];
    const y = (v) => 336 - (312 * (v - lo)) / (hi - lo);
    time.value = +key.time.toFixed(4);
    value.value = +key[name].toFixed(3);
    g.clearRect(0, 0, 800, 360);
    g.strokeStyle = "#8494bb55";
    g.lineWidth = 2;
    for (let i = 0; i < 4; i++) g.strokeRect(24, 24 + 78 * i, 752, 78);
    g.beginPath();
    for (let i = 0; i <= 240; i++)
      g.lineTo(24 + (752 * i) / 240, y(motion(draft, (c.len * i) / 240)[name]));
    g.strokeStyle = "#53b6ff";
    g.lineWidth = 5;
    g.stroke();
    for (const k of keys) {
      g.beginPath();
      g.arc(x(k), y(k[name]), k === key ? 15 : 10, 0, 2 * Math.PI);
      g.fillStyle = k === key ? "#ffd573" : "#e4eaff";
      g.fill();
    }
  }
  function update(t, v) {
    const i = +index.value,
      k = keys[i],
      [, min, max] = ranges[prop.value];
    if (Number.isFinite(t) && t !== k.time) {
      const lo = Math.max(0, (keys[i - 1]?.time ?? -1) + 0.0001),
        hi = Math.min(c.len, (keys[i + 1]?.time ?? Infinity) - 0.0001);
      if (lo <= hi) k.time = clamp(t, lo, hi);
    }
    if (Number.isFinite(v)) k[prop.value] = clamp(v, min, max);
    paint();
  }
  time.onchange = () => update(time.valueAsNumber, NaN);
  value.onchange = () => update(NaN, value.valueAsNumber);
  index.onchange = prop.onchange = paint;
  pad.onpointerdown = (e) => {
    const rect = pad.getBoundingClientRect();
    const pos = (ev) => ((ev.clientX - rect.left) * 800) / rect.width;
    index.value = keys.reduce(
      (best, k, i) =>
        Math.abs(x(k) - pos(e)) < Math.abs(x(keys[best]) - pos(e)) ? i : best,
      0,
    );
    pad.setPointerCapture(e.pointerId);
    paint();
    pad.onpointermove = (ev) => {
      if (!pad.hasPointerCapture(ev.pointerId)) return;
      const [, lo, hi] = ranges[prop.value];
      update(
        Math.round(((pos(ev) - 24) * c.len * deskPrefs.fps) / 752) /
          deskPrefs.fps,
        hi -
          ((((ev.clientY - rect.top) * 360) / rect.height - 24) * (hi - lo)) /
            312,
      );
    };
  };
  $("#graphBack").onclick = numericKeys;
  $("#graphApply").onclick = () => {
    if (current() !== c) return;
    edit(() => {
      c.keyframes = keys;
      t = c.at + clamp(keys[+index.value].time, 0, c.len);
    });
    $("#modal").close();
  };
  paint();
}

function mixScenes() {
  const section = document.createElement("section");
  section.id = "mixScenes";
  $("#buses").before(section);
  for (const slot of ["A", "B"]) {
    const store = document.createElement("button"),
      load = document.createElement("button");
    store.textContent = "Store " + slot;
    load.textContent = "Recall " + slot;
    load.disabled = !project.mixScenes?.[slot];
    store.onclick = () => {
      setMix(() => {
        const scene = { master: project.master };
        for (const field of ["levels", "balance", "audioMuted", "audioSolo"])
          scene[field] = [...(project[field] || [])];
        project.mixScenes = { ...project.mixScenes, [slot]: scene };
      });
      load.disabled = false;
      toast("Stored mix " + slot);
    };
    load.onclick = () => {
      const scene = project.mixScenes[slot];
      setMix(() => {
        project.master = clamp(scene.master, 0, 150);
        for (const field of ["levels", "balance", "audioMuted", "audioSolo"])
          project[field] = scene[field].slice(0, project.tracks.length);
      });
      mixing();
    };
    section.append(store, load);
  }
}
function validMixScenes(scenes) {
  return (
    scenes &&
    typeof scenes === "object" &&
    !Array.isArray(scenes) &&
    Object.entries(scenes).every(
      ([slot, s]) =>
        ["A", "B"].includes(slot) &&
        s &&
        Number.isFinite(s.master) &&
        ["levels", "balance", "audioMuted", "audioSolo"].every(
          (k) =>
            Array.isArray(s[k]) &&
            s[k].every(
              (v) =>
                v == null ||
                (k.startsWith("audio")
                  ? typeof v === "boolean"
                  : Number.isFinite(v)),
            ),
        ),
    )
  );
}
function gainField(row, i, slider) {
  const field = document.createElement("input");
  field.type = "number";
  field.min = -80;
  field.max = 6.02;
  field.step = "any";
  field.className = "gainDb";
  field.setAttribute("aria-label", project.tracks[i] + " gain in dB");
  const sync = () => {
    field.value = +slider.value
      ? +(20 * Math.log10(+slider.value / 100)).toFixed(2)
      : -80;
  };
  slider.step = "any";
  slider.value = 100 * trackGain(i, true);
  row.querySelector("output").textContent = (+slider.value).toFixed(1) + "%";
  slider.oninput = () => {
    sync();
    row.querySelector("output").textContent = (+slider.value).toFixed(1) + "%";
  };
  field.onchange = () => {
    if (!Number.isFinite(field.valueAsNumber)) return sync();
    const db = clamp(+field.value, -80, 6.02);
    slider.value = db <= -80 ? 0 : 100 * 10 ** (db / 20);
    slider.oninput();
    slider.onchange();
  };
  const label = document.createElement("label");
  label.append(field, "dB");
  row.lastElementChild.before(label);
  sync();
}
function dockPreferences() {
  const controls = document.createElement("section");
  controls.id = "dockPrefs";
  controls.innerHTML =
    '<label>Shortcuts<select id="dockPlace"><option>Above preview</option><option>Below preview</option></select></label><label>Active tools<select id="dockGroup"></select></label><details><summary>Visible tool groups</summary><div id="dockGroups"></div></details>';
  $("#laneSize").parentElement.before(controls);
  const position = $("#dockPlace"),
    start = $("#dockGroup");
  position.value = localStorage.dockPlace || "Above preview";
  position.onchange = () => {
    localStorage.dockPlace = position.value;
    applyDock();
  };
  start.add(new Option("Collapsed", "Closed"));
  for (const [name] of workflowGroups) {
    const label = document.createElement("label"),
      check = document.createElement("input");
    check.type = "checkbox";
    check.value = name;
    check.checked = !$("#mode" + name).hidden;
    label.append(check, name);
    $("#dockGroups").append(label);
    if (check.checked) start.add(new Option(name, name));
    check.onchange = () => {
      const groups = all("#dockGroups input:checked").map((x) => x.value);
      if (!groups.length) {
        check.checked = true;
        return;
      }
      localStorage.dockGroups = JSON.stringify(groups);
      if (!groups.includes(localStorage.workMode))
        localStorage.workMode = "Closed";
      applyDock();
      start.length = 1;
      for (const group of groups) start.add(new Option(group, group));
      start.value = localStorage.workMode;
    };
  }
  start.value = localStorage.workMode;
  start.onchange = () => {
    localStorage.workMode = start.value;
    applyDock();
  };
}
function applyDock() {
  const dock = $("#workDock");
  if (!dock) return;
  let groups;
  try {
    groups = JSON.parse(localStorage.dockGroups);
  } catch {}
  if (
    !Array.isArray(groups) ||
    !workflowGroups.some(([name]) => groups.includes(name))
  )
    groups = workflowGroups.map((x) => x[0]);
  for (const [name] of workflowGroups)
    $("#mode" + name).hidden = !groups.includes(name);
  const mode = groups.includes(localStorage.workMode)
    ? localStorage.workMode
    : "Closed";
  dock.showGroup(mode);
  if (localStorage.dockPlace === "Below preview") $("#viewer").append(dock);
  else $("#monitorBar").before(dock);
}
