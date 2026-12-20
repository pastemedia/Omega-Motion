// SPDX-License-Identifier: GPL-3.0-or-later
const privacyEffects = ["Blur", "Pixelate", "Mosaic", "Solid"];
function privacyDefaults() {
  return {
    faces: true,
    plates: false,
    background: false,
    effect: "Blur",
    strength: 60,
    feather: 10,
    regions: [],
  };
}
function validPrivacy(s, c) {
  const percent = (v) => Number.isFinite(v) && v >= 0 && v <= 100;
  return (
    !!s &&
    ["video", "image"].includes(c.kind) &&
    privacyEffects.includes(s.effect) &&
    ["faces", "plates", "background"].every((k) => typeof s[k] === "boolean") &&
    percent(s.strength) &&
    s.strength >= 1 &&
    percent(s.feather) &&
    Array.isArray(s.regions) &&
    s.regions.length <= 32 &&
    s.regions.every(
      (r) =>
        r &&
        ["Box", "Ellipse"].includes(r.shape) &&
        typeof r.track === "boolean" &&
        (!r.track || !!c.subject) &&
        [r.x, r.y, r.width, r.height].every(percent) &&
        r.width >= 1 &&
        r.height >= 1,
    )
  );
}

let faceModel, plateModel, faceLoad, plateLoad;
async function preparePrivacy(s) {
  if (!s) return;
  if (s.faces && !faceModel) {
    faceLoad ??= (async () => {
      const { FilesetResolver, FaceDetector } = await import(
        "./vendor/vision.js"
      );
      const files = await FilesetResolver.forVisionTasks(
        new URL("vendor/wasm", location.href).href,
      );
      faceModel = await FaceDetector.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: new URL("vendor/face.tflite", location.href).href,
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        minDetectionConfidence: 0.56,
      });
    })();
    try {
      await faceLoad;
    } finally {
      faceLoad = null;
    }
  }
  if (s.plates && !plateModel) {
    plateLoad ??= (async () => {
      if (!window.cv)
        await new Promise((ok, no) => {
          const script = document.createElement("script");
          script.src = "vendor/opencv.js";
          script.onload = ok;
          script.onerror = no;
          document.head.append(script);
        });
      if (!window.cv.Mat) await new Promise((ok) => window.cv.then(() => ok()));
      const xml = await fetch("vendor/plate.xml");
      if (!xml.ok) throw Error("Plate model unavailable");
      const bytes = new Uint8Array(await xml.arrayBuffer());
      cv.FS_createDataFile("/", "plate.xml", bytes, true, false, false);
      const model = new cv.CascadeClassifier();
      if (!model.load("plate.xml")) {
        model.delete();
        throw Error("Plate model unavailable");
      }
      plateModel = model;
    })();
    try {
      await plateLoad;
    } finally {
      plateLoad = null;
    }
  }
  if (s.background) await portraitModel();
}
// Look for text strokes inside pale rectangular panels missed by the cascade.
function panelCandidates(gray) {
  const candidates = [],
    binary = new cv.Mat(),
    hierarchy = new cv.Mat();
  try {
    for (const threshold of [90, 135, 180, 220]) {
      cv.threshold(gray, binary, threshold, 255, cv.THRESH_BINARY);
      const contours = new cv.MatVector();
      try {
        cv.findContours(
          binary,
          contours,
          hierarchy,
          cv.RETR_EXTERNAL,
          cv.CHAIN_APPROX_SIMPLE,
        );
        for (let i = 0; i < contours.size(); i++) {
          const contour = contours.get(i);
          try {
            const box = cv.boundingRect(contour),
              { x, y, width: w, height: h } = box;
            if (
              w < 38 ||
              h < 9 ||
              h > gray.rows * 0.34 ||
              x === 0 ||
              y === 0 ||
              x + w === gray.cols ||
              y + h === gray.rows ||
              w / h < 2.1 ||
              w / h > 7 ||
              cv.contourArea(contour) < 0.54 * w * h
            )
              continue;
            let rows = 0;
            for (let j = 2; j <= 8; j++) {
              let changes = 0,
                light = 0;
              const start = (y + Math.floor((h * j) / 10)) * gray.cols + x;
              for (let k = start + 1; k < start + w; k++) {
                if (binary.data[k] !== binary.data[k - 1]) changes++;
                if (binary.data[k]) light++;
              }
              if (
                changes >= 8 &&
                changes <= 44 &&
                light > w * 0.2 &&
                light < w * 0.92
              )
                rows++;
            }
            if (
              rows >= 3 &&
              !candidates.some(
                (r) =>
                  Math.abs(r.x + r.width / 2 - x - w / 2) < w * 0.22 &&
                  Math.abs(r.y + r.height / 2 - y - h / 2) < h * 0.35,
              )
            )
              candidates.push(box);
          } finally {
            contour.delete();
          }
        }
      } finally {
        contours.delete();
      }
    }
    return candidates;
  } finally {
    binary.delete();
    hierarchy.delete();
  }
}
function plateBoxes(frame) {
  const rgba = cv.imread(frame),
    gray = new cv.Mat(),
    boxes = new cv.RectVector();
  try {
    cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
    const panels = panelCandidates(gray);
    cv.equalizeHist(gray, gray);
    plateModel.detectMultiScale(gray, boxes, 1.08, 4, 0, new cv.Size(60, 20));
    return panels.concat(
      Array.from({ length: boxes.size() }, (_, i) => boxes.get(i)),
    );
  } finally {
    rgba.delete();
    gray.delete();
    boxes.delete();
  }
}
const privacyPads = new Map();
function privacyCanvas(name, w, h) {
  let pad = privacyPads.get(name);
  if (!pad) {
    pad = document.createElement("canvas");
    privacyPads.set(name, pad);
  }
  if (pad.width !== w || pad.height !== h) {
    pad.width = w;
    pad.height = h;
  }
  const g = pad.getContext("2d", { willReadFrequently: name === "scan" });
  g.globalCompositeOperation = "source-over";
  g.filter = "none";
  g.imageSmoothingEnabled = true;
  g.clearRect(0, 0, w, h);
  return g;
}
const stillDetections = new WeakMap();
function privacyRegions(s, c, local, raw) {
  const boxes = s.regions.map((r) => {
    if (!r.track) return r;
    const p = subjectPoint(c.subject.points, sourceTime(c, local));
    return { ...r, x: r.x + p.x - 50, y: r.y + p.y - 50 };
  });
  if (!s.faces && !s.plates) return boxes;
  const cached = stillDetections.get(raw);
  if (
    cached &&
    cached.src === raw.currentSrc &&
    cached.faces === s.faces &&
    cached.plates === s.plates
  )
    return boxes.concat(cached.auto);
  const sw = raw.videoWidth || raw.naturalWidth || raw.width,
    sh = raw.videoHeight || raw.naturalHeight || raw.height;
  const scale = Math.min(1, 720 / Math.max(sw, sh)),
    w = Math.max(1, Math.round(sw * scale)),
    h = Math.max(1, Math.round(sh * scale));
  const scan = privacyCanvas("scan", w, h);
  scan.drawImage(raw, 0, 0, w, h);
  if (s.faces)
    for (const { boundingBox: b } of faceModel.detect(scan.canvas).detections)
      boxes.push({
        shape: "Ellipse",
        x: (100 * (b.originX + b.width / 2)) / w,
        y: (100 * (b.originY + b.height * 0.44)) / h,
        width: (165 * b.width) / w,
        height: (188 * b.height) / h,
      });
  if (s.plates)
    for (const b of plateBoxes(scan.canvas))
      boxes.push({
        shape: "Box",
        x: (100 * (b.x + b.width / 2)) / w,
        y: (100 * (b.y + b.height / 2)) / h,
        width: (128 * b.width) / w,
        height: (150 * b.height) / h,
      });
  if (raw instanceof HTMLImageElement && !raw.src.startsWith("data:"))
    stillDetections.set(raw, {
      src: raw.currentSrc,
      faces: s.faces,
      plates: s.plates,
      auto: boxes.slice(s.regions.length),
    });
  return boxes;
}
function privacyPass(input, raw, c, local, w, h, report) {
  const s = c.privacy;
  if (!s) return input;
  const boxes = privacyRegions(s, c, local, raw);
  if (report) report(boxes);
  if (!boxes.length && !s.background) return input;
  const mask = privacyCanvas("mask", w, h);
  mask.fillStyle = "white";
  if (s.background) {
    mask.fillRect(0, 0, w, h);
    mask.globalCompositeOperation = "destination-out";
    mask.drawImage(portrait(raw), 0, 0, w, h);
    mask.globalCompositeOperation = "source-over";
  }
  for (const r of boxes) {
    const x = (w * r.x) / 100,
      y = (h * r.y) / 100,
      rx = (w * r.width) / 200,
      ry = (h * r.height) / 200;
    mask.beginPath();
    if (r.shape === "Ellipse") mask.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    else mask.rect(x - rx, y - ry, rx * 2, ry * 2);
    mask.fill();
  }
  const fx = privacyCanvas("fx", w, h),
    unit = Math.min(w, h) / 540;
  if (s.effect === "Solid") {
    fx.fillStyle = "#080a10";
    fx.fillRect(0, 0, w, h);
  } else {
    const step = Math.max(2, Math.round(unit * (4 + s.strength * 0.65)));
    const nx = Math.max(1, Math.ceil(w / step)),
      ny = Math.max(1, Math.ceil(h / step));
    const small = privacyCanvas("small", nx, ny);
    small.imageSmoothingQuality = "high";
    small.drawImage(input, 0, 0, nx, ny);
    fx.imageSmoothingEnabled = s.effect === "Blur";
    fx.drawImage(small.canvas, 0, 0, w, h);
    if (s.effect === "Mosaic") {
      fx.fillStyle = "#0006";
      for (let i = 1; i < nx; i++)
        fx.fillRect(Math.floor((i * w) / nx), 0, Math.max(1, unit), h);
      for (let i = 1; i < ny; i++)
        fx.fillRect(0, Math.floor((i * h) / ny), w, Math.max(1, unit));
    }
  }
  fx.globalCompositeOperation = "destination-in";
  if (s.feather) fx.filter = "blur(" + unit * s.feather * 0.14 + "px)";
  fx.drawImage(mask.canvas, 0, 0);
  const result = privacyCanvas("result", w, h);
  result.drawImage(input, 0, 0, w, h);
  result.globalCompositeOperation = "source-atop";
  result.drawImage(fx.canvas, 0, 0);
  return result.canvas;
}
function privacyStudio() {
  const c = current();
  if (!["video", "image"].includes(c?.kind))
    throw Error("Select a video or image");
  pause();
  const video = c.kind === "video",
    asset = assets.get(c.asset);
  if (!asset) throw Error("Relink the source file first");
  const raw = video ? document.createElement("video") : asset.el;
  const s = structuredClone(c.privacy || privacyDefaults());
  let selectedRegion = s.regions.length - 1,
    revision = 0,
    ready = !video;
  modal(
    "Privacy",
    `<div id="privacyDesk"><section>
    <canvas id="privateFrame" aria-label="Source preview. Tap to position a mask"></canvas>
    <div class="row" id="privacyScrub"><input type="range" class="grow" min="0" step=".01" id="privacyTime" aria-label="Preview time"><output id="privateClock"></output></div>
    <p id="privacyStatus" role="status">Loading preview…</p>
    <p>Review every exported frame before sharing. Detection can miss faces and plates. Use Solid with zero feather for sensitive details. Project packs contain the original media.</p>
    </section><section>
    <div class="row" id="privacyAuto"></div>
    <label>Effect<select id="privacyEffect">${privacyEffects.map((v) => "<option>" + v + "</option>").join("")}</select></label>
    <div id="privacyTuning"></div>
    <div class="row"><b class="grow">Manual masks</b><button id="addBox">+ Box</button><button id="addEllipse">+ Ellipse</button></div>
    <div id="privacyMasks"></div>
    <p id="privacyHelp"></p>
    </section></div>
    <div class="row"><button id="clearPrivacy">Remove all</button><button id="cancelPrivacy">Cancel</button><button id="applyPrivacy" class="grow primary" disabled>Apply</button></div>`,
  );
  const dialog = $("#modal"),
    pad = $("#privateFrame"),
    g = pad.getContext("2d"),
    time = $("#privacyTime"),
    status = $("#privacyStatus"),
    apply = $("#applyPrivacy");
  const active = () => dialog.open && pad.isConnected;
  time.max = Math.max(0, c.len - 0.01);
  time.value = clamp(t - c.at, 0, +time.max);
  $("#privacyScrub").hidden = !video;
  const enabled = () => s.faces || s.plates || s.background || s.regions.length;
  async function preview() {
    const id = ++revision;
    apply.disabled = true;
    if (!ready || raw.seeking) return;
    status.textContent = "Preparing preview…";
    try {
      await preparePrivacy(s);
      if (!active() || id !== revision) return;
      const sw = raw.videoWidth || raw.naturalWidth,
        sh = raw.videoHeight || raw.naturalHeight;
      const k = Math.min(1, 820 / Math.max(sw, sh));
      const w = (pad.width = Math.max(1, Math.round(sw * k))),
        h = (pad.height = Math.max(1, Math.round(sh * k)));
      let regions = [];
      const result = privacyPass(
        raw,
        raw,
        { ...c, privacy: s },
        +time.value,
        w,
        h,
        (list) => (regions = list),
      );
      g.drawImage(result, 0, 0, w, h);
      const r = regions[selectedRegion];
      if (r) {
        g.strokeStyle = "#7ddcff";
        g.lineWidth = Math.max(w, h) / 300;
        g.strokeRect(
          ((r.x - r.width / 2) * w) / 100,
          ((r.y - r.height / 2) * h) / 100,
          (r.width * w) / 100,
          (r.height * h) / 100,
        );
      }
      const count = regions.length - s.regions.length;
      status.textContent =
        (s.faces || s.plates ? count + " automatic regions · " : "") +
        s.regions.length +
        " manual masks" +
        (s.background ? " · Background on" : "");
      if (!count && (s.faces || s.plates))
        status.textContent +=
          ". Nothing detected here. Check coverage manually.";
      apply.disabled = !enabled();
    } catch (err) {
      if (active() && id === revision) {
        g.clearRect(0, 0, pad.width, pad.height);
        status.textContent =
          "Preview unavailable. Try disabling an automatic option.";
        console.error(err);
      }
    }
  }
  function scrub() {
    $("#privateClock").textContent = fmt(+time.value);
    const pos = clamp(
      sourceTime(c, +time.value),
      0,
      Math.max(0, raw.duration - 0.001),
    );
    if (ready && Math.abs(raw.currentTime - pos) > 0.0001) {
      revision++;
      apply.disabled = true;
      raw.currentTime = pos;
    } else preview();
  }
  time.oninput = scrub;
  function toggle(parent, key, name, obj) {
    const b = document.createElement("button");
    b.textContent = name;
    b.id = "privacy-" + key;
    const paint = () => {
      b.classList.toggle("active", obj[key]);
      b.setAttribute("aria-pressed", obj[key]);
    };
    b.onclick = () => {
      obj[key] = !obj[key];
      if (key === "track") {
        obj.x = obj.y = 50;
        manual();
      }
      paint();
      preview();
    };
    paint();
    parent.append(b);
  }
  for (const [key, title] of [
    ["faces", "Faces"],
    ["plates", "Plates"],
    ["background", "Background"],
  ])
    toggle($("#privacyAuto"), key, title, s);
  function slider(parent, obj, key, title, min = 1) {
    const label = document.createElement("label");
    label.innerHTML =
      "<span>" +
      title +
      '</span><input type="range" aria-label="' +
      title +
      '" min="' +
      min +
      '" max="100"><output></output>';
    const input = label.querySelector("input"),
      out = label.querySelector("output");
    input.value = obj[key];
    out.textContent = input.value;
    input.oninput = () => {
      out.textContent = input.value;
      obj[key] = +input.value;
      preview();
    };
    parent.append(label);
    return label;
  }
  const strength = slider($("#privacyTuning"), s, "strength", "Intensity");
  slider($("#privacyTuning"), s, "feather", "Feather", 0);
  const effect = $("#privacyEffect");
  effect.value = s.effect;
  strength.hidden = s.effect === "Solid";
  effect.onchange = () => {
    s.effect = effect.value;
    strength.hidden = s.effect === "Solid";
    preview();
  };
  function manual() {
    const fields = $("#privacyMasks"),
      r = s.regions[selectedRegion];
    fields.replaceChildren();
    $("#privacyHelp").textContent = r
      ? "Tap the preview to position this mask."
      : "Add a box or ellipse to cover missed details.";
    if (!r) return;
    const row = document.createElement("div");
    row.className = "row";
    const select = document.createElement("select");
    select.className = "grow";
    select.setAttribute("aria-label", "Manual mask");
    s.regions.forEach((v, i) =>
      select.add(new Option(i + 1 + " · " + v.shape, i)),
    );
    select.value = selectedRegion;
    select.onchange = () => {
      selectedRegion = +select.value;
      manual();
      preview();
    };
    const del = document.createElement("button");
    del.textContent = "Delete";
    del.onclick = () => {
      s.regions.splice(selectedRegion, 1);
      selectedRegion = s.regions.length - 1;
      manual();
      preview();
    };
    row.append(select, del);
    fields.append(row);
    if (c.subject) toggle(row, "track", "Follow path", r);
    if (video && !c.subject)
      $("#privacyHelp").textContent +=
        " For moving targets, first save a path in Motion tracker.";
    if (r.track)
      $("#privacyHelp").textContent =
        "Following the saved motion path. X and Y at 50% give zero offset.";
    for (const key of ["x", "y", "width", "height"])
      slider(
        fields,
        r,
        key,
        key[0].toUpperCase() + key.slice(1),
        key.length === 1 ? 0 : 1,
      );
  }
  function place(x, y) {
    const r = s.regions[selectedRegion];
    if (!r) return;
    const p = r.track
      ? subjectPoint(c.subject.points, sourceTime(c, +time.value))
      : { x: 50, y: 50 };
    r.x = clamp(Math.round(x + 50 - p.x), 0, 100);
    r.y = clamp(Math.round(y + 50 - p.y), 0, 100);
    manual();
    preview();
  }
  pad.onclick = (e) => {
    const b = pad.getBoundingClientRect();
    place(
      (100 * (e.clientX - b.left)) / b.width,
      (100 * (e.clientY - b.top)) / b.height,
    );
  };
  for (const shape of ["Box", "Ellipse"])
    $("#add" + shape).onclick = () => {
      if (s.regions.length >= 32) return toast("Up to 32 masks per clip");
      selectedRegion =
        s.regions.push({
          shape,
          x: 50,
          y: 50,
          width: 26,
          height: 24,
          track: false,
        }) - 1;
      manual();
      preview();
    };
  manual();
  $("#cancelPrivacy").onclick = () => dialog.close();
  $("#clearPrivacy").disabled = !c.privacy;
  $("#clearPrivacy").onclick = () => {
    edit(() => delete c.privacy);
    dialog.close();
  };
  apply.onclick = () => {
    if (enabled() && validPrivacy(s, c)) {
      edit(() => (c.privacy = s));
      dialog.close();
    }
  };
  if (video) {
    raw.muted = true;
    raw.playsInline = true;
    raw.preload = "auto";
    raw.onloadeddata = () => {
      ready = true;
      scrub();
    };
    raw.onseeked = preview;
    raw.onerror = () => (status.textContent = "Video unavailable");
    function dispose() {
      if (active()) return;
      dialog.removeEventListener("close", dispose);
      raw.onloadeddata = raw.onseeked = raw.onerror = null;
      raw.removeAttribute("src");
      raw.load();
    }
    dialog.addEventListener("close", dispose);
    raw.src = asset.url;
  } else preview();
}
