// SPDX-License-Identifier: GPL-3.0-or-later
// Positions are fractions of output duration. Integrate linear rates to
// preserve both source boundaries, even after splitting a ramp.
function validRates(keys) {
  return (
    Array.isArray(keys) &&
    keys.length >= 2 &&
    keys.length <= 32 &&
    keys.every(
      (p, i) =>
        Array.isArray(p) &&
        p.length === 2 &&
        Number.isFinite(p[0]) &&
        Number.isFinite(p[1]) &&
        (i ? p[0] > keys[i - 1][0] : p[0] === 0) &&
        p[1] >= 0.25 &&
        p[1] <= 3,
    ) &&
    keys.at(-1)[0] === 1
  );
}
function rateCurve(c) {
  return (
    c.rates || [
      [0, c.speed],
      [1, clamp(c.speed + (c.ramp || 0) * c.len, 0.25, 3)],
    ]
  );
}
function timingAt(keys, x) {
  let area = 0;
  for (let i = 1; i < keys.length; i++) {
    const [left, a] = keys[i - 1],
      [right, b] = keys[i];
    const span = clamp(x - left, 0, right - left);
    const speed = a + (b - a) * (span / (right - left));
    area += span * (speed + a) * 0.5;
    if (x <= right || i === keys.length - 1)
      return { area, speed: clamp(speed, 0.25, 3) };
  }
}
function clipRate(c, local) {
  return c.rates
    ? timingAt(c.rates, local / c.len).speed
    : c.speed + (c.ramp || 0) * local;
}
function scheduleRates(param, c, start) {
  for (const [i, [x, v]] of rateCurve(c).entries()) {
    if (!i) param.setValueAtTime(v, start);
    else param.linearRampToValueAtTime(v, start + x * c.len);
  }
}
function rateSlice(c, a, b) {
  if (!c.rates) return {};
  const rates = [[0, clipRate(c, a)]];
  for (const [x, v] of c.rates) {
    const pos = (x * c.len - a) / (b - a);
    if (pos > 1e-9 && pos < 1 - 1e-9) rates.push([pos, v]);
  }
  rates.push([1, clipRate(c, b)]);
  return { rates, speed: rates[0][1], ramp: 0 };
}
function shorten(c, len) {
  if (c.rates) Object.assign(c, rateSlice(c, 0, len));
  if (c.keyframes)
    c.keyframes = c.keyframes.filter((k) => k.time >= 0 && k.time <= len);
  c.len = len;
}
function shiftFollowing(c, delta) {
  const boundary = c.at + c.len;
  for (const other of project.clips)
    if (
      other !== c &&
      (other.sequence || null) === (c.sequence || null) &&
      other.track === c.track &&
      other.at >= boundary - 0.00001
    )
      other.at += delta;
}
function setCurve(c, rates, ripple) {
  if (!validRates(rates)) throw Error("Invalid speed curve");
  const span = sourceTime(c, c.len) - c.offset;
  const len = span / timingAt(rates, 1).area;
  if (!(len > 0 && len < 86400)) throw Error("Choose a shorter clip");
  if (ripple) shiftFollowing(c, len - c.len);
  for (const key of c.keyframes) key.time *= len / c.len;
  Object.assign(c, {
    rates: structuredClone(rates),
    ramp: 0,
    speed: rates[0][1],
    len,
  });
  delete c.beats;
}
function freezeAt(c, at, duration) {
  if (c.freeze) {
    shiftFollowing(c, duration - c.len);
    c.len = duration;
    return;
  }
  const d = clamp(at - c.at, 0, c.len),
    m = motion(c, d);
  const freeze = {
    ...structuredClone(c),
    id: uid(),
    at: c.at + d,
    len: duration,
    freeze: true,
    offset: sourceTime(c, Math.min(d, Math.max(0, c.len - 0.001))),
    speed: 1,
    ramp: 0,
    volume: 0,
    keyframes: [],
    transition: "None",
    fade: 0,
    x: m.x,
    y: m.y,
    scale: m.scale,
    angle: m.angle,
    opacity: m.opacity,
  };
  delete freeze.rates;
  delete freeze.beats;
  delete freeze.join;
  shiftFollowing(c, duration);
  if (d < 0.00001) c.at += duration;
  else if (d < c.len - 0.00001) {
    const right = {
      ...structuredClone(c),
      id: uid(),
      at: freeze.at + duration,
      len: c.len - d,
      offset: sourceTime(c, d),
      speed: clipRate(c, d),
      ...rateSlice(c, d, c.len),
      transition: "None",
    };
    delete right.join;
    for (const k of right.keyframes) k.time -= d;
    shorten(c, d);
    project.clips.push(right);
  }
  project.clips.push(freeze);
  selected = freeze.id;
  t = freeze.at;
}
function reverseTiming(c) {
  const end = sourceTime(c, c.len);
  const rates = rateCurve(c)
    .map(([x, v]) => [1 - x, v])
    .reverse();
  if (c.subject) {
    const points = c.subject.points
      .filter((p) => p.time <= end && p.time >= c.offset)
      .map((p) => ({ ...p, time: end - p.time }))
      .reverse();
    if (!points.length)
      points.push({
        ...subjectPoint(c.subject.points, end),
        time: 0,
        score: 100,
        manual: true,
      });
    c.subject.points = points;
  }
  Object.assign(c, { offset: 0, speed: rates[0][1], ramp: 0, rates });
  delete c.beats;
}
const speedPresets = {
  Normal: [1, 1],
  "Half speed": [0.5, 0.5],
  "Quarter speed": [0.25, 0.25],
  "Slow reveal": [0.25, 0.25, 0.4, 0.7, 1, 1],
  "Hero moment": [1, 1.6, 1.1, 0.4, 0.25, 0.4, 1.1, 1.6, 1],
  "Speed burst": [1, 1, 1.4, 2.4, 3, 2.4, 1.4, 1, 1],
  "Double pulse": [1, 1.4, 2.6, 1.4, 0.5, 1.4, 2.6, 1.4, 1],
  "Action replay": [2, 2, 0.75, 0.25, 0.25, 0.25, 0.75, 2, 2],
  "Whip exit": [0.8, 0.85, 0.95, 1, 1, 1.25, 2.5, 3],
  "Quick entrance": [3, 2.5, 1.25, 1, 1, 0.95, 0.85, 0.8],
  Elastic: [1, 0.4, 0.25, 0.6, 1, 2, 3, 1.5, 1],
  "Soft landing": [2, 1.75, 1.2, 0.7, 0.45, 0.35, 0.35],
};
function speedStudio() {
  const c = current();
  if (!["audio", "video"].includes(c?.kind))
    return toast("Select a video or audio clip");
  pause();
  const video = c.kind === "video",
    asset = assets.get(c.asset);
  if (!asset) return toast("Relink this clip first");
  const original = rateCurve(c),
    span = sourceTime(c, c.len) - c.offset;
  let keys = structuredClone(original),
    index = 0,
    freeze = !!c.freeze;
  const initial = clamp((t - c.at) / c.len, 0, 1);
  modal(
    "Speed studio",
    `<div id="speedDesk">
    <div class="row" id="speedModes"><button id="curveMode" class="grow">Speed curve</button><button id="holdMode" class="grow">Freeze frame</button><button id="reverseRange" class="grow">Reverse clip</button></div>
    <div id="retimeBody"><section>
      <div id="speedMedia"></div>
      <input type="range" min="0" max="1000" id="speedScrub" aria-label="Preview position">
      <div class="row"><button id="trial">Preview</button><output id="outputClock"></output><output id="sourceClock"></output></div>
      <p id="speedNote"></p>
    </section><section>
      <div id="curveControls"><div id="speedPresets"></div>
        <canvas id="speedPlot" width="800" height="356" aria-label="Playback speed curve"></canvas>
        <div class="row"><select id="speedKey" class="grow" aria-label="Speed point"></select><button id="newRate">Add point</button><button id="dropRate">Delete</button></div>
        <label>Position<input id="keyPos" type="range" min="0" max="1000"><output></output></label>
        <label>Speed<input id="keySpeed" type="range" min=".25" max="3" step=".05"><output></output></label>
        <button id="speedRipple" aria-pressed="true" class="active">Shift later clips on this track</button>
      </div>
      <div id="holdControls"><label>Hold<input id="holdDuration" type="range" min=".1" max="10" step=".1"><output></output></label>
      <p>Freezes the selected source frame and silences its audio. Later clips on this track shift with the hold.</p></div>
    </section></div>
    <div class="row"><strong class="grow" id="speedLength"></strong><button id="cancelSpeed">Cancel</button><button id="commitSpeed" class="primary">Apply</button></div>
  </div>`,
  );
  const dialog = $("#modal"),
    pad = $("#speedPlot"),
    g = pad.getContext("2d"),
    position = $("#keyPos"),
    rate = $("#keySpeed"),
    pick = $("#speedKey"),
    scrub = $("#speedScrub"),
    hold = $("#holdDuration"),
    ripple = $("#speedRipple"),
    apply = $("#commitSpeed");
  const mediaPreview = document.createElement(video ? "video" : "audio");
  mediaPreview.muted = true;
  mediaPreview.playsInline = true;
  mediaPreview.preload = "auto";
  $("#speedMedia").append(mediaPreview);
  if (!video) $("#speedMedia").append("Audio · " + asset.file.name);
  $("#speedModes").hidden = !video || !!c.freeze;
  hold.value = c.freeze ? c.len : 1;
  scrub.value = initial * 1000;
  const outputLength = () => (freeze ? c.len : span / timingAt(keys, 1).area);
  function plot() {
    const x = (u) => 64 + 712 * u,
      y = (v) => 326 - 100 * v;
    g.fillStyle = "#10121d";
    g.fillRect(0, 0, 800, 356);
    g.font = "20px system-ui";
    for (const v of [0.25, 1, 2, 3]) {
      g.fillStyle = v === 1 ? "#637baf" : "#323947";
      g.fillRect(64, y(v), 712, 2);
      g.fillStyle = "#c0c9e5";
      g.fillText(v + "×", 4, y(v) + 6);
    }
    g.beginPath();
    for (const [u, v] of keys) g.lineTo(x(u), y(v));
    g.strokeStyle = "#67ceff";
    g.lineWidth = 5;
    g.stroke();
    g.lineTo(776, 328);
    g.lineTo(64, 328);
    const gradient = g.createLinearGradient(0, 20, 0, 330);
    gradient.addColorStop(0, "#559aff99");
    gradient.addColorStop(1, "#8155ff12");
    g.fillStyle = gradient;
    g.fill();
    g.fillStyle = "#ffc989";
    g.fillRect(x(+scrub.value / 1000) - 1, 14, 3, 318);
    keys.forEach(([u, v], i) => {
      g.beginPath();
      g.arc(x(u), y(v), i === index ? 13 : 10, 0, Math.PI * 2);
      g.fillStyle = i === index ? "#ffca89" : "#f1f5ff";
      g.fill();
    });
  }
  const trial = $("#trial");
  let frameId = 0;
  function stopTrial() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    mediaPreview.pause();
    trial.textContent = "Preview";
  }
  trial.onclick = async () => {
    if (frameId) {
      stopTrial();
      return;
    }
    if (+scrub.value >= 999) scrub.value = 0;
    preview();
    const len = outputLength(),
      initialPosition = +scrub.value / 1000;
    mediaPreview.muted = false;
    mediaPreview.preservesPitch = false;
    mediaPreview.playbackRate = timingAt(keys, initialPosition).speed;
    trial.textContent = "Pause";
    const token = (frameId = -1);
    try {
      await mediaPreview.play();
    } catch {
      if (frameId === token) stopTrial();
      return;
    }
    if (frameId !== token) return;
    const start = performance.now();
    function tick(now) {
      if (!dialog.open || !pad.isConnected) return stopTrial();
      const pos = Math.min(1, initialPosition + (now - start) / (len * 1000));
      scrub.value = pos * 1000;
      if (
        pos >= 1 ||
        mediaPreview.ended ||
        mediaPreview.currentTime >= c.offset + span
      ) {
        stopTrial();
        scrub.value = 1000;
        preview();
        return;
      }
      mediaPreview.playbackRate = timingAt(keys, pos).speed;
      preview(true);
      frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);
  };
  function preview(running = false) {
    if (running !== true && frameId) stopTrial();
    const fraction = +scrub.value / 1000,
      len = outputLength();
    const time = freeze
      ? sourceTime(c, Math.min(fraction * c.len, Math.max(0, c.len - 0.001)))
      : c.offset + len * timingAt(keys, fraction).area;
    const target = c.freeze
      ? c.offset
      : Math.min(time, Math.max(c.offset, c.offset + span - 0.001));
    if (running !== true && mediaPreview.readyState)
      mediaPreview.currentTime = clamp(
        target,
        0,
        Math.max(0, mediaPreview.duration - 0.001),
      );
    $("#outputClock").textContent = "Clip " + fmt(fraction * len);
    $("#sourceClock").textContent = "Source " + fmt(target);
    hold.nextElementSibling.textContent = (+hold.value).toFixed(1) + "s";
    $("#speedLength").textContent =
      c.len.toFixed(2) +
      "s → " +
      (freeze ? (c.freeze ? 0 : c.len) + Number(hold.value) : len).toFixed(2) +
      "s";
    if (!freeze) plot();
  }
  function update() {
    trial.hidden = freeze;
    scrub.disabled = !!c.freeze;
    $("#reverseRange").onclick = armReverse;
    $("#reverseRange").textContent = "Reverse clip";
    $("#curveMode").classList.toggle("active", !freeze);
    $("#holdMode").classList.toggle("active", freeze);
    $("#curveControls").hidden = freeze;
    $("#holdControls").hidden = !freeze;
    $("#speedNote").textContent = freeze
      ? c.freeze
        ? "Change how long the frame stays on screen."
        : "Choose a position on the original clip. A freeze uses the applied timing."
      : "Drag points to change the speed. Scrub to check the source position. The trim boundaries stay fixed.";
    apply.textContent = freeze
      ? c.freeze
        ? "Update hold"
        : "Insert hold"
      : "Apply curve";
    pick.replaceChildren();
    keys.forEach(([u, v], i) =>
      pick.add(new Option(i + 1 + " · " + v.toFixed(2) + "×", i)),
    );
    pick.value = index;
    position.disabled = $("#dropRate").disabled =
      !index || index === keys.length - 1;
    $("#newRate").disabled = keys.length >= 32;
    position.value = keys[index][0] * 1000;
    rate.value = keys[index][1];
    position.nextElementSibling.textContent =
      (keys[index][0] * 100).toFixed(1) + "%";
    rate.nextElementSibling.textContent = keys[index][1].toFixed(2) + "×";
    for (const b of all("#speedPresets button"))
      b.classList.toggle("active", b.dataset.curve === JSON.stringify(keys));
    preview();
  }
  function move(u, v) {
    const left = keys[index - 1],
      right = keys[index + 1];
    if (left && right && right[0] - left[0] > 0.004)
      keys[index][0] = clamp(u, left[0] + 0.002, right[0] - 0.002);
    keys[index][1] = clamp(Math.round(v * 20) / 20, 0.25, 3);
    scrub.value = keys[index][0] * 1000;
    update();
  }
  for (const [title, values] of Object.entries(speedPresets)) {
    const b = document.createElement("button");
    b.textContent = title;
    b.dataset.curve = JSON.stringify(
      values.map((v, i) => [i / (values.length - 1), v]),
    );
    b.onclick = () => {
      keys = JSON.parse(b.dataset.curve);
      index = Math.floor(keys.length / 2);
      scrub.value = 500;
      update();
    };
    $("#speedPresets").append(b);
  }
  rampDesigner(c, (next) => {
    keys = next;
    index = 10;
    scrub.value = keys[index][0] * 1000;
    update();
  });
  const coords = (e) => {
    const box = pad.getBoundingClientRect();
    return [
      (((e.clientX - box.left) * 800) / box.width - 64) / 712,
      (326 - ((e.clientY - box.top) * 356) / box.height) / 100,
    ];
  };
  pad.onpointerdown = (e) => {
    const [u, v] = coords(e);
    const distance = keys.map(([a, b]) =>
      Math.hypot((a - u) * 712, (b - v) * 100),
    );
    index = distance.indexOf(Math.min(...distance));
    pad.setPointerCapture(e.pointerId);
    scrub.value = keys[index][0] * 1000;
    update();
  };
  pad.onpointermove = (e) => {
    if (pad.hasPointerCapture(e.pointerId)) move(...coords(e));
  };
  position.oninput = () => move(+position.value / 1000, keys[index][1]);
  rate.oninput = () => move(keys[index][0], +rate.value);
  pick.onchange = () => {
    index = +pick.value;
    scrub.value = keys[index][0] * 1000;
    update();
  };
  $("#newRate").onclick = () => {
    const gaps = keys.slice(1).map(([u], i) => u - keys[i][0]);
    index = gaps.indexOf(Math.max(...gaps)) + 1;
    const u = (keys[index - 1][0] + keys[index][0]) / 2;
    keys.splice(index, 0, [u, timingAt(keys, u).speed]);
    scrub.value = u * 1000;
    update();
  };
  $("#dropRate").onclick = () => {
    keys.splice(index, 1);
    index--;
    update();
  };
  ripple.onclick = () =>
    ripple.setAttribute("aria-pressed", ripple.classList.toggle("active"));
  $("#curveMode").onclick = () => {
    freeze = false;
    update();
  };
  $("#holdMode").onclick = () => {
    freeze = true;
    scrub.value = initial * 1000;
    update();
  };
  function armReverse() {
    stopTrial();
    $("#speedNote").textContent =
      "Reverse creates a local copy of the applied trim with reversed audio and speed points. Unapplied changes are discarded.";
    $("#reverseRange").textContent = "Confirm reverse";
    $("#reverseRange").onclick = async () => {
      dialog.close();
      try {
        await processClip("reverse");
      } catch (err) {
        toast(err.message);
      }
    };
  }
  scrub.oninput = hold.oninput = preview;
  $("#cancelSpeed").onclick = () => dialog.close();
  apply.onclick = () => {
    const interpolate = !freeze && video && $("#slowEnabled").checked;
    const fps = +$("#slowFPS").value;
    if (interpolate && (c.privacy || c.superResolution))
      return toast("Remove privacy masks and super resolution first");
    if (interpolate && !(fps >= 1 && fps <= 240))
      return toast("Check source frame rate");
    if (!freeze && !(outputLength() > 0 && outputLength() < 86400))
      return toast("Choose a shorter clip");
    edit(() => {
      if (freeze)
        freezeAt(c, c.at + c.len * (+scrub.value / 1000), +hold.value);
      else {
        setCurve(c, keys, ripple.classList.contains("active"));
        if (interpolate) c.flowFPS = fps;
        else delete c.flowFPS;
        t = c.at + Math.min(c.len - 0.001, c.len * (+scrub.value / 1000));
      }
    });
    dialog.close();
  };
  mediaPreview.onloadeddata = preview;
  mediaPreview.src = asset.url;
  function dispose() {
    if (pad.isConnected && dialog.open) return;
    dialog.removeEventListener("close", dispose);
    stopTrial();
    mediaPreview.onloadeddata = null;
    mediaPreview.removeAttribute("src");
    mediaPreview.load();
  }
  dialog.addEventListener("close", dispose);
  update();
}
