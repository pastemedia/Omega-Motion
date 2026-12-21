// SPDX-License-Identifier: GPL-3.0-or-later
// Tangents are offsets in the layer's own coordinate system.
function maskControl(p, i) {
  return [p[0] + (p[i] || 0), p[1] + (p[i + 1] || 0)];
}
function traceMask(g, points, projectPoint) {
  g.beginPath();
  if (!points.length) return;
  g.moveTo(...projectPoint(points[0]));
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    if (a[4] || a[5] || b[2] || b[3])
      g.bezierCurveTo(
        ...projectPoint(maskControl(a, 4)),
        ...projectPoint(maskControl(b, 2)),
        ...projectPoint(b),
      );
    else g.lineTo(...projectPoint(b));
  }
  g.closePath();
}

function shortcutLabel(code) {
  return (bindings[code] || code).replace(/Key|Digit/, "").replace("+", " + ");
}
function studioShortcut(e, code) {
  const action = {
    "Shift+KeyM": markerList,
    "Shift+KeyT": frameTrim,
    "Shift+KeyA": crossfadeStudio,
    "Shift+KeyP": () => motionPacks(),
    "Shift+KeyE": exportMenu,
    "Shift+KeyB": () => maskEditor(),
  }[code];
  if (!action || e.metaKey || e.ctrlKey || e.altKey) return false;
  e.preventDefault();
  try {
    action();
  } catch (err) {
    toast(err.message);
  }
  return true;
}

const fadeShapes = ["Equal power", "Linear", "Smooth"];
function audioEnvelope(c, t) {
  const f = c.audioFade;
  if (!f) return 1;
  function edge(time, duration, shape) {
    if (!duration || time >= duration) return 1;
    const u = Math.max(0, time / duration);
    return shape === "Linear"
      ? u
      : shape === "Smooth"
        ? u * u * (3 - 2 * u)
        : Math.sin((u * Math.PI) / 2);
  }
  return edge(t, f.in, f.curveIn) * edge(c.len - t, f.out, f.curveOut);
}
function scheduleAudioFade(gain, c, volume) {
  // Sample only changing regions so long takes keep short fades precise.
  const times = new Set([0, c.len]);
  if (c.fade) {
    const d = Math.min(c.fade, c.len / 2);
    times.add(d);
    times.add(c.len - d);
  }
  for (const side of ["in", "out"]) {
    const d = Math.min(c.len, c.audioFade[side]);
    if (!d) continue;
    for (let i = 0; i <= 64; i++)
      times.add(side === "in" ? (d * i) / 64 : c.len - (d * i) / 64);
  }
  for (const time of [...times].sort((a, b) => a - b)) {
    const fade = c.fade
      ? Math.min(1, time / c.fade, (c.len - time) / c.fade)
      : 1;
    const value = volume * fade * audioEnvelope(c, time);
    if (!time) gain.setValueAtTime(value, c.at);
    else gain.linearRampToValueAtTime(value, c.at + time);
  }
}
function crossfadeStudio() {
  pause();
  const sources = project.clips
    .filter(
      (c) =>
        (c.sequence || null) === insideSequence &&
        ["audio", "video"].includes(c.kind) &&
        !c.freeze,
    )
    .sort((a, b) => a.at - b.at);
  if (!sources.length)
    return toast("Add audio or video to use audio transitions");
  modal(
    "Audio transitions",
    `<section id="audioDesk">
 <label>Source<select id="fadeSource"></select></label>
 <label>Transition<select id="fadeMode"><option>Crossfade</option><option>Fade in</option><option>Fade out</option></select></label>
 <label id="incomingRow">Incoming audio<select id="fadeNext"></select></label>
 <label>Shape<select id="fadeShape"></select></label>
 <label>Seconds<input id="fadeSeconds" type="number" min="0" step="0.01" value="0.5"></label>
 <canvas id="fadeGraph" width="720" height="164" aria-label="Audio level over the transition"></canvas>
 <p id="fadeNote" role="status"></p>
 <div class="row"><button id="clearAudio">Clear source fades</button><button id="applyAudio" class="primary grow">Apply</button></div></section>`,
  );
  const source = $("#fadeSource"),
    next = $("#fadeNext"),
    mode = $("#fadeMode"),
    shape = $("#fadeShape"),
    seconds = $("#fadeSeconds"),
    apply = $("#applyAudio");
  const option = (c) =>
    new Option(
      fmt(c.at) + " · " + project.tracks[c.track] + " · " + label(c),
      c.id,
    );
  for (const c of sources) source.add(option(c));
  if (sources.includes(current())) source.value = selected;
  for (const s of fadeShapes) shape.add(new Option(s, s));
  const clip = (el) => sources.find((c) => c.id === el.value);
  function update() {
    const a = clip(source),
      b = clip(next),
      pair = mode.value === "Crossfade",
      d = seconds.valueAsNumber;
    $("#incomingRow").hidden = !pair;
    const limit = Math.min(a.len, pair ? b?.len || 0 : Infinity);
    seconds.max = limit;
    apply.disabled = !(d > 0 && d <= limit);
    $("#fadeNote").textContent =
      pair && !b
        ? "Add a separate, unlinked audio clip to crossfade."
        : apply.disabled
          ? "Enter a duration up to " + limit.toFixed(3) + " seconds."
          : pair
            ? "Move incoming audio from " +
              fmt(b.at) +
              " to " +
              fmt(a.at + a.len - d) +
              ". Both clips play during the overlap."
            : "Only the selected source’s audio changes.";
    const g = $("#fadeGraph").getContext("2d");
    g.clearRect(0, 0, 720, 164);
    g.lineWidth = 5;
    for (const side of pair
      ? ["out", "in"]
      : [mode.value === "Fade in" ? "in" : "out"]) {
      g.strokeStyle = side === "in" ? "#52e4bc" : "#6fbaff";
      g.beginPath();
      const sample = {
        len: 1,
        audioFade: { [side]: 1, curveIn: shape.value, curveOut: shape.value },
      };
      for (let x = 0; x <= 700; x++)
        g.lineTo(x + 10, 154 - 144 * audioEnvelope(sample, x / 700));
      g.stroke();
    }
  }
  function populate() {
    const a = clip(source);
    next.replaceChildren();
    const parents = new Set(project.clips.map((c) => c.anchor?.id));
    const candidates = sources.filter(
      (b) =>
        b !== a &&
        b.kind === "audio" &&
        !b.anchor &&
        !b.group &&
        !parents.has(b.id) &&
        !(project.magnetic && !insideSequence && b.track === 0),
    );
    for (const b of candidates) next.add(option(b));
    const later = candidates.find((c) => c.at >= a.at);
    if (later) next.value = later.id;
    if (!next.length) mode.value = "Fade in";
    update();
  }
  source.onchange = populate;
  mode.onchange = next.onchange = shape.onchange = seconds.oninput = update;
  $("#clearAudio").onclick = () => {
    edit(() => delete clip(source).audioFade);
    $("#modal").close();
  };
  apply.onclick = () => {
    const a = clip(source),
      b = clip(next),
      d = seconds.valueAsNumber;
    function set(c, side) {
      c.audioFade ??= { in: 0, out: 0, curveIn: "Linear", curveOut: "Linear" };
      c.audioFade[side] = d;
      c.audioFade[side === "in" ? "curveIn" : "curveOut"] = shape.value;
    }
    edit(() => {
      set(a, mode.value === "Fade in" ? "in" : "out");
      if (mode.value === "Crossfade") {
        b.at = a.at + a.len - d;
        set(b, "in");
      }
    });
    $("#modal").close();
  };
  populate();
}

// Preserve the user's chosen detail relative to the detected subject centre.
async function subjectGuide(video, target, seed) {
  const person = target === "Person";
  if (person) await portraitModel();
  else await preparePrivacy({ faces: true });
  const pad = document.createElement("canvas"),
    aspect = video.videoWidth / video.videoHeight;
  pad.width = person ? 256 : Math.max(1, Math.round(480 * Math.min(1, aspect)));
  pad.height = person
    ? 256
    : Math.max(1, Math.round(480 * Math.min(1, 1 / aspect)));
  const ctx = pad.getContext("2d");
  function detect(last) {
    ctx.drawImage(video, 0, 0, pad.width, pad.height);
    return person ? findPerson(pad) : findFace(pad, last);
  }
  let last = detect(seed);
  if (!last) return null;
  const dx = seed.x - last.x,
    dy = seed.y - last.y;
  return (point) => {
    const centre = detect(last);
    if (!centre || Math.hypot(centre.x - last.x, centre.y - last.y) > 15)
      return point;
    last = centre;
    const x = clamp(centre.x + dx, 0, 100),
      y = clamp(centre.y + dy, 0, 100);
    const drift = Math.hypot(x - point.x, y - point.y);
    if (point.score < 40) return { ...point, x, y, guided: true };
    if (drift < 2 || drift > 15) return point;
    return {
      ...point,
      x: (point.x + x) / 2,
      y: (point.y + y) / 2,
      guided: true,
    };
  };
}
