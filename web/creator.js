// SPDX-License-Identifier: GPL-3.0-or-later
function actions() {
  pause();
  const buttons = [
    [
      "Auto edit",
      autoEdit,
      "Edit",
      "sparkles",
      "AI speech transcript rough cut",
    ],
    [
      "Magnetic connections",
      connections,
      "Edit",
      "magnetic",
      "attach follow link",
    ],
    [
      "Film looks",
      () => colourStudio("Looks"),
      "Design",
      "layers",
      "cinematic colour grade",
    ],
    [
      "Smart cuts",
      smartCuts,
      "Edit",
      "scissors",
      "speech filler repetitions pauses AI",
    ],
    [
      "Animated polygon",
      () => maskEditor(),
      "Design",
      "layers",
      "mask keyframes",
    ],
    [
      "Compressor and limiter",
      dynamicsStudio,
      "Audio",
      "music",
      "dynamics threshold ratio",
    ],
    [
      "Graphics and export",
      hardwareReport,
      "Project",
      "sliders-horizontal",
      "GPU diagnostics WebGL acceleration codecs",
    ],
    [
      "Audio spectrum",
      spectrumStudio,
      "Audio",
      "music",
      "frequency FFT spectrogram analyser",
    ],
    [
      "Storage and recovery",
      storageStudio,
      "Project",
      "folders",
      "restore cache backups",
    ],
    [
      "Subtitle languages",
      languageStudio,
      "Text",
      "captions",
      "subtitles multilingual translations",
    ],
    [
      "Equaliser and noise gate",
      soundStudio,
      "Audio",
      "music",
      "equalizer eq filters dialogue restoration hum rumble high pass notch",
    ],
    [
      "Batch colour match",
      batchMatch,
      "Design",
      "layers",
      "color grade reference multiple",
    ],
    ["Optical flow", flowPanel, "Edit", "film", "slow motion interpolation"],
    [
      "Chroma key",
      keyStudio,
      "Design",
      "layers",
      "green blue spill background",
    ],
    [
      "Colour scopes",
      scopeStudio,
      "Design",
      "sliders-horizontal",
      "waveform parade vectorscope exposure",
    ],
    [
      "Version history",
      historyStudio,
      "Project",
      "folders",
      "recovery restore snapshots",
    ],
    [
      "Speed studio",
      () => speedStudio(),
      "Edit",
      "sliders-horizontal",
      "freeze frame ramp speed curve slow motion",
    ],
    [
      "Transitions",
      () => transitionLibrary(),
      "Edit",
      "cutIcon",
      "dissolve wipe blend fade push cut",
    ],
    [
      "Colour studio",
      colourStudio,
      "Design",
      "sliders-horizontal",
      "color grading wheels mask curves exposure shadows midtones highlights",
    ],
    [
      "Motion packs",
      motionPacks,
      "Design",
      "sparkles",
      "intro chapter lower third transitions animated graphics templates",
    ],
    ["Link at playhead / unlink", groupAtHead, "Edit", "scissors", ""],
    ["Make montage", montage, "Edit", "scissors", ""],
    ["Find scenes", scenes, "Edit", "scissors", "automatic highlights reel"],
    ["Reverse video", () => processClip("reverse"), "Edit", "scissors", ""],
    ["Sync cameras", syncCameras, "Edit", "scissors", ""],
    ["Switch camera", multicam, "Edit", "camera", "multicam angles"],
    [
      "Compound clip",
      compoundMenu,
      "Edit",
      "layers",
      "nested sequence timeline",
    ],
    [
      "Title designer",
      titleDesigner,
      "Text",
      "type",
      "animated headline kinetic typography word letter stagger preset",
    ],
    ["Audio ducking", duckPanel, "Audio", "music", "voice music"],
    [
      "Signal monitor",
      () => colourStudio("Signal"),
      "Design",
      "sliders-horizontal",
      "zebra HDR PQ HLG levels clipping shadows highlights",
    ],
    ["LUT browser", lutBrowser, "Design", "image", "cube colour grade"],
    [
      "Media manager",
      mediaManager,
      "Edit",
      "scissors",
      "preview proxy proxies missing relink",
    ],
    ["Highlight reel", highlights, "Edit", "scissors", ""],
    [
      "Timeline markers",
      markerList,
      "Edit",
      "scissors",
      "bookmarks notes chapters",
    ],
    [
      "Studio collection",
      collection,
      "Design",
      "sparkles",
      "stickers templates titles transitions music",
    ],
    [
      "Adjustment layer",
      adjustment,
      "Design",
      "sparkles",
      "grade color colour",
    ],
    ["Effect chain", effects, "Design", "sparkles", ""],
    ["Auto enhance", enhance, "Design", "sparkles", ""],
    ["Keyframe editor", numericKeys, "Design", "sparkles", ""],
    ["Layer graph", nodeStudio, "Design", "sparkles", ""],
    [
      "Motion tracker",
      () => trackSubject(),
      "Design",
      "sparkles",
      "track title mask spotlight follow subject",
    ],
    [
      "Smart reframe",
      reframe,
      "Design",
      "sparkles",
      "AI face person vertical portrait crop",
    ],
    ["Patch object", removeRegion, "Design", "sparkles", ""],
    ["AI upscale", setUpscale, "Design", "sparkles", ""],
    [
      "Privacy",
      privacyStudio,
      "Design",
      "sparkles",
      "blur pixelate mosaic face plate background redact mask tracking",
    ],
    [
      "Portrait cutout",
      portraitStudio,
      "Design",
      "sparkles",
      "remove background",
    ],
    ["Stabilize", () => trackSubject("Stabilize"), "Design", "sparkles", ""],
    ["Podcast mix", podcastMix, "Audio", "music", ""],
    ["Track mixer", mixing, "Audio", "music", "volume stems wav"],
    ["Stereo centre and sides", stereoParts, "Audio", "music", ""],
    ["Sync to beats", beatCut, "Audio", "music", "rhythm automatic"],
    ["Reduce noise", () => processClip("clean"), "Audio", "music", ""],
    ["Isolate speech", () => denoise(true), "Audio", "music", ""],
    ["Clean speech", () => denoise(false), "Audio", "music", "denoise voice"],
    ["Extract audio", extract, "Audio", "music", ""],
    [
      "Loudness normalisation",
      loudnessStudio,
      "Audio",
      "music",
      "LUFS output normalize volume",
    ],
    ["Remove pauses", silence, "Audio", "music", "silence AI gaps"],
    [
      "Caption studio",
      captionStudio,
      "Text",
      "captions",
      "karaoke animated styling subtitles highlight",
    ],
    ["Auto captions", transcribe, "Text", "type", "subtitles speech srt"],
    ["Transcript", transcript, "Text", "type", "subtitles captions words"],
    ["Local models", speechModels, "Text", "type", "language vosk"],
    ["Project library", sharedLibrary, "Project", "folders", ""],
    ["Render queue", queuePanel, "Project", "folders", "background export mp4"],
    [
      "Export still",
      () => canvas.toBlob((b) => download(b, "frame.png")),
      "Project",
      "folders",
      "",
    ],
    ["Device link", linkPanel, "Project", "folders", "share transfer wifi"],
    ["Extensions", pluginMenu, "Project", "folders", ""],
    ["Accessibility", accessPanel, "Project", "folders", ""],
    [
      "Frame trim",
      frameTrim,
      "Edit",
      "scissors",
      "trim ripple frames exact cut",
    ],
    [
      "Snap settings",
      snapStudio,
      "Edit",
      "magnet",
      "snapping markers beats edges distance",
    ],
    [
      "Edit multiple tracks",
      trackEditor,
      "Edit",
      "layers",
      "tracks rename shift move",
    ],
    [
      "Kinetic type",
      () => motionStudio(true),
      "Text",
      "type",
      "animated title stagger bounce fan word",
    ],
    [
      "Clip effects",
      () => motionStudio(false),
      "Colour",
      "sparkles",
      "bloom zoom echo analogue light leak",
    ],
    [
      "Lighting",
      () => colourStudio("Lighting"),
      "Colour",
      "sparkles",
      "golden hour moonlight studio key vignette",
    ],
    [
      "Signal monitor",
      () => colourStudio("Signal"),
      "Colour",
      "sparkles",
      "hdr pq hlg histogram clipping zebra",
    ],
    [
      "Layer effects",
      () =>
        current() && visualClip(current())
          ? layerStudio(current())
          : toast("Select a visual clip"),
      "Colour",
      "layers",
      "blend modes feather mask shadow composite",
    ],
    [
      "Animation presets",
      () =>
        current()
          ? animationLibrary(current())
          : toast("Select a clip"),
      "Motion",
      "diamond",
      "push in float up swing pulse keyframes preset",
    ],
    [
      "Voice cleanup",
      voiceDesk,
      "Audio",
      "mic",
      "rnnoise denoise speech rumble gate",
    ],
    [
      "Record voice-over",
      voiceOver,
      "Audio",
      "mic",
      "microphone narration take count-in",
    ],
    [
      "Audio transitions",
      crossfadeStudio,
      "Audio",
      "audio",
      "fade crossfade equal power smooth",
    ],
    [
      "Performance",
      performanceDesk,
      "Project",
      "sliders-horizontal",
      "webgl wasm encoder memory stats",
    ],
    [
      "Smart collections",
      () => {
        tab = "Media";
        library();
        $("#collection")?.focus();
      },
      "Project",
      "folders",
      "filter media bin proxies unused orientation",
    ],
  ];
  modal(
    "Creator tools",
    `<div class="row"><input class="grow" type="search" aria-label="Find a tool" id="toolSearch" placeholder="Search tools or tasks"><select id="toolGroup" aria-label="Tool category"><option>All</option></select></div>
<p id="toolHint" role="status"></p><div id="actions" class="grid"></div>`,
  );
  const search = $("#toolSearch"),
    group = $("#toolGroup"),
    panel = $("#actions");
  for (const category of new Set(buttons.map((b) => b[2])))
    group.add(new Option(category, category));
  let recent = [];
  try {
    const stored = JSON.parse(localStorage.recentTools || "[]");
    if (Array.isArray(stored))
      recent = stored
        .filter((name) => buttons.some((b) => b[0] === name))
        .slice(0, 8);
  } catch {}
  group.add(new Option("Recent", "Recent"));
  const artwork = {
    "Make montage": "film",
    "Find scenes": "layers",
    "Reverse video": "step-back",
    "Sync cameras": "camera",
    "Switch camera": "camera",
    "Media manager": "image",
    "Highlight reel": "sparkles",
    "Timeline markers": "diamond",
    "Studio collection": "library",
    "Track mixer": "sliders-horizontal",
    "Podcast mix": "mic",
    "Local models": "package",
    Transcript: "captions",
    "Auto captions": "captions",
    "Keyframe editor": "diamond",
    "Adjustment layer": "layers",
    "Export still": "image",
    "Render queue": "share",
    Accessibility: "circle-help",
  };
  function results() {
    const query = search.value.trim().toLowerCase().split(/\s+/);
    panel.replaceChildren();
    const choices =
      group.value === "Recent"
        ? recent.map((name) => buttons.find((b) => b[0] === name))
        : buttons;
    for (const [name, fn, category, glyph, keywords] of choices) {
      if (
        group.value !== "All" &&
        group.value !== "Recent" &&
        category !== group.value
      )
        continue;
      if (
        !query.every((word) =>
          (name + " " + keywords + " " + category).toLowerCase().includes(word),
        )
      )
        continue;
      const b = document.createElement("button");
      b.innerHTML = icon(artwork[name] || glyph);
      b.setAttribute("aria-label", name);
      b.append(name);
      b.dataset.category = category;
      b.onclick = async () => {
        try {
          localStorage.recentTools = JSON.stringify(
            [name, ...recent.filter((x) => x !== name)].slice(0, 8),
          );
        } catch {}
        $("#modal").close();
        queueMicrotask(async () => {
          try {
            await fn();
          } catch (e) {
            toast(e.message);
          }
        });
      };
      panel.append(b);
    }
    $("#toolHint").textContent = panel.childElementCount
      ? panel.childElementCount +
        " results · Select a source clip before using clip tools."
      : "No matching tools. Try All or another search.";
    if (
      [...panel.children].some(
        (b) => b.getAttribute("aria-label") === "Make montage",
      )
    )
      $("#toolHint").textContent += " Montage replaces the Footage track.";
    panel.scrollTop = 0;
  }
  search.oninput = group.onchange = results;
  panel.onkeydown = (e) => {
    if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    if (e.key === "ArrowUp")
      (e.target.previousElementSibling || search).focus();
    else e.target.nextElementSibling?.focus();
  };
  search.onkeydown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      panel.firstChild?.focus();
    }
    if (e.key === "Enter" && !e.isComposing && panel.childElementCount === 1) {
      e.preventDefault();
      panel.firstChild.click();
    }
  };
  results();
  if (matchMedia("(pointer:fine)").matches) search.focus();
}
function montage() {
  const items = [...assets.values()].filter((a) => a.kind !== "audio");
  if (!items.length) throw Error("Import footage or pictures");
  let at = 0;
  const sequence = items.map((a) => {
    const c = {
      ...baseClip(a.kind, at, 0, Math.min(3, a.len)),
      asset: a.id,
      transition: "Fade",
      fit: "Fill",
    };
    at += c.len;
    if (c.kind === "image")
      c.keyframes = [0, 1].map((i) => ({
        time: i * c.len,
        scale: 100 + i * 12,
        x: 0,
        y: 0,
        angle: 0,
        opacity: 100,
      }));
    return c;
  });
  edit(() => {
    project.clips = [
      ...project.clips.filter((c) => c.track !== 0),
      ...sequence,
    ];
    selected = sequence[0].id;
    t = 0;
  });
}
function enhance() {
  const c = current();
  if (!c || c.kind === "audio") throw Error("Select a visual clip");
  const g = sample.getContext("2d");
  g.drawImage(canvas, 0, 0, 96, 54);
  const data = g.getImageData(0, 0, 96, 54).data;
  let sum = 0,
    square = 0;
  for (let i = 0; i < data.length; i += 4) {
    const y = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
    sum += y;
    square += y * y;
  }
  const avg = sum / 5184,
    dev = Math.sqrt(Math.max(0, square / 5184 - avg * avg));
  edit(() => {
    c.brightness = Math.round(clamp(11200 / avg, 78, 135));
    c.contrast = Math.round(clamp(5900 / dev, 90, 124));
    c.saturation = 110;
  });
}
async function processClip(mode) {
  const c = current();
  if (c?.kind !== "video" || c.freeze)
    throw Error("Select a moving video clip");
  const a = assets.get(c.asset);
  modal(
    "Processing locally",
    mode === "reverse"
      ? "<progress></progress><p>Reversing the selected range with audio…</p>"
      : "<progress></progress><p>Preparing a copy of the full source file.</p>",
  );
  const progress = $("#modal progress");
  const active = () =>
    progress.isConnected && $("#modal").open && project.clips.includes(c);
  try {
    const out = await convertVideo(
      a.file,
      mode === "proxy"
        ? ["-vf", "scale=-2:360", "-crf", "26"]
        : mode === "reverse"
          ? [
              "-vf",
              "trim=start=" +
                c.offset +
                ":end=" +
                sourceTime(c, c.len) +
                ",setpts=PTS-STARTPTS,reverse",
              "-af",
              "atrim=start=" +
                c.offset +
                ":end=" +
                sourceTime(c, c.len) +
                ",asetpts=PTS-STARTPTS,areverse",
            ]
          : ["-af", "afftdn"],
    );
    if (!active()) return;
    const file = new File([out], mode + "-" + a.file.name + ".mp4", {
      type: "video/mp4",
    });
    if (mode === "proxy") {
      await persistPreview(a, file, 360);
      setPreview(a, file, 360);
      toast("360p preview ready. Export uses the original.");
    } else {
      const id = uid();
      await loadAsset(file, id);
      await request(store("media", true).put(file, id));
      if (!active()) return;
      project.assets.push(id);
      edit(() => {
        if (mode === "reverse") reverseTiming(c);
        c.asset = id;
      });
    }
  } finally {
    if (active()) $("#modal").close();
  }
}
function extract() {
  const c = current();
  if (c?.kind !== "video" || c.freeze)
    throw Error("Select a moving video clip");
  edit(() => {
    const audio = { ...structuredClone(c), kind: "audio", track: 3, id: uid() };
    delete audio.colour;
    delete audio.subject;
    delete audio.privacy;
    delete audio.join;
    project.clips.push(audio);
    c.volume = 0;
    selected = audio.id;
  });
}
async function scenes() {
  const c = current();
  if (c?.kind !== "video" || c.freeze || !assets.has(c.asset))
    throw Error("Select a moving video clip");
  pause();
  modal(
    "Find scenes",
    '<p id="scanInfo" role="status">Loading offline face detector…</p><progress id="detect" max="1"></progress><div id="scanSettings"></div><section id="sceneRows"></section><button class="primary wide" disabled id="splitScenes">Apply selected cuts</button>',
  );
  const info = $("#scanInfo"),
    rows = $("#sceneRows"),
    progress = $("#detect"),
    apply = $("#splitScenes");
  const open = () => rows.isConnected && $("#modal").open && current() === c;
  const v = document.createElement("video"),
    pad = document.createElement("canvas"),
    small = document.createElement("canvas");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = assets.get(c.asset).url;
  small.width = 48;
  small.height = 27;
  const g = small.getContext("2d", { willReadFrequently: true });
  const samples = [],
    points = [];
  let ai = true;
  try {
    try {
      await preparePrivacy({ faces: true });
    } catch {
      ai = false;
    }
    if (!open()) return;
    info.textContent = ai
      ? "Comparing colour and face changes…"
      : "Face model unavailable. Comparing colours…";
    const step = Math.max(0.2, c.len / 1800);
    let previous, lastFace;
    for (let i = 0; i * step < c.len; i++) {
      if (!open()) return;
      const time = i * step,
        limit = performance.now() + 8000;
      while (!v.readyState && !v.error && open() && performance.now() < limit)
        await wait(10);
      if (!open()) return;
      if (!v.readyState) throw Error("Unable to read this video");
      v.currentTime = clamp(
        sourceTime(c, time),
        0,
        Math.max(0, v.duration - 0.001),
      );
      while (
        (v.seeking || v.readyState < 2) &&
        open() &&
        performance.now() < limit
      )
        await wait(5);
      if (!open()) return;
      if (v.seeking || v.readyState < 2)
        throw Error("Cannot seek to " + fmt(time));
      progress.value = time / c.len;
      if (!i) {
        pad.width = Math.round(320 * Math.min(1, v.videoWidth / v.videoHeight));
        pad.height = Math.round(
          320 * Math.min(1, v.videoHeight / v.videoWidth),
        );
      }
      pad.getContext("2d").drawImage(v, 0, 0, pad.width, pad.height);
      g.drawImage(v, 0, 0, 48, 27);
      const image = g.getImageData(0, 0, 48, 27).data;
      let face;
      if (ai)
        try {
          face = findFace(pad);
        } catch {
          ai = false;
        }
      let detail = 0;
      for (let j = 4; j < image.length; j += 4)
        detail += Math.abs(image[j + 1] - image[j - 3]);
      const point = {
        time,
        pixels: image,
        face: !!face,
        detail: Math.min(20, detail / (48 * 27)),
        motion: 0,
      };
      points.push(point);
      if (previous) {
        let sum = 0;
        for (let k = 0; k < image.length; k += 4)
          for (let ch = 0; ch < 3; ch++)
            sum += Math.abs(image[k + ch] - previous[k + ch]);
        const change = sum / (48 * 27 * 3);
        point.motion = change;
        const subject =
          ai &&
          (!!face !== !!lastFace ||
            (face &&
              Math.hypot(face.x - lastFace.x, face.y - lastFace.y) > 30));
        const score = change + (subject && change > 10 ? 23 : 0);
        if (score >= 15 && time < c.len - 0.1)
          samples.push({
            time,
            score,
            subject,
            thumb: small.toDataURL("image/jpeg"),
          });
      }
      previous = image;
      lastFace = face;
    }
    progress.value = 1;
    const highlights = highlightControls(c, points, open);
    const slider = rhythmSlider(
      $("#scanSettings"),
      "sceneSensitivity",
      "Sensitivity",
      0,
      100,
      1,
      60,
      render,
    );
    function render() {
      rows.replaceChildren();
      const choices = [];
      for (const sample of samples) {
        if (
          sample.score < 85 - 0.7 * slider.value ||
          sample.time - (choices.at(-1)?.time ?? -1) < 0.4 - 1e-6
        )
          continue;
        const label = document.createElement("label"),
          check = document.createElement("input"),
          img = new Image();
        img.src = sample.thumb;
        img.alt = "";
        check.type = "checkbox";
        check.checked = true;
        label.append(
          check,
          img,
          document.createTextNode(
            fmt(c.at + sample.time) +
              (sample.subject ? " · Face change" : " · Colour change"),
          ),
        );
        rows.append(label);
        choices.push({ ...sample, check });
        check.onchange = update;
      }
      function update() {
        const marks = choices.filter((s) => s.check.checked).map((s) => s.time);
        info.textContent =
          (ai ? "Offline AI + colour" : "Colour only") +
          " · " +
          marks.length +
          (marks.length === 1 ? " cut selected · " : " cuts selected · ") +
          step.toFixed(2) +
          " s sampling";
        highlights(marks);
        apply.disabled = !marks.length;
        apply.onclick = () => {
          if (open() && marks.length) {
            splitScenesAt(c, [0, ...marks]);
            $("#modal").close();
          }
        };
      }
      update();
    }
    render();
  } catch (e) {
    info.textContent = e.message;
  } finally {
    v.removeAttribute("src");
    v.load();
  }
}
function splitScenesAt(c, marks) {
  const clips = marks.map((a, i) => {
    const part = {
      ...structuredClone(c),
      id: uid(),
      at: c.at + a,
      offset: sourceTime(c, a),
      speed: clipRate(c, a),
      ...rateSlice(c, a, marks[i + 1] ?? c.len),
      len: (marks[i + 1] ?? c.len) - a,
    };
    if (i) {
      delete part.join;
      part.transition = "None";
    }
    part.keyframes.forEach((k) => (k.time -= a));
    return part;
  });
  edit(() => {
    for (const layer of project.clips)
      if (layer.anchor?.id === c.id) {
        let i = marks.length - 1;
        while (i > 0 && marks[i] > layer.anchor.offset) i--;
        layer.anchor = {
          id: clips[i].id,
          offset: layer.anchor.offset - marks[i],
        };
      }
    project.clips.splice(project.clips.indexOf(c), 1, ...clips);
    selected = clips[0].id;
  });
  toast(clips.length + " scenes");
}
function soundAsset(name) {
  const duration = name === "Drift" ? 12 : name === "Rise" ? 2 : 0.65,
    rate = 44100,
    count = rate * duration,
    buf = new ArrayBuffer(44 + 2 * count),
    data = new DataView(buf);
  const put = (offset, s) =>
    [...s].forEach((x, i) => data.setUint8(i + offset, x.charCodeAt(0)));
  put(0, "RIFF");
  put(8, "WAVEfmt ");
  put(36, "data");
  for (const [i, x] of [
    [4, 36 + count * 2],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, count * 2],
  ])
    data.setUint32(i, x, true);
  for (const [i, x] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    data.setUint16(i, x, true);
  for (let i = 0; i < count; i++) {
    const s = i / rate,
      f = s % 0.5,
      note = [220, 329.63, 415.3, 493.88, 246.94, 329.63, 369.99, 277.18][
        Math.floor(s * 2) % 8
      ];
    const wave = (hz) => Math.sin(2 * Math.PI * hz * s);
    let value =
      name === "Chime"
        ? (wave(880) + 0.55 * wave(1320)) * Math.exp(-7 * s)
        : name === "Rise"
          ? wave(90 + 250 * s) * Math.sin((Math.PI * s) / 2)
          : 0.65 * wave(note) * Math.exp(-6 * f) * Math.min(1, f * 80) +
            0.38 * wave(110) +
            0.3 * wave(164.81);
    data.setInt16(
      44 + 2 * i,
      14500 * value * Math.min(1, s * 70, (duration - s) * 10),
      true,
    );
  }
  return new File([buf], name + ".wav", { type: "audio/wav" });
}
const nodeTypes = {
  brightness: [0, 250, 100, "%"],
  contrast: [0, 300, 100, "%"],
  saturate: [0, 300, 100, "%"],
  "hue-rotate": [-180, 180, 0, "deg"],
  grayscale: [0, 100, 0, "%"],
  sepia: [0, 100, 0, "%"],
  invert: [0, 100, 0, "%"],
  blur: [0, 25, 0, "px"],
};
function validateChain(nodes) {
  return (
    Array.isArray(nodes) &&
    nodes.length <= 24 &&
    nodes.every(
      (n) =>
        Object.hasOwn(nodeTypes, n.type) &&
        Number.isFinite(n.value) &&
        n.value >= nodeTypes[n.type][0] &&
        n.value <= nodeTypes[n.type][1],
    )
  );
}
function nodeFilter(c, h) {
  return (c.nodes || [])
    .map(
      ({ type, value }) =>
        type +
        "(" +
        (type === "blur" ? (value * h) / 540 : value) +
        nodeTypes[type][3] +
        ")",
    )
    .join(" ");
}
function effects() {
  const c = current();
  if (!c || c.kind === "audio") throw Error("Select a visual clip");
  modal(
    "Effect chain",
    '<p>Effects run from top to bottom. Use Media to import shared JSON effects.</p><div id="chain"></div><div class="row"><select id="nodeType">' +
      Object.keys(nodeTypes)
        .map((k) => "<option>" + k + "</option>")
        .join("") +
      '</select><button id="newNode">Add effect</button></div><button class="wide" id="shareChain">Save effects</button>',
  );
  function rebuild() {
    $("#chain").innerHTML = "";
    for (const [i, n] of (c.nodes || []).entries()) {
      const row = document.createElement("label"),
        spec = nodeTypes[n.type];
      row.innerHTML =
        "<span>" +
        n.type +
        '</span><input type="range" value="' +
        n.value +
        '" min="' +
        spec[0] +
        '" max="' +
        spec[1] +
        '"><button aria-label="Move ' +
        escapeHTML(n.type) +
        ' up" title="Move up">↑</button><button aria-label="Remove ' +
        escapeHTML(n.type) +
        '" title="Remove">×</button>';
      row.children[1].onpointerdown = checkpoint;
      row.children[1].oninput = (e) => {
        n.value = +e.target.value;
        save();
        draw();
      };
      row.children[2].onclick = () => {
        if (i)
          edit(() => {
            c.nodes.splice(i, 1);
            c.nodes.splice(i - 1, 0, n);
          });
        rebuild();
      };
      row.children[3].onclick = () => {
        edit(() => c.nodes.splice(i, 1));
        rebuild();
      };
      $("#chain").append(row);
    }
  }
  $("#newNode").onclick = () => {
    if (c.nodes?.length >= 24) return;
    const type = $("#nodeType").value;
    edit(() => {
      c.nodes ??= [];
      c.nodes.push({ type, value: nodeTypes[type][2] });
    });
    rebuild();
  };
  $("#shareChain").onclick = () =>
    download(
      new Blob(
        [JSON.stringify({ type: "omega-effects-1", nodes: c.nodes || [] })],
        { type: "application/json" },
      ),
      "Motion effects.json",
    );
  rebuild();
}
