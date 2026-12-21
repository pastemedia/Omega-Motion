// SPDX-License-Identifier: GPL-3.0-or-later
let db,
  undo = [],
  redo = [],
  snap = true,
  dirty = false;
const request = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
function store(name, write = false) {
  return db
    .transaction(name, write ? "readwrite" : "readonly")
    .objectStore(name);
}
function save() {
  if (batchFrame) return;
  project.sourceInfo = Object.fromEntries(
    project.assets.map((id) => {
      const a = assets.get(id);
      return [
        id,
        a ? { name: a.file.name, kind: a.kind } : project.sourceInfo?.[id],
      ];
    }),
  );
  const now = Date.now();
  if (project.modified && now - (project.snapshot || 0) > 30000) {
    project.slot = ((project.slot || 0) + 1) % 10;
    const backup = historyEntry(project, "Recovery", project.slot);
    store("projects", true).put(backup, backup.id);
    project.snapshot = now;
  }
  project.modified = now;
  const req = saveProjectVersion(project);
  const savedId = project.id;
  req.transaction.oncomplete = () => {
    $("#saved").textContent = "Saved locally";
    localStorage.last = savedId;
    syncEdit();
  };
  req.transaction.onabort = () => toast("Storage full. Pack your project now.");
}
function checkpoint() {
  pause();
  undo.push(structuredClone(project));
  project.revision = uid();
  if (undo.length > 70) undo.shift();
  redo = [];
}
function edit(fn) {
  checkpoint();
  fn();
  compactFootage();
  refresh();
}
function historyStep(from, to) {
  if (!from.length) return;
  pause();
  to.push(project);
  project = from.pop();
  selected = null;
  refresh();
}
let coverTimer;
function refresh() {
  playbackIndex = null;
  disposePlayers();
  $("#name").value = project.name;
  $("#ratio").value = project.ratio;
  $("#mode").value = project.mode;
  size();
  library();
  inspector();
  timeline();
  seek(t);
  save();
  const target = project;
  clearTimeout(coverTimer);
  coverTimer = setTimeout(() => {
    if (target !== project || rendering) return;
    if (project.pinned) return;
    project.cover = captureCover();
    save();
  }, 400);
}
function fresh(demo = false) {
  const p = {
    id: uid(),
    name: demo ? "Into the wild" : "Untitled film",
    ratio: "16:9",
    master: 100,
    mode: "Studio",
    tracks: ["Footage", "Overlay", "Titles", "Sound"],
    mute: [],
    clips: [],
    assets: [],
    version: 1,
  };
  if (demo) {
    p.cover = art[0];
    p.clips = [0, 1, 2].map((scene, i) => ({
      ...baseClip("scene", i * 4, 0),
      scene,
      transition: "Fade",
    }));
    p.clips.push(
      {
        ...baseClip("text", 0.3, 2, 3.5),
        text: "Into the wild",
        font: 12,
        fade: 0.45,
        transition: "Slide",
      },
      {
        ...baseClip("text", 4.3, 2, 3.4),
        text: "A JOURNEY NORTH",
        font: 5,
        fade: 0.5,
        transition: "Zoom",
      },
    );
  }
  return p;
}
async function activate(p) {
  if (p.id.startsWith("backup-")) p.id = uid();
  pause();
  for (const a of assets.values()) {
    URL.revokeObjectURL(a.url);
    if (a.preview) URL.revokeObjectURL(a.preview.url);
  }
  for (const c of p.clips) if (c.privacy) await preparePrivacy(c.privacy);
  if (p.clips.some((c) => c.cutout)) await portraitModel();
  assets.clear();
  undo = [];
  redo = [];
  project = p;
  insideSequence = null;
  rememberedDelivery = null;
  binRule = mediaRules[0];
  mediaQuery = "";
  mediaFilter = "All";
  clearReview();
  t = p.clips.length ? Math.min(1.2, end() * 0.5) : 0;
  if (p.clips.length) zoom = fittedZoom(160);
  selected = p.clips.find((c) => !c.sequence)?.id;
  for (const id of p.assets) {
    const file = await request(store("media").get(id));
    if (file)
      try {
        await restorePreview(await loadAsset(file, id));
      } catch {
        /* Offer relink for unplayable sources. */
      }
  }
  refresh();
  if (!batchFrame && missingSources().length)
    toast("Missing media · Open Media manager");
}
function modal(title, html) {
  const m = $("#modal");
  m.classList.remove("dashboard");
  m.innerHTML =
    '<div class="row"><h2 class="grow" id="dialogTitle">' +
    escapeHTML(title) +
    '</h2><button id="close" aria-label="Close">' +
    icon("x") +
    "</button></div>" +
    html;
  $("#close").onclick = () => m.close();
  if (!m.open) m.showModal();
}
async function projects() {
  pause();
  const list = await request(store("projects").getAll());
  modal(
    "Projects",
    '<div class="row"><button class="primary" id="new">New project</button><button id="demo">Sample</button><button id="openPack">Open .omotion</button></div><button id="about">About</button><div id="recent"></div>',
  );
  dashboard(list);
}
async function loadAsset(file, id, register = true) {
  const kind = file.type.split("/")[0];
  if (!["video", "image", "audio"].includes(kind))
    throw Error("Choose a playable video, picture or audio file");
  const el = document.createElement(kind === "image" ? "img" : kind),
    url = URL.createObjectURL(file);
  await new Promise((res, rej) => {
    el.onloadeddata = el.onload = res;
    el.onerror = () => {
      URL.revokeObjectURL(url);
      rej(Error("Unsupported codec: " + file.name));
    };
    el.preload = "auto";
    el.src = url;
  });
  const thumb = document.createElement("canvas");
  const compactThumb = memorySaver() || batchFrame;
  thumb.width = compactThumb ? 240 : 480;
  thumb.height = compactThumb ? 135 : 270;
  const g = thumb.getContext("2d");
  if (compactThumb) g.scale(0.5, 0.5);
  if (kind !== "audio") g.drawImage(el, 0, 0, 480, 270);
  else {
    g.fillStyle = "#1e635e";
    g.fillRect(0, 0, 480, 270);
    g.fillStyle = "#95f4d4";
    g.font = "36px Arial";
    g.fillText("♫", 220, 150);
  }
  if (kind !== "image" && !Number.isFinite(el.duration)) {
    await new Promise((resolve) => {
      const done = () => {
        el.ontimeupdate = null;
        resolve();
      };
      el.ontimeupdate = done;
      el.currentTime = 1e8;
      setTimeout(done, 1200);
    });
    el.currentTime = 0;
  }
  const a = {
    id,
    file,
    kind,
    el,
    url,
    thumb: thumb.toDataURL("image/jpeg", 0.8),
    len: Number.isFinite(el.duration) ? el.duration : 4,
  };
  if (!register) return a;
  assets.set(id, a);
  analyzeAsset(a);
  return a;
}
function appendAsset(id) {
  const a = assets.get(id),
    track = a.kind === "audio" ? 3 : 0;
  const at = Math.max(
    0,
    ...project.clips.filter((c) => c.track === track).map((c) => c.at + c.len),
  );
  const c = { ...baseClip(a.kind, at, track, a.len), asset: id };
  edit(() => {
    if (insideSequence) {
      c.sequence = insideSequence;
      c.sequenceName = seqName(insideSequence);
    }
    project.clips.push(c);
    t = at;
    selected = c.id;
  });
}
async function importFiles(files) {
  pause();
  for (const f of files)
    try {
      if (/\.tar\.gz$/i.test(f.name)) {
        if (speechPack) URL.revokeObjectURL(speechPack);
        speechPack = URL.createObjectURL(f);
        toast("Custom Vosk pack selected for this session");
        continue;
      }
      if (/\.omotion$/i.test(f.name)) {
        await unpack(f);
        continue;
      }
      if (/\.cube$/i.test(f.name)) {
        loadLUT(await f.text(), f.name);
        continue;
      }
      if (/\.srt$/i.test(f.name)) {
        addSRT(await f.text());
        continue;
      }
      if (/\.json$/i.test(f.name)) {
        presetImport(JSON.parse(await f.text()));
        continue;
      }
      const id = uid();
      await loadAsset(f, id);
      await request(store("media", true).put(f, id));
      project.assets.push(id);
      appendAsset(id);
    } catch (e) {
      toast(e.message);
    }
}
const names = ["Dusk", "Glacier", "Twilight"];
function thumbScene(i) {
  const a = document.createElement("canvas");
  a.width = 240;
  a.height = 136;
  scene(a.getContext("2d"), 240, 136, i, 0);
  return a.toDataURL();
}
const art = names.map((_, i) => thumbScene(i));
function tile(label, img, action) {
  const b = document.createElement("button");
  b.className = "tile";
  b.innerHTML = img + escapeHTML(label);
  b.title = "Add " + label;
  b.onclick = action;
  return b;
}
function library() {
  const tabs = {
    Media: "film",
    Titles: "type",
    Looks: "sparkles",
    Audio: "music",
  };
  $("#tabs").innerHTML = Object.entries(tabs)
    .map(
      ([k, v]) =>
        '<button class="' +
        (k === tab ? "active" : "") +
        '">' +
        icon(v) +
        k +
        "</button>",
    )
    .join("");
  all("#tabs button").forEach(
    (b) =>
      (b.onclick = () => {
        tab = b.textContent.trim();
        library();
      }),
  );
  const s = $("#shelf");
  delete s.dataset.thumbs;
  s.innerHTML = "";
  if (tab === "Media") {
    s.innerHTML =
      '<button id="import" class="wide primary">' +
      icon("upload") +
      ' Import media</button><h3>Project media</h3><div class="grid" id="bin"></div><h3>Motion backgrounds</h3><div class="grid" id="scenes"></div>';
    $("#import").onclick = () => $("#files").click();
    if (project.assets.length) {
      const b = document.createElement("button");
      b.className = "wide";
      b.id = "manageMedia";
      b.textContent = missingSources().length
        ? "Relink missing media · " + missingSources().length
        : "Media manager";
      b.onclick = mediaManager;
      $("#import").after(b);
    }
    installBin();
    names.forEach((n, i) =>
      $("#scenes").append(
        tile(n, '<img src="' + art[i] + '">', () => {
          const at = Math.max(
            0,
            ...project.clips.filter((c) => !c.track).map((c) => c.at + c.len),
          );
          add({ ...baseClip("scene", at, 0), scene: i });
        }),
      ),
    );
  } else if (tab === "Titles") {
    s.innerHTML =
      '<h2>Titles</h2><button class="primary wide" id="packs">Motion packs</button><div class="grid"></div><hr><button class="wide" id="speech">Auto captions</button><button class="wide" id="styleCaptions">Caption studio</button><button class="wide" id="srt">Export subtitles</button><p>Select footage or sound before transcribing. English built in. Import a Vosk model.tar.gz for another language or import SRT through Media.</p>';
    ["Headline", "Lower third", "Subtitle", "Slide in", "Zoom in"].forEach(
      (n, i) =>
        $("#shelf .grid").append(
          tile(n, '<span class="art">Aa</span>', () =>
            add({
              ...baseClip("text", t, 2, 3),
              text: n,
              caption: i === 2,
              font: [11, 6, 4, 9, 8][i],
              y: [0, 28, 38, 0, 0][i],
              transition: ["Fade", "Slide", "None", "Slide", "Zoom"][i],
            }),
          ),
        ),
    );
    for (const name of ["Countdown", "Ribbon"])
      $("#shelf .grid").append(
        tile(
          name,
          '<span class="art">' + (name === "Ribbon" ? "▰" : "03") + "</span>",
          () => graphic(name),
        ),
      );
    $("#packs").insertAdjacentHTML(
      "beforebegin",
      '<button class="wide" id="designTitle">Title designer</button>',
    );
    $("#designTitle").onclick = titleDesigner;
    $("#packs").onclick = () => motionPacks();
    $("#speech").onclick = transcribe;
    $("#styleCaptions").onclick = captionStudio;
    $("#srt").onclick = exportSRT;
  } else if (tab === "Looks") looks(s);
  else audioPanel(s);
}
function add(c) {
  if (insideSequence) {
    c.sequence = insideSequence;
    c.sequenceName = seqName(insideSequence);
  }
  edit(() => {
    project.clips.push(c);
    selected = c.id;
    t = c.at;
  });
  closePanels();
}
function label(c) {
  return c.kind === "scene"
    ? names[c.scene]
    : c.freeze
      ? "Freeze frame"
      : c.kind === "text"
        ? c.text
        : assets.get(c.asset)?.file.name || "Missing";
}
function inspector() {
  const c = current(),
    s = $("#inspector");
  s.innerHTML =
    "<h2>" + (c ? escapeHTML(label(c).slice(0, 30)) : "Inspector") + "</h2>";
  if (!c) {
    s.innerHTML +=
      "<p>Select a clip to adjust it. Drag clips between tracks to layer them.</p>";
    return;
  }
  const studio = project.mode === "Studio";
  const opts = (key, list) =>
    "<label><span>" +
    key +
    '</span><select data-key="' +
    key +
    '">' +
    list
      .map(
        (v, i) =>
          '<option value="' +
          (key === "track" ? i : v) +
          '" ' +
          ((key === "track" ? i : v) === c[key] ? "selected" : "") +
          ">" +
          escapeHTML(v) +
          "</option>",
      )
      .join("") +
    "</select></label>";
  const range = (name, k, min, max, step = 1) =>
    "<label><span>" +
    name +
    '</span><input type="range" aria-label="' +
    name +
    '" data-key="' +
    k +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    c[k] +
    '"><output>' +
    Number(c[k].toFixed(2)) +
    "</output></label>";
  let html = opts("track", project.tracks);
  if (c.graphic === "Motion")
    html +=
      '<button class="wide primary" id="reopenPack">Edit motion graphic</button>';
  else if (c.kind === "text")
    html +=
      '<input class="wide" aria-label="Title" data-key="text" value="' +
      escapeHTML(c.text) +
      '"><input type="color" data-key="color" value="' +
      c.color +
      '">' +
      range("Type size", "font", 2, 30);
  if (c.kind !== "audio") {
    html +=
      opts("transition", [
        "None",
        "Fade",
        "Slide",
        "Zoom",
        "Wipe",
        "Iris",
        "Spin",
        "Typewriter",
      ]) +
      range("Scale", "scale", 5, 350) +
      range("Opacity", "opacity", 0, 100);
    if (studio)
      html +=
        range("X", "x", -100, 100) +
        range("Y", "y", -100, 100) +
        range("Rotate", "angle", -180, 180) +
        opts("fit", ["Fit", "Fill"]) +
        opts("mask", [
          "None",
          "Circle",
          "Letterbox",
          ...(c.polygon ? ["Polygon"] : []),
        ]) +
        opts("blend", layerBlends) +
        '<div class="row"><button id="key">' +
        icon("diamond") +
        ' Keyframe</button><button id="clearKeys">Clear</button></div><small>' +
        c.keyframes.length +
        " keys · " +
        (c.smooth ? "Smooth" : "Linear") +
        '</small><button id="ease">Ease</button>';
  }
  html += range("Fade (s)", "fade", 0, 3, 0.05);
  if (c.freeze) html += "<p>Silent freeze frame</p>";
  else if (["audio", "video"].includes(c.kind))
    html +=
      (c.rates ? "" : range("Speed", "speed", 0.25, 3, 0.05)) +
      range("Volume", "volume", 0, 200) +
      (studio
        ? range("Pan", "pan", -100, 100) +
          range("Bass", "bass", -18, 18) +
          range("Treble", "treble", -18, 18)
        : "");
  else html += range("Length", "len", 0.1, 30, 0.1);
  if (c.kind !== "audio")
    html +=
      "<details open><summary>Colour & effects</summary>" +
      range("Brightness", "brightness", 0, 200) +
      range("Contrast", "contrast", 0, 200) +
      range("Saturation", "saturation", 0, 250) +
      (studio
        ? range("Hue", "hue", -180, 180) +
          range("Blur", "blur", 0, 15) +
          '<canvas id="scope" width="200" height="65" style="position:static;width:100%"></canvas>'
        : "") +
      "</details>";
  s.innerHTML += html;
  if (c.kind !== "audio") {
    const b = document.createElement("button");
    b.id = "layerStudio";
    b.className = "wide";
    b.textContent = c.adjustment ? "Adjustment layer" : "Layer effects";
    b.onclick = () => layerStudio(c);
    s.querySelector("h2").after(b);
  }
  if (["video", "audio"].includes(c.kind)) {
    const b = document.createElement("button");
    b.className = "wide";
    b.id = "editSpeed";
    b.textContent = c.freeze ? "Freeze duration" : "Speed studio";
    b.onclick = () => speedStudio();
    s.querySelector("h2").after(b);
  }
  if (canGrade(c)) {
    const button = document.createElement("button");
    button.className = "wide primary";
    button.id = "colourStudio";
    button.textContent = "Colour studio";
    button.onclick = colourStudio;
    s.querySelector("h2").after(button);
  }
  if (c.graphic === "Motion") $("#reopenPack").onclick = () => motionPacks(c);
  if (c.kind === "text" && !c.graphic && !c.adjustment) {
    const b = document.createElement("button");
    b.textContent = "Caption studio";
    b.className = "wide";
    b.onclick = captionStudio;
    s.querySelector('[data-key="text"]').before(b);
  }
  all("[data-key]").forEach((el) => {
    el.oninput = () => {
      if (!el.dataset.active) {
        checkpoint();
        el.dataset.active = 1;
      }
      const k = el.dataset.key,
        v = el.type === "range" || k === "track" ? +el.value : el.value;
      if (k === "speed")
        changeRate(c, v, c.ramp ? c.speed + c.ramp * c.len : v);
      c[k] = v;
      if (el.nextElementSibling?.tagName === "OUTPUT")
        el.nextElementSibling.value = v;
      compactFootage();
      draw();
      timeline();
      save();
    };
    el.onchange = () => {
      delete el.dataset.active;
    };
  });
  if ($("#scope")) {
    $("#scope").title = "Cycle histogram, waveform and vectorscope";
    $("#scope").onclick = () => {
      scopeMode = (scopeMode + 1) % 3;
      draw();
    };
  }
  if (studio) creativeUI(c);
  if ($("#key")) {
    if (c.keyframes.length) graph(c);
    installMotionPresets(c);
    if (["video", "image"].includes(c.kind)) gradeUI(c);
    $("#key").onclick = () =>
      edit(() => {
        const time = clamp(t - c.at, 0, c.len);
        const { x, y, scale, opacity, angle } = c;
        c.keyframes = c.keyframes.filter((k) => Math.abs(k.time - time) > 0.01);
        c.keyframes.push({ time, x, y, scale, opacity, angle });
        c.keyframes.sort((a, b) => a.time - b.time);
      });
    $("#ease").onclick = () => edit(() => (c.smooth = !c.smooth));
    $("#clearKeys").onclick = () => edit(() => (c.keyframes = []));
  }
}
function split(mode) {
  const c = current();
  if (!c) return;
  const d = t - c.at;
  if (d < 0.04 || d >= c.len - 0.04)
    return toast("Move the playhead inside the selected clip");
  edit(() => {
    const right = {
      ...structuredClone(c),
      id: uid(),
      at: t,
      len: c.len - d,
      offset: sourceTime(c, d),
      speed: clipRate(c, d),
      ...rateSlice(c, d, c.len),
    };
    if (!mode) delete right.join;
    if (c.beats) {
      right.beats = c.beats.filter((b) => b >= d).map((b) => b - d);
      c.beats = c.beats.filter((b) => b < d);
    }
    if (right.anchor) right.anchor.offset += d;
    if (!mode && c.track === 0)
      for (const layer of project.clips)
        if (layer.anchor?.id === c.id && layer.anchor.offset >= d)
          layer.anchor = { id: right.id, offset: layer.anchor.offset - d };
    right.keyframes.forEach((k) => (k.time -= d));
    shorten(c, d);
    if (mode === "in") Object.assign(c, right, { id: c.id });
    if (!mode) {
      project.clips.push(right);
      selected = right.id;
    }
  });
}
function removeClip(ripple = false) {
  const c = current();
  if (!c) return;
  edit(() => {
    project.clips = project.clips.filter((x) => x !== c);
    if (ripple)
      for (const x of project.clips)
        if (
          x.sequence === c.sequence &&
          x.track === c.track &&
          x.at >= c.at + c.len
        )
          x.at -= c.len;
    selected = null;
  });
}
function timeline() {
  const tools = $("#tools");
  tools.innerHTML = "";
  function btn(i, title, fn, text = "") {
    const b = document.createElement("button");
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = icon(i) + text;
    b.onclick = fn;
    tools.append(b);
    return b;
  }
  sequenceTools(btn);
  const firstTool = tools.children.length;
  btn("undo-2", "Undo", () => historyStep(undo, redo)).disabled = !undo.length;
  btn("redo-2", "Redo", () => historyStep(redo, undo)).disabled = !redo.length;
  btn("wand-sparkles", "Creator tools", actions, "Tools");
  btn("cutIcon", "Transitions", () => transitionLibrary(), "Transitions");
  btn("fitAll", "Fit timeline", fitTimeline, "Fit");
  btn("layers", "Edit multiple tracks", trackEditor, "Tracks");
  btn("", "Timeline markers", markerList, "Markers");
  btn("scissors", "Split", () => split(), "Split");
  btn("", "Trim left", () => split("in"), "In");
  btn("", "Trim right", () => split("out"), "Out");
  btn("copy", "Duplicate", () => {
    const c = current();
    if (c) add({ ...structuredClone(c), id: uid(), at: c.at + c.len });
  });
  btn("trash-2", "Delete", () => removeClip());
  btn("", "Ripple delete", () => removeClip(true), "Ripple");
  btn(
    "magnetic",
    "Magnetic footage",
    () => edit(() => (project.magnetic = !project.magnetic)),
    "Magnetic",
  ).classList.toggle("active", !!project.magnetic);
  btn("magnet", "Snap", () => {
    snap = !snap;
    timeline();
  }).classList.toggle("active", snap);
  btn("snapPrefs", "Snap settings", snapStudio);
  btn(
    "plus",
    "Add track",
    () =>
      edit(() => project.tracks.push("Layer " + (project.tracks.length + 1))),
    "Track",
  );
  arrangeTools(tools, firstTool);
  tools.insertAdjacentHTML(
    "beforeend",
    '<div class="grow"></div><small>' +
      fmt(end()) +
      "</small>" +
      icon("zoom-in") +
      '<input type="range" aria-label="Timeline zoom" min="0" step="any" max="220" value="' +
      zoom +
      '">',
  );
  $("#tools input").oninput = (e) => {
    zoom = Math.max(fittedZoom(4), +e.target.value);
    e.target.value = zoom;
    lanes();
  };
  lanes();
}
function lanes() {
  const box = $("#tracks"),
    len = Math.max(end() + 2, ($("#scroll").clientWidth - 85) / zoom);
  box.style.width = 85 + len * zoom + "px";
  let r = '<div class="ruler">';
  for (let i = 0; i < len; i += Math.ceil(54 / zoom))
    r +=
      '<span style="left:' +
      (85 + i * zoom) +
      'px">' +
      Math.floor(i / 60) +
      ":" +
      String(i % 60).padStart(2, "0") +
      "</span>";
  box.innerHTML = r + "</div>";
  drawMarkers();
  $(".ruler").insertAdjacentHTML("beforeend", '<i id="loopStrip" hidden></i>');
  reviewDisplay();
  stripObserver.disconnect();
  const byTrack = project.tracks.map(() => []);
  for (const clip of project.clips)
    if ((clip.sequence || null) === insideSequence)
      byTrack[clip.track]?.push(clip);
  sequenceBlocks(box);
  project.tracks.forEach((name, i) => {
    const row = document.createElement("div");
    row.className = "lane";
    row.dataset.track = i;
    row.innerHTML =
      '<b><button title="Toggle track">' +
      icon(project.mute.includes(i) ? "volume-x" : "volume-2") +
      "</button>" +
      escapeHTML(name) +
      "</b>";
    row.querySelector("button").onclick = () =>
      edit(() => {
        project.mute = project.mute.includes(i)
          ? project.mute.filter((x) => x !== i)
          : [...project.mute, i];
      });

    for (const c of byTrack[i]) {
      const b = document.createElement("button");
      b.className =
        "clip " +
        (c.angleHidden ? "angleOff " : "") +
        c.kind +
        (selected === c.id ? " selected" : "");
      b.style.left = 85 + zoom * c.at + "px";
      b.style.width = Math.max(8, c.len * zoom) + "px";
      b.innerHTML = '<span class="caption">' + escapeHTML(label(c)) + "</span>";
      queueStrip(c, b);
      b.title = label(c);
      if (c.anchor && project.magnetic) {
        b.classList.add("attached");
        b.title += " · Connected to footage";
      }
      b.dataset.clip = c.id;
      if (c.group) {
        b.title += " · Linked";
        b.classList.add("linked");
      }
      for (const beat of c.beats || [])
        b.insertAdjacentHTML(
          "beforeend",
          '<i style="position:absolute;top:0;height:8px;width:2px;background:#ffdf79;left:' +
            beat * zoom +
            'px"></i>',
        );
      b.onpointerdown = (e) => {
        pause();
        const start = e.clientX,
          at = c.at;
        const nodes =
          c.group && !project.magnetic
            ? new Map(all(".clip").map((el) => [el.dataset.clip, el]))
            : null;
        let targets;
        const group =
          c.group && !project.magnetic
            ? project.clips
                .filter((x) => x.group === c.group)
                .map((x) => ({
                  clip: x,
                  at: x.at,
                  element: nodes.get(x.id),
                }))
            : [];
        let moved = false,
          dragFrame = 0;
        b.setPointerCapture(e.pointerId);
        selected = c.id;
        b.onpointermove = (ev) => {
          if (
            !moved &&
            Math.hypot(ev.clientX - start, ev.clientY - e.clientY) < 5
          )
            return;
          if (!moved) {
            targets = snapTargets(c, c.len);
            moved = true;
          }
          c.at = Math.max(0, at + (ev.clientX - start) / zoom);
          c.at = nearestEdge(c.at, c, c.len, ev.altKey, targets);
          if (group.length) {
            const delta = Math.max(
              c.at - at,
              -Math.min(...group.map((m) => m.at)),
            );
            for (const member of group) {
              member.clip.at = member.at + delta;
              if (member.element)
                member.element.style.left = 85 + zoom * member.clip.at + "px";
            }
          }
          b.style.left = 85 + zoom * c.at + "px";
          if (!dragFrame)
            dragFrame = requestAnimationFrame(() => {
              dragFrame = 0;
              draw();
            });
        };
        b.onpointerup = b.onpointercancel = (ev) => {
          cancelAnimationFrame(dragFrame);
          if (moved) {
            // Commit only after release. An interrupted gesture preserves redo.
            const target = c.at,
              positions = group.map((m) => m.clip.at);
            c.at = at;
            for (const m of group) m.clip.at = m.at;
            if (ev.type === "pointercancel") {
              refresh();
              return;
            }
            checkpoint();
            c.at = target;
            group.forEach((m, i) => (m.clip.at = positions[i]));
            const lane = document
              .elementFromPoint(ev.clientX, ev.clientY)
              ?.closest(".lane[data-track]");
            if (lane && !group.length) c.track = +lane.dataset.track;
            compactFootage(c);
          } else if (ev.type !== "pointercancel")
            t = clamp(
              (e.clientX - box.getBoundingClientRect().left - 85) / zoom,
              c.at,
              c.at + c.len - 0.001,
            );
          refresh();
        };
      };
      trimHandles(b, c);
      row.append(b);
    }
    box.append(row);
  });
  cutButtons();
  box.insertAdjacentHTML(
    "beforeend",
    '<div id="head"></div><div id="snapLine" hidden></div>',
  );
  $("#head").style.left = 85 + t * zoom + "px";
  box.onpointerdown = (e) => {
    if (e.target.closest("button,b")) return;
    pause();
    const move = (ev) =>
      seek((ev.clientX - box.getBoundingClientRect().left - 85) / zoom);
    move(e);
    box.setPointerCapture(e.pointerId);
    box.onpointermove = move;
    box.onpointerup = box.onpointercancel = () => (box.onpointermove = null);
  };
}
function closePanels() {
  all("[data-open]").forEach((b) => b.setAttribute("aria-expanded", "false"));
  all("aside").forEach((a) => a.classList.remove("open"));
}
all("[data-open]").forEach(
  (b) =>
    (b.onclick = () => {
      const a = $("#" + b.dataset.open),
        open = a.classList.contains("open");
      closePanels();
      a.classList.toggle("open", !open);
      b.setAttribute("aria-expanded", !open);
    }),
);
$("#viewer").onpointerdown = closePanels;
all("[data-icon]").forEach((b) =>
  b.insertAdjacentHTML("afterbegin", icon(b.dataset.icon)),
);
$("#play").onclick = play;
$("#full").onclick = () => $("#viewer").requestFullscreen?.();
$("#name").onchange = (e) =>
  edit(() => (project.name = e.target.value.trim() || "Untitled"));
$("#mode").onchange = (e) => edit(() => (project.mode = e.target.value));
$("#ratio").onchange = (e) => edit(() => (project.ratio = e.target.value));
$("#files").onchange = async (e) => {
  await importFiles([...e.target.files]);
  e.target.value = "";
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (!rendering) importFiles([...e.dataTransfer.files]);
};
$("#projects").onclick = projects;
document.onkeydown = (e) => {
  if (
    cutSession ||
    $("#modal").open ||
    /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
  )
    return;
  if (rendering || !project) return;
  const code = mappedKey(e);
  if (studioShortcut(e, code) || bindDeskKeys(e, code)) return;
  if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
    e.preventDefault();
    actions();
    return;
  }
  if (!e.altKey && !e.ctrlKey && !e.metaKey) {
    if (code === "KeyM") {
      e.preventDefault();
      markerEditor();
      return;
    }
    if (e.key === "[" || e.key === "]") {
      jumpMarker(e.key === "]");
      return;
    }
  }
  if (e.code === "Space") {
    if (e.target.closest("button")) return;
    e.preventDefault();
    play();
  }
  if (e.key === "Delete") removeClip();
  if (code === "ArrowRight") $("#next").click();
  if (code === "ArrowLeft") $("#prev").click();
  if (code === "KeyS" && !e.ctrlKey && !e.metaKey && !e.altKey) split();
  if (e.ctrlKey && e.key === "z") historyStep(undo, redo);
  if (e.ctrlKey && e.key === "y") historyStep(redo, undo);
};
let resizeFrame;
window.addEventListener("resize", () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    if (project && !rendering) lanes();
  });
});
if (location.hostname === "127.0.0.1")
  setInterval(() => fetch("/alive").catch(() => {}), 20000);
async function boot() {
  const opening = indexedDB.open("omega-motion", 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore("projects");
    opening.result.createObjectStore("media");
  };
  db = await request(opening);
  const installed = await request(store("media").get("vosk-language"));
  if (installed) speechPack = URL.createObjectURL(installed);
  const first = !localStorage.last;
  await activate(
    (localStorage.last && (await recoverLast(localStorage.last))) ||
      fresh(true),
  );
  if (!batchFrame) await recoverQueue();
  if (first) await projects();
}
