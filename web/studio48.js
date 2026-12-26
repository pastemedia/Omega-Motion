// SPDX-License-Identifier: GPL-3.0-or-later
function lensJoin(g, a, b, style, p, w, h) {
  const peak = Math.sin(Math.PI * p);
  function zoom(img, k) {
    g.drawImage(img, (w * (1 - k)) / 2, (h * (1 - k)) / 2, w * k, h * k);
  }
  if (style === "Gate slide") {
    const y = Math.round(h * p);
    g.drawImage(a, 0, -y, w, h);
    g.drawImage(b, 0, h - y, w, h);
    g.fillStyle = "#08090e";
    g.fillRect(0, h - y - h * 0.025 * peak, w, h * 0.05 * peak);
  } else if (style === "Split zoom") {
    zoom(a, 1 + 0.18 * p);
    g.beginPath();
    g.rect(0, 0, (w * p) / 2, h);
    g.rect(w * (1 - p / 2), 0, (w * p) / 2, h);
    g.clip();
    g.clearRect(0, 0, w, h);
    zoom(b, 1 + 0.35 * (1 - p));
  } else {
    if (style === "Rack focus")
      g.filter = "blur(" + Math.min(w, h) * 0.028 * peak + "px)";
    zoom(a, 1 + 0.16 * peak);
    g.globalAlpha = p;
    zoom(b, 1 + 0.16 * peak);
    if (style === "Solar flare") {
      g.globalCompositeOperation = "screen";
      g.globalAlpha = peak;
      const x = w * (p * 1.4 - 0.2),
        y = h * (0.65 - 0.3 * p);
      const light = g.createRadialGradient(
        x,
        y,
        0,
        x,
        y,
        Math.hypot(w, h) * 0.65,
      );
      light.addColorStop(0, "#fffde2");
      light.addColorStop(0.22, "#ffa05d");
      light.addColorStop(1, "#ff461100");
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
    }
  }
}

const kineticStyles = ["Word lift", "Bounce", "Fan out", "Spotlight"];
const filmStyles = ["Soft bloom", "Zoom echo", "Analogue", "Light leak"];
function validMotionStyle(s, type) {
  return (
    !!s &&
    (type ? kineticStyles : filmStyles).includes(s.style) &&
    Number.isFinite(s.strength) &&
    s.strength >= 0 &&
    s.strength <= 100 &&
    Number.isFinite(s.seconds) &&
    s.seconds >= 0.2 &&
    s.seconds <= 6 &&
    typeof s.tint === "string" &&
    /^#[0-9a-f]{6}$/i.test(s.tint)
  );
}
const effectPads = [];
function effectContext(i, w, h) {
  const pad = (effectPads[i] ??= document.createElement("canvas"));
  if (pad.width !== w) pad.width = w;
  if (pad.height !== h) pad.height = h;
  const g = pad.getContext("2d");
  g.clearRect(0, 0, w, h);
  return g;
}
function sceneSource(c, w, h, time) {
  const g = effectContext(1, w, h);
  scene(g, w, h, c.scene, time);
  return g.canvas;
}
function stylizeFrame(source, w, h, s, time) {
  const g = effectContext(0, w, h);
  g.save();
  g.drawImage(source, 0, 0, w, h);
  const phase = (time / s.seconds) % 1,
    pulse = 0.5 - 0.5 * Math.cos(phase * 2 * Math.PI),
    mix = s.strength / 100;
  g.globalAlpha = mix;
  if (s.style === "Soft bloom") {
    g.globalCompositeOperation = "screen";
    g.filter =
      "contrast(160%) brightness(75%) blur(" +
      Math.min(w, h) * (0.016 + 0.025 * pulse) +
      "px)";
    g.drawImage(source, 0, 0, w, h);
  } else if (s.style === "Zoom echo") {
    for (let i = 1; i <= 6; i++) {
      const spread = ((0.02 + 0.12 * pulse) * i) / 6;
      g.globalAlpha = (mix * (7 - i)) / 18;
      g.drawImage(
        source,
        -w * spread,
        -h * spread,
        w * (1 + spread * 2),
        h * (1 + spread * 2),
      );
    }
  } else if (s.style === "Analogue") {
    g.fillStyle = "#060818";
    for (let i = 0; i < 150; i++)
      g.fillRect(0, ((i + phase) * h) / 150, w, h / 390);
    g.globalCompositeOperation = "screen";
    g.globalAlpha = mix * 0.42;
    g.fillStyle = s.tint;
    g.fillRect(0, (1 - phase) * h, w, h * 0.035);
  } else {
    const x = w * (1.6 * phase - 0.3),
      y = h * 0.25;
    const grad = g.createRadialGradient(x, y, 0, x, y, Math.hypot(w, h) * 0.72);
    grad.addColorStop(0, s.tint);
    grad.addColorStop(1, s.tint + "00");
    g.fillStyle = grad;
    g.globalCompositeOperation = "screen";
    g.globalAlpha = mix * pulse;
    g.fillRect(0, 0, w, h);
  }
  g.restore();
  return g.canvas;
}

function paintKinetic(g, c, w, h, time) {
  const s = c.motionStyle,
    words = c.text.trim().split(/\s+/u);
  const size = (Math.min(w, h) * c.font) / 100,
    gap = size * 0.28;
  g.save();
  g.font = "800 " + size + "px Arial";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "#0008";
  g.shadowBlur = size * 0.075;
  const widths = words.map((word) => g.measureText(word).width);
  const width = widths.reduce((a, b) => a + b + gap, -gap);
  const fit = Math.min(1, (0.9 * w) / Math.max(1, width));
  g.scale(fit, fit);
  const progress = clamp(time / Math.min(c.len, s.seconds), 0, 1);
  let cursor = -width / 2;
  const rtl = isRTL(c.text);
  words.forEach((word, i) => {
    const x = (cursor + widths[i] / 2) * (rtl ? -1 : 1);
    cursor += widths[i] + gap;
    const u = clamp(
      (progress - (0.65 * i) / Math.max(1, words.length - 1)) / 0.35,
      0,
      1,
    );
    const offset = ((1 - u) ** 3 * s.strength) / 100;
    g.save();
    g.translate(x, 0);
    g.globalAlpha *= u;
    if (s.style === "Word lift") g.translate(0, size * offset * 2);
    if (s.style === "Fan out") {
      g.translate(-x * offset, 0);
      g.rotate(-offset * 0.8);
    }
    if (s.style === "Bounce") {
      const k = 1 - Math.cos(2 * Math.PI * u) * offset;
      g.scale(k, k);
    }
    g.fillStyle = s.style === "Spotlight" && u < 1 ? s.tint : c.color;
    g.fillText(word, 0, 0);
    if (s.style === "Spotlight") {
      g.fillStyle = s.tint;
      g.fillRect(
        -widths[i] / 2,
        size * 0.62,
        widths[i] * u,
        (size * 0.09 * s.strength) / 100,
      );
    }
    g.restore();
  });
  g.restore();
}

function motionStudio(type) {
  const clip = current();
  if (!type && (!clip || !visualClip(clip) || clip.adjustment))
    throw Error("Select a scene, image or video");
  const old = type
    ? clip?.kind === "text" && clip.motionStyle
      ? clip
      : null
    : clip;
  const draft = old
    ? structuredClone(old)
    : {
        ...baseClip("text", t, 2, 4),
        font: 12,
        text: type && clip?.kind === "text" && clip.text ? clip.text : "Make it move",
      };
  const names = type ? kineticStyles : filmStyles;
  const s = (draft.motionStyle ??= {
    style: names[0],
    strength: 70,
    seconds: type ? 1.4 : 3,
    tint: type ? "#71effd" : "#ff8147",
  });
  const key = type ? "kineticPresets" : "effectPresets";
  let presets = [];
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(data))
      presets = data.filter(
        (p) =>
          typeof p?.name === "string" && validMotionStyle(p.settings, type),
      );
  } catch {}
  modal(
    type ? "Kinetic type" : "Clip effects",
    `<section id="motionLab">
 <div><canvas id="labPad" aria-label="Animated preview"></canvas>
 <div class="row"><button id="labPlay">Pause</button><input class="grow" id="labTime" type="range" min="0" max="1" step=".001" value="0" aria-label="Preview position"><button id="labBefore" aria-pressed="false">Original</button></div>
 <p id="labNote"></p></div>
 <div id="labSettings">
 ${type ? '<input class="wide" id="labText" maxlength="160" aria-label="Title text">' : ""}
 <label>Style<select id="labStyle"></select></label>
 <div id="labRanges"></div>
 <label id="labTintRow">Accent<input id="labTint" type="color"></label>
 <label>Presets<select id="labPresets"></select></label>
 <div class="row"><input id="labName" class="grow" maxlength="40" placeholder="Preset name" aria-label="Preset name"><button id="labSave">Save</button><button id="labDelete">Delete</button></div>
 <p id="labStatus" role="status"></p>
 <div class="row">${!type && old.motionStyle ? '<button id="labRemove">Remove effect</button>' : ""}<button class="primary grow" id="labApply">${type ? (old ? "Update title" : "Insert title") : "Apply"}</button></div>
 </div></section>`,
  );
  const pad = $("#labPad"),
    g = pad.getContext("2d"),
    select = $("#labStyle"),
    time = $("#labTime"),
    saved = $("#labPresets"),
    name = $("#labName"),
    status = $("#labStatus");
  const [w, h] = outputDimensions(360);
  pad.width = w;
  pad.height = h;
  const sample = type || draft.privacy || draft.kind === "scene";
  const source = sample ? null : media(clip)?.el;
  $("#labNote").textContent = type
    ? "Title preview on sample artwork."
    : draft.privacy
      ? "Sample artwork protects the masked source."
      : sample
        ? "Live scene preview."
        : "Effect preview on a still source frame before grading.";
  for (const n of names) select.add(new Option(n, n));
  let running = !prefersStill(),
    original = false,
    previous = 0,
    animation;
  if (!running) $("#labPlay").textContent = "Play";
  function paint() {
    const local =
      +time.value * (type ? Math.min(draft.len, s.seconds + 0.55) : s.seconds);
    g.fillStyle = "#101319";
    g.fillRect(0, 0, w, h);
    if (type) {
      scene(g, w, h, 1, local);
      g.save();
      g.translate(w / 2, h / 2);
      if (original) {
        g.font = "800 " + (Math.min(w, h) * draft.font) / 100 + "px Arial";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = draft.color;
        g.fillText(draft.text, 0, 0, 0.9 * w);
      } else paintKinetic(g, draft, w, h, local);
      g.restore();
    } else {
      const input = sample
        ? sceneSource({ scene: draft.scene ?? 0 }, w, h, local)
        : source;
      const sw = input?.videoWidth || input?.naturalWidth || input?.width,
        sh = input?.videoHeight || input?.naturalHeight || input?.height;
      if (!sw || !sh || input.readyState < 2) {
        g.fillStyle = "white";
        g.fillText("Waiting for source frame", 20, 36);
        return;
      }
      const scale = Math.min(w / sw, h / sh),
        dw = Math.max(1, Math.round(sw * scale)),
        dh = Math.max(1, Math.round(sh * scale));
      g.drawImage(
        original ? input : stylizeFrame(input, dw, dh, s, local),
        (w - dw) / 2,
        (h - dh) / 2,
        dw,
        dh,
      );
    }
  }
  function animate(now) {
    if (!pad.isConnected || !$("#modal").open || !running) return;
    if (now - previous >= 33) {
      const duration = type ? Math.min(draft.len, s.seconds + 0.55) : s.seconds;
      time.value =
        (+time.value + Math.min(0.1, (now - previous) / 1000) / duration) % 1;
      previous = now;
      paint();
    }
    animation = requestAnimationFrame(animate);
  }
  function pauseLab() {
    cancelAnimationFrame(animation);
    running = false;
    $("#labPlay").textContent = "Play";
  }
  $("#labPlay").onclick = () => {
    if (running) return pauseLab();
    previous = performance.now();
    running = true;
    animation = requestAnimationFrame(animate);
    $("#labPlay").textContent = "Pause";
  };
  time.oninput = () => {
    pauseLab();
    paint();
  };
  $("#labBefore").onclick = () => {
    original = !original;
    $("#labBefore").setAttribute("aria-pressed", String(original));
    $("#labBefore").textContent = original ? "Styled" : "Original";
    paint();
  };
  if (type) {
    $("#labText").value = draft.text;
    $("#labText").oninput = (e) => {
      draft.text = e.target.value;
      paint();
    };
  }
  function sync() {
    select.value = s.style;
    $("#labTint").value = s.tint;
    $("#labTintRow").hidden = !["Analogue", "Light leak", "Spotlight"].includes(
      s.style,
    );
    const ranges = $("#labRanges");
    ranges.replaceChildren();
    for (const [field, label, min, max, step] of [
      ["strength", "Strength", 0, 100, 1],
      ["seconds", type ? "Intro (s)" : "Cycle (s)", 0.2, 6, 0.1],
    ]) {
      const input = rhythmSlider(
        ranges,
        "lab" + field,
        label,
        min,
        max,
        step,
        s[field],
        () => {
          s[field] = +input.value;
          paint();
        },
      );
    }
    paint();
  }
  select.onchange = () => {
    s.style = select.value;
    time.value = 0.35;
    sync();
  };
  $("#labTint").oninput = (e) => {
    s.tint = e.target.value;
    paint();
  };
  function list() {
    saved.replaceChildren(new Option("Choose preset…", ""));
    presets.forEach((p, i) => saved.add(new Option(p.name, String(i))));
    $("#labDelete").disabled = true;
  }
  saved.onchange = () => {
    $("#labDelete").disabled = !saved.value;
    if (!saved.value) return;
    const p = presets[+saved.value];
    name.value = p.name;
    Object.assign(s, p.settings);
    sync();
  };
  function persist(next) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      return (status.textContent = "Storage unavailable");
    }
    presets = next;
    list();
    name.value = "";
    status.textContent = "Presets updated on this device";
  }
  $("#labSave").onclick = () => {
    const label = name.value.trim();
    if (!label) return (status.textContent = "Enter a preset name");
    if (presets.some((p) => p.name === label))
      return (status.textContent = "Choose a different name");
    persist([...presets, { name: label, settings: { ...s } }]);
  };
  $("#labDelete").onclick = () =>
    persist(presets.filter((_, i) => i !== +saved.value));
  if ($("#labRemove"))
    $("#labRemove").onclick = () => {
      $("#modal").close();
      edit(() => delete old.motionStyle);
    };
  $("#labApply").onclick = () => {
    if (type && !draft.text.trim())
      return (status.textContent = "Enter title text");
    $("#modal").close();
    if (old) edit(() => Object.assign(old, draft));
    else add(draft);
  };
  list();
  sync();
  if (running) animation = requestAnimationFrame(animate);
  else paint();
}
