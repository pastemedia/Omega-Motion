// SPDX-License-Identifier: GPL-3.0-or-later
// Source-space points keep colour windows aligned through trims and retiming.
function validSubject(s) {
  return (
    s &&
    typeof s.follow === "boolean" &&
    Array.isArray(s.points) &&
    s.points.length > 0 &&
    s.points.length <= 20000 &&
    s.points.every(
      (p, i) =>
        p &&
        Number.isFinite(p.time) &&
        p.time >= 0 &&
        (!i || p.time > s.points[i - 1].time) &&
        [p.x, p.y, p.score].every(
          (v) => Number.isFinite(v) && v >= 0 && v <= 100,
        ) &&
        typeof p.manual === "boolean",
    )
  );
}
function subjectPoint(points, time) {
  let lo = 0,
    hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].time < time) lo = mid + 1;
    else hi = mid;
  }
  const a = points[Math.max(0, lo - 1)],
    b = points[lo];
  const f = a === b ? 0 : clamp((time - a.time) / (b.time - a.time), 0, 1);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}
function followMask(c, local) {
  const p = subjectPoint(c.subject.points, sourceTime(c, local)),
    m = c.colour.mask;
  return { ...c.colour, mask: { ...m, x: m.x + p.x - 50, y: m.y + p.y - 50 } };
}
// Compare a textured RGB patch to a local search region. Penalize nearly
// identical alternatives outside the winning neighbourhood.
function patchMatch(a, b, w, h, p, radius = 16) {
  const x = clamp(Math.round((p.x * w) / 100), 8, w - 9),
    y = clamp(Math.round((p.y * h) / 100), 8, h - 9);
  const offsets = [];
  let texture = 0;
  for (let j = -8; j <= 8; j += 2)
    for (let i = -8; i <= 8; i += 2) {
      const k = 4 * ((y + j) * w + x + i);
      for (let c = 0; c < 3; c++) {
        offsets.push(k + c);
        texture += Math.abs(a[k + c] - a[4 * (y * w + x) + c]);
      }
    }
  const candidates = [];
  for (
    let dy = Math.max(-radius, 8 - y);
    dy <= Math.min(radius, h - 9 - y);
    dy++
  )
    for (
      let dx = Math.max(-radius, 8 - x);
      dx <= Math.min(radius, w - 9 - x);
      dx++
    ) {
      let error = 0;
      const d = 4 * (dy * w + dx);
      for (const k of offsets) error += Math.abs(a[k] - b[k + d]);
      candidates.push({
        dx,
        dy,
        error: error / offsets.length + 0.035 * (Math.abs(dx) + Math.abs(dy)),
      });
    }
  candidates.sort((l, r) => l.error - r.error);
  const best = candidates[0],
    other = candidates.find(
      (q) => Math.hypot(q.dx - best.dx, q.dy - best.dy) > 4,
    );
  const score = Math.round(
    100 *
      clamp(1 - best.error / 60, 0, 1) *
      clamp(texture / offsets.length / 12, 0, 1) *
      clamp(((other?.error ?? 60) - best.error) / 9, 0, 1),
  );
  return {
    x: clamp(p.x + (100 * best.dx) / w, 0, 100),
    y: clamp(p.y + (100 * best.dy) / h, 0, 100),
    score,
    manual: false,
  };
}
function titlePoint(c, at, p, v) {
  const m = motion(c, at),
    w = canvas.width,
    h = canvas.height;
  const ease = (1 - clamp(at / (c.intro || 0.55), 0, 1)) ** 3;
  const scale =
    (((c.fit === "Fit" ? Math.min : Math.max)(
      w / v.videoWidth,
      h / v.videoHeight,
    ) *
      m.scale) /
      100) *
    (c.transition === "Zoom" ? 1 + 0.45 * ease : 1);
  const a =
    (m.angle * Math.PI) / 180 +
    (c.transition === "Spin" ? ease * 2 * Math.PI : 0);
  const x = (p.x - 50) * v.videoWidth * scale,
    y = (p.y - 50) * v.videoHeight * scale;
  return {
    time: at,
    x:
      m.x +
      (x * Math.cos(a) - y * Math.sin(a)) / w -
      (c.transition === "Slide" ? 100 * ease : 0),
    y: m.y + (x * Math.sin(a) + y * Math.cos(a)) / h,
    angle: 0,
    scale: 100,
    opacity: 100,
  };
}
function trackSubject(mode = "Title") {
  const c = current();
  if (c?.kind !== "video" || c.freeze)
    throw Error("Select a video clip to track");
  pause();
  modal(
    "Motion tracker",
    `<div id="tracker">
    <div><canvas id="trackPad" aria-label="Select a feature on the video"></canvas>
    <canvas id="confidenceStrip" width="720" height="24" aria-label="Confidence by sample. Blue manual, green strong, amber weak. Tap to review."></canvas>
    <div class="row"><button id="trackPrev" aria-label="Previous sample">‹</button><input type="range" class="grow" min="0" max="0" value="0" id="trackTime" aria-label="Tracking sample"><button id="trackNext" aria-label="Next sample">›</button></div>
    <div class="row"><output id="trackClock"></output><strong id="trackQuality"></strong></div></div>
    <div><p id="trackTip" aria-live="polite">Loading video…</p>
    <div class="row"><button id="reverseTrack">Track back</button><button id="runTrack" class="primary grow">Track forward</button><button id="resetTrack">Reset</button></div>
    <label>Guidance<select id="trackGuide"><option>Feature only</option><option>Face</option><option>Person</option></select></label><label>Search range<select id="searchRange"><option value="16">Standard</option><option value="32">Fast motion</option><option value="8">Fine detail</option></select></label>
    <label>Match check<select id="matchCheck"><option>Standard</option><option>Forward and back</option></select></label>
 <label>Path smoothing<select id="trackSmooth"><option value="0">Off</option><option value="50">Gentle</option><option value="100">Strong</option></select></label>
 <label>Follow with<select id="trackMode"><option>Title</option><option>Spotlight</option><option>Colour mask</option><option>Stabilize</option><option>Path only</option></select></label>
    <input id="trackText" aria-label="Tracked title" value="Tracked title" maxlength="200">
    <div id="stabilizer"><label>Method<select id="steadyMode"><option>Smooth motion</option><option>Lock point</option></select></label></div><p id="trackInfo"></p>
    <div class="row"><button id="cancelTrack">Cancel</button><button id="applyTrack" class="primary grow">Apply</button></div></div></div>`,
  );
  const dialog = $("#modal"),
    pad = $("#trackPad"),
    g = pad.getContext("2d", { willReadFrequently: true }),
    v = document.createElement("video"),
    range = $("#trackTime"),
    run = $("#runTrack"),
    apply = $("#applyTrack"),
    tip = $("#trackTip"),
    kind = $("#trackMode"),
    quality = $("#trackQuality");
  const steps = Math.min(19999, Math.max(1, Math.ceil(c.len * 10))),
    last = Math.max(0, c.len - Math.min(0.01, c.len / 2));
  const local = (i) => (last * i) / steps,
    stamp = (i) => sourceTime(c, local(i));
  let points = [],
    index = 0,
    busy = false,
    running = false,
    pixels,
    w,
    h;
  const active = () => pad.isConnected && dialog.open;
  stabilizerUI();
  kind.value = mode;
  kind.onchange = () => {
    if (pixels) paint();
    $("#stabilizer").hidden = kind.value !== "Stabilize";
    $("#trackText").hidden = kind.value !== "Title";
    $("#trackInfo").textContent = {
      Title: "Adds a title at the subject with editable position keys.",
      Spotlight:
        "Replaces the grade with a soft, bright ellipse. Refine it in Colour studio.",
      "Colour mask":
        "Moves the current grade with the subject. An unmasked clip gets a soft ellipse. Adjust the grade in Colour studio.",
      Stabilize:
        "Track a fixed background detail. Smooth motion keeps pans. Lock point holds it still. This replaces transform keys. Increase crop if edges show.",
      "Path only": "Saves the points for reuse and turns off mask following.",
    }[kind.value];
  };
  kind.onchange();
  function controls() {
    range.max = Math.max(0, points.length - 1);
    range.value = index;
    range.disabled = busy || !points.length;
    $("#trackPrev").disabled = busy || !index;
    $("#trackNext").disabled = busy || index >= points.length - 1;
    $("#matchCheck").disabled = $("#trackGuide").disabled = busy;
    $("#resetTrack").disabled = busy;
    $("#reverseTrack").disabled = busy || !index || !points[index];
    run.disabled = !running && (busy || !points.length || index === steps);
    run.textContent = running ? "Stop" : "Track forward";
    apply.disabled = busy || points.length !== steps + 1;
    $("#trackClock").textContent =
      fmt(local(index)) + " · " + points.length + " / " + (steps + 1);
  }
  const strip = $("#confidenceStrip"),
    bars = strip.getContext("2d");
  strip.onclick = (e) => {
    if (!busy && points.length)
      review(
        clamp(
          Math.floor(
            ((e.clientX - strip.getBoundingClientRect().left) /
              strip.clientWidth) *
              points.length,
          ),
          0,
          points.length - 1,
        ),
      );
  };
  function paint() {
    bars.clearRect(0, 0, strip.width, strip.height);
    const slot = strip.width / points.length;
    points.forEach((p, i) => {
      bars.fillStyle = p.manual
        ? "#77afff"
        : p.score < 40
          ? "#ffae32"
          : "#62d9b0";
      const height = 4 + p.score * 0.2;
      bars.fillRect(slot * i, 24 - height, Math.max(1, slot - 2), height);
    });
    if (points.length) {
      bars.fillStyle = "#fff";
      bars.fillRect(slot * (index + 0.5) - 2, 0, 4, 24);
    }
    g.putImageData(pixels, 0, 0);
    g.lineWidth = 1.5;
    g.strokeStyle = "#7bdbff";
    g.beginPath();
    for (const p of points) g.lineTo((p.x * w) / 100, (p.y * h) / 100);
    g.stroke();
    const p = points[index];
    quality.textContent = p
      ? p.manual
        ? "Manual key"
        : (p.guided ? "Guided · " : "") + p.score + "% confidence"
      : "";
    quality.classList.toggle("warnText", Boolean(p && !p.manual && p.score < 40));
    if (p) {
      const x = (p.x * w) / 100,
        y = (p.y * h) / 100;
      if (kind.value === "Spotlight") {
        g.beginPath();
        g.ellipse(x, y, w * 0.125, h * 0.19, 0, 0, Math.PI * 2);
        g.fillStyle = "rgba(255,243,190,.18)";
        g.fill();
        g.strokeStyle = "#ffeabb";
        g.lineWidth = 1;
        g.stroke();
      }
      g.strokeStyle = "#000";
      g.lineWidth = 3;
      g.strokeRect(x - 9, y - 9, 18, 18);
      g.strokeStyle = p.score < 40 ? "#ffae32" : "#62f5ca";
      g.lineWidth = 1.5;
      g.strokeRect(x - 9, y - 9, 18, 18);
    }
    controls();
  }
  async function frame(i) {
    const target = clamp(stamp(i), 0, Math.max(0, v.duration - 0.001));
    if (Math.abs(target - v.currentTime) > 0.0001)
      await new Promise((ok, no) => {
        v.onseeked = ok;
        v.onerror = v.onemptied = no;
        v.currentTime = target;
      });
    if (!active()) throw Error();
    g.drawImage(v, 0, 0, w, h);
    return g.getImageData(0, 0, w, h);
  }
  async function work(fn) {
    busy = true;
    controls();
    try {
      await fn();
    } catch {
      if (active())
        tip.textContent =
          "Could not decode the video. Close and try a shorter clip.";
    } finally {
      busy = running = false;
      if (active()) controls();
    }
  }
  pad.onclick = (e) => {
    if (busy || !pixels) return;
    const r = pad.getBoundingClientRect();
    points[index] = {
      time: stamp(index),
      x: clamp((100 * (e.clientX - r.left)) / r.width, 0, 100),
      y: clamp((100 * (e.clientY - r.top)) / r.height, 0, 100),
      manual: true,
      score: 100,
    };
    tip.textContent =
      "Key set. Tracking replaces keys in the chosen direction. Apply once the entire path is ready.";
    paint();
  };
  function review(i) {
    if (busy) return;
    work(async () => {
      pixels = await frame(i);
      index = i;
      paint();
      tip.textContent =
        "Tap the subject to correct this key or track forward again.";
    });
  }
  range.oninput = () => review(+range.value);
  $("#trackPrev").onclick = () => review(index - 1);
  $("#trackNext").onclick = () => review(index + 1);
  $("#resetTrack").onclick = () =>
    work(async () => {
      pixels = await frame(0);
      points = [];
      index = 0;
      paint();
      tip.textContent = "Tap a distinct edge or detail on the subject.";
    });
  $("#reverseTrack").onclick = () => track(-1);
  run.onclick = () => track(1);
  function track(direction) {
    if (running) {
      running = false;
      $("#reverseTrack").disabled = busy || !index || !points[index];
      run.disabled = true;
      return;
    }
    running = true;
    work(async () => {
      tip.textContent = "Tracking motion…";
      let guide,
        corrections = 0;
      const target = $("#trackGuide").value;
      if (target !== "Feature only") {
        tip.textContent =
          "Looking for the " + target.toLowerCase() + " on this device…";
        try {
          guide = await subjectGuide(v, target, points[index]);
        } catch {
          guide = null;
        }
        if (!active() || !running) return;
        if (!guide) {
          tip.textContent =
            "Guidance unavailable at this key. Try another frame or use Feature only.";
          return;
        }
        tip.textContent = target + " guidance active";
      }
      if (direction === 1) points.length = index + 1;
      while ((direction === 1 ? index < steps : index > 0) && running) {
        const next = await frame(index + direction);
        if (!running) break;
        let point = patchMatch(
          pixels.data,
          next.data,
          w,
          h,
          points[index],
          +$("#searchRange").value,
        );
        if (point.score < 40 && +$("#searchRange").value === 16) {
          const wide = patchMatch(
            pixels.data,
            next.data,
            w,
            h,
            points[index],
            32,
          );
          if (wide.score > point.score) point = wide;
        }
        if ($("#matchCheck").selectedIndex === 1)
          point = verifyMatch(
            pixels.data,
            next.data,
            w,
            h,
            points[index],
            point,
            +$("#searchRange").value === 8 ? 8 : 32,
          );
        if (guide) {
          const revised = guide(point);
          if (revised !== point) corrections++;
          point = revised;
        }
        pixels = next;
        index += direction;
        points[index] = { ...point, time: stamp(index) };
        paint();
        if (point.score < 40 && !point.guided) {
          tip.textContent =
            "Low confidence. Tap the correct feature here, then continue.";
          return;
        }
      }
      tip.textContent =
        index === (direction === 1 ? steps : 0)
          ? "Path ready. Review the keys or apply the result." +
            (guide ? " Guided corrections · " + corrections : "")
          : "Paused. Adjust the feature or continue.";
    });
  }
  apply.onclick = () => {
    if (busy || points.length !== steps + 1) return;
    const choice = kind.value;
    points = smoothTrack(points, +$("#trackSmooth").value);
    const keys = points.map((p, i) => titlePoint(c, local(i), p, v));
    const text = $("#trackText").value.trim() || "Tracked title";
    edit(() => {
      const follow = choice === "Colour mask" || choice === "Spotlight";
      c.subject = {
        points,
        follow: follow || (choice !== "Path only" && !!c.subject?.follow),
      };
      if (follow) {
        const light = choice === "Spotlight";
        if (light || !c.colour) c.colour = neutralColour();
        if (light) c.colour.exposure = 1;
        const mask = c.colour.mask;
        if (mask.shape === "Off")
          Object.assign(mask, {
            shape: "Ellipse",
            width: 25,
            height: 38,
            soft: 45,
          });
        mask.x = mask.y = 50;
      } else if (choice === "Title") {
        const title = {
          ...baseClip("text", c.at, Math.max(2, c.track), c.len),
          font: 5,
          text,
          keyframes: keys,
        };
        project.clips.push(title);
        selected = title.id;
      } else if (choice === "Stabilize") stabilize(c, keys);
    });
    dialog.close();
  };
  $("#cancelTrack").onclick = () => dialog.close();
  function dispose() {
    if (active()) return;
    dialog.removeEventListener("close", dispose);
    running = false;
    v.removeAttribute("src");
    v.load();
  }
  dialog.addEventListener("close", dispose);
  work(async () => {
    v.preload = "auto";
    v.playsInline = true;
    v.muted = true;
    await new Promise((ok, no) => {
      v.onloadeddata = ok;
      v.onerror = no;
      v.src = assets.get(c.asset).url;
    });
    const k = 360 / Math.max(v.videoWidth, v.videoHeight);
    if (!active()) return;
    w = pad.width = Math.max(20, Math.round(k * v.videoWidth));
    h = pad.height = Math.max(20, Math.round(k * v.videoHeight));
    pad.style.width = Math.min(600, (w / h) * window.innerHeight * 0.45) + "px";
    pixels = await frame(0);
    if (c.subject)
      points = Array.from({ length: steps + 1 }, (_, i) => {
        const time = stamp(i),
          saved = c.subject.points;
        const exact = saved[i];
        return exact?.time === time
          ? { ...exact }
          : { ...subjectPoint(saved, time), time, manual: true, score: 100 };
      });
    paint();
    tip.textContent = points.length
      ? "Review the saved path. Tap to correct a key."
      : "Tap a distinct detail on the subject, then track forward.";
  });
}
