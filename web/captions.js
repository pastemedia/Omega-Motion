// SPDX-License-Identifier: GPL-3.0-or-later
const captionPresets = {
  Spotlight: {
    animation: "Karaoke",
    accent: "#ffda56",
    plate: true,
    face: "Sans",
  },
  Pulse: { animation: "Pop", accent: "#75ffd2", plate: false, face: "Sans" },
  Editorial: {
    animation: "Rise",
    accent: "#ffffff",
    plate: false,
    face: "Serif",
  },
  Reveal: { animation: "Reveal", accent: "#8cdcff", plate: true, face: "Mono" },
  Bounce: { animation: "Bounce", accent: "#ffb785", plate: true, face: "Sans" },
  Marker: {
    animation: "Underline",
    accent: "#68efd2",
    plate: true,
    face: "Sans",
  },
  Cascade: {
    animation: "Cascade",
    accent: "#d6baff",
    plate: false,
    face: "Serif",
  },
  Neon: { animation: "Glow", accent: "#3af4ff", plate: true, face: "Sans" },
  Stamp: { animation: "Stamp", accent: "#ffab76", plate: false, face: "Serif" },
  Signal: { animation: "Sweep", accent: "#b5ff64", plate: true, face: "Mono" },
  Drift: { animation: "Drift", accent: "#ffb5de", plate: false, face: "Sans" },
  Focus: { animation: "Focus", accent: "#9dfaca", plate: true, face: "Sans" },
  Flip: { animation: "Flip", accent: "#ffb892", plate: false, face: "Sans" },
  Trail: { animation: "Trail", accent: "#7adfff", plate: true, face: "Sans" },
  Classic: { animation: "Still", accent: "#ffffff", plate: true, face: "Sans" },
};
const captionFaces = {
  Sans: "Arial, sans-serif",
  Serif: "Georgia, serif",
  Mono: "monospace",
};
function isCaption(c) {
  return (
    c?.kind === "text" &&
    !c.adjustment &&
    !c.graphic &&
    (c.caption === true || (c.caption === undefined && c.y === 36))
  );
}
function validCaption(c) {
  const s = c.subtitle,
    times = c.wordTimes;
  if (
    s !== undefined &&
    (!s ||
      !Object.hasOwn(captionFaces, s.face) ||
      ![
        "Karaoke",
        "Pop",
        "Rise",
        "Reveal",
        "Still",
        "Bounce",
        "Underline",
        "Cascade",
        "Glow",
        "Stamp",
        "Sweep",
        "Drift",
        "Focus",
        "Flip",
        "Trail",
      ].includes(s.animation) ||
      typeof s.plate !== "boolean" ||
      !/^#[0-9a-f]{6}$/i.test(s.accent))
  )
    return false;
  return (
    times === undefined ||
    (Array.isArray(times) &&
      times.length <= 10000 &&
      times.every(
        (v, i) =>
          Number.isFinite(v) && v >= 0 && (i === 0 || v >= times[i - 1]),
      ))
  );
}
function activeWord(c, local, n) {
  if (c.wordTimes?.length === n) {
    const now = local + c.offset;
    let index = 0;
    while (index + 1 < n && now >= c.wordTimes[index + 1]) index++;
    return { index, elapsed: now - c.wordTimes[index] };
  }
  const duration = c.len / Math.max(1, n),
    index = clamp(Math.floor(local / duration), 0, n - 1);
  return { index, elapsed: local - duration * index };
}
function paintCaption(g, c, w, h, local) {
  const s = c.subtitle;
  const px = (clamp(c.font, 2, 15) * Math.min(w, h)) / 100;
  g.save();
  g.font = "700 " + px + "px " + captionFaces[s.face];
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  const space = g.measureText(" ").width,
    limit = 0.86 * w;
  let count = 0;
  const rows = [];
  for (const line of c.text.split(/\r?\n/)) {
    let row;
    for (const text of line.match(/\S+/gu) || []) {
      const width = Math.min(limit, g.measureText(text).width);
      if (!row || row.width + space + width > limit) {
        row = { width: 0, words: [] };
        rows.push(row);
      }
      row.words.push({ text, width, index: count++ });
      row.width += width + (row.words.length > 1 ? space : 0);
    }
  }
  const { index, elapsed } = activeWord(c, local, count);
  const step = px * 1.32;
  const fit = Math.min(1, (h * 0.24) / (step * Math.max(1, rows.length)));
  g.scale(fit, fit);
  if (s.animation === "Rise") {
    const f = clamp(local / Math.min(0.3, c.len / 3), 0, 1);
    g.translate(0, px * (1 - f) ** 2);
    g.globalAlpha *= f;
  }
  rows.forEach((row, j) => {
    const y = (j - (rows.length - 1) / 2) * step;
    let x = -row.width / 2;
    if (s.plate) {
      g.fillStyle = "rgba(8,10,20,.84)";
      g.beginPath();
      const box = [
        x - 0.32 * px,
        y - 0.61 * px,
        row.width + 0.64 * px,
        1.22 * px,
      ];
      if (g.roundRect) g.roundRect(...box, px * 0.2);
      else g.rect(...box);
      g.fill();
    }
    const rtl = isRTL(c.text);
    if (rtl) x = row.width / 2;
    for (const word of row.words) {
      if (s.animation === "Reveal" && word.index > index) break;
      const hot =
        word.index === index && !["Still", "Rise"].includes(s.animation);
      g.save();
      g.translate(x + ((rtl ? -1 : 1) * word.width) / 2, y);
      const progress = clamp(elapsed / 0.22, 0, 1);
      if (s.animation === "Focus") {
        if (!hot) g.globalAlpha *= 0.44;
        else g.translate(0, -px * 0.12 * Math.sin(progress * Math.PI));
      }
      if (s.animation === "Flip") {
        if (word.index > index) g.globalAlpha = 0;
        if (hot) {
          g.scale(1, Math.sin((progress * Math.PI) / 2));
          g.translate(0, px * 0.4 * (1 - progress));
        }
      }
      if (s.animation === "Trail") {
        const distance = index - word.index;
        if (distance < 0) g.globalAlpha *= 0.25;
        else if (distance > 0)
          g.globalAlpha *= Math.max(0.32, 0.95 - distance * 0.19);
        else g.translate((rtl ? 1 : -1) * px * 0.32 * (1 - progress) ** 2, 0);
      }
      if (hot && s.animation === "Glow") {
        g.shadowColor = s.accent;
        g.shadowBlur = px * (0.18 + 0.32 * Math.sin(progress * Math.PI));
      }
      if (hot && s.animation === "Stamp") {
        g.rotate(-0.12 * (1 - progress));
        g.scale(1 + 0.14 * (1 - progress), 1.4 - 0.4 * progress);
      }
      if (hot && s.animation === "Sweep") {
        g.fillStyle = s.accent;
        g.fillRect(
          rtl ? word.width / 2 - progress * word.width : -word.width / 2,
          -px * 0.54,
          progress * word.width,
          px * 1.08,
        );
      }
      if (s.animation === "Drift") {
        const f = clamp(
          (local - word.index * Math.min(0.09, (c.len * 0.55) / count)) /
            Math.min(0.3, c.len * 0.4),
          0,
          1,
        );
        g.translate((rtl ? 1 : -1) * px * (1 - f) ** 2, 0);
        g.globalAlpha *= f;
      }
      if (hot && s.animation === "Bounce")
        g.translate(0, -px * 0.25 * Math.sin(Math.PI * progress));
      if (hot && s.animation === "Underline") {
        g.fillStyle = s.accent;
        const span = word.width * (0.15 + 0.85 * progress);
        g.fillRect(
          rtl ? word.width / 2 - span : -word.width / 2,
          px * 0.44,
          span,
          0.065 * px,
        );
      }
      if (s.animation === "Cascade") {
        const f = clamp(
          (local - word.index * Math.min(0.065, (c.len * 0.55) / count)) /
            Math.min(0.24, c.len * 0.4),
          0,
          1,
        );
        g.globalAlpha *= f;
        g.translate(0, px * 0.4 * (1 - f) ** 2);
      }
      if (hot && s.animation === "Pop") {
        const scale =
          1 + 0.16 * Math.sin(Math.PI * clamp(elapsed / 0.24, 0, 1));
        g.scale(scale, scale);
      }
      if (!s.plate) {
        g.lineWidth = 0.12 * px;
        g.strokeStyle = "#080914";
        g.strokeText(word.text, 0, 0, word.width);
      }
      const sweep = hot && s.animation === "Sweep";
      g.fillStyle = hot && !sweep ? s.accent : c.color;
      g.fillText(word.text, 0, 0, word.width);
      if (sweep) {
        g.beginPath();
        g.rect(
          rtl ? word.width / 2 - progress * word.width : -word.width / 2,
          -px * 0.54,
          progress * word.width,
          px * 1.08,
        );
        g.clip();
        const rgb = parseInt(s.accent.slice(1), 16);
        g.fillStyle =
          (rgb >> 16) * 0.299 +
            ((rgb >> 8) & 255) * 0.587 +
            (rgb & 255) * 0.114 >
          145
            ? "#10151c"
            : "white";
        g.fillText(word.text, 0, 0, word.width);
      }
      g.restore();
      x += (rtl ? -1 : 1) * (word.width + space);
    }
  });
  g.restore();
}
function captionStudio(createNew = false) {
  pause();
  const lines = project.clips.filter(isCaption).sort((a, b) => a.at - b.at);
  const chosen = current();
  const source =
    createNew === true
      ? null
      : (chosen?.kind === "text" && !chosen.graphic && !chosen.adjustment
          ? chosen
          : null) ||
        lines.find((c) => t >= c.at && t < c.at + c.len) ||
        lines[0];
  const sample = source || {
    ...baseClip("text", t, 2, 3),
    text: "Write your first caption",
    font: 5,
    y: 34,
  };
  modal(
    "Caption studio",
    `<section id="captionPanel">
 <canvas id="captionSample" width="800" height="238" aria-label="Caption animation preview"></canvas>
 <div class="row"><button id="motionToggle" aria-label="Play or pause preview"></button><input type="range" class="grow" id="previewTime" min="0" max="1000" aria-label="Preview time"></div>
 <div id="styleShelf"></div>
 <label>Animation<select id="animationMode"><option>Karaoke</option><option>Pop</option><option>Reveal</option><option>Rise</option><option>Still</option><option>Bounce</option><option>Underline</option><option>Cascade</option><option>Glow</option><option>Stamp</option><option>Sweep</option><option>Drift</option><option>Focus</option><option>Flip</option><option>Trail</option></select></label>
 <label>Typeface<select id="captionFace"><option>Sans</option><option>Serif</option><option>Mono</option></select></label>
 <label>Size<input id="captionSize" type="range" min="2" max="12" step=".2"><output id="sizeValue"></output></label>
 <div class="row"><label>Text<input type="color" id="normalInk"></label><label>Accent<input type="color" id="activeInk"></label><label><input type="checkbox" id="backPlate">Box</label></div>
 <p id="timingInfo"></p>
 <details id="wordEditor" hidden><summary>Word timing · current clip</summary>
 <label>Word<select id="wordChoice"></select></label>
 <label>Start (seconds)<input type="number" step="0.001" min="0" id="wordStart"></label>
 <button id="useTime" class="wide">Set to preview position</button>
 <p role="status" id="wordMessage"></p></details>
 <label id="applyScope">Apply to<select id="captionScope"><option value="one">This clip</option></select></label>
 <button class="wide primary" id="applyCaption">Apply style</button></section>`,
  );
  const panel = $("#captionPanel"),
    sampleCanvas = $("#captionSample"),
    g = sampleCanvas.getContext("2d");
  const slider = $("#previewTime"),
    toggle = $("#motionToggle");
  let local = 0,
    last = performance.now(),
    playingPreview =
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !root.classList.contains("still");
  const read = () => ({
    caption: true,
    font: +$("#captionSize").value,
    color: $("#normalInk").value,
    subtitle: {
      animation: $("#animationMode").value,
      face: $("#captionFace").value,
      plate: $("#backPlate").checked,
      accent: $("#activeInk").value,
    },
  });
  function choose(s) {
    $("#animationMode").value = s.animation;
    $("#captionFace").value = s.face;
    $("#backPlate").checked = s.plate;
    $("#activeInk").value = s.accent;
    local = 0;
    for (const b of all("#styleShelf button"))
      b.setAttribute(
        "aria-pressed",
        String(captionPresets[b.textContent].animation === s.animation),
      );
  }
  $("#animationMode").onchange = () => {
    for (const b of all("#styleShelf button"))
      b.setAttribute("aria-pressed", "false");
  };
  for (const [name, preset] of Object.entries(captionPresets)) {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => choose(preset);
    $("#styleShelf").append(b);
  }
  choose(sample.subtitle || captionPresets.Spotlight);
  $("#normalInk").value = sample.color;
  $("#captionSize").value = sample.font;
  const measured =
    sample.wordTimes?.length > 0 &&
    sample.wordTimes.length === (sample.text.match(/\S+/gu) || []).length;
  $("#timingInfo").textContent = measured
    ? sample.customTimes
      ? "Preview uses custom word timings."
      : "Preview uses speech recognition timings."
    : "Word timing is estimated evenly across this clip.";
  let draftTimes = sample.wordTimes;
  const words = sample.text.match(/\S+/gu) || [];
  if (source && words.length > 1 && words.length <= 1000) {
    const choice = $("#wordChoice"),
      start = $("#wordStart"),
      message = $("#wordMessage");
    $("#wordEditor").hidden = false;
    const offsets = words.map((_, i) =>
      measured
        ? sample.wordTimes[i]
        : sample.offset + (sample.len * i) / words.length,
    );
    words.forEach((word, i) => {
      if (i > 0) choice.add(new Option(i + 1 + " · " + word, i));
    });
    function showWord() {
      const i = +choice.value;
      const value = clamp(offsets[i] - sample.offset, 0, sample.len);
      start.value = value.toFixed(3);
      message.textContent = "The first word starts with the caption.";
      local = value;
      playingPreview = false;
    }
    function updateWord(value) {
      const i = +choice.value,
        point = value + sample.offset;
      if (
        !Number.isFinite(value) ||
        value < 0 ||
        value >= sample.len ||
        point <= offsets[i - 1] ||
        point >= (offsets[i + 1] ?? Infinity)
      ) {
        start.value = clamp(offsets[i] - sample.offset, 0, sample.len).toFixed(
          3,
        );
        message.textContent =
          "Choose a time inside this clip and between adjacent words.";
        return;
      }
      offsets[i] = point;
      draftTimes = offsets.slice();
      local = value;
      playingPreview = false;
      start.value = value.toFixed(3);
      message.textContent = "Timing updated. Apply style to save.";
    }
    choice.onchange = showWord;
    $("#wordEditor").ontoggle = (e) => {
      if (e.target.open && document.activeElement !== start) showWord();
    };
    start.onchange = () => updateWord(start.valueAsNumber);
    $("#useTime").onclick = () => updateWord(local);
  }
  if (!source) {
    $("#applyScope").hidden = true;
    $("#timingInfo").textContent =
      "Add a three-second caption at the playhead. Reopen Word timing to refine it.";
    const field = document.createElement("input");
    field.className = "wide";
    field.placeholder = "Enter caption text";
    field.setAttribute("aria-label", "New caption");
    field.oninput = () => (sample.text = field.value);
    $("#applyScope").before(field);
    $("#applyCaption").textContent = "Add at playhead";
    sample.text = "";
  }
  if (source) {
    const create = document.createElement("button");
    create.className = "wide";
    create.textContent = "New caption at playhead";
    create.onclick = () => captionStudio(true);
    panel.append(create);
  }
  if (lines.length && isCaption(source))
    $("#captionScope").add(
      new Option("All captions (" + lines.length + ")", "all"),
    );
  $("#applyCaption").onclick = () => {
    if (!sample.text.trim()) return toast("Enter caption text");
    const style = read();
    checkpoint();
    if (!source) {
      if (insideSequence) {
        sample.sequence = insideSequence;
        sample.sequenceName = seqName(insideSequence);
      }
      project.clips.push(sample);
    }
    const targets = $("#captionScope").value === "all" ? lines : [sample];
    for (const c of targets) {
      delete c.titleDesign;
      delete c.motionStyle;
      Object.assign(c, structuredClone(style));
    }
    if (draftTimes !== sample.wordTimes) {
      sample.wordTimes = draftTimes;
      sample.customTimes = true;
    }
    selected = sample.id;
    if (t < sample.at || t >= sample.at + sample.len) t = sample.at;
    $("#modal").close();
    refresh();
  };
  toggle.onclick = () => (playingPreview = !playingPreview);
  slider.oninput = () => {
    playingPreview = false;
    local = (sample.len * slider.value) / 1000;
  };
  function tick(now) {
    if (!panel.isConnected || !$("#modal").open) return;
    if (playingPreview) local = (local + (now - last) / 1000) % sample.len;
    last = now;
    slider.value = (1000 * local) / sample.len;
    const label = playingPreview ? "Pause" : "Play";
    if (toggle.textContent !== label) toggle.textContent = label;
    const style = read();
    $("#sizeValue").textContent = style.font + "%";
    g.clearRect(0, 0, 800, 238);
    g.save();
    g.translate(400, 119);
    paintCaption(
      g,
      { ...sample, ...style, wordTimes: draftTimes },
      800,
      800,
      local,
    );
    g.restore();
    requestAnimationFrame(tick);
  }
  tick(last);
}
