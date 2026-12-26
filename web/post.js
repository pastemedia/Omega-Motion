// SPDX-License-Identifier: GPL-3.0-or-later
function cropKeys(
  samples,
  aspect,
  target,
  radius,
  opacity,
  anchorX = 50,
  anchorY = 50,
) {
  const dx = Math.max(1, aspect / target),
    dy = Math.max(1, target / aspect);
  return samples.map((point, i) => {
    const nearby = samples.slice(Math.max(0, i - radius), i + radius + 1);
    const axis = (key, scale) =>
      clamp(
        (50 - nearby.reduce((n, p) => n + p[key], 0) / nearby.length) * scale +
          (key === "x" ? anchorX : anchorY) -
          50,
        -50 * (scale - 1),
        50 * (scale - 1),
      );
    return {
      time: point.time,
      x: axis("x", dx),
      y: axis("y", dy),
      scale: 100,
      angle: 0,
      opacity,
    };
  });
}
function findFace(pad, last) {
  const faces = faceModel.detect(pad).detections.map(({ boundingBox: b }) => ({
    x: (100 * (b.originX + b.width / 2)) / pad.width,
    y: (100 * (b.originY + 0.48 * b.height)) / pad.height,
    area: b.width * b.height,
  }));
  const cost = (p) => (last ? Math.hypot(p.x - last.x, p.y - last.y) : -p.area);
  return faces.sort((a, b) => cost(a) - cost(b))[0];
}
function findPerson(pad) {
  let total = 0,
    sx = 0,
    sy = 0;
  segmenter.segment(pad, (r) => {
    const data = r.confidenceMasks[0].getAsFloat32Array();
    for (let j = 0; j < data.length; j++) {
      const weight = data[j] ** 2;
      total += weight;
      sx += (j % 256) * weight;
      sy += (j >> 8) * weight;
    }
  });
  if (total > 200)
    return { x: (100 * sx) / total / 256, y: (100 * sy) / total / 256 };
}
function reframe() {
  const c = current();
  if (!["video", "image"].includes(c?.kind))
    throw Error("Select a video or photo");
  pause();
  modal(
    "Smart reframe",
    '<canvas id="cropView"></canvas><label>Project ratio<select id="cropRatio"></select></label><label>Subject<select id="cropMode"><option>Face</option><option>Person</option><option>Group</option></select></label><div id="cropTuning"></div><p id="cropInfo">Applying changes the project ratio and replaces this clip’s transform keys. Review other layers afterwards.</p><progress id="framing" max="1" value="0"></progress><button id="analyseCrop" class="wide">Analyse clip</button><button id="applyCrop" class="wide primary" disabled>Apply framing</button>',
  );
  const view = $("#cropView"),
    ratio = $("#cropRatio"),
    mode = $("#cropMode"),
    info = $("#cropInfo"),
    analyse = $("#analyseCrop"),
    apply = $("#applyCrop"),
    progress = $("#framing");
  for (const o of $("#ratio").options) ratio.add(new Option(o.value, o.value));
  ratio.value = "9:16";
  if (c.subject) mode.add(new Option("Tracked path"));
  const radius = rhythmSlider(
    $("#cropTuning"),
    "cropSmooth",
    "Smoothing",
    0,
    8,
    1,
    2,
    preview,
  );
  const anchorX = rhythmSlider(
    $("#cropTuning"),
    "anchorX",
    "Subject X (%)",
    15,
    85,
    1,
    50,
    preview,
  );
  const anchorY = rhythmSlider(
    $("#cropTuning"),
    "anchorY",
    "Subject Y (%)",
    15,
    85,
    1,
    50,
    preview,
  );
  const asset = assets.get(c.asset),
    video = c.kind === "video",
    source = video ? document.createElement("video") : asset.el;
  if (video) {
    source.muted = true;
    source.playsInline = true;
    source.src = asset.url;
  }
  const open = () => view.isConnected && $("#modal").open;
  const pad = document.createElement("canvas"),
    ctx = pad.getContext("2d");
  let points = [],
    keys = [],
    aspect;
  function preview() {
    if (!aspect) return;
    const [a, b] = ratio.value.split(":").map(Number),
      target = a / b;
    keys = cropKeys(
      points,
      aspect,
      target,
      +radius.value,
      c.opacity,
      +anchorX.value,
      +anchorY.value,
    );
    const last = keys.at(-1);
    view.width = Math.round(420 * Math.min(1, target));
    view.height = Math.round(420 * Math.min(1, 1 / target));
    const w = Math.max(view.width, view.height * aspect),
      h = w / aspect;
    view
      .getContext("2d")
      .drawImage(
        source,
        (view.width - w) / 2 + (view.width * (last?.x || 0)) / 100,
        (view.height - h) / 2 + (view.height * (last?.y || 0)) / 100,
        w,
        h,
      );
  }
  ratio.onchange = preview;
  mode.onchange = () => {
    points = [];
    apply.disabled = true;
    progress.value = 0;
    preview();
  };
  analyse.onclick = async () => {
    analyse.disabled = mode.disabled = apply.disabled = true;
    points = [];
    info.textContent = "Analysing on this device…";
    try {
      if (mode.value === "Person") await portraitModel();
      if (["Face", "Group"].includes(mode.value))
        await preparePrivacy({ faces: true });
      const count = video
        ? Math.min(180, Math.max(2, Math.ceil(c.len * 3)))
        : 1;
      for (let i = 0; i < count; i++) {
        if (!open()) return;
        const time =
          count === 1 ? 0 : (i * Math.max(0, c.len - 0.001)) / (count - 1);
        if (video) {
          const limit = performance.now() + 10000;
          while (!source.readyState && open() && performance.now() < limit)
            await wait(12);
          if (!open()) return;
          if (!source.readyState) throw Error("Unable to read video");
          source.currentTime = clamp(
            sourceTime(c, time),
            0,
            Math.max(0, source.duration - 0.001),
          );
          while (
            (source.seeking || source.readyState < 2) &&
            open() &&
            performance.now() < limit
          )
            await wait(8);
          if (!open()) return;
          if (source.seeking || source.readyState < 2)
            throw Error("Unable to seek");
        }
        aspect =
          (source.videoWidth || source.naturalWidth) /
          (source.videoHeight || source.naturalHeight);
        pad.width =
          mode.value !== "Person" ? Math.round(480 * Math.min(1, aspect)) : 256;
        pad.height =
          mode.value !== "Person"
            ? Math.round(480 * Math.min(1, 1 / aspect))
            : 256;
        ctx.drawImage(source, 0, 0, pad.width, pad.height);
        const point =
          mode.value === "Tracked path"
            ? subjectPoint(c.subject.points, sourceTime(c, time))
            : mode.value === "Person"
              ? findPerson(pad)
              : mode.value === "Group"
                ? detectGroup(pad)
                : findFace(pad, points.at(-1));
        if (point) points.push({ ...point, time });
        progress.value = (i + 1) / count;
        preview();
      }
      apply.disabled = !points.length;
      info.textContent = points.length
        ? points.length +
          " of " +
          count +
          " samples located. Applying changes project ratio and replaces transform keys."
        : "No subject found. Try another mode or use Motion tracker.";
    } catch (e) {
      info.textContent = e.message;
    } finally {
      analyse.disabled = mode.disabled = false;
    }
  };
  apply.onclick = () => {
    if (!keys.length || current() !== c) return;
    edit(() => {
      project.ratio = ratio.value;
      c.fit = "Fill";
      c.keyframes = keys;
      c.smooth = true;
      delete c.curve;
    });
    $("#modal").close();
  };
  // A queued close event may belong to the previous tool sharing this dialog.
  function dispose() {
    if (open()) return;
    $("#modal").removeEventListener("close", dispose);
    if (video) {
      source.removeAttribute("src");
      source.load();
    }
  }
  $("#modal").addEventListener("close", dispose);
}
// Keep the five legacy indexes intact for older project files and presets.
const eqFrequencies = [100, 300, 1000, 3000, 9000, 50, 180, 550, 5500, 14000];
function validSoundShape(s) {
  return (
    s &&
    Array.isArray(s.bands) &&
    [5, 10].includes(s.bands.length) &&
    [undefined, 0, 50, 60].includes(s.hum) &&
    [undefined, 0, 60, 80, 100, 120].includes(s.lowCut) &&
    s.bands.every((v) => Number.isFinite(v) && Math.abs(v) <= 12) &&
    Number.isFinite(s.depth) &&
    s.depth >= 0 &&
    s.depth <= 80 &&
    Number.isFinite(s.threshold) &&
    s.threshold >= -80 &&
    s.threshold <= 0 &&
    Array.isArray(s.levels) &&
    s.levels.length <= 4320000 &&
    s.levels.every((n) => Number.isFinite(n) && n >= -120 && n <= 40)
  );
}
function connectEQ(context, node, c) {
  const filters = [],
    shape = c.soundShape;
  function append(type, hz, q, gain = 0) {
    if (hz >= context.sampleRate / 2) return;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    filter.gain.value = gain;
    filters.push(filter);
    node = node.connect(filter);
  }
  if (shape?.lowCut) append("highpass", shape.lowCut, -3);
  if (shape?.hum)
    for (const multiple of [1, 2, 3]) append("notch", shape.hum * multiple, 24);
  eqFrequencies.forEach((hz, i) => {
    const gain = shape?.bands[i];
    if (gain) append("peaking", hz, 1, gain);
  });
  if (!filters.length) filters.push(node.connect(context.createGain()));
  return filters;
}
function noiseGain(c, time) {
  const s = c.soundShape;
  if (!s?.levels.length || !s.depth) return 1;
  const pos = Math.max(0, time * 50),
    index = Math.floor(pos);
  const level = (i) => s.levels[i] ?? -120;
  const gain = (i) =>
    10 **
    ((-s.depth *
      clamp(
        (s.threshold - Math.max(level(i - 1), level(i), level(i + 1))) / 6,
        0,
        1,
      )) /
      20);
  const a = gain(index);
  return a + (gain(index + 1) - a) * (pos - index);
}
function offlineGate(audio, c, node) {
  if (!c.soundShape?.levels.length || !c.soundShape.depth) return node;
  const gate = audio.createGain(),
    curve = new Float32Array(Math.max(2, Math.ceil(c.len * 100) + 1));
  for (let i = 0; i < curve.length; i++)
    curve[i] = noiseGain(c, sourceTime(c, (c.len * i) / (curve.length - 1)));
  gate.gain.setValueCurveAtTime(curve, c.at, c.len);
  return node.connect(gate);
}
async function soundStudio() {
  const c = current();
  if (!["audio", "video"].includes(c?.kind) || c.freeze)
    throw Error("Select video or audio");
  pause();
  const s = structuredClone(
    c.soundShape || {
      bands: [0, 0, 0, 0, 0],
      threshold: -45,
      depth: 0,
      levels: [],
    },
  );
  modal(
    "Equaliser and noise gate",
    '<section id="soundLab"><canvas id="eqCurve" width="1200" height="230" aria-label="EQ and restoration response in decibels"></canvas><label>Preset<select id="eqPreset"></select></label><div id="eqBands"></div><h3>Restoration</h3><div id="cleanAudio"><label>Low cut<select id="lowCut"></select></label><label>Hum removal<select id="hum"></select></label></div><p>Hum removal filters the selected frequency and its next two harmonics.</p><div class="row"><button class="grow" id="listenEQ">Preview EQ</button><button id="dryEQ">Original</button></div><p id="eqInfo">Listen to up to six seconds of source audio with EQ and restoration, before the gate and mix.</p></section><h3>Noise gate</h3><div id="noiseParams"></div><p id="noiseStatus">Set reduction to 0 dB to bypass the gate. Applying analyses the original audio locally.</p><button id="saveSound" class="wide primary">Apply to clip</button><button id="resetSound" class="wide">Remove EQ, restoration and gate</button>',
  );
  const presets = {
    Custom: null,
    Flat: [0, 0, 0, 0, 0],
    "Voice clarity": [-5, -2, 1, 4, 2],
    Warmth: [3, 2, 0, -1, -2],
    "Bass lift": [5, 2, 0, 0, 0],
  };
  const select = $("#eqPreset"),
    saveButton = $("#saveSound"),
    status = $("#noiseStatus");
  for (const key in presets) select.add(new Option(key, key));
  const sliders = eqFrequencies.map((hz, i) =>
    rhythmSlider(
      $("#eqBands"),
      "band" + i,
      hz + " Hz",
      -12,
      12,
      1,
      s.bands[i] ?? 0,
      () => {
        select.value = "Custom";
      },
    ),
  );
  for (const input of [...sliders].sort(
    (a, b) =>
      eqFrequencies[sliders.indexOf(a)] - eqFrequencies[sliders.indexOf(b)],
  ))
    $("#eqBands").append(input.parentElement);
  const updateEQ = equaliserPreview(c, s, sliders);
  select.onchange = () => {
    const values = presets[select.value];
    if (!values) return;
    sliders.forEach((input, i) => {
      input.value = values[i] ?? 0;
      input.nextElementSibling.textContent = input.value;
    });
    updateEQ();
  };
  const threshold = rhythmSlider(
    $("#noiseParams"),
    "gateThreshold",
    "Threshold (dBFS)",
    -80,
    -12,
    1,
    s.threshold,
    () => {},
  );
  const depth = rhythmSlider(
    $("#noiseParams"),
    "gateDepth",
    "Reduction (dB)",
    0,
    80,
    1,
    s.depth,
    () => {},
  );
  saveButton.onclick = async () => {
    saveButton.disabled = true;
    try {
      s.bands = sliders.map((el) => +el.value);
      s.threshold = +threshold.value;
      s.depth = +depth.value;
      if (s.depth && !s.levels.length) {
        status.textContent = "Measuring source levels…";
        const buffer = await ac.decodeAudioData(
          await assets.get(c.asset).file.arrayBuffer(),
        );
        const channels = Array.from(
          { length: buffer.numberOfChannels },
          (_, i) => buffer.getChannelData(i),
        );
        const step = Math.round(buffer.sampleRate / 50);
        for (let i = 0; i < buffer.length; i += step) {
          const stop = Math.min(buffer.length, i + step);
          let power = 0;
          for (const data of channels)
            for (let j = i; j < stop; j++) power += data[j] ** 2;
          s.levels.push(
            Math.round(
              10 *
                Math.log10(
                  Math.max(1e-12, power / (channels.length * (stop - i))),
                ),
            ),
          );
        }
      }
      if (!saveButton.isConnected || !$("#modal").open || current() !== c)
        return;
      edit(() => (c.soundShape = s));
      $("#modal").close();
    } catch {
      status.textContent =
        "Could not analyse audio. Check the source or disable the gate.";
    } finally {
      saveButton.disabled = false;
    }
  };
  $("#resetSound").onclick = () => {
    edit(() => delete c.soundShape);
    $("#modal").close();
  };
}
function languageStudio() {
  const clips = project.clips.filter(isCaption).sort((a, b) => a.at - b.at);
  if (!clips.length) throw Error("Add captions or import SRT first");
  modal(
    "Subtitle languages",
    '<p>Enter translations alongside the active captions. All languages share the same cue timing. Apply a language to display it and export it with SRT.</p><div class="row"><select id="language" aria-label="Subtitle language"></select><input id="languageTag" class="grow" maxlength="35" aria-label="New language code" placeholder="Language code, e.g. hi"><button id="createLanguage">Add</button></div><p id="cueStatus"></p><div id="cueRows"></div><button id="applyLanguage" class="wide primary">Use this language</button>',
  );
  const select = $("#language"),
    rows = $("#cueRows"),
    status = $("#cueStatus");
  const drafts = clips.map((c) => {
    const variants = new Map((c.languages || []).map((v) => [v.tag, v]));
    variants.set(c.language || "Original", {
      tag: c.language || "Original",
      text: c.text,
      wordTimes: c.wordTimes,
    });
    return variants;
  });
  const tags = new Set(drafts.flatMap((m) => [...m.keys()]));
  function option(tag) {
    const name =
      tag === "Original"
        ? tag
        : new Intl.DisplayNames([navigator.language], { type: "language" }).of(
            tag,
          ) +
          " · " +
          tag;
    select.add(new Option(name, tag));
  }
  tags.forEach(option);
  select.value = clips[0].language || "Original";
  function render() {
    rows.replaceChildren();
    status.textContent = "";
    const tag = select.value;
    clips.forEach((c, i) => {
      const line = document.createElement("section"),
        ref = document.createElement("p"),
        field = document.createElement("textarea");
      ref.dir = "auto";
      ref.textContent = fmt(c.at) + " · " + c.text;
      field.dir = "auto";
      field.lang = tag === "Original" ? "" : tag;
      field.value = drafts[i].get(tag)?.text || "";
      field.placeholder = "Caption " + (i + 1);
      field.oninput = () => drafts[i].set(tag, { tag, text: field.value });
      line.append(ref, field);
      rows.append(line);
    });
  }
  select.onchange = render;
  $("#createLanguage").onclick = () => {
    try {
      const tag = Intl.getCanonicalLocales($("#languageTag").value.trim())[0];
      if (!tag || tag === "original") throw Error();
      if (!tags.has(tag)) {
        option(tag);
        tags.add(tag);
      }
      select.value = tag;
      $("#languageTag").value = "";
      render();
    } catch {
      status.textContent =
        "Enter a valid language code such as en, ar, hi or mni.";
    }
  };
  $("#applyLanguage").onclick = () => {
    const tag = select.value;
    const missing = drafts.findIndex((m) => !m.get(tag)?.text.trim());
    if (missing >= 0) {
      status.textContent =
        "Complete caption " + (missing + 1) + " before applying.";
      rows.querySelectorAll("textarea")[missing].focus();
      return;
    }
    edit(() =>
      clips.forEach((c, i) => {
        const variant = drafts[i].get(tag);
        c.languages = [...drafts[i].values()].filter((v) => v.tag !== tag);
        c.language = tag;
        c.text = variant.text;
        if (variant.wordTimes) c.wordTimes = variant.wordTimes;
        else delete c.wordTimes;
      }),
    );
    $("#modal").close();
  };
  render();
}
function validLanguages(c) {
  const tag = (k) => {
    try {
      return (
        k === "Original" ||
        (Intl.getCanonicalLocales(k)[0] === k && typeof k === "string")
      );
    } catch {
      return false;
    }
  };
  return (
    (c.language === undefined || tag(c.language)) &&
    (c.languages === undefined ||
      (Array.isArray(c.languages) &&
        c.languages.every(
          (v) =>
            v && tag(v.tag) && typeof v.text === "string" && validCaption(v),
        )))
  );
}
function keyboardPresets() {
  const choices = {
    "Editing defaults": {},
    "Left-hand cuts": {
      KeyS: "KeyD",
      KeyI: "KeyQ",
      KeyO: "KeyE",
      ArrowLeft: "KeyA",
      ArrowRight: "KeyS",
      ArrowUp: "KeyW",
      ArrowDown: "KeyX",
      KeyM: "KeyC",
      KeyL: "KeyR",
      Backslash: "KeyZ",
    },
    "Review and logging": {
      KeyS: "KeyB",
      ArrowLeft: "KeyJ",
      ArrowRight: "KeyL",
      KeyL: "KeyK",
      ArrowUp: "KeyU",
      ArrowDown: "KeyP",
      Backslash: "KeyH",
    },
  };
  const select = document.createElement("select");
  select.id = "shortcutPreset";
  select.className = "wide";
  select.add(new Option("Load shortcut preset…", ""));
  for (const name in choices) select.add(new Option(name, name));
  $("#bindings").before(select);
  select.onchange = () => {
    if (!select.value) return;
    localStorage.motionPreviousKeys = JSON.stringify(bindings);
    bindings = { ...choices[select.value] };
    localStorage.motionKeys = JSON.stringify(bindings);
    const label = select.value;
    shortcutMenu();
    $("#keyStatus").textContent = label + " applied";
  };
  if (localStorage.motionPreviousKeys) {
    const back = document.createElement("button");
    back.textContent = "Restore previous bindings";
    back.onclick = () => {
      try {
        const prev = JSON.parse(localStorage.motionPreviousKeys || "{}");
        if (prev && typeof prev === "object") bindings = prev;
        localStorage.motionKeys = JSON.stringify(bindings);
        localStorage.removeItem("motionPreviousKeys");
      } catch {
        try {
          localStorage.removeItem("motionPreviousKeys");
        } catch {}
      }
      shortcutMenu();
    };
    $("#resetKeys").before(back);
  }
}
const deferredStrips = new WeakMap();
const stripObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const node = entry.target,
        clip = deferredStrips.get(node);
      if (!node.isConnected || !clip) continue;
      if (!entry.isIntersecting) node.querySelector(".frames")?.remove();
      else if (!node.querySelector(".frames")) paintStrip(clip, node);
    }
  },
  { root: $("#scroll"), rootMargin: "300px 600px" },
);
function queueStrip(c, node) {
  if (project.clips.length < 80 || c.id === selected)
    return paintStrip(c, node);
  deferredStrips.set(node, c);
  stripObserver.observe(node);
}
function isRTL(text) {
  return /^[^\p{L}]*[\u0590-\u08ff]/u.test(text);
}
