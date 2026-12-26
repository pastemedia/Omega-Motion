// SPDX-License-Identifier: GPL-3.0-or-later
const workflowGroups = [
  [
    "Edit",
    "scissors",
    [
      ["Trim", () => frameTrim()],
      ["Auto edit", () => autoEdit()],
      ["Connections", () => connections()],
      ["Transitions", () => transitionLibrary()],
      ["Speed", () => speedStudio()],
    ],
  ],
  [
    "Titles",
    "type",
    [
      ["Design title", () => titleDesigner()],
      ["Kinetic type", () => motionStudio(true)],
      ["Motion packs", () => motionPacks()],
      ["Captions", () => captionStudio()],
      ["New cue", () => captionStudio(true)],
    ],
  ],
  [
    "Colour",
    "sparkles",
    [
      ["Film looks", () => colourStudio("Looks")],
      ["Grade", () => colourStudio()],
      ["Lighting", () => colourStudio("Lighting")],
      ["Effects", () => motionStudio(false)],
      ["Scopes", () => scopeStudio()],
    ],
  ],
  [
    "Sound",
    "music",
    [
      ["Cleanup", () => voiceDesk()],
      ["Dynamics", () => dynamicsStudio()],
      ["Spectrum", () => spectrumStudio()],
      ["Loudness", () => loudnessStudio()],
      ["Mixer", () => mixing()],
    ],
  ],
  [
    "Deliver",
    "share",
    [
      ["Export", () => exportMenu()],
      ["Queue", () => queuePanel()],
      ["Performance", () => performanceDesk()],
      ["Device check", () => hardwareReport()],
      ["Recovery", () => storageStudio()],
    ],
  ],
];
function workflowDock() {
  const dock = document.createElement("section");
  dock.id = "workDock";
  dock.setAttribute("aria-label", "Editing workspace");
  dock.innerHTML = '<div id="workModes"></div><div id="workActions"></div>';
  $("#monitorBar").before(dock);
  const modes = $("#workModes"),
    tools = $("#workActions");
  let active = localStorage.workMode || "Edit";
  function show(name) {
    active = name;
    try {
      localStorage.workMode = name;
    } catch {}
    tools.replaceChildren();
    dock.classList.toggle("folded", name === "Closed");
    for (const b of modes.children)
      b.setAttribute("aria-pressed", b.title === name);
    const group = workflowGroups.find((row) => row[0] === name);
    if (!group) return;
    for (const [title, run] of group[2]) {
      const b = document.createElement("button");
      b.textContent = title;
      const glyph = symbols[shortcutIcons[title] || title];
      if (glyph) b.insertAdjacentHTML("afterbegin", glyph);
      b.onclick = async () => {
        pause();
        try {
          await run();
        } catch (e) {
          toast(e.message);
        }
      };
      tools.append(b);
    }
  }
  for (const [name, glyph] of workflowGroups) {
    const b = deskButton(
      "mode" + name,
      name,
      glyph,
      "<span>" + name + "</span>",
    );
    b.onclick = () => show(active === name ? "Closed" : name);
    modes.append(b);
  }
  dock.showGroup = show;
  try {
    localStorage.workMode = active;
  } catch {}
  applyDock();
}
if (!batchFrame) window.addEventListener("DOMContentLoaded", workflowDock);

function connections() {
  const c = current();
  if (!c || c.sequence) return toast("Select a clip on the main timeline");
  const main = project.clips
    .filter((x) => !x.sequence && x.track === 0)
    .sort((a, b) => a.at - b.at);
  if (!main.length) return toast("Add footage on the first track");
  modal(
    "Magnetic connections",
    '<p>Attach a title, overlay or sound to a footage clip. Its start follows that clip during magnetic edits. Removing footage leaves attached layers in place.</p><label>Footage<select id="parentShot"></select></label><div id="linkedLayers"></div><button class="wide primary" id="connectClips">Apply and enable magnetic editing</button>',
  );
  const shot = $("#parentShot"),
    list = $("#linkedLayers");
  main.forEach((x) => shot.add(new Option(fmt(x.at) + " · " + label(x), x.id)));
  shot.value =
    c.track === 0
      ? c.id
      : c.anchor?.id ||
        main.find((x) => x.at <= c.at && x.at + x.len > c.at)?.id ||
        main[0].id;
  let choices = [];
  function paint() {
    list.replaceChildren();
    choices = [];
    for (const x of project.clips.filter((x) => x.track !== 0 && !x.sequence)) {
      const row = document.createElement("label"),
        input = document.createElement("input");
      input.type = "checkbox";
      input.checked = x.anchor ? x.anchor.id === shot.value : x === c;
      row.append(input, document.createTextNode(label(x) + " · " + fmt(x.at)));
      list.append(row);
      choices.push([x, input]);
    }
    if (!choices.length)
      list.textContent = "Add a layer above the footage to connect it.";
    $("#connectClips").disabled = !choices.length;
  }
  shot.onchange = paint;
  paint();
  $("#connectClips").onclick = () => {
    const parent = main.find((x) => x.id === shot.value);
    edit(() => {
      project.magnetic = true;
      for (const [x, input] of choices) {
        if (input.checked)
          x.anchor = { id: parent.id, offset: x.at - parent.at };
        else if (x.anchor?.id === parent.id) delete x.anchor;
      }
    });
    $("#modal").close();
  };
}
function alignConnections(preferred) {
  const byId = new Map(
    project.clips
      .filter((c) => !c.sequence && c.track === 0)
      .map((c) => [c.id, c]),
  );
  for (const c of project.clips) {
    if (!c.anchor) continue;
    const parent = byId.get(c.anchor.id);
    if (!parent || !c.track || c.sequence) {
      delete c.anchor;
      continue;
    }
    if (c === preferred) c.anchor.offset = c.at - parent.at;
    c.at = Math.max(0, parent.at + c.anchor.offset);
  }
}

function speechPlan(words, length, gap, pad) {
  const ranges = [];
  for (const w of words) {
    if (
      !w.word ||
      !Number.isFinite(w.start + w.end) ||
      w.end <= w.start ||
      w.start >= length
    )
      continue;
    let last = ranges.at(-1);
    if (!last || w.start - last.end > gap) {
      last = { start: Math.max(0, w.start - pad), end: w.end, words: [] };
      ranges.push(last);
    }
    last.end = Math.max(last.end, w.end);
    last.words.push(w);
  }
  return ranges.map((r) => ({ ...r, end: Math.min(length, r.end + pad) }));
}
function assembleSpeech(c, ranges, subtitles) {
  const result = fresh();
  result.name = project.name.slice(0, 46) + " · Speech edit";
  result.ratio = project.ratio;
  result.assets = [c.asset];
  result.magnetic = true;
  result.luts = structuredClone(project.luts || {});
  let at = 0;
  for (const range of ranges) {
    const { start, end, words } = range;
    const part = {
      ...structuredClone(c),
      id: uid(),
      at,
      len: end - start,
      track: 0,
      offset: sourceTime(c, start),
      speed: clipRate(c, start),
      ...rateSlice(c, start, end),
      transition: "None",
      fade: 0,
    };
    for (const key of [
      "group",
      "sequence",
      "sequenceName",
      "anchor",
      "join",
      "angleHidden",
      "beats",
    ])
      delete part[key];
    part.keyframes.forEach((k) => (k.time -= start));
    result.clips.push(part);
    if (subtitles)
      for (const [first, last, text, times] of phraseRows(words, end, 0)) {
        if (last <= first) continue;
        result.clips.push({
          ...baseClip("text", at + first - start, 2, last - first),
          text,
          caption: true,
          subtitle: { ...captionPresets.Spotlight },
          wordTimes: times,
          y: 34,
          font: 5,
          anchor: { id: part.id, offset: first - start },
        });
      }
    at += part.len;
  }
  return result;
}
async function autoEdit() {
  const c = current();
  if (
    !c ||
    !["audio", "video"].includes(c.kind) ||
    c.freeze ||
    !assets.has(c.asset)
  )
    return toast("Select a video or audio clip with speech");
  pause();
  modal(
    "Auto edit",
    '<p id="speechInfo">Recognising speech on this device…</p><section id="speechSettings"></section><section hidden id="speechPick"><label>Keywords<input id="pickWords" placeholder="Any word, optional"></label><label>Time limit (s)<input type="number" min="0" step="any" id="pickBudget" placeholder="No limit"></label><div class="row"><button id="pickBest" class="grow">Suggest passages</button><button id="pickAll">Select all</button></div><p id="pickInfo" role="status">Suggestions favour keyword matches and recognition confidence. Review before creating.</p></section><div id="speechShots"></div><label><input type="checkbox" checked id="autoSubs">Generate timed captions</label><p>Creates a separate project from this clip. Review the transcript and deselect unwanted passages.</p><button class="primary wide" disabled id="assemble">Create speech edit</button>',
  );
  const info = $("#speechInfo"),
    list = $("#speechShots"),
    apply = $("#assemble"),
    subs = $("#autoSubs");
  const live = () => info.isConnected && $("#modal").open && current() === c;
  try {
    const pcm = await decoded(c);
    if (!live()) return;
    const words = await recogniseClip(pcm, c.len);
    if (!live()) return;
    if (!words.length)
      throw Error("No speech detected. Check the clip and speech language.");
    $("#speechPick").hidden = false;
    const audition = passagePlayer(pcm);
    let suggested = false;
    const gap = rhythmSlider(
      $("#speechSettings"),
      "splitGap",
      "Split pauses (s)",
      0.35,
      2,
      0.05,
      0.6,
      render,
    );
    const pad = rhythmSlider(
      $("#speechSettings"),
      "keepPad",
      "Keep edges (s)",
      0,
      0.15,
      0.01,
      0.08,
      render,
    );
    function render() {
      audition.stop();
      const ranges = speechPlan(words, c.len, +gap.value, +pad.value);
      list.replaceChildren();
      for (const r of ranges) {
        const row = document.createElement("label"),
          check = document.createElement("input");
        check.type = "checkbox";
        check.checked = true;
        check.onchange = update;
        r.check = check;
        row.append(
          check,
          document.createTextNode(
            fmt(r.start) + " · " + r.words.map((w) => w.word).join(" "),
          ),
        );
        const item = document.createElement("div");
        item.className = "row";
        row.className = "grow";
        item.append(row, audition.control(r));
        list.append(item);
      }
      const note = $("#pickInfo");
      function choose(all) {
        const budget = $("#pickBudget");
        if (
          !all &&
          (!budget.validity.valid ||
            (budget.value !== "" && budget.valueAsNumber <= 0))
        ) {
          note.textContent = "Enter a positive duration or leave it blank";
          return;
        }
        suggested = !all;
        const chosen = all
          ? new Set(ranges)
          : suggestPassages(ranges, $("#pickWords").value, +budget.value);
        for (const r of ranges) r.check.checked = chosen.has(r);
        note.textContent = chosen.size
          ? "Review the selected passages below. Manual changes can exceed the time limit."
          : "No full passages fit. Try fewer keywords or more time.";
        update();
      }
      $("#pickAll").onclick = () => choose(true);
      $("#pickBest").onclick = () => choose(false);
      function update() {
        const selected = ranges.filter((r) => r.check.checked);
        apply.disabled = !selected.length;
        info.textContent =
          selected.length +
          (selected.length === 1 ? " passage · " : " passages · ") +
          fmt(selected.reduce((n, r) => n + r.end - r.start, 0)) +
          " of " +
          fmt(c.len);
        apply.onclick = async () => {
          if (!live() || !selected.length) return;
          audition.stop();
          const next = assembleSpeech(c, selected, subs.checked);
          apply.disabled = true;
          try {
            await request(store("projects", true).put(next, next.id));
            if (!live()) return;
            await activate(next);
            $("#modal").close();
            toast("Created a separate speech edit");
          } catch (e) {
            info.textContent = e.message;
            apply.disabled = false;
          }
        };
      }
      if (suggested) choose(false);
      else update();
    }
    render();
  } catch (e) {
    info.textContent = e.message;
  }
}

const cinemaLooks = {
  "Amber dusk": [
    0.1,
    24,
    3,
    12,
    [-0.1, -0.12, 0.01],
    [0.14, 0.08, 0.03],
    [6, 57, 132, 207, 248],
  ],
  "Night harbour": [
    -0.3,
    -20,
    6,
    18,
    [-0.18, -0.08, -0.05],
    [0.14, 0.02, 0.02],
    [3, 49, 118, 194, 244],
  ],
  "Silver print": [
    0.05,
    -4,
    0,
    -100,
    [0, 0, 0],
    [0, 0, 0],
    [4, 43, 126, 215, 251],
  ],
  "Desert rose": [
    0.2,
    12,
    16,
    -12,
    [0.04, -0.1, 0.03],
    [0.12, 0.08, 0],
    [15, 68, 132, 194, 238],
  ],
  "Pine and fog": [
    -0.1,
    -8,
    -14,
    -20,
    [-0.11, 0.03, 0.04],
    [0.06, 0.12, 0.02],
    [16, 62, 125, 194, 246],
  ],
  "Clear daylight": [
    0.16,
    3,
    -2,
    20,
    [-0.05, 0, -0.01],
    [0.04, 0.01, 0.03],
    [0, 57, 130, 201, 255],
  ],
};
function filmGrade(name) {
  const [exposure, warmth, tint, vibrance, shadows, lights, curve] =
    cinemaLooks[name];
  const grade = neutralColour();
  Object.assign(grade, { exposure, warmth, tint, vibrance });
  grade.bands[0] = [...shadows];
  grade.bands[2] = [...lights];
  grade.curves[0] = [...curve];
  if (name === "Silver print") {
    grade.vibrance = 0;
    grade.mixer = hueNames.map(() => ({ saturation: -100, light: 0 }));
  }
  return grade;
}
function renderLooks(fields, select) {
  const grid = document.createElement("div");
  grid.id = "filmLooks";
  const base = document.createElement("canvas");
  base.width = 192;
  base.height = 108;
  const g = base.getContext("2d", { willReadFrequently: true });
  g.drawImage(canvas, 0, 0, 192, 108);
  for (const name of Object.keys(cinemaLooks)) {
    const b = document.createElement("button"),
      pad = document.createElement("canvas");
    pad.width = 192;
    pad.height = 108;
    const grade = filmGrade(name);
    pad
      .getContext("2d")
      .putImageData(colourPixels(g.getImageData(0, 0, 192, 108), grade), 0, 0);
    b.append(pad, name);
    b.onclick = () => {
      for (const el of grid.children) el.classList.toggle("active", el === b);
      select(grade);
    };
    grid.append(b);
  }
  fields.append(grid);
}
function restorable(p) {
  return !!(
    p &&
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    p.version === 1 &&
    Array.isArray(p.clips) &&
    Array.isArray(p.tracks) &&
    p.tracks.length >= 4 &&
    Array.isArray(p.assets) &&
    Array.isArray(p.mute) &&
    Number.isFinite(p.master) &&
    [...$("#ratio").options].some((o) => o.value === p.ratio) &&
    p.clips.every(
      (c) =>
        c &&
        typeof c.id === "string" &&
        Number.isInteger(c.track) &&
        c.track >= 0 &&
        c.track < p.tracks.length &&
        Number.isFinite(c.at + c.len) &&
        c.len > 0 &&
        Array.isArray(c.keyframes) &&
        ["text", "scene", "audio", "video", "image"].includes(c.kind),
    )
  );
}
function saveProjectVersion(p) {
  const table = store("projects", true),
    read = table.get(p.id);
  // Read and replace in one transaction. Skip metadata-only cover refreshes.
  const write = table.put(p, p.id);
  const revision = p.revision;
  read.onsuccess = () => {
    const old = read.result;
    if (old && old.revision !== revision && restorable(old)) {
      const copy = historyEntry(old, "Previous edit", "previous");
      table.put(copy, copy.id);
    }
  };
  return write;
}
async function exportCodec(
  width,
  height,
  fps,
  bitrate,
  probe = (config) => VideoEncoder.isConfigSupported(config),
  preference = renderPrefs.encoder,
) {
  const base = {
    width,
    height,
    framerate: fps,
    bitrate,
    latencyMode: "realtime",
  };
  const choices =
    preference === "no-preference"
      ? ["no-preference"]
      : [
          preference === "prefer-software"
            ? "prefer-software"
            : "prefer-hardware",
          "no-preference",
        ];
  for (const config of [
    ...choices.map((hardwareAcceleration) => ({
      ...base,
      hardwareAcceleration,
      codec: "avc1.420034",
      avc: { format: "annexb" },
    })),
    { ...base, codec: "vp8" },
  ]) {
    try {
      if ((await probe(config)).supported) return config;
    } catch {}
  }
  throw Error(
    "No compatible frame encoder. Try a lower resolution or real-time export.",
  );
}
