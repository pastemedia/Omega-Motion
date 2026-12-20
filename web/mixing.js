// SPDX-License-Identifier: GPL-3.0-or-later
function trackGain(track) {
  const value = project.levels?.[track];
  return Number.isFinite(value) ? clamp(value, 0, 200) / 100 : 1;
}
function mixing() {
  modal(
    "Track mixer",
    '<p>Track levels apply to playback and both export modes. Save individual stereo WAV stems with the current mix processing.</p><div id="buses"></div>',
  );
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
    input.value = 100 * trackGain(i);
    const display = document.createElement("output");
    display.textContent = input.value + "%";
    input.oninput = () => (display.textContent = input.value + "%");
    input.onchange = () => {
      checkpoint();
      if (!Array.isArray(project.levels)) project.levels = [];
      project.levels[i] = +input.value;
      draw();
      save();
    };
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
  });
}
function numericKeys() {
  const c = current();
  if (!c?.keyframes.length)
    throw Error("Add a keyframe on the selected clip first");
  modal("Keyframe editor", '<div id="keyList"></div>');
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
function applyGrade(g, c, w, h) {
  g.save();
  g.globalAlpha = clamp(c.opacity / 100, 0, 1);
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
  g.drawImage(g.canvas, 0, 0);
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
