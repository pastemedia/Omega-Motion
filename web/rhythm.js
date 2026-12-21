// SPDX-License-Identifier: GPL-3.0-or-later
function rhythmSlider(parent, id, label, min, max, step, value, update) {
  const row = document.createElement("label");
  row.innerHTML = label + '<input type="range"><output></output>';
  const input = row.querySelector("input");
  Object.assign(input, { id, min, max, step, value });
  input.oninput = () => {
    input.nextElementSibling.textContent = input.value;
    update();
  };
  input.nextElementSibling.textContent = input.value;
  parent.append(row);
  return input;
}
function quietGaps(pcm, words, db, minimum, pad) {
  const result = [],
    threshold = 10 ** (db / 10);
  let start = null,
    word = 0;
  for (let i = 0; i <= pcm.length; i += 320) {
    const stop = Math.min(i + 320, pcm.length),
      time = i / 16000;
    let power = 0;
    for (let j = i; j < stop; j++) power += pcm[j] * pcm[j];
    while (word < words.length && words[word].end <= time) word++;
    const protectedWord =
      word < words.length && words[word].start < stop / 16000;
    const quiet = !protectedWord && power < (stop - i) * threshold;
    if (quiet && start === null) start = time;
    if (start !== null && (!quiet || stop === pcm.length)) {
      const finish = quiet ? stop / 16000 : time;
      const a = start === 0 ? 0 : start + pad,
        b = finish === pcm.length / 16000 ? finish : finish - pad;
      if (finish - start >= minimum && b - a >= 0.04) result.push([a, b]);
      start = null;
    }
  }
  return result;
}
function trimPauses(c, gaps) {
  const spans = [];
  let cursor = 0;
  for (const [a, b] of gaps) {
    if (a - cursor > 0.001) spans.push([cursor, a]);
    cursor = b;
  }
  if (c.len - cursor > 0.001) spans.push([cursor, c.len]);
  if (!spans.length || !gaps.length) return false;
  let at = c.at;
  const parts = spans.map(([a, b], i) => {
    const part = {
      ...structuredClone(c),
      at,
      id: uid(),
      len: b - a,
      offset: sourceTime(c, a),
      speed: clipRate(c, a),
      ...rateSlice(c, a, b),
    };
    if (i) delete part.join;
    if (c.beats)
      part.beats = c.beats.filter((x) => x >= a && x < b).map((x) => x - a);
    for (const key of part.keyframes) key.time -= a;
    at += part.len;
    return part;
  });
  edit(() => {
    shiftFollowing(c, at - c.at - c.len);
    project.clips.splice(project.clips.indexOf(c), 1, ...parts);
    selected = parts[0].id;
    t = c.at;
  });
  return true;
}
async function silence() {
  const c = current();
  if (!c || c.freeze || !["audio", "video"].includes(c.kind))
    throw Error("Select a video or audio clip");
  modal(
    "Remove pauses",
    '<p id="voiceStatus">Reading audio…</p><button id="calibrate" class="wide" disabled>Auto threshold</button><div id="gapControls"></div><button id="protectWords" class="wide">Protect spoken words · Offline AI</button><p id="gapTotal"></p><div id="gapList"></div><p>Checked ranges will be removed. Later clips on this track move earlier. Review captions and other tracks separately.</p><button id="removeGaps" class="primary wide" disabled>Apply cuts</button>',
  );
  const panel = $("#gapControls"),
    info = $("#voiceStatus"),
    detect = $("#protectWords"),
    apply = $("#removeGaps");
  const open = () => panel.isConnected && $("#modal").open && current() === c;
  let words = [],
    selectedGaps = [];
  detect.disabled = true;
  let pcm;
  try {
    pcm = await decoded(c);
  } catch (e) {
    info.textContent = e.message;
    return;
  }
  if (!open()) return;
  info.textContent =
    "Audio level detection · choose AI to protect recognised speech";
  detect.disabled = false;
  const threshold = rhythmSlider(
    panel,
    "quietDb",
    "Threshold (dB)",
    -60,
    -16,
    1,
    -40,
    render,
  );
  const minimum = rhythmSlider(
    panel,
    "quietMin",
    "Minimum gap (s)",
    0.2,
    3,
    0.05,
    0.5,
    render,
  );
  const padding = rhythmSlider(
    panel,
    "quietPad",
    "Keep at edges (s)",
    0,
    0.4,
    0.01,
    0.1,
    render,
  );
  const auto = $("#calibrate");
  auto.disabled = false;
  auto.onclick = () => {
    const db = suggestThreshold(pcm);
    if (db === null) {
      info.textContent =
        "No clear separation between quiet and loud passages. Adjust manually.";
      return;
    }
    threshold.value = db;
    threshold.oninput();
    info.textContent = "Suggested " + db + " dB · Review the checked ranges";
  };
  function render() {
    const gaps = quietGaps(
      pcm,
      words,
      +threshold.value,
      +minimum.value,
      +padding.value,
    );
    const list = $("#gapList");
    list.replaceChildren();
    const choices = gaps.map(([a, b]) => {
      const label = document.createElement("label"),
        check = document.createElement("input");
      check.type = "checkbox";
      check.checked = true;
      check.onchange = update;
      label.append(
        check,
        document.createTextNode(fmt(c.at + a) + " – " + fmt(c.at + b)),
      );
      list.append(label);
      return check;
    });
    function update() {
      selectedGaps = gaps.filter((_, i) => choices[i].checked);
      const seconds = selectedGaps.reduce((n, [a, b]) => n + b - a, 0);
      $("#gapTotal").textContent =
        selectedGaps.length + " pauses · " + seconds.toFixed(2) + " s removed";
      apply.disabled =
        detect.disabled || !selectedGaps.length || seconds >= c.len - 0.01;
    }
    update();
  }
  detect.onclick = async () => {
    detect.disabled = apply.disabled = true;
    info.textContent = "Recognising speech on this device…";
    try {
      words = await recogniseClip(pcm, c.len);
      info.textContent =
        words.length + " words protected · Review the updated cuts";
    } catch (e) {
      info.textContent = "Speech model unavailable. Using audio levels.";
    } finally {
      detect.disabled = false;
      if (open()) render();
    }
  };
  apply.onclick = () => {
    if (open() && trimPauses(c, selectedGaps)) $("#modal").close();
  };
  render();
}
function beatPlan(seq, times, step, offset) {
  const beats = times.filter((_, i) => i % step === 0).map((x) => x + offset);
  let at = seq[0].at;
  return seq.map((c, i) => {
    const before = at;
    const next = beats.find((x) => x >= before + 0.15 && x <= before + c.len);
    const hit = next !== undefined && i < seq.length - 1;
    at = hit ? next : before + c.len;
    return { c, at: before, len: Math.min(c.len, at - before), hit };
  });
}
async function beatCut() {
  const sound = current();
  if (sound?.kind !== "audio") throw Error("Select a soundtrack");
  const seq = project.clips
    .filter((c) => !c.track && !c.sequence)
    .sort((a, b) => a.at - b.at);
  if (seq.length < 2) throw Error("Add two or more footage clips");
  modal(
    "Sync to beats",
    '<p id="beatInfo">Listening for rhythmic attacks…</p><label>Spacing<select id="beatStep"><option value="1">Every beat</option><option value="2">Every 2 beats</option><option value="4">Every 4 beats</option></select></label><div id="beatControls"></div><div id="beatPlan"></div><p>Footage is packed from the first clip. Clips are shortened to the next beat when possible. The soundtrack stays in place.</p><button id="applyBeats" class="primary wide" disabled>Sync footage</button>',
  );
  const info = $("#beatInfo"),
    step = $("#beatStep");
  let marks = sound.beats;
  if (!marks?.length) {
    try {
      marks = detectBeats(await decoded(sound));
    } catch (e) {
      info.textContent = e.message;
      return;
    }
  }
  if (!info.isConnected || !$("#modal").open) return;
  const offset = rhythmSlider(
    $("#beatControls"),
    "beatOffset",
    "Offset (ms)",
    -250,
    250,
    5,
    0,
    render,
  );
  let plan;
  function render() {
    plan = beatPlan(
      seq,
      marks.map((x) => x + sound.at),
      +step.value,
      +offset.value / 1000,
    );
    const count = plan.filter((x) => x.hit).length;
    info.textContent = marks.length + " beats · " + count + " aligned cuts";
    $("#beatPlan").replaceChildren();
    for (const row of plan) {
      const item = document.createElement("p");
      item.textContent =
        (row.hit ? "◆ " : "· ") +
        fmt(row.at) +
        " · " +
        label(row.c) +
        " · " +
        row.len.toFixed(2) +
        " s";
      $("#beatPlan").append(item);
    }
    $("#applyBeats").disabled = !count;
  }
  step.onchange = render;
  $("#applyBeats").onclick = () => {
    edit(() => {
      sound.beats = marks;
      for (const { c, at, len } of plan) {
        c.at = at;
        if (len < c.len) shorten(c, len);
      }
    });
    $("#modal").close();
  };
  render();
}
function detectBeats(arr) {
  const marks = [];
  let average = 0,
    last = -4000;
  for (let i = 0; i < arr.length; i += 320) {
    let energy = 0;
    for (let j = i; j < Math.min(arr.length, i + 320); j++)
      energy += arr[j] * arr[j];
    if (i - last >= 3520 && energy > Math.max(0.35, average * 2.4)) {
      last = i;
      marks.push(i / 16000);
    }
    average = average * 0.9 + energy * 0.1;
  }
  return marks;
}
