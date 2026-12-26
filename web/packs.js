// SPDX-License-Identifier: GPL-3.0-or-later
const designPacks = {
  Meridian: {
    genre: "Travel",
    ink: "#172239",
    accent: "#ffba6b",
    title: "Beyond the ridge",
    sub: "FIELD NOTES     /     VOL. 01",
    chapter: "The ascent",
    role: "Mountain guide",
    font: "Georgia, serif",
  },
  Signal: {
    genre: "Podcast",
    ink: "#091332",
    accent: "#52f1db",
    title: "Open frequency",
    sub: "LIVE SESSIONS     /     EP. 08",
    chapter: "A new voice",
    role: "Producer & host",
    font: "Arial, sans-serif",
  },
  Folio: {
    genre: "Editorial",
    ink: "#321932",
    accent: "#ffa7a2",
    title: "Form & feeling",
    sub: "DESIGN JOURNAL     /     ISSUE 04",
    chapter: "On texture",
    role: "Art director",
    font: "Georgia, serif",
  },
  Velocity: {
    genre: "Sport",
    ink: "#15171e",
    accent: "#c7ff42",
    title: "FULL TILT",
    sub: "RACE DAY     /     SERIES 02",
    chapter: "FINAL LAP",
    role: "Track analyst",
    font: "Arial, sans-serif",
  },
};
const packLengths = {
  Intro: 3.5,
  "Lower third": 4,
  Chapter: 2.5,
  Transition: 0.8,
  "Data ring": 4,
  "Quote card": 5,
};
function packClip(pack, kind, at, track = 2) {
  const d = designPacks[pack];
  const lower = kind === "Lower third",
    chapter = kind === "Chapter";
  return {
    ...baseClip("text", at, track, packLengths[kind]),
    graphic: "Motion",
    pack,
    layout: kind,
    accent: d.accent,
    text:
      kind === "Data ring"
        ? "72%"
        : lower
          ? "Alex Rivera"
          : chapter
            ? d.chapter
            : kind === "Transition"
              ? pack + " wipe"
              : d.title,
    byline: lower ? d.role : chapter ? "CHAPTER    /    02" : d.sub,
  };
}
function validPack(c) {
  return (
    validType(c) &&
    c.kind === "text" &&
    Object.hasOwn(designPacks, c.pack) &&
    Object.hasOwn(packLengths, c.layout) &&
    typeof c.byline === "string" &&
    c.byline.length <= 120 &&
    typeof c.accent === "string" &&
    /^#[a-f0-9]{6}$/i.test(c.accent)
  );
}
function paintPack(g, c, w, h, local) {
  const d = designPacks[c.pack],
    a = c.accent,
    u = Math.min(w, h),
    phase = clamp(local / c.len, 0, 1),
    z =
      c.graphicMotion === "Quick"
        ? 1 - (1 - phase) ** 2
        : c.graphicMotion === "Gentle"
          ? phase * phase * (3 - 2 * phase)
          : phase;
  const enter = 1 - (1 - clamp(z * 4, 0, 1)) ** 3,
    leave = 1 - clamp((z - 0.82) / 0.18, 0, 1) ** 2;
  const box = (x, y, W, H, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, W, H);
  };
  function circle(x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fill();
  }
  function line(text, x, y, size, color, max, align = "center", small = false) {
    g.save();
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.font =
      (c.pack === "Velocity" && !small ? "italic " : "") +
      (small ? "600 " : c.pack === "Folio" ? "400 " : "800 ") +
      size * ((c.typeScale || 100) / 100) +
      "px " +
      (graphicFonts[c.graphicFont] || (small ? "Arial" : d.font));
    if (c.graphicSpacing)
      g.letterSpacing = (size * c.graphicSpacing) / 100 + "px";
    if (c.graphicShadow) {
      g.shadowColor = "rgba(0,0,0," + c.graphicShadow / 100 + ")";
      g.shadowBlur = size * 0.15;
      g.shadowOffsetY = size * 0.06;
    }
    g.fillText(c.graphicCaps ? text.toUpperCase() : text, x, y, max);
    g.restore();
  }
  g.save();
  g.translate(-w / 2, -h / 2);
  if (c.layout === "Data ring") {
    const percent = /^\s*(\d+(?:\.\d+)?)\s*%\s*$/.exec(c.text);
    const fill =
      (percent ? clamp(+percent[1] / 100, 0, 1) : 1) *
      (1 - (1 - clamp(z * 2, 0, 1)) ** 3);
    const x = w * 0.5,
      y = h * 0.43,
      r = u * 0.246;
    box(0, 0, w, h, d.ink);
    g.globalAlpha *= leave;
    circle(x, y, r * 1.15, a + "15");
    g.lineWidth = u * 0.022;
    g.lineCap = "round";
    for (const [amount, color] of [
      [1, "#ffffff20"],
      [fill, a],
    ]) {
      g.beginPath();
      g.arc(x, y, r, -Math.PI / 2, 2 * Math.PI * amount - Math.PI / 2);
      g.strokeStyle = color;
      g.stroke();
    }
    const angle = fill * Math.PI * 2 - Math.PI / 2;
    circle(
      x + r * Math.cos(angle),
      y + r * Math.sin(angle),
      u * 0.018,
      c.color,
    );
    line(c.text, x, y, u * 0.085 * enter, c.color, r * 1.65);
    line(c.byline, x, y + u * 0.355, u * 0.038, a, w * 0.84, "center", true);
  } else if (c.layout === "Quote card") {
    box(0, 0, w, h, d.ink);
    g.globalAlpha *= leave;
    circle(w * 0.93, h * 0.14, u * (0.31 + 0.12 * z), a + "22");
    const left = w * 0.11;
    box(left, h * 0.24, u * 0.008, h * 0.52 * enter, a);
    line("“", left + u * 0.04, h * 0.34, u * 0.16, a, u * 0.19, "left");
    line(
      c.text,
      left + u * (0.05 + 0.09 * (1 - enter)),
      h * 0.5,
      u * 0.075,
      c.color,
      w * 0.73,
      "left",
    );
    line(
      c.byline,
      left + u * 0.05,
      h * 0.66,
      u * 0.034,
      a,
      w * 0.72,
      "left",
      true,
    );
  } else if (c.layout === "Transition") {
    const open = clamp(Math.min(z, 1 - z) / 0.44, 0, 1);
    const p = open * open * (3 - 2 * open);
    if (c.pack === "Signal") {
      const r = Math.hypot(w, h) * p * 0.54;
      circle(w / 2, h / 2, r, a);
      circle(w / 2, h / 2, r * 0.93, d.ink);
    } else if (c.pack === "Folio") {
      for (let i = 0; i < 10; i++) {
        const k = clamp(p * 1.45 - i * 0.05, 0, 1);
        box(
          (i * w) / 10,
          i % 2 ? h * (1 - k) : 0,
          w / 10 + 1,
          h * k,
          i % 2 ? a : d.ink,
        );
      }
    } else if (c.pack === "Velocity") {
      g.transform(1, 0, -0.32, 1, 0, 0);
      const span = w + 0.32 * h,
        edge = z < 0.5 ? 0 : span * (1 - p);
      box(edge, 0, span * p, h, a);
      box(edge + 0.07 * span * p, 0, 0.86 * span * p, h, d.ink);
    } else {
      const s = (p * h) / 2;
      box(0, 0, w, s, a);
      box(0, h - s, w, s, a);
      box(0, 0, w, s * 0.94, d.ink);
      box(0, h - s * 0.94, w, s * 0.94, d.ink);
    }
  } else if (c.layout === "Lower third") {
    const width = Math.min(0.83 * w, 0.84 * u),
      height = 0.17 * u;
    g.translate(0.07 * w, 0.81 * h);
    g.translate(-width * (1 - enter * leave), 0);
    g.globalAlpha *= enter * leave;
    if (c.pack === "Velocity") g.transform(1, 0, -0.22, 1, 0, 0);
    if (c.pack === "Signal" && g.roundRect) {
      g.beginPath();
      g.roundRect(0, 0, width, height, height / 2);
      g.fillStyle = d.ink;
      g.fill();
      for (let i = 0; i < 5; i++) {
        const ph = (0.015 + 0.055 * Math.abs(Math.sin(local * 6 + i))) * u;
        box(0.046 * u + i * 0.014 * u, height / 2 - ph / 2, 0.007 * u, ph, a);
      }
    } else {
      box(0, 0, width, height, d.ink);
      if (c.pack === "Folio") circle(0.055 * u, height / 2, 0.023 * u, a);
      else box(0, 0, 0.014 * u, height, a);
      box(0, height - 0.006 * u, width * z, 0.006 * u, a);
    }
    const left =
      u *
      { Signal: 0.145, Folio: 0.105, Meridian: 0.05, Velocity: 0.05 }[c.pack];
    line(
      c.text,
      left,
      0.063 * u,
      (0.063 * u * c.font) / 8,
      c.color,
      width - left - 0.055 * u,
      "left",
    );
    line(
      c.byline,
      left,
      0.123 * u,
      0.032 * u,
      a,
      width - left - 0.055 * u,
      "left",
      true,
    );
  } else {
    const chapter = c.layout === "Chapter";
    box(0, 0, w, h, d.ink);
    if (c.pack === "Meridian") {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#101932");
      sky.addColorStop(0.68, a);
      sky.addColorStop(1, d.ink);
      box(0, 0, w, h, sky);
      circle(0.73 * w, h * 0.57 - z * u * 0.075, 0.106 * u, "#ffebbd");
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(0, h);
        for (let j = 0; j <= 150; j++) {
          const k = j / 150,
            x = k * 13 + i * 4 + z * (i + 1) * 0.27;
          const y =
            0.59 +
            i * 0.085 +
            0.069 * Math.sin(x) +
            0.04 * Math.cos(x * 2.4) +
            0.013 * Math.sin(x * 9);
          g.lineTo(k * w, h * y);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fillStyle = ["#814c55", "#57374e", "#302845", d.ink][i];
        g.fill();
      }
    } else if (c.pack === "Signal") {
      g.save();
      g.translate(w * 0.5, h * 0.5);
      for (let i = 0; i < 28; i++) {
        g.strokeStyle = a;
        g.save();
        g.globalAlpha *= 0.08 + (0.34 * i) / 28;
        g.beginPath();
        g.ellipse(
          0,
          0,
          0.72 * u,
          0.31 * u + i * 0.006 * u,
          0.4 * Math.sin(z * 4 + i * 0.12),
          0,
          Math.PI * 2,
        );
        g.lineWidth = 0.002 * u;
        g.stroke();
        g.restore();
      }
      g.restore();
      for (let i = 0; i < 31; i++) {
        const hi =
          u *
          (0.008 +
            0.065 *
              Math.abs(Math.sin(i * 0.82 + local * 4) * Math.sin(i * 0.22)));
        box(w / 2 + u * (i - 15) * 0.012, h * 0.66 - hi / 2, u * 0.005, hi, a);
      }
    } else if (c.pack === "Folio") {
      for (const [x, y] of [
        [0.08 * w, 0.11 * h],
        [0.92 * w, 0.89 * h],
      ]) {
        g.save();
        g.translate(x, y);
        g.rotate(z * 0.48);
        for (let i = 0; i < 16; i++) {
          g.rotate(Math.PI / 8);
          g.fillStyle = i % 2 ? a : a + "99";
          g.beginPath();
          g.ellipse(u * 0.18, 0, u * 0.18, u * 0.028, 0, 0, Math.PI * 2);
          g.fill();
        }
        circle(0, 0, 0.04 * u, d.ink);
        g.restore();
      }
    } else {
      g.save();
      g.transform(1, 0, -0.38, 1, 0, 0);
      for (let i = -1; i < 17; i++) {
        const x = (i + z) * 0.1 * (w + h * 0.38);
        box(x, 0, u * 0.008, h, "#ffffff12");
        box(x, 0, u * 0.04, h * (0.1 + 0.12 * Math.sin(i * 4) ** 2), a);
        box(x, h * 0.81, u * 0.018, h * 0.2, a);
      }
      g.restore();
    }
    g.globalAlpha *= leave;
    const center = chapter ? 0.09 * w : w * 0.5,
      align = chapter ? "left" : "center",
      y = h * (c.pack === "Meridian" ? 0.345 : 0.49);
    if (chapter) box(0.06 * w, y - 0.13 * u, 0.008 * u, 0.24 * u * enter, a);
    const accent = c.pack === "Meridian" ? "#fff1cf" : a;
    line(
      c.byline,
      center,
      y - 0.118 * u,
      0.032 * u,
      accent,
      0.77 * w,
      align,
      true,
    );
    g.save();
    g.beginPath();
    g.rect(0, y - 0.079 * u, w, 0.19 * u);
    g.clip();
    line(
      c.text,
      center,
      y + (1 - enter) * 0.19 * u,
      ((c.pack === "Velocity" ? 0.172 : 0.125) * u * c.font) / 8,
      c.color,
      0.81 * w,
      align,
    );
    g.restore();
    if (!chapter && c.pack !== "Signal")
      box(
        w * 0.5 - 0.082 * u * enter,
        y + 0.108 * u,
        0.164 * u * enter,
        0.006 * u,
        accent,
      );
  }
  g.restore();
}
function packProject(name) {
  const p = fresh();
  p.name = name + " · Starter";
  p.ratio = project.ratio;
  p.clips = [
    packClip(name, "Intro", 0),
    packClip(name, "Lower third", 3.9),
    packClip(name, "Transition", 8.1),
    packClip(name, "Chapter", 10),
    { ...baseClip("scene", 3.5, 0, 5), scene: 1 },
    { ...baseClip("scene", 8.5, 0, 5), scene: 2 },
  ];
  return p;
}
function motionPacks(original = null) {
  pause();
  const editing = original?.graphic === "Motion";
  let draft = editing
    ? structuredClone(original)
    : packClip("Meridian", "Intro", t);
  modal(
    "Motion packs",
    `<section id="packPanel">
 <div id="packShelf"></div>
 <div id="packBody">
 <div><div id="packStage"><canvas id="packPreview" aria-label="Animated graphic preview"></canvas></div>
 <div class="row"><button id="packPlay"></button><input type="range" min="0" max="1000" aria-label="Animation position" id="packTime" class="grow"><output id="packClock"></output></div>
 <small id="packHint"></small></div>
 <div><label>Graphic<select id="packKind"></select></label>
 <div id="packWords"><label>Headline<input id="packTitle" maxlength="100"></label>
 <label>Detail<input id="packLine" maxlength="120"></label></div>
 <div class="row"><label>Accent<input type="color" id="packAccent"></label><label id="packInk">Type<input type="color" id="packColor"></label></div>
 <label>Seconds<input type="number" id="packDuration" min="0.1" max="30" step=".1"></label>
 <p id="packError" role="alert"></p>
 <button class="wide primary" id="packApply"></button><button class="wide" id="packStarter">New starter · preset timing</button></div>
 </div></section>`,
  );
  const panel = $("#packPanel"),
    preview = $("#packPreview"),
    g = preview.getContext("2d");
  const slider = $("#packTime"),
    playButton = $("#packPlay"),
    kind = $("#packKind"),
    title = $("#packTitle"),
    detail = $("#packLine"),
    duration = $("#packDuration"),
    ink = $("#packColor"),
    accent = $("#packAccent");
  let pos = 0.42,
    run = false,
    previous = performance.now(),
    pending = false;
  const reduced =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    root.classList.contains("still");
  const [w, h] = outputDimensions(480);
  preview.width = w;
  preview.height = h;
  function animate(now) {
    pending = false;
    if (!panel.isConnected || !$("#modal").open) return;
    if (run) pos = (pos + (now - previous) / (draft.len * 1000)) % 1;
    previous = now;
    slider.value = pos * 1000;
    $("#packClock").value = (pos * draft.len).toFixed(1) + "s";
    if (draft.layout === "Transition" || draft.layout === "Lower third")
      scene(
        g,
        w,
        h,
        pos >= 0.5 && draft.layout === "Transition" ? 2 : 1,
        pos * draft.len,
      );
    else g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    paintPack(g, draft, w, h, pos * draft.len);
    g.restore();
    if (run) request();
  }
  function request() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(animate);
    }
  }
  function setPlay(on) {
    run = on;
    previous = performance.now();
    playButton.textContent = on ? "Pause" : "Play";
    request();
  }
  playButton.onclick = () => setPlay(!run);
  slider.oninput = () => {
    pos = slider.value / 1000;
    setPlay(false);
  };
  templateControls(draft, sync, request);
  function sync() {
    syncType(draft);
    $("#packScale").value = draft.typeScale || 100;
    $("#packMotion").value = draft.graphicMotion || "Standard";
    kind.value = draft.layout;
    title.value = draft.text;
    detail.value = draft.byline;
    duration.value = draft.len;
    ink.value = draft.color;
    accent.value = draft.accent;
    const wipe = draft.layout === "Transition";
    $("#packWords").hidden = $("#packInk").hidden = wipe;
    $("#packHint").textContent = wipe
      ? "Overlay wipe on sample footage. " +
        (editing
          ? "Keeps its timeline start."
          : "Place the playhead on a cut to centre the wipe.")
      : draft.layout === "Lower third"
        ? "Transparent overlay shown on sample footage."
        : "Full-frame graphic · " + project.ratio;
    for (const b of panel.querySelectorAll("#packShelf button"))
      b.setAttribute("aria-pressed", String(b.dataset.pack === draft.pack));
    $("#packApply").textContent = editing
      ? "Update graphic"
      : "Add to timeline";
    $("#packStarter").hidden = editing;
    $("#packError").textContent = "";
    pos = 0.42;
    setPlay(!reduced);
  }
  for (const [name, config] of Object.entries(designPacks)) {
    const b = document.createElement("button");
    b.dataset.pack = name;
    const art = document.createElement("canvas");
    art.width = 320;
    art.height = 180;
    const brush = art.getContext("2d");
    brush.translate(160, 90);
    paintPack(brush, packClip(name, "Intro", 0), 320, 180, 1.6);
    const label = document.createElement("strong");
    label.textContent = name;
    const genre = document.createElement("small");
    genre.textContent = config.genre;
    b.append(art, label, genre);
    $("#packShelf").append(b);
    b.onclick = () => {
      const old = packClip(draft.pack, draft.layout, 0),
        next = packClip(name, draft.layout, 0);
      if (draft.text === old.text) draft.text = next.text;
      if (draft.byline === old.byline) draft.byline = next.byline;
      draft.pack = name;
      draft.accent = config.accent;
      sync();
    };
  }
  for (const name of Object.keys(packLengths)) kind.add(new Option(name, name));
  kind.onchange = () => {
    const old = packClip(draft.pack, draft.layout, 0),
      next = packClip(draft.pack, kind.value, 0);
    if (draft.text === old.text) draft.text = next.text;
    if (draft.byline === old.byline) draft.byline = next.byline;
    draft.layout = kind.value;
    if (!editing) draft.len = next.len;
    sync();
  };
  for (const [control, key] of [
    [title, "text"],
    [detail, "byline"],
    [ink, "color"],
    [accent, "accent"],
  ]) {
    control.oninput = () => {
      draft[key] = control.value;
      request();
    };
  }
  duration.oninput = () => {
    if (+duration.value >= 0.1 && +duration.value <= 30)
      draft.len = +duration.value;
    request();
  };
  $("#packApply").onclick = () => {
    const error = $("#packError");
    if (!(duration.valueAsNumber >= 0.1 && duration.valueAsNumber <= 30))
      return (error.textContent = "Choose 0.1 to 30 seconds.");
    if (draft.layout !== "Transition" && !draft.text.trim())
      return (error.textContent = "Enter a headline.");
    if (!editing) {
      if (project.graph?.length)
        return (error.textContent =
          "Disable the layer graph before adding a graphics track.");
      draft.at =
        draft.layout === "Transition" ? Math.max(0, t - draft.len / 2) : t;
      draft.track = project.tracks.length - 1;
      if (
        project.tracks[draft.track] !== "Graphics" ||
        project.mute.includes(draft.track) ||
        project.clips.some(
          (c) =>
            c.track === draft.track &&
            c.at < draft.at + draft.len &&
            c.at + c.len > draft.at,
        )
      )
        draft.track++;
      if (draft.track >= 128)
        return (error.textContent = "Timeline track limit reached.");
    }
    checkpoint();
    if (editing) Object.assign(original, draft);
    else {
      if (draft.track === project.tracks.length)
        project.tracks.push("Graphics");
      if (insideSequence) {
        draft.sequence = insideSequence;
        draft.sequenceName = seqName(insideSequence);
      }
      project.clips.push(draft);
    }
    selected = draft.id;
    t = draft.at + draft.len * 0.42;
    $("#modal").close();
    closePanels();
    refresh();
    $("#scroll").scrollTop = $("#scroll").scrollHeight;
  };
  $("#packStarter").onclick = async () => {
    const p = packProject(draft.pack);
    const item = p.clips.find((c) => c.layout === draft.layout) || p.clips[0];
    item.layout = draft.layout;
    item.graphicMotion = draft.graphicMotion;
    item.typeScale = draft.typeScale;
    for (const k of [
      "graphicFont",
      "graphicCaps",
      "graphicSpacing",
      "graphicShadow",
    ])
      item[k] = draft[k];
    item.text = draft.text;
    item.byline = draft.byline;
    item.color = draft.color;
    for (const c of p.clips)
      if (c.graphic === "Motion") c.accent = draft.accent;
    $("#modal").close();
    closePanels();
    await activate(p);
  };
  sync();
}
