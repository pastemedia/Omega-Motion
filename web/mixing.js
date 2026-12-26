// SPDX-License-Identifier: GPL-3.0-or-later
function trackGain(track, stem = false) {
  if (
    !stem &&
    (project.audioMuted?.[track] ||
      (Array.isArray(project.audioSolo) &&
        project.audioSolo.some(Boolean) &&
        !project.audioSolo[track]))
  )
    return 0;
  const value = project.levels?.[track];
  return Number.isFinite(value) ? clamp(value, 0, 200) / 100 : 1;
}
function mixing() {
  modal(
    "Track mixer",
    '<p>Track levels apply to playback and both export modes. Save individual stereo WAV stems with the current mix processing.</p><button id="crossfade" class="wide">Audio transitions</button><div id="buses"></div>',
  );
  $("#crossfade").onclick = crossfadeStudio;
  mixerControls();
  mixScenes();
  project.tracks.forEach((name, i) => {
    const row = document.createElement("div");
    row.className = "row";
    const label = document.createElement("label");
    label.textContent = name;
    label.className = "grow";
    const input = document.createElement("input");
    input.type = "range";
    input.min = 0;
    input.max = 200;
    input.value = 100 * trackGain(i, true);
    const display = document.createElement("output");
    display.textContent = input.value + "%";
    input.oninput = () => (display.textContent = input.value + "%");
    input.onchange = () =>
      setMix(() => {
        if (!Array.isArray(project.levels)) project.levels = [];
        project.levels[i] = +input.value;
      });
    const button = document.createElement("button");
    button.textContent = "WAV";
    button.onclick = async () => {
      button.disabled = true;
      try {
        const bytes = await offlineSound(end(), i);
        const header = new DataView(new ArrayBuffer(44));
        for (const [at, word] of [
          [0, "RIFF"],
          [8, "WAVEfmt "],
          [36, "data"],
        ])
          for (let j = 0; j < word.length; j++)
            header.setUint8(at + j, word.charCodeAt(j));
        for (const [at, n] of [
          [4, 36 + bytes.length],
          [16, 16],
          [24, 48000],
          [28, 192000],
          [40, bytes.length],
        ])
          header.setUint32(at, n, true);
        for (const [at, n] of [
          [20, 1],
          [22, 2],
          [32, 4],
          [34, 16],
        ])
          header.setUint16(at, n, true);
        download(
          new Blob([header, bytes], { type: "audio/wav" }),
          name + ".wav",
        );
      } catch (e) {
        toast(e.message);
      } finally {
        button.disabled = false;
      }
    };
    label.append(input);
    row.append(label, display, button);
    $("#buses").append(row);
    trackStrip(row, i);
    gainField(row, i, input);
  });
}
function numericKeys() {
  const c = current();
  if (!c?.keyframes.length)
    throw Error("Add a keyframe on the selected clip first");
  modal("Keyframe editor", '<div id="keyList"></div>');
  $("#keyList").before(
    Object.assign(document.createElement("button"), {
      className: "wide",
      id: "openGraph",
      textContent: "Motion graph",
      onclick: () => motionGraph(c),
    }),
  );
  curvePanel(c);
  for (const key of c.keyframes) {
    const group = document.createElement("details"),
      summary = document.createElement("summary");
    summary.textContent = fmt(key.time);
    group.append(summary);
    $("#keyList").append(group);
    for (const [name, min, max] of [
      ["time", 0, c.len],
      ["x", -200, 200],
      ["y", -200, 200],
      ["angle", -360, 360],
      ["scale", 1, 500],
      ["opacity", 0, 100],
    ]) {
      const label = document.createElement("label");
      label.textContent = name;
      const field = document.createElement("input");
      field.type = "number";
      field.step = ".01";
      field.value = key[name];
      field.min = min;
      field.max = max;
      field.onchange = () => {
        if (!Number.isFinite(field.valueAsNumber)) {
          field.value = key[name];
          return;
        }
        checkpoint();
        key[name] = clamp(+field.value, min, max);
        field.value = key[name];
        c.keyframes.sort((a, b) => a.time - b.time);
        summary.textContent = fmt(key.time);
        if (name === "time") {
          $("#motionCurve").remove();
          curvePanel(c);
        }
        t = c.at + key.time;
        refresh();
      };
      label.append(field);
      group.append(label);
    }
    const button = document.createElement("button");
    button.textContent = "Remove key";
    button.onclick = () => {
      checkpoint();
      c.keyframes = c.keyframes.filter((k) => k !== key);
      group.remove();
      refresh();
      if (!c.keyframes.length) $("#modal").close();
      else {
        $("#motionCurve").remove();
        curvePanel(c);
      }
    };
    group.append(button);
  }
  $("#keyList details").open = true;
}
function adjustment() {
  if (project.graph?.length)
    throw Error("Disable layer graph before adding an adjustment");
  const c = {
    ...baseClip("text", t, project.tracks.length, Math.max(1, end() - t)),
    ...(insideSequence
      ? { sequence: insideSequence, sequenceName: seqName(insideSequence) }
      : {}),
    adjustment: true,
    text: "Adjustment",
    contrast: 112,
  };
  checkpoint();
  project.tracks.push("Grade");
  project.clips.push(c);
  selected = c.id;
  refresh();
}
function applyGrade(g, c, w, h, source) {
  g.save();
  g.globalAlpha = source ? 1 : clamp(c.opacity / 100, 0, 1);
  g.filter =
    "brightness(" +
    c.brightness +
    "%) contrast(" +
    c.contrast +
    "%) saturate(" +
    c.saturation +
    "%) hue-rotate(" +
    c.hue +
    "deg) blur(" +
    (c.blur * h) / 540 +
    "px) " +
    nodeFilter(c, h);
  g.drawImage(colourPass(source || g.canvas, c, w, h), 0, 0);
  g.restore();
}
async function insertRender(job) {
  const file = new File([job.output], job.snapshot.name + ".mp4", {
    type: "video/mp4",
  });
  const id = uid();
  await loadAsset(file, id);
  await request(store("media", true).put(file, id));
  project.assets.push(id);
  appendAsset(id);
  current().sourceEdit = job.snapshot.id;
  save();
  $("#modal").close();
}
function groupAtHead() {
  const c = current();
  if (c?.group) {
    const linkedId = c.group;
    checkpoint();
    for (const x of project.clips) if (x.group === linkedId) delete x.group;
    refresh();
    toast("Clips unlinked");
    return;
  }
  const cross = project.clips.filter((x) => x.at <= t && t < x.at + x.len);
  if (cross.length < 2) throw Error("Move the playhead over two or more clips");
  if (cross.some((x) => x.group))
    throw Error("Unlink the existing group first");
  checkpoint();
  const id = uid();
  for (const x of cross) x.group = id;
  project.magnetic = false;
  selected = cross[0].id;
  refresh();
  toast("Linked " + cross.length + " clips · magnetic mode off");
}
async function podcastMix() {
  const c = current(),
    pcm = await decoded(c);
  if (c !== current()) throw Error("Selection changed");
  let peak = 0,
    sum = 0;
  for (const value of pcm) {
    peak = Math.max(peak, Math.abs(value));
    sum += value * value;
  }
  if (peak < 0.001) throw Error("No audible speech");
  checkpoint();
  c.volume = Math.round(
    Math.min(2, 0.94 / peak, 0.13 / Math.sqrt(sum / pcm.length)) * 100,
  );
  c.bass = -3;
  c.treble = 2;
  project.mastering = "Dialogue";
  refresh();
  toast("Dialogue compression and voice levels applied");
}
