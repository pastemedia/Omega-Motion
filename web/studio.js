// SPDX-License-Identifier: GPL-3.0-or-later
let pending,
  packed = false;
async function download(blob, name) {
  name = name.replace(/[^a-z0-9._ -]/gi, "_");
  if (window.NativeSave) {
    if (pending) return;
    packed = name.endsWith(".omotion");
    pending = blob;
    NativeSave.choose(name, blob.type || "application/octet-stream");
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function saveReady(ok) {
  try {
    if (ok)
      for (let i = 0; i < pending.size; i += 49152) {
        const bytes = new Uint8Array(
          await pending.slice(i, i + 49152).arrayBuffer(),
        );
        if (
          !NativeSave.write(
            btoa(String.fromCharCode(...bytes)),
            i + bytes.length >= pending.size,
          )
        )
          throw Error("Unable to write file");
      }
    if (ok && packed) {
      modal(
        "Project saved",
        '<p>Includes all original files in this project, even unused imports. Share only with people you trust.</p><button class="primary" id="sendPack">Share project…</button>',
      );
      $("#sendPack").onclick = () => {
        NativeSave.share();
        $("#modal").close();
      };
    }
  } catch (e) {
    toast(e.message);
  } finally {
    pending = null;
  }
}
async function packBytes() {
  if (missingSources().length)
    throw Error("Relink missing files in Media manager first");
  const p = structuredClone(project),
    files = {};
  if (
    p.assets.reduce((sum, id) => sum + assets.get(id).file.size, 0) >
    1000 * 1024 * 1024
  )
    throw Error("Project exceeds 1 GB portable limit");
  p.media = [];
  for (const id of p.assets) {
    const { file } = assets.get(id);
    files[id] = new Uint8Array(await file.arrayBuffer());
    p.media.push({ id, name: file.name, type: file.type });
  }
  files["edit.json"] = fflate.strToU8(JSON.stringify(p));
  return fflate.zipSync(files, { level: 0 });
}
$("#bundle").onclick = async () => {
  try {
    pause();
    const name = project.name;
    download(
      new Blob([await packBytes()], { type: "application/octet-stream" }),
      name + ".omotion",
    );
  } catch (e) {
    toast(e.message);
  }
};
async function unpack(file) {
  let total = 0;
  const z = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (e) => {
      total += e.originalSize;
      if (total > 1024 ** 3 || (e.compression !== 0 && e.compression !== 8))
        throw Error("Invalid or oversized project");
      return true;
    },
  });
  const p = JSON.parse(fflate.strFromU8(z["edit.json"]));
  if (
    p.version !== 1 ||
    !Array.isArray(p.media) ||
    p.media.length > 1000 ||
    !Array.isArray(p.clips) ||
    p.clips.length > 10000 ||
    ![...$("#ratio").options].some((o) => o.value === p.ratio)
  )
    throw Error("Unsupported project");
  if (
    !Number.isFinite(p.master) ||
    (p.trimDb !== undefined &&
      (!Number.isFinite(p.trimDb) || p.trimDb < -96 || p.trimDb > 24)) ||
    typeof p.name !== "string" ||
    !Array.isArray(p.tracks) ||
    p.tracks.length < 4 ||
    p.tracks.length > 128 ||
    !Array.isArray(p.mute) ||
    !p.tracks.every((k) => typeof k === "string")
  )
    throw Error("Invalid project");
  if (!validCubeLibrary(p)) throw Error("Invalid LUT library");
  if (p.mixScenes !== undefined && !validMixScenes(p.mixScenes))
    throw Error("Invalid mix scenes");
  if (p.collections !== undefined && !validBins(p.collections))
    throw Error("Invalid collections");
  if (p.markers !== undefined && !validMarkers(p.markers))
    throw Error("Invalid timeline markers");
  if (p.graph && !validGraph(p.graph, p.tracks.length))
    throw Error("Invalid layer graph");
  const duck = p.duck;
  if (
    duck &&
    (![duck.target, duck.voice].every(
      (i) => Number.isInteger(i) && i >= 0 && i < p.tracks.length,
    ) ||
      ![duck.depth, duck.attack, duck.release].every(
        (n) => Number.isFinite(n) && n > 0 && n <= 36,
      ) ||
      !Array.isArray(duck.regions) ||
      !duck.regions.every(
        (r) =>
          Array.isArray(r) &&
          r.length === 2 &&
          r.every(Number.isFinite) &&
          r[0] >= 0 &&
          r[0] < r[1],
      ))
  )
    throw Error("Invalid ducking settings");
  const ids = new Map();
  for (const m of p.media) {
    if (
      !/^[\da-f-]{36}$/.test(m.id) ||
      !z[m.id] ||
      !/^(video|image|audio)\//.test(m.type)
    )
      throw Error("Invalid media");
    ids.set(m.id, uid());
  }
  if (
    (p.dynamics !== undefined || p.mastering === "Custom") &&
    !validDynamics(p.dynamics)
  )
    throw Error("Invalid dynamics");
  if (!validSequences(p)) throw Error("Invalid sequence hierarchy");
  const clipIds = new Map();
  for (const c of p.clips) {
    if (!c?.id) continue;
    if (clipIds.has(c.id)) throw Error("Duplicate clip identifier");
    clipIds.set(c.id, uid());
  }
  for (const c of p.clips) {
    if (c.anchor !== undefined) {
      if (
        !c.anchor ||
        !Number.isFinite(c.anchor.offset) ||
        typeof c.anchor.id !== "string"
      )
        throw Error("Invalid footage connection");
      if (clipIds.has(c.anchor.id)) c.anchor.id = clipIds.get(c.anchor.id);
      else delete c.anchor;
    }
    if (
      c.finish !== undefined &&
      (!validFinish(c.finish) ||
        !layerBlends.includes(c.blend) ||
        c.kind === "audio")
    )
      throw Error("Invalid layer effects");
    if (!validMaskKeys(c)) throw Error("Invalid animated mask");
    if (
      !["scene", "text", "video", "audio", "image"].includes(c.kind) ||
      !(c.len > 0 && c.len < 86400 && c.at >= 0 && c.at < 86400) ||
      !Number.isFinite(c.at + c.len) ||
      !Array.isArray(c.keyframes)
    )
      throw Error("Invalid timeline");
    for (const k of Object.keys(baseClip("", 0, 0)))
      if (typeof baseClip("", 0, 0)[k] === "number" && !Number.isFinite(c[k]))
        throw Error("Invalid settings");
    if (
      c.flowFPS !== undefined &&
      (!Number.isFinite(c.flowFPS) || c.flowFPS < 1 || c.flowFPS > 240)
    )
      throw Error("Invalid interpolation rate");
    if (
      c.lutMix !== undefined &&
      (!Number.isFinite(c.lutMix) || c.lutMix < 0 || c.lutMix > 100)
    )
      throw Error("Invalid LUT strength");
    if (c.soundShape !== undefined && !validSoundShape(c.soundShape))
      throw Error("Invalid equaliser settings");
    if (
      c.motionStyle !== undefined &&
      (!(c.kind === "text" || visualClip(c)) ||
        !validMotionStyle(c.motionStyle, c.kind === "text"))
    )
      throw Error("Invalid motion style");
    if (!validLanguages(c)) throw Error("Invalid subtitle languages");
    if (c.chroma && !validKey(c.chroma)) throw Error("Invalid chroma key");
    if (c.graphic === "Motion" && !validPack(c))
      throw Error("Invalid motion graphic");
    if (
      c.subject !== undefined &&
      (c.kind !== "video" || !validSubject(c.subject))
    )
      throw Error("Invalid motion path");
    if (
      c.rates !== undefined &&
      (!["audio", "video"].includes(c.kind) ||
        !validRates(c.rates) ||
        c.ramp ||
        c.rates[0][1] !== c.speed)
    )
      throw Error("Invalid speed curve");
    if (
      c.freeze !== undefined &&
      (c.kind !== "video" || c.freeze !== true || c.rates || c.ramp)
    )
      throw Error("Invalid freeze frame");
    if (c.join !== undefined && (!visualClip(c) || !validJoin(c.join)))
      throw Error("Invalid transition");
    if (c.privacy !== undefined && !validPrivacy(c.privacy, c))
      throw Error("Invalid privacy settings");
    if (c.colour !== undefined && (!validColour(c.colour) || !canGrade(c)))
      throw Error("Invalid colour settings");
    if (
      c.sequence !== undefined &&
      (typeof c.sequence !== "string" ||
        !c.sequence ||
        typeof c.sequenceName !== "string")
    )
      throw Error("Invalid sequence");
    if (
      c.titleDesign &&
      (!validStagger(c.titleDesign) ||
        !Number.isFinite(c.titleDesign.duration) ||
        c.titleDesign.duration <= 0 ||
        (c.titleDesign.detail !== undefined &&
          (typeof c.titleDesign.detail !== "string" ||
            c.titleDesign.detail.length > 120)) ||
        (c.titleDesign.align !== undefined &&
          !["Left", "Centre", "Right"].includes(c.titleDesign.align)) ||
        typeof c.text !== "string")
    )
      throw Error("Invalid animated title");
    if (!validMatte(c.matte)) throw Error("Invalid cutout settings");
    if (!validCaption(c)) throw Error("Invalid subtitle style or timing");
    if (c.kind === "scene" && ![0, 1, 2].includes(c.scene))
      throw Error("Invalid background");
    if (
      typeof c.text !== "string" ||
      !/^#[0-9a-f]{6}$/i.test(c.color) ||
      !Number.isInteger(c.track) ||
      c.track < 0 ||
      c.track >= p.tracks.length ||
      c.speed < 0.25 ||
      c.speed > 3
    )
      throw Error("Invalid clip");
    if (
      c.ramp !== undefined &&
      (!Number.isFinite(c.ramp) ||
        c.speed + c.ramp * c.len < 0.2499 ||
        c.speed + c.ramp * c.len > 3.0001)
    )
      throw Error("Invalid speed ramp");
    if (
      c.audioFade !== undefined &&
      (!c.audioFade ||
        ![c.audioFade.in, c.audioFade.out].every(
          (d) => Number.isFinite(d) && d >= 0,
        ) ||
        ![c.audioFade.curveIn, c.audioFade.curveOut].every((s) =>
          fadeShapes.includes(s),
        ))
    )
      throw Error("Invalid audio fade");
    if (
      c.polygon &&
      (!Array.isArray(c.polygon) ||
        !c.polygon.every(
          (p) =>
            Array.isArray(p) &&
            [2, 6].includes(p.length) &&
            p.every(Number.isFinite),
        ))
    )
      throw Error("Invalid mask");
    if (
      c.curve &&
      (!Array.isArray(c.curve) ||
        c.curve.length !== 2 ||
        !c.curve.every(Number.isFinite))
    )
      throw Error("Invalid curve");
    if (
      c.patch &&
      (!Array.isArray(c.patch) ||
        c.patch.length !== 4 ||
        !c.patch.every((x) => Number.isFinite(x) && x >= 0 && x <= 1))
    )
      throw Error("Invalid rectangle");
    if (c.nodes && !validateChain(c.nodes)) throw Error("Invalid effects");
    if (c.beats && (!Array.isArray(c.beats) || !c.beats.every(Number.isFinite)))
      throw Error("Invalid beat data");
    if (
      c.keyframes.some(
        (f) =>
          (f.ease !== undefined && !validEase54(f.ease)) ||
          !["time", "x", "y", "angle", "scale", "opacity"].every((k) =>
            Number.isFinite(f[k]),
          ),
      )
    )
      throw Error("Invalid keys");
    if (["video", "audio", "image"].includes(c.kind) && !ids.has(c.asset))
      throw Error("Missing source");
    c.keyframes.sort((a, b) => a.time - b.time);
    c.asset = ids.get(c.asset);
    c.id = (c.id && clipIds.get(c.id)) || uid();
  }
  for (const m of p.media)
    await request(
      store("media", true).put(
        new File([z[m.id]], m.name, { type: m.type }),
        ids.get(m.id),
      ),
    );
  p.assets = [...ids.values()];
  delete p.media;
  p.id = uid();
  await activate(p);
}
const looksList = {
  Original: {},
  Ember: { contrast: 112, saturation: 134, hue: -12 },
  Ice: { saturation: 75, brightness: 112, hue: 22 },
  Noir: { contrast: 132, saturation: 0 },
  Soft: { brightness: 115, contrast: 85, saturation: 85 },
  Neon: { saturation: 190, contrast: 130, hue: 17 },
};
const fields = ["brightness", "contrast", "hue", "saturation", "blur"];
const userLooks = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem("lookBank") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
})();
function presetImport(p) {
  if (p.type === "motion-plugin-1") return pluginImport(p);
  if (p.type === "omega-effects-1" && validateChain(p.nodes) && current()) {
    edit(() => (current().nodes = p.nodes));
    return;
  }
  if (
    p.type !== "omega-look-1" ||
    typeof p.name !== "string" ||
    fields.some((k) => !Number.isFinite(p[k]) || Math.abs(p[k]) > 300)
  )
    throw Error("Invalid look");
  userLooks.push(p);
  try {
    localStorage.setItem("lookBank", JSON.stringify(userLooks));
  } catch {}
  tab = "Looks";
  library();
}
function looks(s) {
  s.innerHTML =
    '<h2>Colour presets</h2><div class="grid"></div><hr><button class="wide" id="saveLook">Save & share look</button><p>Import community look JSON files through Media. Looks contain colour settings only.</p>';
  for (const [name, p] of [
    ...Object.entries(looksList),
    ...userLooks.map((p) => [p.name, p]),
  ]) {
    const v = {
      brightness: 100,
      contrast: 100,
      hue: 0,
      saturation: 100,
      blur: 0,
      ...p,
    };
    const style =
      "brightness(" +
      v.brightness +
      "%) saturate(" +
      v.saturation +
      "%) hue-rotate(" +
      v.hue +
      "deg) contrast(" +
      v.contrast +
      "%)";
    $("#shelf .grid").append(
      tile(
        name,
        '<img src="' + art[0] + '" style="filter:' + style + '">',
        () => {
          if (!current()) return toast("Select a clip first");
          edit(() => fields.forEach((k) => (current()[k] = v[k])));
        },
      ),
    );
  }
  $("#saveLook").onclick = () => {
    if (!current()) return;
    const p = { type: "omega-look-1", name: "Look " + (userLooks.length + 1) };
    fields.forEach((k) => (p[k] = current()[k]));
    presetImport(p);
    download(
      new Blob([JSON.stringify(p)], { type: "application/json" }),
      p.name + ".json",
    );
  };
}
function audioPanel(s) {
  s.innerHTML =
    '<h2>Audio mixer</h2><label>Master<input id="master" type="range" min="0" max="150" value="' +
    project.master +
    '"></label><progress max="1" value="0" id="level" aria-label="Master audio level"></progress><button id="openTrackMixer" class="wide">Track mixer</button><button id="lufs" class="wide">Loudness normalisation</button><h3>Channels</h3><div id="channels"></div><button id="normalize" class="wide">Normalise selected audio</button><button class="wide" id="beats">Detect beats</button><p>Adjust clip volume, bass, treble and pan in Studio.</p>';
  s.insertAdjacentHTML(
    "afterbegin",
    '<label>Mastering<select id="mastering"><option>Off</option><option>Dialogue</option><option>Music</option><option>Limit</option><option>Custom</option></select></label><button class="wide" id="dynamics">Compressor and limiter</button>',
  );
  $("#mastering").value = project.mastering || "Off";
  $("#dynamics").onclick = dynamicsStudio;
  $("#openTrackMixer").onclick = () => mixing();
  $("#mastering").onchange = (e) => {
    if (e.target.value === "Custom" && !project.dynamics) {
      e.target.value = project.mastering || "Off";
      return dynamicsStudio();
    }
    edit(() => (project.mastering = e.target.value));
  };
  let masterMoved = false;
  $("#master").oninput = (e) => {
    if (!masterMoved) {
      checkpoint();
      masterMoved = true;
    }
    project.master = +e.target.value;
    mix.gain.value = project.master / 100;
    scheduleSave();
  };
  $("#master").onchange = () => (masterMoved = false);
  for (const c of project.clips.filter((c) =>
    ["video", "audio"].includes(c.kind),
  )) {
    const l = document.createElement("label");
    l.innerHTML =
      "<span>" +
      escapeHTML(label(c).slice(0, 10)) +
      '</span><input type="range" min="0" max="200" value="' +
      c.volume +
      '">';
    let moved = false;
    l.lastChild.oninput = (e) => {
      if (!moved) {
        checkpoint();
        moved = true;
      }
      c.volume = +e.target.value;
      draw();
      scheduleSave();
    };
    l.lastChild.onchange = () => (moved = false);
    $("#channels").append(l);
  }
  s.insertAdjacentHTML(
    "beforeend",
    '<button class="wide" id="voice">Record voice-over</button>',
  );
  $("#voice").onclick = voiceOver;
  s.insertAdjacentHTML(
    "beforeend",
    '<h3>Original sounds</h3><small>CC0 · free for all projects</small><div class="row" id="sounds"></div>',
  );
  for (const name of ["Drift", "Rise", "Chime"]) {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => importFiles([soundAsset(name)]);
    $("#sounds").append(b);
  }
  $("#lufs").onclick = loudnessStudio;
  $("#normalize").onclick = () => audioAnalysis(false);
  $("#beats").onclick = () => audioAnalysis(true);
}
async function decoded(c) {
  if (!c || c.freeze || !["video", "audio"].includes(c.kind))
    throw Error("Select a video or audio clip");
  const ab = await assets.get(c.asset).file.arrayBuffer();
  const source = await ac.decodeAudioData(ab);
  const offline = new OfflineAudioContext(1, Math.ceil(16000 * c.len), 16000),
    node = offline.createBufferSource();
  node.buffer = source;
  scheduleRates(node.playbackRate, c, 0);
  node.connect(offline.destination);
  node.start(0, c.offset);
  return (await offline.startRendering()).getChannelData(0);
}
async function audioAnalysis(beats) {
  try {
    const c = current(),
      arr = await decoded(c);
    let peak = 0.001,
      last = 0,
      avg = 0,
      marks = [];
    for (let i = 0; i < arr.length; i += 800) {
      let v = 0;
      for (const x of arr.subarray(i, i + 800)) {
        v += x * x;
        peak = Math.max(peak, Math.abs(x));
      }
      if (i - last > 4000 && v > avg * 2 && v > 1) {
        last = i;
        marks.push(i / 16000);
      }
      avg = 0.85 * avg + 0.15 * v;
    }
    if (beats) {
      edit(() => (c.beats = marks));
      toast(marks.length + " beat markers");
    } else edit(() => (c.volume = Math.min(200, Math.round(90 / peak))));
  } catch (e) {
    toast(e.message);
  }
}
let previous = 0;
const sample = document.createElement("canvas");
sample.width = 96;
sample.height = 54;
function scope() {
  if (playing && performance.now() - previous < 140) return;
  previous = performance.now();
  if ($("#level")) {
    const a = new Float32Array(512);
    meter.getFloatTimeDomainData(a);
    $("#level").value = Math.max(...a);
  }
  if (rendering || !$("#scope")?.getClientRects().length) return;
  const g = sample.getContext("2d", { willReadFrequently: true });
  g.drawImage(canvas, 0, 0, 96, 54);
  const pixels = g.getImageData(0, 0, 96, 54).data,
    output = $("#scope").getContext("2d");
  output.clearRect(0, 0, 200, 65);
  if (scopeMode) return scopes(pixels, output);
  for (let k = 0; k < 3; k++) {
    const bins = new Uint32Array(100);
    for (let i = k; i < pixels.length; i += 4)
      bins[Math.floor((pixels[i] * 100) / 256)]++;
    output.fillStyle = ["#ff595e99", "#44ff9099", "#549affaa"][k];
    bins.forEach((n, i) => output.fillRect(i * 2, 65, 2, -Math.sqrt(n) * 4));
  }
}
function captions(rows) {
  if (!rows.length) return toast("No captions found");
  edit(() => {
    for (const [a, b, text, wordTimes] of rows)
      if (b > a)
        project.clips.push({
          ...baseClip("text", a, 2, b - a),
          ...(insideSequence
            ? { sequence: insideSequence, sequenceName: seqName(insideSequence) }
            : {}),
          text,
          font: 4.6,
          caption: true,
          wordTimes,
          y: 36,
        });
  });
  toast(rows.length + " captions");
}
function addSRT(str) {
  const sec = (x) =>
    x
      .replace(",", ".")
      .split(":")
      .reduce((n, i) => n * 60 + Number(i), 0);
  const rows = [];
  for (const group of str.trim().split(/\r?\n\s*\r?\n/)) {
    const m = group.match(
      /(\d+:\d+:\d+[.,]\d+)\s*-->\s*(\d+:\d+:\d+[.,]\d+)\s+([\s\S]+)/,
    );
    if (m) rows.push([sec(m[1]), sec(m[2]), m[3]]);
  }
  captions(rows);
}
function exportSRT() {
  const stamp = (n) =>
    new Date(n * 1000).toISOString().slice(11, 23).replace(".", ",");
  const lines = project.clips.filter(isCaption);
  const text = (
    lines.length
      ? lines
      : project.clips.filter(
          (c) => c.kind === "text" && !c.adjustment && !c.graphic,
        )
  )
    .sort((a, b) => a.at - b.at)
    .map((c, i) =>
      [i + 1, stamp(c.at) + " --> " + stamp(c.at + c.len), c.text].join("\n"),
    )
    .join("\n\n");
  download(new Blob([text], { type: "text/plain" }), project.name + ".srt");
}
async function recogniseClip(pcm, length) {
  let model;
  try {
    if (!window.Vosk)
      await new Promise((ok, no) => {
        const s = document.createElement("script");
        s.src = "vendor/vosk.js";
        s.onload = ok;
        s.onerror = no;
        document.head.append(s);
      });
    model = await Vosk.createModel(
      speechPack || new URL("speech.tar.gz", location.href).href,
      -1,
    );
    const r = new model.KaldiRecognizer(16000);
    r.setWords(true);
    return await new Promise((resolve, reject) => {
      let list = [];
      const timer = setTimeout(
        () => reject(Error("Recognition timeout")),
        Math.max(90000, length * 1500),
      );
      r.on("error", (m) => reject(Error(m.error)));
      r.on("result", (m) => {
        list.push(...(m.result.result || []));
        clearTimeout(timer);
        resolve(list);
      });
      r.acceptWaveformFloat(pcm.slice(), 16000);
      r.retrieveFinalResult();
    });
  } finally {
    model?.terminate();
  }
}
async function transcribe() {
  let progress;
  pause();
  const c = current();

  try {
    const pcm = await decoded(c);
    modal(
      "Offline captions",
      "<p>Recognizing speech on this device…</p><progress aria-label=\"Transcription progress\"></progress>",
    );
    progress = $("#modal progress");
    const words = await recogniseClip(pcm, c.len);
    if (!progress.isConnected || !$("#modal").open || current() !== c) return;
    const rows = phraseRows(words, c.len, c.at);
    captions(rows);
  } catch (e) {
    toast(e.message || "Could not transcribe");
  } finally {
    if (progress?.isConnected) $("#modal").close();
  }
}
function exportMenu() {
  if (missingSources().length) return mediaManager();
  pause();
  const types = [
    "video/mp4;codecs=avc1.42001f,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
  ].filter((x) => window.MediaRecorder?.isTypeSupported(x));
  const canRecord =
    types.length > 0 && typeof canvas.captureStream === "function";
  if (!canRecord && !window.VideoEncoder)
    return toast("Video export unavailable in this browser");
  modal(
    "Export video",
    (project.clips.some((c) => c.privacy)
      ? "<p>Privacy masks active. Review the exported video for missed details before sharing. Project packs contain original media.</p>"
      : "") +
      "<p>" +
      escapeHTML(project.name) +
      " · " +
      project.ratio +
      " · " +
      fmt(end()) +
      '</p><label>Resolution<select id="resolution"><option>540</option><option>720</option><option selected>1080</option><option>2160</option></select></label><label>Frame rate<select id="fps"><option>24</option><option selected>30</option><option>60</option></select></label><label>Format<select id="codec">' +
      (window.VideoEncoder
        ? '<option value="offline">MP4 · frame by frame</option>'
        : "") +
      (canRecord
        ? '<option value="compat">MP4 · H.264 + AAC</option>' +
          types.map((v) => "<option>" + v + "</option>").join("")
        : "") +
      '</select></label><label>Mbps<input id="rate" type="number" min="1" max="80" value="8"></label><p>Frame mode waits for each seek. Compatible mode records in real time. Large exports require more memory.</p><button id="start" class="primary wide">Export video</button>',
  );
  if (window.VideoEncoder) {
    const b = document.createElement("button");
    b.className = "wide";
    b.id = "queuePreset";
    b.textContent = "Queue MP4";
    b.onclick = () =>
      enqueue([
        +$("#resolution").value,
        +$("#fps").value,
        clamp(+$("#rate").value, 1, 80) * 1e6,
      ]);
    $("#start").after(b);
  }
  deliverySettings();
  $("#start").onclick = () =>
    record(
      +$("#resolution").value,
      +$("#fps").value,
      $("#codec").value,
      clamp(+$("#rate").value, 1, 80) * 1e6,
    );
}
async function record(res, fps, mimeType, videoBitsPerSecond) {
  if (mimeType === "offline")
    return offlineExport(res, fps, videoBitsPerSecond);
  const old = t;
  let capture, rec;
  const compatible = mimeType === "compat";
  if (compatible)
    mimeType = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(
      (x) => MediaRecorder.isTypeSupported(x),
    );
  try {
    rendering = true;
    document.body.classList.add("rendering");
    disposePlayers();
    await ac.resume();
    modal(
      "Rendering",
      '<progress id="progress" max="1" aria-label="Export progress"></progress><p>Keep this window open. Close to cancel.</p>',
    );
    size(res);
    seek(0);
    for (const c of project.clips) if (c.asset) media(c);
    await Promise.all(
      [...players.values()].map(async (p) => {
        for (let i = 0; i < 100 && (p.el.readyState < 2 || p.el.seeking); i++)
          await wait(40);
        if (p.el.readyState < 2) throw Error("Media failed to load");
      }),
    );
    draw();
    capture = canvas.captureStream(fps);
    const audioTrack = stream.stream.getAudioTracks()[0];
    if (audioTrack) capture.addTrack(audioTrack.clone());
    rec = new MediaRecorder(capture, { mimeType, videoBitsPerSecond });
    const chunks = [];
    const done = new Promise((ok, no) => {
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = ok;
      rec.onerror = (e) => no(e.error);
    });
    rec.start(500);
    play();
    while (playing && $("#modal").open && rec.state === "recording") {
      $("#progress").value = t / end();
      await wait(30);
    }
    pause();
    if (rec.state === "recording") rec.stop();
    await done;
    if ($("#modal").open && chunks.length) {
      const type = mimeType.split(";")[0];
      let blob = new Blob(chunks, { type });
      if (compatible) {
        modal(
          "Encoding compatible MP4",
          '<progress aria-label="Encoding compatible MP4"></progress><p>Converting video to H.264 and audio to AAC locally.</p>',
        );
        blob = await convertVideo(blob, [
          "-vf",
          "setpts=PTS-STARTPTS,fps=" + fps + ",tpad=stop_mode=clone:stop=-1",
          "-af",
          "asetpts=PTS-STARTPTS,apad",
          "-t",
          String(end()),
          "-b:v",
          String(videoBitsPerSecond),
        ]);
      }
      if ($("#modal").open)
        download(blob, project.name + "." + blob.type.split("/")[1]);
    }
  } catch (e) {
    if (e?.message !== "Export cancelled") toast(e.message || "Export failed");
  } finally {
    pause();
    capture?.getTracks().forEach((x) => x.stop());
    $("#modal").close();
    releaseRenderPads();
    rendering = false;
    document.body.classList.remove("rendering");
    disposePlayers();
    size();
    seek(old);
  }
}
$("#export").onclick = exportMenu;
if (!batchFrame) boot().catch((e) => toast(e.message));
async function convertVideo(file, options) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const worker = new Worker("convert.js");
  try {
    return await new Promise((resolve, reject) => {
      if (rendering && !$("#modal").open) {
        worker.terminate();
        return reject(Error("Export cancelled"));
      }
      if (rendering)
        onModalClose(() => {
          worker.terminate();
          reject(Error("Export cancelled"));
        });
      worker.onmessage = ({ data }) =>
        data.error
          ? reject(
              Error(
                String(data.error).trim().split("\n").pop().slice(0, 140) ||
                  "MP4 encoding failed",
              ),
            )
          : resolve(new Blob([data.out], { type: "video/mp4" }));
      worker.onerror = (e) =>
        reject(Error(e.message || "MP4 encoder failed to load"));
      worker.postMessage(
        {
          bytes,
          args: [
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            ...options,
          ],
        },
        [bytes.buffer],
      );
    });
  } finally {
    worker.terminate();
  }
}
