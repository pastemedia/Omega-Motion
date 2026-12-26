// SPDX-License-Identifier: GPL-3.0-or-later
function suggestCuts(pcm, words, length) {
  const choices = quietGaps(
    pcm,
    words,
    suggestThreshold(pcm) ?? -40,
    0.45,
    0.09,
  ).map(([a, b]) => ({ a, b, type: "Pause" }));
  for (let i = 0; i < words.length; i++) {
    const w = words[i],
      prev = words[i - 1];
    const text = w.word.toLowerCase();
    const type = /^(uh+|um+|erm+|hmm+)$/.test(text)
      ? "Filler"
      : prev && prev.word.toLowerCase() === text && w.start - prev.end < 0.35
        ? "Repeat"
        : "";
    if (type && w.end - w.start > 0.04 && w.end <= length + 0.02)
      choices.push({
        type: type + " · " + text,
        a: Math.max(0, w.start),
        b: Math.min(length, w.end),
      });
  }
  return choices.sort((x, y) => x.a - y.a);
}
async function smartCuts() {
  const c = current();
  if (
    !c ||
    !["video", "audio"].includes(c.kind) ||
    c.freeze ||
    !assets.has(c.asset)
  )
    throw Error("Select a video or audio clip");
  pause();
  modal(
    "Smart cuts",
    '<p id="smartInfo">Listening on this device…</p><div id="suggestions"></div><p>Review repeated words, English fillers and pauses. Applying moves later clips on this track. Check other tracks and captions separately.</p><button class="wide primary" id="commitCuts" disabled>Apply checked cuts</button>',
  );
  const list = $("#suggestions"),
    info = $("#smartInfo"),
    apply = $("#commitCuts");
  const active = () => list.isConnected && $("#modal").open && current() === c;
  let stop;
  function halt() {
    clearTimeout(stop);
    if (playing) pause();
  }
  function cleanup() {
    if (active()) return;
    $("#modal").removeEventListener("close", cleanup);
    halt();
  }
  $("#modal").addEventListener("close", cleanup);
  try {
    const pcm = await decoded(c);
    if (!active()) return;
    let words = [],
      status = "Offline speech";
    try {
      words = await recogniseClip(pcm, c.len);
      if (!words.length) status = "No speech recognised";
    } catch {
      status = "Speech model unavailable";
    }
    if (!active()) return;
    const items = suggestCuts(pcm, words, c.len);
    let gaps;
    function update() {
      gaps = [];
      for (const { a, b, check } of items)
        if (check.checked) {
          const prev = gaps.at(-1);
          if (prev && a <= prev[1] + 0.001) prev[1] = Math.max(prev[1], b);
          else gaps.push([a, b]);
        }
      const seconds = gaps.reduce((s, [a, b]) => s + b - a, 0);
      info.textContent =
        status +
        " · " +
        items.length +
        " suggestions · " +
        seconds.toFixed(2) +
        " s selected";
      apply.disabled = !gaps.length || seconds >= c.len - 0.04;
    }
    for (const item of items) {
      const row = document.createElement("div"),
        label = document.createElement("label"),
        check = document.createElement("input"),
        listen = document.createElement("button");
      row.className = "row";
      label.className = "grow";
      check.type = "checkbox";
      item.check = check;
      check.onchange = update;
      label.append(
        check,
        document.createTextNode(
          item.type + " · " + fmt(item.a) + " – " + fmt(item.b),
        ),
      );
      listen.textContent = "Listen";
      listen.onclick = () => {
        halt();
        const from = Math.max(0, item.a - 0.25);
        seek(c.at + from);
        play();
        stop = setTimeout(halt, 1000 * (Math.min(c.len, item.b + 0.25) - from));
      };
      row.append(label, listen);
      list.append(row);
    }
    apply.onclick = () => {
      halt();
      if (active() && trimPauses(c, gaps)) $("#modal").close();
    };
    update();
  } catch (e) {
    info.textContent = e.message;
  }
}
const dynamicsSpec = {
  threshold: ["Threshold (dB)", -60, 0, 1, -20],
  ratio: ["Ratio", 1, 20, 0.5, 4],
  knee: ["Knee (dB)", 0, 40, 1, 6],
  attack: ["Attack (ms)", 0, 200, 1, 10],
  release: ["Release (ms)", 10, 1000, 10, 180],
  makeup: ["Make-up (dB)", -12, 18, 0.5, 0],
  ceiling: ["Limiter (dB)", -18, 0, 0.5, -1],
};
function validDynamics(d) {
  return (
    d &&
    typeof d.limit === "boolean" &&
    Object.entries(dynamicsSpec).every(
      ([key, [, min, max]]) =>
        Number.isFinite(d[key]) && d[key] >= min && d[key] <= max,
    )
  );
}
function connectDynamics(ctx, input, d) {
  const gain = ctx.createGain();
  for (const key of ["threshold", "ratio", "knee", "attack", "release"])
    input[key].value =
      d[key] / (["attack", "release"].includes(key) ? 1000 : 1);
  // Approximate inverse of Chromium's automatic make-up gain at full scale.
  const compensation =
    0.6 * Math.min(0, d.threshold + d.knee / 2) * (1 - 1 / d.ratio);
  gain.gain.value = 10 ** ((d.makeup + compensation) / 20);
  input.connect(gain);
  if (!d.limit) return gain;
  // Compress above the knee before bounding the sample peaks.
  const limiter = ctx.createDynamicsCompressor();
  configureBus(limiter, "Limit");
  limiter.threshold.value = d.ceiling;
  limiter.attack.value = 0;
  const adjust = ctx.createGain();
  adjust.gain.value = 10 ** ((0.6 * d.ceiling * 0.95) / 20);
  const bound = ctx.createWaveShaper(),
    ceiling = 10 ** (d.ceiling / 20);
  bound.curve = Float32Array.from({ length: 8193 }, (_, i) =>
    clamp(i / 4096 - 1, -ceiling, ceiling),
  );
  gain.connect(limiter).connect(adjust).connect(bound);
  return bound;
}
function dynamicsStudio() {
  pause();
  modal(
    "Compressor and limiter",
    '<section id="dynPanel"><div id="dynFields"></div><label><input id="limiter" type="checkbox">Enable limiter</label><small>Master mix before loudness trim. 20:1 limiter with a sample peak ceiling. Check final peaks after encoding.</small><div class="row"><button id="dynOff">Bypass</button><button class="primary grow" id="dynApply">Apply to master</button></div></section>',
  );
  const draft = { limit: true, ...project.dynamics };
  for (const [key, [title, min, max, step, value]] of Object.entries(
    dynamicsSpec,
  )) {
    draft[key] ??= value;
    const field = rhythmSlider(
      $("#dynFields"),
      "dyn-" + key,
      title,
      min,
      max,
      step,
      draft[key],
      () => (draft[key] = +field.value),
    );
  }
  const toggle = $("#limiter");
  toggle.checked = draft.limit;
  toggle.onchange = () => {
    draft.limit = toggle.checked;
    $("#dyn-ceiling").disabled = !draft.limit;
  };
  toggle.onchange();
  $("#dynApply").onclick = () => {
    edit(() => {
      project.dynamics = draft;
      project.mastering = "Custom";
    });
    $("#modal").close();
  };
  $("#dynOff").onclick = () => {
    edit(() => (project.mastering = "Off"));
    $("#modal").close();
  };
}
async function hardwareReport() {
  modal(
    "Graphics and export",
    '<p>Capabilities reported by this device. Hardware preferred tests an encoder request with that preference. Default tests the standard path. Neither confirms actual GPU use.</p><section id="gpuRows"></section>',
  );
  const list = $("#gpuRows");
  if (previewGrade === undefined)
    try {
      previewGrade = setupPreviewGrade();
    } catch {
      previewGrade = null;
    }
  function row(name, value) {
    const el = document.createElement("div");
    el.className = "row";
    const title = document.createElement("strong");
    title.className = "grow";
    title.textContent = name;
    el.append(title, document.createTextNode(value));
    list.append(el);
  }
  const pad = document.createElement("canvas"),
    gl = pad.getContext("webgl2");
  row("WebGL 2", gl ? "Available" : "Unavailable");
  row("Wheel playback", previewGrade ? "WebGL 2 ready" : "CPU fallback");
  if (gl) {
    row("Renderer", gl.getParameter(gl.RENDERER));
    row("Texture limit", gl.getParameter(gl.MAX_TEXTURE_SIZE) + " px");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  row("WebGPU", navigator.gpu ? "API present" : "Unavailable");
  row("WebCodecs", window.VideoEncoder ? "Encoder API present" : "Unavailable");
  for (const [name, codec] of [
    ["H.264", "avc1.420034"],
    ["VP8", "vp8"],
  ]) {
    for (const height of [720, 1080, 2160]) {
      const [width, h] = outputDimensions(height);
      let result = "Unavailable";
      for (const preference of ["prefer-hardware", "no-preference"]) {
        try {
          const test = await VideoEncoder.isConfigSupported({
            codec,
            width,
            height: h,
            framerate: 30,
            bitrate: 8000000,
            hardwareAcceleration: preference,
          });
          if (test.supported) {
            result =
              preference === "prefer-hardware"
                ? "Hardware preferred"
                : "Default";
            break;
          }
        } catch {}
      }
      if (!list.isConnected) return;
      row(name + " · " + width + " × " + h + " · 30 fps", result);
    }
  }
}
