// SPDX-License-Identifier: GPL-3.0-or-later
const snapConfig = {
  radius: 7,
  edges: true,
  markers: true,
  playhead: true,
  beats: false,
  keys: false,
  frames: false,
};
try {
  const stored = JSON.parse(localStorage.snapConfig);
  for (const key of Object.keys(snapConfig)) {
    if (key === "radius" && Number.isFinite(stored?.radius))
      snapConfig.radius = clamp(stored.radius, 2, 24);
    else if (typeof stored?.[key] === "boolean" && key !== "radius")
      snapConfig[key] = stored[key];
  }
} catch {}
function snapStudio() {
  pause();
  modal(
    "Snap settings",
    '<p>Choose targets for moving and trimming clips in this sequence. Hold Alt to bypass snapping.</p><section id="snapOptions"></section><button class="wide primary" id="saveSnap">Apply and enable snapping</button>',
  );
  const box = $("#snapOptions"),
    fields = {};
  const radius = rhythmSlider(
    box,
    "snapRadius",
    "Distance (px)",
    2,
    24,
    1,
    snapConfig.radius,
    () => {},
  );
  for (const [key, label] of Object.entries({
    edges: "Clip edges",
    playhead: "Playhead",
    markers: "Timeline markers",
    beats: "Detected beats",
    keys: "Motion keyframes",
    frames: "Round free movement to " + deskPrefs.fps + " fps",
  })) {
    const row = document.createElement("label"),
      check = (fields[key] = document.createElement("input"));
    check.type = "checkbox";
    check.checked = snapConfig[key];
    check.id = "snap-" + key;
    row.append(check, label);
    box.append(row);
  }
  $("#saveSnap").onclick = () => {
    for (const [key, check] of Object.entries(fields))
      snapConfig[key] = check.checked;
    snapConfig.radius = +radius.value;
    localStorage.snapConfig = JSON.stringify(snapConfig);
    snap = true;
    timeline();
    $("#modal").close();
  };
}

const adaptivePreview = { height: 540, last: 0, total: 0, count: 0, stable: 0 };
function resetPreview() {
  const state = adaptivePreview;
  if (
    state.height !== 540 &&
    !rendering &&
    project &&
    localStorage.previewHeight === "auto"
  )
    size(540);
  Object.assign(state, { height: 540, last: 0, total: 0, count: 0, stable: 0 });
}
function samplePlayback(now) {
  if (rendering || batchFrame || localStorage.previewHeight !== "auto") return;
  const s = adaptivePreview;
  const elapsed = s.last ? now - s.last : 0;
  s.last = now;
  if (elapsed <= 0 || elapsed > 500) return;
  s.total += elapsed;
  if (++s.count < 24) return;
  const avg = s.total / s.count;
  s.total = s.count = 0;
  const budget = Math.max(18, 1000 / deskPrefs.fps);
  s.stable = avg < budget * 0.85 ? s.stable + 1 : 0;
  let next = s.height;
  if (avg > budget * 1.2) next = s.height === 540 ? 360 : 270;
  else if (s.stable >= 4) next = s.height === 270 ? 360 : 540;
  if (next !== s.height) {
    s.height = next;
    s.stable = 0;
    size(next);
  }
}
const graphicFonts = {
  Sans: "Arial, sans-serif",
  Serif: "Georgia, serif",
  Mono: "monospace",
};
function templateType(draft, box, render) {
  const group = document.createElement("section");
  group.id = "templateType";
  group.innerHTML =
    '<label>Typeface<select id="graphicFont"><option>Original</option><option>Sans</option><option>Serif</option><option>Mono</option></select></label><label>Letter spacing<input type="range" id="graphicSpacing" min="-3" max="20"><output></output></label><label><input type="checkbox" id="graphicCaps">Uppercase</label><label>Text shadow<input type="range" id="graphicShadow" min="0" max="100"><output></output></label>';
  box.querySelector(".row").before(group);
  for (const key of [
    "graphicFont",
    "graphicSpacing",
    "graphicCaps",
    "graphicShadow",
  ]) {
    const el = $("#" + key);
    el.oninput = () => {
      draft[key] =
        el.type === "checkbox"
          ? el.checked
          : el.type === "range"
            ? +el.value
            : el.value;
      if (el.type === "range")
        el.nextElementSibling.textContent = el.value + "%";
      render();
    };
  }
}
function syncType(draft) {
  $("#graphicFont").value = draft.graphicFont || "Original";
  $("#graphicCaps").checked = !!draft.graphicCaps;
  for (const key of ["graphicSpacing", "graphicShadow"]) {
    const el = $("#" + key);
    el.value = draft[key] || 0;
    el.nextElementSibling.textContent = el.value + "%";
  }
}
function validType(c) {
  return (
    (c.graphicFont === undefined ||
      c.graphicFont === "Original" ||
      Object.hasOwn(graphicFonts, c.graphicFont)) &&
    (c.graphicCaps === undefined || typeof c.graphicCaps === "boolean") &&
    (c.graphicSpacing === undefined ||
      (Number.isFinite(c.graphicSpacing) &&
        c.graphicSpacing >= -3 &&
        c.graphicSpacing <= 20)) &&
    (c.graphicShadow === undefined ||
      (Number.isFinite(c.graphicShadow) &&
        c.graphicShadow >= 0 &&
        c.graphicShadow <= 100))
  );
}

// Audition the exact mix used for the derived mono asset.
function blendSpeech(dry, wet, amount, start = 0, length = dry.length) {
  const out = new Float32Array(Math.min(length, dry.length - start));
  for (let i = 0; i < out.length; i++) {
    const j = i + start;
    out[i] = clamp(
      dry[j] * 32768 * (1 - amount) + wet[j] * amount,
      -32768,
      32767,
    );
  }
  return out;
}
async function voiceDesk() {
  const c = current();
  if (
    c?.freeze ||
    !["audio", "video"].includes(c?.kind) ||
    !assets.has(c.asset)
  )
    throw Error("Select a clip with sound");
  pause();
  modal(
    "Voice cleanup",
    '<p>Compare up to eight seconds from the playhead. Apply creates a mono track and mutes the source clip.</p><section id="cleanControls"></section><label><input type="checkbox" id="speechGate">Reduce sound between phrases</label><label><input type="checkbox" id="voiceLow" checked>Filter rumble below 80 Hz</label><progress id="voiceProgress" max="1"></progress><p id="voiceNote" role="status"></p><div class="row" id="audition"><button id="listenDry">Original</button><button id="listenWet">Cleaned</button><button id="stopVoice">Stop</button></div><button id="commitVoice" class="primary wide">Apply cleanup</button>',
  );
  const note = $("#voiceNote"),
    progress = $("#voiceProgress"),
    gate = $("#speechGate"),
    low = $("#voiceLow");
  const live = () => note.isConnected && $("#modal").open && current() === c;
  let cache,
    player,
    serial = 0;
  function stop() {
    serial++;
    player?.stop();
    player = null;
    note.textContent = "";
  }
  const amount = rhythmSlider(
    $("#cleanControls"),
    "cleanAmount",
    "Strength",
    0,
    100,
    1,
    85,
    stop,
  );
  const controls = all(
    "#audition button,#cleanControls input,#speechGate,#voiceLow,#commitVoice",
  );
  function invalidate() {
    stop();
    cache = null;
    note.textContent = "Settings changed";
  }
  gate.onchange = low.onchange = invalidate;
  $("#stopVoice").onclick = () => {
    stop();
    note.textContent = "Stopped";
    progress.value = 0;
  };
  $("#modal").addEventListener(
    "close",
    () => {
      stop();
      cache = null;
    },
    { once: true },
  );
  async function run(mode) {
    stop();
    const token = serial;
    const active = () => live() && serial === token;
    for (const el of controls) el.disabled = el.id !== "stopVoice";
    try {
      if (!cache) {
        note.textContent = "Cleaning speech on this device…";
        cache = await cleanSamples(
          c,
          gate.checked,
          low.checked,
          progress,
          active,
        );
      }
      if (!active() || !cache) return;
      const { dry, wet } = cache;
      if (mode === "apply") {
        $("#stopVoice").disabled = true;
        await insertVoice(
          c,
          blendSpeech(dry, wet, +amount.value / 100),
          active,
        );
        if (note.isConnected) $("#modal").close();
        return;
      }
      const start = Math.floor(
        clamp(t - c.at, 0, Math.max(0, c.len - 0.5)) * 48000,
      );
      const samples = blendSpeech(
        dry,
        wet,
        mode === "dry" ? 0 : +amount.value / 100,
        start,
        8 * 48000,
      );
      const buf = ac.createBuffer(1, samples.length, 48000);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = samples[i] / 32768;
      await ac.resume();
      if (!active()) return;
      player = ac.createBufferSource();
      player.buffer = buf;
      player.connect(ac.destination);
      player.onended = () => {
        if (active()) note.textContent = "Preview complete";
      };
      player.start();
      note.textContent =
        mode === "dry" ? "Playing original" : "Playing cleaned voice";
    } catch (e) {
      if (live()) note.textContent = e.message;
    } finally {
      for (const el of controls) el.disabled = false;
    }
  }
  $("#listenDry").onclick = () => run("dry");
  $("#listenWet").onclick = () => run("wet");
  $("#commitVoice").onclick = () => run("apply");
}

const actionGlyphs = {
  Trim: "M6 4v16M18 4v16M3 8h18M3 16h18",
  "Auto edit": "M4 20 16 8l2 2L6 22zM6 2v6M3 5h6M19 14v6M16 17h6M18 2v4M16 4h4",
  Connections:
    "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  Transitions: "M3 5h18v14H3zM3 5l18 14M3 19 21 5",
  Speed: "M3 18a10 10 0 1 1 18 0M12 15l5-7M11 15a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
  snapPrefs:
    "M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M8 4v4h4V4zM14 10v4h4v-4zM6 16v4h4v-4z",
  Cleanup: "M3 10v4m4-8v12m4-15v18m4-14v10m4-7v4M20 2v5M17.5 4.5h5",
};
for (const [key, path] of Object.entries(actionGlyphs))
  symbols[key] =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    path +
    '"/></svg>';

const shortcutIcons = {
  Performance: "sliders-horizontal",
  "Kinetic type": "type",
  Effects: "sparkles",
  "Design title": "type",
  "Motion packs": "layers",
  Captions: "captions",
  "New cue": "plus",
  "Film looks": "film",
  Grade: "sliders-horizontal",
  Lighting: "sparkles",
  Scopes: "chart-no-axes-column",
  Dynamics: "audio-lines",
  Spectrum: "chart-no-axes-column",
  Loudness: "volume-2",
  Mixer: "sliders-horizontal",
  Export: "share",
  Queue: "layers",
  "Device check": "camera",
  Recovery: "save",
};
