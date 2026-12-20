// SPDX-License-Identifier: GPL-3.0-or-later
function actions() {
  pause();
  const buttons = [
    [
      "Colour studio",
      colourStudio,
      "Design",
      "sliders-horizontal",
      "color grading wheels mask curves exposure shadows midtones highlights",
    ],
    [
      "Motion packs",
      motionPacks,
      "Design",
      "sparkles",
      "intro chapter lower third transitions animated graphics templates",
    ],
    ["Link at playhead / unlink", groupAtHead, "Edit", "scissors", ""],
    ["Make montage", montage, "Edit", "scissors", ""],
    ["Find scenes", scenes, "Edit", "scissors", ""],
    ["Reverse video", () => processClip("reverse"), "Edit", "scissors", ""],
    ["Sync cameras", syncCameras, "Edit", "scissors", ""],
    ["Switch camera", multicam, "Edit", "scissors", ""],
    ["Preview proxy", () => processClip("proxy"), "Edit", "scissors", ""],
    ["Highlight reel", highlights, "Edit", "scissors", ""],
    [
      "Timeline markers",
      markerList,
      "Edit",
      "scissors",
      "bookmarks notes chapters",
    ],
    [
      "Studio collection",
      collection,
      "Design",
      "sparkles",
      "stickers templates titles transitions music",
    ],
    [
      "Adjustment layer",
      adjustment,
      "Design",
      "sparkles",
      "grade color colour",
    ],
    ["Effect chain", effects, "Design", "sparkles", ""],
    ["Auto enhance", enhance, "Design", "sparkles", ""],
    ["Keyframe editor", numericKeys, "Design", "sparkles", ""],
    ["Layer graph", nodeStudio, "Design", "sparkles", ""],
    ["Track title", trackTitle, "Design", "sparkles", ""],
    ["Smart reframe", reframe, "Design", "sparkles", "vertical portrait crop"],
    ["Patch object", removeRegion, "Design", "sparkles", ""],
    ["AI upscale", setUpscale, "Design", "sparkles", ""],
    ["Portrait cutout", cutout, "Design", "sparkles", "remove background"],
    ["Stabilize", () => trackTitle(true), "Design", "sparkles", ""],
    ["Podcast mix", podcastMix, "Audio", "music", ""],
    ["Track mixer", mixing, "Audio", "music", "volume stems wav"],
    ["Stereo centre and sides", stereoParts, "Audio", "music", ""],
    ["Sync to beats", beatCut, "Audio", "music", ""],
    ["Reduce noise", () => processClip("clean"), "Audio", "music", ""],
    ["Isolate speech", () => denoise(true), "Audio", "music", ""],
    ["Clean speech", () => denoise(false), "Audio", "music", "denoise voice"],
    ["Extract audio", extract, "Audio", "music", ""],
    ["Remove pauses", silence, "Audio", "music", ""],
    [
      "Caption studio",
      captionStudio,
      "Text",
      "captions",
      "karaoke animated styling subtitles highlight",
    ],
    ["Auto captions", transcribe, "Text", "type", "subtitles speech srt"],
    ["Transcript", transcript, "Text", "type", "subtitles captions words"],
    ["Local models", speechModels, "Text", "type", "language vosk"],
    ["Project library", sharedLibrary, "Project", "folders", ""],
    ["Render queue", queuePanel, "Project", "folders", "background export mp4"],
    [
      "Export still",
      () => canvas.toBlob((b) => download(b, "frame.png")),
      "Project",
      "folders",
      "",
    ],
    ["Device link", linkPanel, "Project", "folders", "share transfer wifi"],
    ["Extensions", pluginMenu, "Project", "folders", ""],
    ["Accessibility", accessPanel, "Project", "folders", ""],
  ];
  modal(
    "Creator tools",
    `<div class="row"><input class="grow" type="search" aria-label="Find a tool" id="toolSearch" placeholder="Search tools or tasks"><select id="toolGroup" aria-label="Tool category"><option>All</option></select></div>
<p id="toolHint" role="status"></p><div id="actions" class="grid"></div>`,
  );
  const search = $("#toolSearch"),
    group = $("#toolGroup"),
    panel = $("#actions");
  for (const category of new Set(buttons.map((b) => b[2])))
    group.add(new Option(category, category));
  const artwork = {
    "Make montage": "film",
    "Find scenes": "layers",
    "Reverse video": "step-back",
    "Sync cameras": "camera",
    "Switch camera": "camera",
    "Preview proxy": "image",
    "Highlight reel": "sparkles",
    "Timeline markers": "diamond",
    "Studio collection": "library",
    "Track mixer": "sliders-horizontal",
    "Podcast mix": "mic",
    "Local models": "package",
    Transcript: "captions",
    "Auto captions": "captions",
    "Keyframe editor": "diamond",
    "Adjustment layer": "layers",
    "Export still": "image",
    "Render queue": "share",
    Accessibility: "circle-help",
  };
  function results() {
    const query = search.value.trim().toLowerCase().split(/\s+/);
    panel.replaceChildren();
    for (const [name, fn, category, glyph, keywords] of buttons) {
      if (group.value !== "All" && category !== group.value) continue;
      if (
        !query.every((word) =>
          (name + " " + keywords + " " + category).toLowerCase().includes(word),
        )
      )
        continue;
      const b = document.createElement("button");
      b.innerHTML = icon(artwork[name] || glyph);
      b.setAttribute("aria-label", name);
      b.append(name);
      b.onclick = async () => {
        $("#modal").close();
        try {
          await fn();
        } catch (e) {
          toast(e.message);
        }
      };
      panel.append(b);
    }
    $("#toolHint").textContent = panel.childElementCount
      ? panel.childElementCount +
        " results · Select a source clip before using clip tools."
      : "No matching tools. Try All or another search.";
    if (
      [...panel.children].some(
        (b) => b.getAttribute("aria-label") === "Make montage",
      )
    )
      $("#toolHint").textContent += " Montage replaces the Footage track.";
    panel.scrollTop = 0;
  }
  search.oninput = group.onchange = results;
  search.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing && panel.childElementCount === 1) {
      e.preventDefault();
      panel.firstChild.click();
    }
  };
  results();
  if (matchMedia("(pointer:fine)").matches) search.focus();
}
function montage() {
  const items = [...assets.values()].filter((a) => a.kind !== "audio");
  if (!items.length) throw Error("Import footage or pictures");
  let at = 0;
  const sequence = items.map((a) => {
    const c = {
      ...baseClip(a.kind, at, 0, Math.min(3, a.len)),
      asset: a.id,
      transition: "Fade",
      fit: "Fill",
    };
    at += c.len;
    if (c.kind === "image")
      c.keyframes = [0, 1].map((i) => ({
        time: i * c.len,
        scale: 100 + i * 12,
        x: 0,
        y: 0,
        angle: 0,
        opacity: 100,
      }));
    return c;
  });
  edit(() => {
    project.clips = [
      ...project.clips.filter((c) => c.track !== 0),
      ...sequence,
    ];
    selected = sequence[0].id;
    t = 0;
  });
}
function enhance() {
  const c = current();
  if (!c || c.kind === "audio") throw Error("Select a visual clip");
  const g = sample.getContext("2d");
  g.drawImage(canvas, 0, 0, 96, 54);
  const data = g.getImageData(0, 0, 96, 54).data;
  let sum = 0,
    square = 0;
  for (let i = 0; i < data.length; i += 4) {
    const y = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
    sum += y;
    square += y * y;
  }
  const avg = sum / 5184,
    dev = Math.sqrt(Math.max(0, square / 5184 - avg * avg));
  edit(() => {
    c.brightness = Math.round(clamp(11200 / avg, 78, 135));
    c.contrast = Math.round(clamp(5900 / dev, 90, 124));
    c.saturation = 110;
  });
}
async function beatCut() {
  const sound = current();
  if (sound?.kind !== "audio") throw Error("Select a soundtrack");
  if (!sound.beats) await audioAnalysis(true);
  const points = (sound.beats || []).map((x) => x + sound.at);
  const seq = project.clips.filter((c) => !c.track).sort((a, b) => a.at - b.at);
  if (!points.length || !seq.length)
    throw Error("Add footage and rhythmic audio");
  edit(() => {
    let at = 0;
    for (const c of seq) {
      const choices = points.filter((x) => x > at + 0.2 && x <= at + c.len);
      const target = choices.at(-1) || at + c.len;
      c.at = at;
      c.len = target - at;
      at = target;
    }
  });
}
async function silence() {
  const c = current(),
    pcm = await decoded(c);
  const runs = [];
  for (let i = 0; i < pcm.length; i += 800) {
    let sum = 0;
    for (const x of pcm.subarray(i, i + 800)) sum += x * x;
    if (sum / 800 < 0.0001) continue;
    const a = Math.max(0, i / 16000 - 0.1),
      b = Math.min(c.len, i / 16000 + 0.15);
    if (!runs.length || a > runs.at(-1)[1] + 0.2) runs.push([a, b]);
    else runs.at(-1)[1] = b;
  }
  if (!runs.length) throw Error("No speech-level audio detected");
  let at = c.at;
  const parts = runs.map(([a, b]) => {
    const clip = {
      ...structuredClone(c),
      id: uid(),
      at,
      len: b - a,
      offset: sourceTime(c, a),
      speed: c.speed + (c.ramp || 0) * a,
    };
    for (const key of clip.keyframes) key.time -= a;
    at += clip.len;
    return clip;
  });
  edit(() => {
    project.clips = project.clips.filter((x) => x !== c);
    for (const x of project.clips)
      if (x.track === c.track && x.at >= c.at + c.len)
        x.at -= c.at + c.len - at;
    project.clips.push(...parts);
    selected = parts[0].id;
    t = c.at;
  });
}
async function processClip(mode) {
  const c = current();
  if (c?.kind !== "video") throw Error("Select a video clip");
  const a = assets.get(c.asset);
  modal(
    "Processing locally",
    "<progress></progress><p>Preparing a copy of the full source file.</p>",
  );
  try {
    const out = await convertVideo(
      a.file,
      mode === "proxy"
        ? ["-vf", "scale=-2:360", "-crf", "26"]
        : mode === "reverse"
          ? ["-vf", "reverse", "-af", "areverse"]
          : ["-af", "afftdn"],
    );
    const file = new File([out], mode + "-" + a.file.name + ".mp4", {
      type: "video/mp4",
    });
    if (mode === "proxy") {
      if (a.proxy) URL.revokeObjectURL(a.proxy);
      a.proxy = URL.createObjectURL(file);
      disposePlayers();
      draw();
      toast("360p preview for this session. Export uses the original.");
    } else {
      const id = uid();
      await loadAsset(file, id);
      await request(store("media", true).put(file, id));
      project.assets.push(id);
      edit(() => {
        if (mode === "reverse")
          c.offset = Math.max(0, a.len - c.offset - c.speed * c.len);
        c.asset = id;
      });
    }
  } finally {
    $("#modal").close();
  }
}
function extract() {
  const c = current();
  if (c?.kind !== "video") throw Error("Select a video clip");
  edit(() => {
    const audio = { ...structuredClone(c), kind: "audio", track: 3, id: uid() };
    project.clips.push(audio);
    c.volume = 0;
    selected = audio.id;
  });
}
function multicam() {
  const clips = project.clips.filter(
    (c) => c.kind === "video" && c.at <= t && t < c.at + c.len,
  );
  if (clips.length < 2) throw Error("Stack two or more videos at the playhead");
  modal(
    "Switch camera at playhead",
    '<p>Choose the visible angle from this point. Audio continues on each track.</p><div class="grid" id="angles"></div>',
  );
  for (const c of clips)
    $("#angles").append(
      tile(label(c), '<img src="' + assets.get(c.asset).thumb + '">', () => {
        edit(() => {
          for (const x of clips) {
            const d = t - x.at;
            if (d > 0.03) {
              const after = {
                ...structuredClone(x),
                id: uid(),
                at: t,
                len: x.len - d,
                offset: sourceTime(x, d),
                speed: x.speed + (x.ramp || 0) * d,
                opacity: c === x ? 100 : 0,
                keyframes: [],
              };
              x.len = d;
              project.clips.push(after);
              if (c === x) selected = after.id;
            } else {
              x.opacity = c === x ? 100 : 0;
              x.keyframes = [];
            }
          }
        });
        $("#modal").close();
      }),
    );
}
// Track a small image patch across the selected shot and animate a title.
async function trackTitle(lock = false) {
  const c = current();
  if (c?.kind !== "video") throw Error("Select a video to track");
  pause();
  seek(c.at);
  toast("Tap a distinct feature in the preview to track it");
  canvas.style.cursor = "crosshair";
  canvas.onclick = async (e) => {
    canvas.onclick = null;
    canvas.style.cursor = "";
    const v = document.createElement("video"),
      preview = document.createElement("canvas");
    const w = (preview.width = 240),
      h = (preview.height = Math.round((240 * canvas.height) / canvas.width));
    const g = preview.getContext("2d", { willReadFrequently: true });
    const rect = canvas.getBoundingClientRect();
    let x = Math.round((e.offsetX * w) / rect.width),
      y = Math.round((e.offsetY * h) / rect.height);
    const text = {
      ...baseClip("text", c.at, 2, c.len),
      text: "Tracked title",
      font: 5,
    };
    modal("Tracking feature", '<progress id="tracking" max="1"></progress>');
    try {
      v.preload = "auto";
      v.muted = true;
      v.playsInline = true;
      await new Promise((ok, no) => {
        v.onloadeddata = ok;
        v.onerror = no;
        v.src = assets.get(c.asset).url;
      });
      let old;
      for (let at = 0; at < c.len; at += 0.125) {
        if (!$("#modal").open) return;
        $("#tracking").value = at / c.len;
        const ts = sourceTime(c, at);
        if (Math.abs(ts - v.currentTime) > 0.001)
          await new Promise((ok, no) => {
            v.onseeked = ok;
            v.onerror = no;
            v.currentTime = ts;
          });
        g.fillStyle = "black";
        g.fillRect(0, 0, w, h);
        const m = motion(c, at),
          scale =
            ((c.fit === "Fit" ? Math.min : Math.max)(
              w / v.videoWidth,
              h / v.videoHeight,
            ) *
              m.scale) /
            100;
        g.save();
        g.translate(w * (0.5 + m.x / 100), h * (0.5 + m.y / 100));
        g.rotate((m.angle * Math.PI) / 180);
        g.scale(scale, scale);
        g.drawImage(v, -v.videoWidth / 2, -v.videoHeight / 2);
        g.restore();
        const pixels = g.getImageData(0, 0, w, h).data;
        x = clamp(x, 6, w - 7);
        y = clamp(y, 6, h - 7);
        if (old) {
          let score = Infinity,
            best = [x, y];
          for (let j = Math.max(6, y - 10); j <= Math.min(h - 7, y + 10); j++)
            for (
              let i = Math.max(6, x - 10);
              i <= Math.min(w - 7, x + 10);
              i++
            ) {
              let error = Math.abs(i - x) + Math.abs(j - y);
              for (let a = -5; a <= 5; a += 2)
                for (let b = -5; b <= 5; b += 2) {
                  const l = ((j + a) * w + i + b) * 4,
                    r = ((y + a) * w + x + b) * 4;
                  error +=
                    Math.abs(pixels[l] - old[r]) +
                    Math.abs(pixels[l + 1] - old[r + 1]) +
                    Math.abs(pixels[l + 2] - old[r + 2]);
                }
              if (error < score) {
                score = error;
                best = [i, j];
              }
            }
          [x, y] = best;
        }
        old = pixels;
        text.keyframes.push({
          time: at,
          x: (100 * x) / w - 50,
          y: (100 * y) / h - 50,
          angle: 0,
          scale: 100,
          opacity: 100,
        });
      }
      if (lock) edit(() => stabilize(c, text.keyframes));
      else add(text);
    } catch (e) {
      toast("Tracking failed");
    } finally {
      v.removeAttribute("src");
      v.load();
      $("#modal").close();
    }
  };
}
async function scenes() {
  const c = current();
  if (c?.kind !== "video") throw Error("Select a video clip");
  const v = document.createElement("video"),
    a = document.createElement("canvas");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  a.width = 48;
  a.height = 27;
  const g = a.getContext("2d", { willReadFrequently: true });
  modal("Finding scene changes", '<progress id="detect" max="1"></progress>');
  try {
    await new Promise((ok, no) => {
      v.onloadeddata = ok;
      v.onerror = no;
      v.src = assets.get(c.asset).url;
    });
    let previous;
    const marks = [0];
    for (let local = 0; local < c.len; local += 0.2) {
      if (!$("#modal").open) return;
      $("#detect").value = local / c.len;
      const target = sourceTime(c, local);
      if (Math.abs(target - v.currentTime) > 0.002)
        await new Promise((ok, no) => {
          v.onseeked = ok;
          v.onerror = no;
          v.currentTime = target;
        });
      g.drawImage(v, 0, 0, 48, 27);
      const image = g.getImageData(0, 0, 48, 27).data;
      if (previous) {
        let diff = 0;
        for (let i = 0; i < image.length; i += 4)
          diff += Math.abs(image[i + 1] - previous[i + 1]);
        if (
          diff / 1296 > 42 &&
          local - marks.at(-1) > 0.45 &&
          local < c.len - 0.25
        )
          marks.push(local);
      }
      previous = image;
    }
    if (marks.length === 1) return toast("No cuts detected");
    const clips = marks.map((a, i) => {
      const part = {
        ...structuredClone(c),
        id: uid(),
        at: c.at + a,
        offset: sourceTime(c, a),
        speed: c.speed + (c.ramp || 0) * a,
        len: (marks[i + 1] ?? c.len) - a,
      };
      part.keyframes.forEach((k) => (k.time -= a));
      return part;
    });
    edit(() => {
      project.clips.splice(project.clips.indexOf(c), 1, ...clips);
      selected = clips[0].id;
    });
    toast(clips.length + " scenes");
  } finally {
    v.removeAttribute("src");
    v.load();
    $("#modal").close();
  }
}
function soundAsset(name) {
  const duration = name === "Drift" ? 12 : name === "Rise" ? 2 : 0.65,
    rate = 44100,
    count = rate * duration,
    buf = new ArrayBuffer(44 + 2 * count),
    data = new DataView(buf);
  const put = (offset, s) =>
    [...s].forEach((x, i) => data.setUint8(i + offset, x.charCodeAt(0)));
  put(0, "RIFF");
  put(8, "WAVEfmt ");
  put(36, "data");
  for (const [i, x] of [
    [4, 36 + count * 2],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, count * 2],
  ])
    data.setUint32(i, x, true);
  for (const [i, x] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    data.setUint16(i, x, true);
  for (let i = 0; i < count; i++) {
    const s = i / rate,
      f = s % 0.5,
      note = [220, 329.63, 415.3, 493.88, 246.94, 329.63, 369.99, 277.18][
        Math.floor(s * 2) % 8
      ];
    const wave = (hz) => Math.sin(2 * Math.PI * hz * s);
    let value =
      name === "Chime"
        ? (wave(880) + 0.55 * wave(1320)) * Math.exp(-7 * s)
        : name === "Rise"
          ? wave(90 + 250 * s) * Math.sin((Math.PI * s) / 2)
          : 0.65 * wave(note) * Math.exp(-6 * f) * Math.min(1, f * 80) +
            0.38 * wave(110) +
            0.3 * wave(164.81);
    data.setInt16(
      44 + 2 * i,
      14500 * value * Math.min(1, s * 70, (duration - s) * 10),
      true,
    );
  }
  return new File([buf], name + ".wav", { type: "audio/wav" });
}
async function voiceOver() {
  const at = t;
  let mic;
  try {
    pause();
    mic = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    const r = new MediaRecorder(mic),
      chunks = [];
    modal(
      "Voice-over",
      "<p>Recording from " +
        fmt(at) +
        '. Use headphones to avoid feedback.</p><button class="primary wide" id="stopMic">Finish recording</button>',
    );
    r.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise((ok) => (r.onstop = ok));
    r.start();
    if (project.clips.length && at < end() - 0.1) play();
    const m = $("#modal");
    await new Promise((ok) => {
      $("#stopMic").onclick = () => {
        m.close("save");
      };
      m.onclose = () => {
        m.onclose = null;
        ok();
      };
      m.returnValue = "";
    });
    pause();
    r.stop();
    await done;
    if (m.returnValue !== "save") return;
    const type = r.mimeType.split(";")[0],
      file = new File(
        chunks,
        "Narration." + (type.includes("mp4") ? "m4a" : "webm"),
        { type },
      );
    const id = uid(),
      asset = await loadAsset(file, id);
    await request(store("media", true).put(file, id));
    project.assets.push(id);
    add({ ...baseClip("audio", at, 3, asset.len), asset: id });
  } catch (e) {
    toast(e.message);
  } finally {
    mic?.getTracks().forEach((track) => track.stop());
  }
}
const nodeTypes = {
  brightness: [0, 250, 100, "%"],
  contrast: [0, 300, 100, "%"],
  saturate: [0, 300, 100, "%"],
  "hue-rotate": [-180, 180, 0, "deg"],
  grayscale: [0, 100, 0, "%"],
  sepia: [0, 100, 0, "%"],
  invert: [0, 100, 0, "%"],
  blur: [0, 25, 0, "px"],
};
function validateChain(nodes) {
  return (
    Array.isArray(nodes) &&
    nodes.length <= 24 &&
    nodes.every(
      (n) =>
        Object.hasOwn(nodeTypes, n.type) &&
        Number.isFinite(n.value) &&
        n.value >= nodeTypes[n.type][0] &&
        n.value <= nodeTypes[n.type][1],
    )
  );
}
function nodeFilter(c, h) {
  return (c.nodes || [])
    .map(
      ({ type, value }) =>
        type +
        "(" +
        (type === "blur" ? (value * h) / 540 : value) +
        nodeTypes[type][3] +
        ")",
    )
    .join(" ");
}
function effects() {
  const c = current();
  if (!c || c.kind === "audio") throw Error("Select a visual clip");
  modal(
    "Effect chain",
    '<p>Effects run from top to bottom. Use Media to import shared JSON effects.</p><div id="chain"></div><div class="row"><select id="nodeType">' +
      Object.keys(nodeTypes)
        .map((k) => "<option>" + k + "</option>")
        .join("") +
      '</select><button id="newNode">Add effect</button></div><button class="wide" id="shareChain">Save effects</button>',
  );
  function rebuild() {
    $("#chain").innerHTML = "";
    for (const [i, n] of (c.nodes || []).entries()) {
      const row = document.createElement("label"),
        spec = nodeTypes[n.type];
      row.innerHTML =
        "<span>" +
        n.type +
        '</span><input type="range" value="' +
        n.value +
        '" min="' +
        spec[0] +
        '" max="' +
        spec[1] +
        '"><button>↑</button><button>×</button>';
      row.children[1].onpointerdown = checkpoint;
      row.children[1].oninput = (e) => {
        n.value = +e.target.value;
        save();
        draw();
      };
      row.children[2].onclick = () => {
        if (i)
          edit(() => {
            c.nodes.splice(i, 1);
            c.nodes.splice(i - 1, 0, n);
          });
        rebuild();
      };
      row.children[3].onclick = () => {
        edit(() => c.nodes.splice(i, 1));
        rebuild();
      };
      $("#chain").append(row);
    }
  }
  $("#newNode").onclick = () => {
    if (c.nodes?.length >= 24) return;
    const type = $("#nodeType").value;
    edit(() => {
      c.nodes ??= [];
      c.nodes.push({ type, value: nodeTypes[type][2] });
    });
    rebuild();
  };
  $("#shareChain").onclick = () =>
    download(
      new Blob(
        [JSON.stringify({ type: "omega-effects-1", nodes: c.nodes || [] })],
        { type: "application/json" },
      ),
      "Motion effects.json",
    );
  rebuild();
}
