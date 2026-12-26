// SPDX-License-Identifier: GPL-3.0-or-later
let gradeCore;
const gradeReady = fetch("grade.wasm")
  .then((r) => r.arrayBuffer())
  .then((bytes) => WebAssembly.instantiate(bytes))
  .then(({ instance }) => (gradeCore = instance.exports))
  .catch(() => null);
const renderPrefs = {
  grade: "balanced",
  encoder: "auto",
  memory: "auto",
  monitor: false,
};
try {
  const saved = JSON.parse(localStorage.renderPrefs);
  renderPrefs.monitor = saved?.monitor === true;
  if (["balanced", "webgl", "reference"].includes(saved?.grade))
    renderPrefs.grade = saved.grade;
  if (["auto", "prefer-software", "no-preference"].includes(saved?.encoder))
    renderPrefs.encoder = saved.encoder;
  if (["auto", "compact"].includes(saved?.memory))
    renderPrefs.memory = saved.memory;
} catch {}
function compiledGrade(image, s) {
  const core = gradeCore;
  if (!core || s.vibrance || s.mixer || s.light || s.mask.shape !== "Off")
    return false;
  const memory = core.memory.buffer;
  const maps = new Uint8Array(memory, core.grade_maps(), 768);
  const tones = new Float32Array(memory, core.grade_tones(), 768);
  const pixels = new Uint8Array(
    memory,
    core.grade_pixels(),
    core.grade_capacity(),
  );
  const tables = colourTables(s);
  for (let i = 0; i < 3; i++) {
    maps.set(tables.maps[i], 256 * i);
    tones.set(tables.tones[i], 256 * i);
  }
  core.prepare_grade(2 ** s.exposure, s.mix * 0.01);
  const data = image.data;
  for (let i = 0; i < data.length; i += pixels.length) {
    const block = data.subarray(i, i + pixels.length);
    pixels.set(block);
    if (!core.grade_block(block.length)) return false;
    block.set(pixels.subarray(0, block.length));
  }
  return true;
}

function queueLimit(w, h) {
  // Allow at most 64 MiB worth of queued RGBA input frames.
  return memorySaver() || renderPrefs.memory === "compact"
    ? 1
    : clamp(Math.floor((64 * 1024 * 1024) / (4 * w * h)), 1, 5);
}
function releaseRenderPads() {
  compositePads.length = 0;
  surfaces.clear();
  effectPads.length = 0;
  cutPads.length = 0;
  colourPad.width = colourPad.height = 1;
  previewGrade?.release?.();
}
function trimPlayers(required, limit) {
  for (const [id, p] of players) {
    if (players.size <= limit) break;
    if (!required.has(id)) releasePlayer(id, p);
  }
}
function encoderLabel(config) {
  const name = config.codec === "vp8" ? "VP8" : "H.264";
  const path =
    {
      "prefer-hardware": "hardware requested",
      "prefer-software": "software requested",
    }[config.hardwareAcceleration] || "device default";
  return name + " · " + path;
}
async function checkFrames(config, count = 3) {
  const pad = document.createElement("canvas");
  pad.width = config.width;
  pad.height = config.height;
  const g = pad.getContext("2d", { alpha: false });
  let chunks = 0,
    bytes = 0,
    failed,
    timer;
  const encoder = new VideoEncoder({
    output(chunk) {
      chunks++;
      bytes += chunk.byteLength;
    },
    error(e) {
      failed = e;
    },
  });
  try {
    encoder.configure(config);
    for (let i = 0; i < count; i++) {
      scene(g, pad.width, pad.height, 1, i / config.framerate);
      const frame = new VideoFrame(pad, {
        timestamp: Math.round((i * 1e6) / config.framerate),
      });
      try {
        encoder.encode(frame, { keyFrame: i === 0 });
      } finally {
        frame.close();
      }
    }
    await Promise.race([
      encoder.flush(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("Encoder timeout")), 10000);
      }),
    ]);
    if (failed || chunks !== count || !bytes)
      throw failed || Error("Incomplete output");
    return chunks;
  } finally {
    clearTimeout(timer);
    if (encoder.state !== "closed") encoder.close();
    pad.width = pad.height = 1;
  }
}

async function testedCodec(
  w,
  h,
  fps,
  bitrate,
  preference,
  check = checkFrames,
  probe = (config) => VideoEncoder.isConfigSupported(config),
) {
  let checked = 0;
  const config = await exportCodec(
    w,
    h,
    fps,
    bitrate,
    async (candidate) => {
      const result = await probe(candidate);
      if (!result.supported) return result;
      checked = await check(candidate);
      return { supported: checked > 0 };
    },
    preference,
  );
  return { config, checked };
}

function performanceDesk() {
  modal(
    "Performance",
    `<section id="perfDesk">
 <div class="perfStats"><div>Timeline<strong id="perfCount"></strong></div><div>Preview<strong id="perfSize"></strong></div><div>Players<strong id="perfPlayers"></strong></div></div>
 <label>Colour processing<select id="perfGrade"><option value="balanced">Balanced</option><option value="webgl">WebGL export</option><option value="reference">Reference CPU</option></select></label>
 <p id="perfCore"></p>
 <label>MP4 encoder<select id="perfEncoder"><option value="auto">Hardware first</option><option value="no-preference">Device default</option><option value="prefer-software">Software first</option></select></label>
 <label>Memory<select id="perfMemory"><option value="auto">Automatic</option><option value="compact">Compact</option></select></label>
 <p>Compact retains fewer idle players and limits the encoder queue to one frame.</p>
 <label>Show playback stats<input type="checkbox" id="perfMonitor"></label>
 <button id="perfClear" class="wide">Release idle players</button>
 <section id="perfBench"><label>Test at 30 fps<select id="perfResolution"><option value="540">540p</option><option value="1080" selected>1080p</option><option value="2160">4K</option></select></label>
 <button id="perfTest" class="wide">Test encoder</button>
 <p id="perfResult" role="status">Encodes three sample frames locally. A successful hardware request does not confirm GPU use.</p></section>
 <button class="primary wide" id="perfSave">Save on this device</button></section>`,
  );
  const panel = $("#perfDesk"),
    grade = $("#perfGrade"),
    encoder = $("#perfEncoder"),
    memory = $("#perfMemory"),
    test = $("#perfTest"),
    result = $("#perfResult"),
    resolution = $("#perfResolution");
  $("#perfMonitor").checked = renderPrefs.monitor;
  grade.value = renderPrefs.grade;
  encoder.value = renderPrefs.encoder;
  memory.value = renderPrefs.memory;
  $("#perfCount").textContent =
    project.clips.length + (project.clips.length === 1 ? " clip" : " clips");
  $("#perfSize").textContent = canvas.width + " × " + canvas.height;
  function update() {
    $("#perfPlayers").textContent = players.size;
    $("#perfCore").textContent =
      {
        balanced:
          "WebGL playback and compiled colour processing for eligible exports.",
        webgl:
          "Request WebGL for playback and export. Small rounding differences are possible.",
        reference: "Use the original CPU path for colour wheels and curves.",
      }[grade.value] +
      (gradeCore ? " C++ module ready." : " CPU fallback available.");
  }
  grade.onchange = update;
  update();
  gradeReady.then(() => {
    if (panel.isConnected) update();
  });
  $("#perfClear").onclick = () => {
    const required = new Set(
      renderIndex()
        .at(t)
        .layers.filter((c) => !project.mute.includes(c.track))
        .map((c) => c.id),
    );
    trimPlayers(required, 0);
    update();
  };
  encoder.onchange = resolution.onchange = () =>
    (result.textContent = "Run the test with these settings.");
  test.onclick = async () => {
    if (!window.VideoEncoder) {
      result.textContent = "WebCodecs VideoEncoder is unavailable in this browser.";
      return;
    }
    const [w, h] = outputDimensions(+resolution.value);
    test.disabled = encoder.disabled = resolution.disabled = true;
    result.textContent = "Encoding " + w + " × " + h + "…";
    try {
      const { config, checked } = await testedCodec(
        w,
        h,
        30,
        +resolution.value === 2160 ? 40000000 : 8000000,
        encoder.value,
      );
      if (!result.isConnected) return;
      result.textContent =
        checked +
        " frames · " +
        w +
        " × " +
        h +
        " · " +
        encoderLabel(config) +
        ". Physical acceleration is unverified.";
    } catch (e) {
      if (result.isConnected) result.textContent = "Test failed. " + e.message;
    } finally {
      test.disabled = encoder.disabled = resolution.disabled = false;
    }
  };
  $("#perfSave").onclick = () => {
    const next = {
      grade: grade.value,
      encoder: encoder.value,
      memory: memory.value,
      monitor: $("#perfMonitor").checked,
    };
    try {
      localStorage.renderPrefs = JSON.stringify(next);
    } catch {
      return toast("Settings could not be saved");
    }
    Object.assign(renderPrefs, next);
    $("#modal").close();
    draw();
    toast("Performance settings saved");
  };
}

// Count completed preview draws, independent of project or encoder frame rate.
const playStats = document.createElement("span");
playStats.id = "playStats";
playStats.hidden = true;
$("#stage").append(playStats);
let monitorStart = 0,
  monitorFrames = 0;
function resetMonitor() {
  monitorStart = monitorFrames = 0;
  playStats.hidden = true;
}
function sampleMonitor(now) {
  if (!monitorStart) {
    monitorStart = now;
    return;
  }
  monitorFrames++;
  const elapsed = now - monitorStart;
  if (elapsed < 500) return;
  playStats.textContent =
    Math.round((monitorFrames * 1000) / elapsed) +
    " fps · " +
    canvas.width +
    " × " +
    canvas.height +
    " · " +
    players.size +
    " players";
  playStats.hidden = false;
  monitorFrames = 0;
  monitorStart = now;
}
