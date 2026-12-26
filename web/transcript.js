// SPDX-License-Identifier: GPL-3.0-or-later
function rippleSegment(start, stop) {
  const clips = [];
  for (const c of project.clips) {
    if ((c.sequence || null) !== (insideSequence || null)) {
      clips.push(c);
      continue;
    }
    const last = c.at + c.len;
    if (last <= start) {
      clips.push(c);
      continue;
    }
    if (c.at >= stop) {
      clips.push({ ...c, at: c.at - (stop - start) });
      continue;
    }
    if (c.at < start) {
      const leftLen = start - c.at;
      clips.push({
        ...c,
        len: leftLen,
        ...rateSlice(c, 0, leftLen),
        keyframes: c.keyframes.filter((k) => k.time >= 0 && k.time <= leftLen),
      });
    }
    if (last > stop) {
      const d = stop - c.at,
        rightLen = last - stop;
      const right = {
        ...structuredClone(c),
        id: uid(),
        at: start,
        len: rightLen,
        offset: sourceTime(c, d),
        speed: clipRate(c, d),
        ...rateSlice(c, d, c.len),
        keyframes: c.keyframes
          .map((k) => ({ ...k, time: k.time - d }))
          .filter((k) => k.time >= 0 && k.time <= rightLen),
      };
      delete right.join;
      clips.push(right);
    }
  }
  checkpoint();
  if (project.markers)
    project.markers = project.markers
      .filter((m) => m.time < start || m.time >= stop)
      .map((m) =>
        m.time >= stop ? { ...m, time: m.time - (stop - start) } : m,
      );
  project.clips = clips;
  selected = null;
  t = start;
  refresh();
}
function suggestFootage(text) {
  const words = new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((s) => s.length > 2),
  );
  const score = (a) =>
    a.file.name
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((s) => words.has(s)).length;
  return [...assets.values()]
    .filter((a) => a.kind !== "audio" && score(a))
    .sort((a, b) => score(b) - score(a))[0];
}
function transcript() {
  const lines = project.clips.filter(isCaption).sort((a, b) => a.at - b.at);
  modal(
    "Transcript",
    '<p>Use Auto captions or import SRT first. Cut removes the caption interval across all tracks. Undo restores it. Suggestions match words in local media filenames.</p><div id="lines"></div>',
  );
  for (const line of lines) {
    const row = document.createElement("div"),
      field = document.createElement("input");
    field.value = line.text;
    field.className = "wide";
    field.setAttribute("aria-label", "Caption at " + fmt(line.at));
    row.append(field);
    function action(title, fn) {
      const b = document.createElement("button");
      b.textContent = title;
      b.onclick = fn;
      row.append(b);
    }
    action(fmt(line.at), () => {
      $("#modal").close();
      selected = line.id;
      seek(line.at);
      inspector();
    });
    action("Save text", () => {
      checkpoint();
      line.text = field.value;
      refresh();
      transcript();
    });
    const a = suggestFootage(line.text);
    if (a)
      action("Overlay " + a.file.name, () => {
        const c = {
          ...baseClip(a.kind, line.at, 1, Math.min(line.len, a.len)),
          asset: a.id,
          volume: 0,
        };
        checkpoint();
        project.clips.push(c);
        refresh();
        $("#modal").close();
        seek(line.at);
      });
    action("Cut " + line.len.toFixed(1) + "s", () => {
      rippleSegment(line.at, line.at + line.len);
      transcript();
    });
    $("#lines").append(row, document.createElement("hr"));
  }
}
async function speechModels() {
  const file = await request(store("media").get("vosk-language"));
  modal(
    "Local models",
    '<p>Bundled models include English speech recognition, portrait segmentation, 3× restoration and speech cleanup.</p><p id="language"></p><input aria-label="Vosk model archive" type="file" id="languageFile" accept=".gz"><button class="wide" id="defaultVoice">Restore bundled English</button>',
  );
  $("#language").textContent = file
    ? "Installed speech pack · " + file.name
    : "Bundled English";
  async function update(next) {
    try {
      const s = store("media", true);
      await request(
        next ? s.put(next, "vosk-language") : s.delete("vosk-language"),
      );
      if (speechPack) URL.revokeObjectURL(speechPack);
      speechPack = next ? URL.createObjectURL(next) : null;
      await speechModels();
    } catch (e) {
      toast(e.message);
    }
  }
  $("#languageFile").onchange = (e) => {
    const f = e.target.files[0];
    if (f?.name.endsWith(".tar.gz")) update(f);
    else toast("Choose a Vosk .tar.gz archive");
  };
  $("#defaultVoice").onclick = () => update(null);
}
async function stereoParts() {
  const c = current();
  if (!c?.asset) throw Error("Select stereo audio or video");
  const buffer = await ac.decodeAudioData(
    await assets.get(c.asset).file.arrayBuffer(),
  );
  if (buffer.numberOfChannels < 2) throw Error("Stereo audio required");
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1);
  for (const [name, sign] of [
    ["Centre", 1],
    ["Sides", -1],
  ]) {
    const samples = new Float32Array(Math.floor(buffer.duration * 48000));
    for (let i = 0; i < samples.length; i++) {
      const j = Math.floor((i * buffer.sampleRate) / 48000);
      samples[i] = (left[j] + sign * right[j]) * 16383;
    }
    const file = new File([monoWav(samples)], name + ".wav", {
      type: "audio/wav",
    });
    const id = uid();
    await loadAsset(file, id);
    await request(store("media", true).put(file, id));
    project.assets.push(id);
  }
  library();
  save();
  toast("Centre and sides added to Media");
}
