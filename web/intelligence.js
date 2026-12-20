// SPDX-License-Identifier: GPL-3.0-or-later
let speechPack, superModel;
const enhanced = new Map();
function monoWav(samples) {
  const buffer = new ArrayBuffer(44 + samples.length * 2),
    v = new DataView(buffer);
  for (const [at, tag] of [
    [0, "RIFF"],
    [8, "WAVEfmt "],
    [36, "data"],
  ])
    for (let i = 0; i < tag.length; i++) v.setUint8(at + i, tag.charCodeAt(i));
  for (const [at, n] of [
    [4, buffer.byteLength - 8],
    [16, 16],
    [24, 48000],
    [28, 96000],
    [40, 2 * samples.length],
  ])
    v.setUint32(at, n, true);
  for (const [at, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    v.setUint16(at, n, true);
  for (let i = 0; i < samples.length; i++)
    v.setInt16(44 + i * 2, clamp(samples[i], -32768, 32767), true);
  return new File([buffer], "Clean voice.wav", { type: "audio/wav" });
}
async function denoise(isolate) {
  pause();
  const c = current();
  if (!["video", "audio"].includes(c?.kind))
    throw Error("Select a clip with sound");
  modal("Cleaning speech", '<progress id="voiceProgress" max="1"></progress>');
  try {
    const { Rnnoise } = await import("./vendor/rnnoise.js");
    const input = await ac.decodeAudioData(
      await assets.get(c.asset).file.arrayBuffer(),
    );
    const context = new OfflineAudioContext(1, Math.ceil(c.len * 48000), 48000),
      node = context.createBufferSource();
    node.buffer = input;
    node.playbackRate.setValueAtTime(c.speed, 0);
    if (c.ramp)
      node.playbackRate.linearRampToValueAtTime(
        c.speed + c.ramp * c.len,
        c.len,
      );
    node.connect(context.destination);
    node.start(0, c.offset);
    const raw = (await context.startRendering()).getChannelData(0);
    const rn = (await Rnnoise.load()).createDenoiseState(),
      block = new Float32Array(480);
    let gate = 0;
    try {
      for (let i = 0; i < raw.length; i += 480) {
        for (let j = 0; j < 480; j++) block[j] = (raw[i + j] || 0) * 32768;
        const prob = rn.processFrame(block);
        gate = Math.max(gate * 0.93, Math.min(1, prob * 3));
        for (let j = 0; j < 480 && i + j < raw.length; j++)
          raw[i + j] = block[j] * (isolate ? gate : 1);
        if (i % 96000 === 0) {
          if (!$("#modal").open) return;
          $("#voiceProgress").value = i / raw.length;
          await wait(1);
        }
      }
    } finally {
      rn.destroy();
    }
    const file = monoWav(raw),
      id = uid();
    await loadAsset(file, id);
    await request(store("media", true).put(file, id));
    project.assets.push(id);
    edit(() => {
      const sound = {
        ...baseClip("audio", c.at, 3, c.len),
        asset: id,
        volume: c.volume,
        fade: c.fade,
      };
      project.clips.push(sound);
      selected = sound.id;
      c.volume = 0;
    });
  } finally {
    $("#modal").close();
  }
}
async function upscale(el) {
  if (!superModel) {
    if (!window.ort)
      await new Promise((ok, no) => {
        const script = document.createElement("script");
        script.src = "vendor/ort.wasm.min.js";
        script.onload = ok;
        script.onerror = no;
        document.head.append(script);
      });
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = new URL("vendor/", location.href).href;
    superModel = await ort.InferenceSession.create("vendor/sr.onnx", {
      executionProviders: ["wasm"],
    });
  }
  const w = el.videoWidth || el.naturalWidth || el.width,
    h = el.videoHeight || el.naturalHeight || el.height;
  if (w * h > 921600) throw Error("AI upscale supports up to 720p input");
  const input = document.createElement("canvas"),
    out = document.createElement("canvas");
  input.width = w;
  input.height = h;
  out.width = w * 3;
  out.height = h * 3;
  const src = input.getContext("2d", { willReadFrequently: true }),
    dest = out.getContext("2d", { willReadFrequently: true });
  src.drawImage(el, 0, 0, w, h);
  dest.drawImage(el, 0, 0, out.width, out.height);
  for (let y = 0; y < h; y += 216)
    for (let x = 0; x < w; x += 216) {
      const data = src.getImageData(x - 4, y - 4, 224, 224).data;
      const luma = new Float32Array(224 * 224);
      for (let i = 0; i < luma.length; i++)
        luma[i] =
          (data[4 * i] * 0.299 +
            data[4 * i + 1] * 0.587 +
            data[4 * i + 2] * 0.114) /
          255;
      const result = await superModel.run({
        [superModel.inputNames[0]]: new ort.Tensor(
          "float32",
          luma,
          [1, 1, 224, 224],
        ),
      });
      const hi = result[superModel.outputNames[0]].data;
      const tile = dest.getImageData(
        x * 3,
        y * 3,
        Math.min(216, w - x) * 3,
        Math.min(216, h - y) * 3,
      );
      for (let j = 0; j < tile.height; j++)
        for (let i = 0; i < tile.width; i++) {
          const k = (j * tile.width + i) * 4,
            d = tile.data;
          const delta =
            255 * hi[(j + 12) * 672 + i + 12] -
            (d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114);
          d[k] += delta;
          d[k + 1] += delta;
          d[k + 2] += delta;
        }
      dest.putImageData(tile, x * 3, y * 3);
    }
  return out;
}
function setUpscale() {
  const c = current();
  if (!["image", "video"].includes(c?.kind))
    throw Error("Select a video or photo");
  edit(() => (c.superResolution = !c.superResolution));
  toast(
    c.superResolution
      ? "3× AI detail on for frame export only"
      : "AI detail off",
  );
}
async function reframe() {
  const c = current();
  if (!["image", "video"].includes(c?.kind))
    throw Error("Select a video or photo");
  pause();
  modal("Framing subject", '<progress id="framing" max="1"></progress>');
  try {
    await portraitModel();
    const e = media(c).el,
      thumb = document.createElement("canvas");
    thumb.width = thumb.height = 256;
    const g = thumb.getContext("2d"),
      keys = [],
      old = t;
    for (
      let i = 0;
      i < (c.kind === "image" ? 1 : Math.min(120, Math.ceil(c.len * 2)));
      i++
    ) {
      if (!$("#modal").open) return;
      const at = (i * c.len) / Math.min(120, Math.ceil(c.len * 2));
      t = c.at + at;
      if (c.kind === "video") await resolveFrame(c);
      g.drawImage(e, 0, 0, 256, 256);
      let total = 0,
        sx = 0,
        sy = 0;
      segmenter.segment(thumb, (r) => {
        const data = r.confidenceMasks[0].getAsFloat32Array();
        for (let j = 0; j < data.length; j++) {
          const score = data[j] ** 2;
          total += score;
          sx += (j % 256) * score;
          sy += (j >> 8) * score;
        }
      });
      if (total > 200) {
        const ratio =
          (e.videoWidth || e.naturalWidth) /
          (e.videoHeight || e.naturalHeight) /
          (canvas.width / canvas.height);
        const dx = Math.max(1, ratio),
          dy = Math.max(1, 1 / ratio);
        const x = clamp(
          (0.5 - sx / total / 256) * dx * 100,
          -50 * (dx - 1),
          50 * (dx - 1),
        );
        const y = clamp(
          (0.5 - sy / total / 256) * dy * 100,
          -50 * (dy - 1),
          50 * (dy - 1),
        );
        keys.push({ time: at, x, y, angle: 0, scale: 100, opacity: c.opacity });
      }
      $("#framing").value = at / c.len;
    }
    t = old;
    if (!keys.length) throw Error("No clear person detected");
    edit(() => {
      c.keyframes = keys;
      c.fit = "Fill";
      c.smooth = true;
    });
  } finally {
    $("#modal").close();
    draw();
  }
}
async function highlights() {
  const c = current(),
    pcm = await decoded(c),
    windows = [];
  for (let start = 0; start < c.len; start += 4) {
    const part = pcm.subarray(start * 16000, (start + 4) * 16000);
    let power = 0;
    for (const v of part) power += v * v;
    windows.push({ start, power });
  }
  const best = windows
    .sort((a, b) => b.power - a.power)
    .slice(0, 3)
    .sort((a, b) => a.start - b.start);
  let at = Math.max(
    0,
    ...project.clips
      .filter((x) => x.track === c.track)
      .map((x) => x.at + x.len),
  );
  edit(() => {
    for (const { start } of best) {
      const part = {
        ...structuredClone(c),
        id: uid(),
        at,
        len: Math.min(c.len - start, 4),
        speed: c.speed + start * (c.ramp || 0),
        offset: sourceTime(c, start),
      };
      part.keyframes.forEach((k) => (k.time -= start));
      project.clips.push(part);
      at += part.len;
    }
  });
  toast("Added the strongest audio moments to the end of the track");
}
function removeRegion() {
  const c = current();
  if (!["video", "image"].includes(c?.kind))
    throw Error("Select an image or video");
  modal(
    "Patch a small area",
    '<p>Drag across the object. Nearby pixels fill this fixed rectangle throughout the clip.</p><canvas id="patch" style="position:static;width:100%;height:auto;max-width:none"></canvas><button id="resetPatch">Reset</button>',
  );
  const pad = $("#patch"),
    el = media(c).el;
  pad.width = el.videoWidth || el.naturalWidth;
  pad.height = el.videoHeight || el.naturalHeight;
  const g = pad.getContext("2d");
  g.drawImage(el, 0, 0);
  const coords = (e) => [
    clamp(e.offsetX / pad.clientWidth, 0, 1),
    clamp(e.offsetY / pad.clientHeight, 0, 1),
  ];
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId);
    const [x, y] = coords(e);
    pad.onpointermove = (v) => {
      const [a, b] = coords(v);
      g.drawImage(el, 0, 0);
      g.lineWidth = 4;
      g.strokeStyle = "cyan";
      g.strokeRect(
        x * pad.width,
        y * pad.height,
        (a - x) * pad.width,
        (b - y) * pad.height,
      );
    };
    pad.onpointerup = (v) => {
      const [a, b] = coords(v);
      edit(
        () =>
          (c.patch = [
            Math.min(a, x),
            Math.min(y, b),
            Math.max(a, x),
            Math.max(y, b),
          ]),
      );
      $("#modal").close();
    };
  };
  $("#resetPatch").onclick = () => {
    edit(() => delete c.patch);
    $("#modal").close();
  };
}
function patchImage(el, rect) {
  const pad = document.createElement("canvas"),
    w = (pad.width = el.videoWidth || el.naturalWidth || el.width),
    h = (pad.height = el.videoHeight || el.naturalHeight || el.height),
    g = pad.getContext("2d");
  g.drawImage(el, 0, 0);
  const [x, y, a, b] = rect.map((v, i) => Math.floor(v * (i % 2 ? h : w)));
  const dx = a - x,
    dy = b - y;
  if (!dx || !dy) return el;
  const region = g.getImageData(x - 1, y - 1, dx + 2, dy + 2),
    d = region.data,
    r = dx + 2;
  for (let j = 1; j <= dy; j++)
    for (let i = 1; i <= dx; i++)
      for (let k = 0; k < 3; k++) {
        const u = i / (dx + 1),
          v = j / (dy + 1);
        d[(r * j + i) * 4 + k] =
          0.5 *
          ((1 - u) * d[j * r * 4 + k] +
            u * d[(j * r + dx + 1) * 4 + k] +
            (1 - v) * d[i * 4 + k] +
            v * d[((dy + 1) * r + i) * 4 + k]);
      }
  g.putImageData(region, x - 1, y - 1);
  return pad;
}
