// SPDX-License-Identifier: GPL-3.0-or-later
function validMatte(m) {
  return (
    m === undefined ||
    (m &&
      Number.isFinite(m.edge) &&
      Math.abs(m.edge) <= 25 &&
      Number.isFinite(m.softness) &&
      m.softness >= 1 &&
      m.softness <= 90 &&
      (m.cleanup === undefined ||
        (Number.isFinite(m.cleanup) && m.cleanup >= 0 && m.cleanup <= 100)) &&
      (m.detail === undefined ||
        (Number.isFinite(m.detail) && m.detail >= 0 && m.detail <= 100)) &&
      (m.invert === undefined || typeof m.invert === "boolean"))
  );
}
async function portraitStudio() {
  const c = current(),
    a = assets.get(c?.asset);
  if (!a || !["video", "image"].includes(c.kind))
    throw Error("Select a video or photo first");
  pause();
  modal(
    "Portrait cutout",
    '<canvas id="matteView" width="640" height="360"></canvas><p id="matteStatus">Loading the offline portrait model…</p><section id="matteSliders"></section><div class="row"><button id="showMask">View mask</button><button id="disableMask">Remove</button><button class="primary grow" disabled id="saveMask">Apply</button></div>',
  );
  const pad = $("#matteView"),
    g = pad.getContext("2d"),
    status = $("#matteStatus"),
    toggle = $("#showMask"),
    apply = $("#saveMask");
  const source = c.kind === "video" ? document.createElement("video") : a.el;
  const open = () => pad.isConnected && $("#modal").open && current() === c;
  let mask = false,
    ready = false;
  const controls = $("#matteSliders");
  const edge = rhythmSlider(
    controls,
    "matteEdge",
    "Expand edge",
    -25,
    25,
    1,
    c.matte?.edge ?? 0,
    render,
  );
  const soft = rhythmSlider(
    controls,
    "matteSoft",
    "Softness",
    1,
    90,
    1,
    c.matte?.softness ?? 45,
    render,
  );
  const clean = rhythmSlider(
    controls,
    "matteCleanup",
    "Clean speckles",
    0,
    100,
    1,
    c.matte?.cleanup ?? 0,
    render,
  );
  const detail = rhythmSlider(
    controls,
    "matteDetail",
    "Match edges",
    0,
    100,
    1,
    c.matte?.detail ?? 0,
    render,
  );
  controls.insertAdjacentHTML(
    "beforeend",
    '<label><input type="checkbox" id="matteInvert">Keep background instead</label>',
  );
  const invert = $("#matteInvert");
  invert.checked = !!c.matte?.invert;
  invert.onchange = render;
  const settings = () => ({
    edge: +edge.value,
    softness: +soft.value,
    cleanup: +clean.value,
    detail: +detail.value,
    invert: invert.checked,
  });
  toggle.onclick = () => {
    mask = !mask;
    toggle.textContent = mask ? "View result" : "View mask";
    render();
  };
  $("#disableMask").disabled = !c.cutout;
  $("#disableMask").onclick = () => {
    edit(() => {
      delete c.cutout;
      delete c.matte;
    });
    $("#modal").close();
  };
  apply.onclick = () => {
    edit(() => {
      c.cutout = true;
      c.matte = settings();
    });
    $("#modal").close();
  };
  const input = document.createElement("canvas");
  function render() {
    if (!ready || !open()) return;
    g.clearRect(0, 0, pad.width, pad.height);
    const out = portrait(input, settings(), mask);
    g.drawImage(
      out,
      (pad.width - input.width) / 2,
      (pad.height - input.height) / 2,
      input.width,
      input.height,
    );
  }
  try {
    await portraitModel();
    if (!open()) return;
    if (c.kind === "video") {
      source.muted = true;
      source.playsInline = true;
      source.src = a.url;
      const until = performance.now() + 10000;
      while (
        !source.readyState &&
        !source.error &&
        open() &&
        performance.now() < until
      )
        await wait(10);
      if (!open()) return;
      if (!source.readyState) throw Error("Unable to read video");
      source.currentTime = clamp(
        sourceTime(c, clamp(t - c.at, 0, c.len)),
        0,
        Math.max(0, source.duration - 0.001),
      );
      while (
        (source.seeking || source.readyState < 2) &&
        open() &&
        performance.now() < until
      )
        await wait(10);
      if (!open()) return;
      if (source.seeking || source.readyState < 2)
        throw Error("Unable to seek");
    }
    const ratio =
      (source.videoWidth || source.naturalWidth) /
      (source.videoHeight || source.naturalHeight);
    input.width = Math.round(Math.min(640, 360 * ratio));
    input.height = Math.round(Math.min(360, 640 / ratio));
    input.getContext("2d").drawImage(source, 0, 0, input.width, input.height);
    ready = true;
    render();
    apply.disabled = false;
    status.textContent =
      "Current source frame · Adjust separation around hair and clothing.";
  } catch (e) {
    status.textContent = e.message;
  } finally {
    if (c.kind === "video") {
      source.removeAttribute("src");
      source.load();
    }
  }
}
function spectrumStudio() {
  pause();
  modal(
    "Audio spectrum",
    '<section id="spectrum"><canvas width="800" height="360" aria-label="Master spectrum and frequency history"></canvas><div class="row"><button id="specPlay">Play</button><input class="grow" type="range" id="specTime" min="0" step=".01" aria-label="Seek audio"><button id="specClear">Clear</button></div><p id="specRead"></p><small>Master mix · Log frequency · −100 to 0 dBFS · Newest samples at the top</small></section>',
  );
  const view = $("#spectrum canvas"),
    g = view.getContext("2d"),
    bar = $("#specTime"),
    button = $("#specPlay"),
    read = $("#specRead");
  const analysis = ac.createAnalyser();
  analysis.fftSize = 8192;
  analysis.smoothingTimeConstant = 0.5;
  meter.connect(analysis);
  const frequencies = new Float32Array(analysis.frequencyBinCount);
  const xFor = (hz) => (Math.log(hz / 20) / Math.log(1000)) * 800;
  bar.max = end();
  bar.value = t;
  function clear() {
    g.fillStyle = "#0b1221";
    g.fillRect(0, 0, 800, 360);
  }
  clear();
  $("#specClear").onclick = clear;
  bar.oninput = () => {
    seek(+bar.value);
    clear();
  };
  button.onclick = () => play();
  let last = -100;
  function frame(now) {
    if (!view.isConnected || !$("#modal").open) {
      meter.disconnect(analysis);
      if (view.isConnected && playing) pause();
      return;
    }
    requestAnimationFrame(frame);
    if (now - last < 45) return;
    last = now;
    button.textContent = playing ? "Pause" : "Play";
    bar.value = t;
    if (!playing && read.textContent) return;
    analysis.getFloatFrequencyData(frequencies);
    if (playing) g.drawImage(view, 0, 198, 800, 159, 0, 201, 800, 159);
    g.fillStyle = "#0b1221";
    g.fillRect(0, 0, 800, 198);
    g.font = "15px Arial";
    g.textAlign = "center";
    for (const hz of [32, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]) {
      const x = xFor(hz);
      g.fillStyle = "#263045";
      g.fillRect(x, 0, 1, 170);
      g.fillStyle = "#b4bfd3";
      g.fillText(hz < 1000 ? hz : hz / 1000 + "k", x, 188);
    }
    let peak = -Infinity,
      bin = 0;
    for (let i = 0; i < 200; i++) {
      const start = Math.round(
        (20 * 1000 ** (i / 200) * analysis.fftSize) / ac.sampleRate,
      );
      const stop = Math.round(
        (20 * 1000 ** ((i + 1) / 200) * analysis.fftSize) / ac.sampleRate,
      );
      let value = -Infinity;
      for (
        let k = start;
        k < Math.min(frequencies.length, Math.max(start + 1, stop));
        k++
      ) {
        value = Math.max(value, frequencies[k]);
        if (value > peak) {
          peak = value;
          bin = k;
        }
      }
      const a = clamp((value + 100) / 100, 0, 1);
      g.fillStyle = "hsl(" + (222 - 175 * a) + " 85% " + (8 + 56 * a) + "%)";
      g.fillRect(i * 4, 170 - 170 * a, 3, 170 * a);
      g.fillRect(i * 4, 198, 4, 3);
    }
    read.textContent =
      peak > -100
        ? Math.round((bin * ac.sampleRate) / analysis.fftSize) +
          " Hz · " +
          peak.toFixed(1) +
          " dBFS · " +
          fmt(t)
        : "No signal · " + fmt(t);
  }
  requestAnimationFrame(frame);
}

async function storageStudio() {
  pause();
  const source = project;
  modal(
    "Storage and recovery",
    '<section id="storageDesk"><p id="storageSummary">Checking this device…</p><progress id="quota" aria-label="Device storage usage" hidden></progress><p id="storageData"></p><div class="row"><button id="clearLocal" disabled>Clear cached proxies</button><button id="cleanOrphans" disabled>Clean unused media</button><button id="manageHistory">Version history</button></div><h3>Recovery copies</h3><small>Restore opens a new project. Check missing files in Media manager.</small><div id="recoveryList"></div></section>',
  );
  const list = $("#recoveryList"),
    summary = $("#storageSummary"),
    clear = $("#clearLocal"),
    cleanOrphans = $("#cleanOrphans"),
    quota = $("#quota"),
    data = $("#storageData");
  const live = () => list.isConnected && $("#modal").open && project === source;
  $("#manageHistory").onclick = historyStudio;
  const mb = (n) => (n / 1048576).toFixed(1) + " MB";
  try {
    const [versions, allProjects, keys, estimate] = await Promise.all([
      request(
        store("projects").getAll(
          IDBKeyRange.bound(
            "backup-" + source.id + "-",
            "backup-" + source.id + "-\uffff",
          ),
        ),
      ),
      request(store("projects").getAll()),
      request(store("media").getAllKeys()),
      navigator.storage?.estimate?.().catch(() => null),
    ]);
    if (!live()) return;
    const available = new Set(keys);
    const referenced = new Set(["vosk-language", ...(source.assets || [])]);
    for (const p of allProjects)
      if (Array.isArray(p?.assets))
        for (const id of p.assets) referenced.add(id);
    const orphans = keys.filter((k) => !referenced.has(k));
    const originals = source.assets.reduce(
      (n, id) => n + (assets.get(id)?.file.size || 0),
      0,
    );
    const cached = source.assets.reduce(
      (n, id) => n + (assets.get(id)?.preview?.bytes || 0),
      0,
    );
    summary.textContent = estimate?.quota
      ? "Device storage for this app · " +
        mb(estimate.usage) +
        " of " +
        mb(estimate.quota)
      : "Storage estimate unavailable";
    if (estimate?.quota) {
      quota.hidden = false;
      quota.max = estimate.quota;
      quota.value = estimate.usage;
    }
    data.textContent =
      "Project media " +
      mb(originals) +
      " · " +
      missingSources().length +
      " missing · Proxies " +
      mb(cached) +
      " · " +
      orphans.length +
      " unused stored files";
    clear.disabled = !cached;
    cleanOrphans.disabled = !orphans.length;
    cleanOrphans.textContent = orphans.length
      ? "Clean unused media (" + orphans.length + ")"
      : "Clean unused media";
    let confirmOrphans = false;
    cleanOrphans.onclick = async () => {
      if (!confirmOrphans) {
        confirmOrphans = true;
        cleanOrphans.textContent =
          "Confirm removing " + orphans.length + " unused files";
        return;
      }
      cleanOrphans.disabled = true;
      try {
        for (const id of orphans) {
          if (!live()) return;
          await request(store("media", true).delete(id));
        }
        toast("Removed " + orphans.length + " unused files");
        if (live()) await storageStudio();
      } catch {
        data.textContent = "Could not remove all unused media files.";
      }
    };
    let confirm = false;
    clear.onclick = async () => {
      if (!confirm) {
        confirm = true;
        clear.textContent = "Confirm clearing project proxies";
        return;
      }
      clear.disabled = true;
      try {
        for (const id of source.assets) {
          if (!live()) return;
          const a = assets.get(id);
          if (a?.preview) {
            await proxyRecord(a, "delete");
            if (live()) setPreview(a, null);
          }
        }
        if (live()) await storageStudio();
      } catch {
        data.textContent =
          "Could not clear all proxies. Originals have been kept.";
      }
    };
    for (const version of versions.sort((a, b) => b.modified - a.modified)) {
      if (
        !Array.isArray(version.assets) ||
        !Array.isArray(version.clips) ||
        !Array.isArray(version.tracks)
      )
        continue;
      const row = document.createElement("div"),
        button = document.createElement("button"),
        text = document.createElement("span");
      const missing = version.assets.filter((id) => !available.has(id)).length;
      text.textContent =
        version.name +
        " · " +
        version.clips.length +
        " clips · " +
        (missing ? missing + " missing" : "All files stored");
      text.className = "grow";
      row.className = "row";
      button.textContent = "Restore copy";
      button.onclick = async () => {
        button.disabled = true;
        try {
          await activate(structuredClone(version));
          $("#modal").close();
          if (missingSources().length) mediaManager();
          else toast("Restored as a new project");
        } catch (e) {
          button.disabled = false;
          toast(e.message);
        }
      };
      row.append(text, button);
      list.append(row);
    }
    if (!list.children.length)
      list.textContent = "No saved versions yet. Save one in Version history.";
  } catch (e) {
    summary.textContent = "Cannot read local storage · " + e.message;
  }
}

function vectorGuides(g) {
  g.save();
  g.font = "11px Arial";
  g.textAlign = "center";
  for (const [name, r, b, l] of [
    ["R", 1, 0, 0],
    ["Y", 1, 0, 1],
    ["G", 0, 0, 1],
    ["C", 0, 1, 1],
    ["B", 0, 1, 0],
    ["M", 1, 1, 0],
  ]) {
    const y = 0.2126 * r + 0.7152 * l + 0.0722 * b;
    const x = (b - y) * 0.38 * 255 * 0.75,
      v = -(r - y) * 0.45 * 255 * 0.75;
    g.strokeStyle = g.fillStyle =
      "rgb(" + [r, l, b].map((c) => (c ? 248 : 116)).join(",") + ")";
    g.strokeRect(175 + x, 100 + v, 10, 10);
    g.fillText(name, 180 + x * 1.2, 109 + v * 1.2);
  }
  g.setLineDash([4, 4]);
  g.strokeStyle = "#ffbb93";
  g.beginPath();
  g.moveTo(180, 105);
  g.lineTo(139, 25);
  g.stroke();
  g.restore();
}
