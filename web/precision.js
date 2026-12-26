// SPDX-License-Identifier: GPL-3.0-or-later
function snapTargets(clip, length) {
  const points = [0];
  if (snapConfig.playhead) points.push(t);
  if (snapConfig.markers)
    for (const m of project.markers || []) points.push(m.time);
  for (const other of project.clips) {
    if (
      (other.sequence || null) !== (clip.sequence || null) ||
      other === clip ||
      (length && !project.magnetic && clip.group && other.group === clip.group)
    )
      continue;
    if (snapConfig.edges) points.push(other.at, other.at + other.len);
    if (snapConfig.beats)
      for (const beat of other.beats || [])
        if (beat >= 0 && beat <= other.len) points.push(other.at + beat);
    if (snapConfig.keys)
      for (const k of other.keyframes || [])
        if (k.time >= 0 && k.time <= other.len) points.push(other.at + k.time);
  }
  return points.sort((a, b) => a - b);
}
function nearestEdge(value, clip, length = 0, bypass = false, targets) {
  const line = $("#snapLine");
  line.hidden = true;
  if (!snap || bypass) return value;
  targets ??= snapTargets(clip, length);
  let distance = snapConfig.radius / zoom,
    result = snapConfig.frames
      ? Math.round(value * deskPrefs.fps) / deskPrefs.fps
      : value;
  for (const offset of length ? [0, length] : [0]) {
    let lo = 0,
      hi = targets.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (targets[mid] < value + offset) lo = mid + 1;
      else hi = mid;
    }
    for (const index of [lo - 1, lo]) {
      const point = targets[index],
        candidate = point - offset,
        delta = Math.abs(value - candidate);
      if (candidate >= 0 && delta < distance) {
        distance = delta;
        result = candidate;
        line.hidden = false;
        line.style.left = 85 + point * zoom + "px";
      }
    }
  }
  return result;
}
function trimHandles(el, c) {
  if (c.id !== selected || c.len * zoom < 42) return;
  for (const left of [true, false]) {
    const handle = document.createElement("i");
    handle.className = "trimEdge " + (left ? "trimStart" : "trimEnd");
    handle.title = left ? "Drag right to trim start" : "Drag left to trim end";
    el.append(handle);
    handle.onpointerdown = (e) => {
      e.stopPropagation();
      if (rendering) return;
      pause();
      handle.setPointerCapture(e.pointerId);
      const start = c.at,
        finish = c.at + c.len;
      const targets = snapTargets(c, 0);
      let edge = left ? start : finish;
      const hint = document.createElement("output");
      hint.className = "trimHint";
      el.append(hint);
      handle.onpointermove = (ev) => {
        const delta = (ev.clientX - e.clientX) / zoom;
        const proposed = nearestEdge(
          (left ? start : finish) + delta,
          c,
          0,
          ev.altKey,
          targets,
        );
        const min = Math.min(c.len, 0.05);
        edge = left
          ? clamp(proposed, start, finish - min)
          : clamp(proposed, start + min, finish);
        const duration = left ? finish - edge : edge - start;
        hint.textContent = fmt(duration);
        el.style.left = 85 + (left ? edge : start) * zoom + "px";
        el.style.width = Math.max(8, duration * zoom) + "px";
      };
      handle.onpointerup = () => {
        if (edge <= start + 0.04 || edge >= finish - 0.04) return lanes();
        t = edge;
        split(left ? "in" : "out");
      };
      handle.onpointercancel = () => lanes();
    };
  }
}
function curvePanel(c) {
  const box = document.createElement("section");
  box.id = "motionCurve";
  box.innerHTML =
    '<label>Easing<select id="easeStyle"><option>Linear</option><option>Ease in</option><option>Ease out</option><option>Ease both</option><option>Anticipate</option><option>Overshoot</option><option>Back in and out</option><option>Custom</option></select></label><svg viewBox="0 0 300 138" aria-label="Motion progress over time"><path d="M15 41H285V97H15Z M15 69H285 M150 12V126" stroke="currentColor" opacity=".2" fill="none"/><path id="tangents" stroke="#afa9de" stroke-dasharray="4 4" fill="none"/><path id="easingPath" stroke="#509bff" stroke-width="3" fill="none"/><circle cx="105" r="8" fill="#edab5b"/><circle cx="195" r="8" fill="#ba87ff"/></svg><small>Drag either handle vertically. This curve applies between all keys on this clip.</small>';
  $("#keyList").before(box);
  const style = $("#easeStyle"),
    svg = box.querySelector("svg");
  const presets = {
    Linear: [1 / 3, 2 / 3],
    "Ease in": [0, 0.33],
    "Ease out": [0.67, 1],
    "Ease both": [0, 1],
    Anticipate: [-0.5, 0.45],
    Overshoot: [0.55, 1.5],
    "Back in and out": [-0.5, 1.5],
  };
  let values = c.smooth ? [...(c.curve || [0, 1])] : presets.Linear.slice();
  const segment = document.createElement("select");
  segment.id = "easeSegment";
  segment.setAttribute("aria-label", "Keyframe interval");
  segment.add(new Option("Clip default", ""));
  c.keyframes
    .slice(0, -1)
    .forEach((k, i) =>
      segment.add(
        new Option(fmt(k.time) + " → " + fmt(c.keyframes[i + 1].time), i),
      ),
    );
  const reset = document.createElement("button");
  reset.textContent = "Use clip default";
  reset.disabled = true;
  const row = document.createElement("div");
  row.className = "row";
  row.append(segment, reset);
  box.prepend(row);
  const key = () => (segment.value === "" ? null : c.keyframes[+segment.value]);
  segment.onchange = () => {
    reset.disabled = !key();
    values = [
      ...(key()?.ease || (c.smooth ? c.curve || [0, 1] : presets.Linear)),
    ];
    paint();
  };
  reset.onclick = () => {
    checkpoint();
    delete key().ease;
    segment.onchange();
    refresh();
  };
  box.querySelector("small").textContent =
    "Drag below 0% for anticipation or above 100% for overshoot. Interval curves override the clip default.";
  const knobs = [...svg.querySelectorAll("circle")];
  const sliders = knobs.map((node, i) => {
    const label = document.createElement("label");
    label.innerHTML =
      (i ? "End" : "Start") +
      '<input type="range" min="-50" max="150"><output></output>';
    box.append(label);
    const input = label.querySelector("input");
    input.oninput = () => {
      values[i] = +input.value / 100;
      paint();
    };
    input.onchange = commit;
    node.onpointerdown = (e) => {
      node.setPointerCapture(e.pointerId);
      node.onpointermove = (ev) => {
        const y = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
          svg.getScreenCTM().inverse(),
        ).y;
        values[i] = clamp(Math.round((97 - y) / 0.56), -50, 150) / 100;
        paint();
      };
      node.onpointerup = node.onpointercancel = () => {
        node.onpointermove = null;
        commit();
      };
    };
    return input;
  });
  function paint() {
    const [a, b] = values.map((v, i) => {
      const y = 97 - v * 56;
      knobs[i].setAttribute("cy", y);
      sliders[i].value = Math.round(v * 100);
      sliders[i].nextElementSibling.textContent = sliders[i].value + "%";
      return y;
    });
    $("#easingPath").setAttribute(
      "d",
      "M15 97 C105 " + a + " 195 " + b + " 285 41",
    );
    $("#tangents").setAttribute("d", "M15 97L105 " + a + " M285 41L195 " + b);
    style.value =
      Object.keys(presets).find((k) =>
        presets[k].every((v, i) => v === values[i]),
      ) || "Custom";
  }
  function commit() {
    checkpoint();
    if (key()) key().ease = values.slice();
    else {
      c.smooth = style.value !== "Linear";
      c.curve = values.slice();
    }
    refresh();
  }
  style.onchange = () => {
    if (presets[style.value]) values = presets[style.value].slice();
    paint();
    commit();
  };
  paint();
}
const shortcutDefaults = {
  KeyI: "Mark in",
  KeyO: "Mark out",
  KeyL: "Loop",
  KeyF: "Focus",
  KeyS: "Split",
  KeyM: "Marker",
  ArrowUp: "Previous cut",
  ArrowDown: "Next cut",
  ArrowLeft: "Previous frame",
  ArrowRight: "Next frame",
  Backslash: "Fit timeline",
  "Shift+KeyM": "Marker list",
  "Shift+KeyT": "Frame trim",
  "Shift+KeyA": "Audio transitions",
  "Shift+KeyP": "Motion packs",
  "Shift+KeyB": "Bézier mask",
  "Shift+KeyE": "Export",
};
let bindings = {};
try {
  const saved = JSON.parse(localStorage.motionKeys || "{}");
  if (saved && typeof saved === "object") bindings = saved;
} catch {}
function mappedKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return "";
  const combo = (e.shiftKey ? "Shift+" : "") + e.code;
  return (
    Object.keys(shortcutDefaults).find((k) => (bindings[k] || k) === combo) ||
    (shortcutDefaults[combo] ? "" : combo)
  );
}
function shortcutMenu() {
  modal(
    "Keyboard shortcuts",
    '<p>Select an action and press a letter, number, arrow key or \\, optionally with Shift. Escape cancels assignment.</p><div id="bindings"></div><p id="keyStatus" role="status"></p><button id="resetKeys">Restore defaults</button><hr><p><small>Built-in: <b>Space</b> Play/Pause · <b>Ctrl/Cmd+Z</b> Undo · <b>Ctrl/Cmd+Shift+Z / Ctrl+Y</b> Redo · <b>Ctrl/Cmd+K</b> Creator tools · <b>Delete / Backspace</b> Delete clip · <b>[ / ]</b> Prev/Next marker · <b>Shift+←/→</b> Jump 10 frames · <b>Home / End</b> Start/End · <b>Esc</b> Deselect · <b>?</b> Shortcuts</small></p>',
  );
  keyboardPresets();
  function list() {
    $("#bindings").replaceChildren();
    for (const [code, label] of Object.entries(shortcutDefaults)) {
      const row = document.createElement("label"),
        button = document.createElement("button");
      row.textContent = label;
      button.id = "bind" + code;
      button.textContent = shortcutLabel(code);
      row.append(button);
      $("#bindings").append(row);
      button.onclick = () => {
        button.textContent = "Press key";
        button.onblur = () => {
          button.onkeydown = null;
          button.textContent = shortcutLabel(code);
        };
        button.onkeydown = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.code === "Escape") return list();
          if (e.key === "Shift") return;
          const combo = (e.shiftKey ? "Shift+" : "") + e.code;
          if (
            e.ctrlKey ||
            e.altKey ||
            e.metaKey ||
            !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Backslash)$/.test(
              e.code,
            )
          )
            return ($("#keyStatus").textContent =
              "Use a letter, digit, arrow key or \\");
          const used = Object.keys(shortcutDefaults).find(
            (k) => k !== code && (bindings[k] || k) === combo,
          );
          if (used)
            return ($("#keyStatus").textContent =
              "Already used by " + shortcutDefaults[used]);
          bindings[code] = combo;
          try {
            localStorage.motionKeys = JSON.stringify(bindings);
          } catch {}
          $("#keyStatus").textContent = "Saved on this device";
          list();
        };
      };
    }
  }
  $("#resetKeys").onclick = () => {
    bindings = {};
    try {
      localStorage.removeItem("motionKeys");
    } catch {}
    list();
    $("#keyStatus").textContent = "Defaults restored";
  };
  list();
}
function stereoPosition(c) {
  const balance = project.balance?.[c.track];
  return clamp(
    ((c.pan || 0) + (Number.isFinite(balance) ? balance : 0)) / 100,
    -1,
    1,
  );
}
function mixerControls() {
  const panel = document.createElement("section");
  panel.id = "mixTransport";
  panel.innerHTML =
    '<div class="row"><button id="listen">Play</button><meter min="0" max="1" high=".95" optimum=".5" aria-label="Master peak"></meter><output></output></div><label>Master<input type="range" min="0" max="150"><output></output></label><small>Mute and solo affect audio in playback and export. WAV stems bypass track mute and solo.</small>';
  $("#buses").before(panel);
  const master = panel.querySelector("input");
  master.value = project.master;
  master.nextElementSibling.textContent = master.value + "%";
  master.oninput = () =>
    (master.nextElementSibling.textContent = master.value + "%");
  master.onchange = () => setMix(() => (project.master = +master.value));
  $("#listen").onclick = () => {
    play();
    if (playing) requestAnimationFrame(measure);
  };
  const data = new Float32Array(meter.fftSize);
  let rafId = 0;
  function measure() {
    rafId = 0;
    if (!panel.isConnected || !$("#modal").open) return;
    meter.getFloatTimeDomainData(data);
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v));
    panel.querySelector("meter").value = peak;
    panel.querySelector("output").textContent =
      peak > 0.0001 ? (20 * Math.log10(peak)).toFixed(1) + " dBFS" : "−∞ dBFS";
    $("#listen").textContent = playing ? "Pause" : "Play";
    if (playing) rafId = requestAnimationFrame(measure);
  }
  measure();
}
function setMix(update) {
  const resume = playing;
  checkpoint();
  update();
  draw();
  save();
  if (resume) play();
}
function trackStrip(row, i) {
  const tools = document.createElement("div");
  tools.className = "row channel";
  tools.innerHTML =
    '<label>Pan<input type="range" min="-100" max="100" value="0"><output></output></label>';
  const pan = tools.querySelector("input");
  pan.value = project.balance?.[i] || 0;
  pan.oninput = () =>
    (pan.nextElementSibling.textContent =
      +pan.value === 0
        ? "C"
        : (+pan.value < 0 ? "L" : "R") + Math.abs(+pan.value));
  pan.oninput();
  pan.onchange = () =>
    setMix(() => {
      if (!Array.isArray(project.balance)) project.balance = [];
      project.balance[i] = +pan.value;
    });
  for (const [field, name] of [
    ["audioMuted", "Mute"],
    ["audioSolo", "Solo"],
  ]) {
    const button = document.createElement("button");
    button.textContent = name;
    const sync = () =>
      button.setAttribute("aria-pressed", !!project[field]?.[i]);
    sync();
    button.onclick = () =>
      setMix(() => {
        if (!Array.isArray(project[field])) project[field] = [];
        project[field][i] = !project[field][i];
        sync();
      });
    tools.append(button);
  }
  row.after(tools);
}
