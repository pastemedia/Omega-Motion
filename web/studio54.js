// SPDX-License-Identifier: GPL-3.0-or-later
const staggerStyles = ["Cascade", "Spring", "Fan", "Curtain"];
const revealOrders = ["Forward", "Reverse", "Centre out"];
const titleSegmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;
function validStagger(style) {
  return (
    (style.unit === undefined || ["Words", "Letters"].includes(style.unit)) &&
    (style.order === undefined || revealOrders.includes(style.order)) &&
    (style.stagger === undefined ||
      (Number.isFinite(style.stagger) &&
        style.stagger >= 0 &&
        style.stagger <= 85))
  );
}
function validEase54(curve) {
  return (
    Array.isArray(curve) &&
    curve.length === 2 &&
    curve.every((v) => Number.isFinite(v) && v >= -0.5 && v <= 1.5)
  );
}
// Keep joined scripts intact and avoid splitting emoji or combining marks.
function titleUnits(text, unit) {
  if (text.length > 320 || isRTL(text)) return [text];
  if (unit === "Letters" && titleSegmenter && !/[\u0600-\u08ff]/u.test(text))
    return Array.from(titleSegmenter.segment(text), (item) => item.segment);
  return text.split(/(\s+)/u).filter(Boolean);
}
const titleMetrics = new WeakMap();
function paintStaggeredTitle(g, c, size, width, progress) {
  const style = c.titleDesign;
  let metrics = titleMetrics.get(style);
  if (
    !metrics ||
    metrics.text !== c.text ||
    metrics.font !== g.font ||
    metrics.unit !== style.unit
  ) {
    const parts = titleUnits(c.text, style.unit);
    const widths = parts.map((part) => g.measureText(part).width);
    metrics = {
      text: c.text,
      font: g.font,
      unit: style.unit,
      parts,
      widths,
      total: widths.reduce((a, b) => a + b, 0),
    };
    titleMetrics.set(style, metrics);
  }
  const { parts, widths, total } = metrics;
  if (!total || !width) return;
  const n = parts.filter((part) => part.trim()).length,
    delay = (style.stagger ?? 55) / 100;
  let left = -total / 2,
    index = 0;
  g.save();
  g.scale(width / total, 1);
  parts.forEach((part, i) => {
    const advance = widths[i],
      x = left + advance / 2;
    left += advance;
    if (!part.trim()) return;
    let rank = n <= 1 ? 0 : index / (n - 1);
    if (style.order === "Reverse" && n > 1) rank = 1 - rank;
    if (style.order === "Centre out")
      rank =
        n <= 2
          ? 0
          : Math.floor(Math.abs(2 * index - n + 1) / 2) /
            Math.floor((n - 1) / 2);
    index++;
    const f = clamp((progress - delay * rank) / (1 - delay), 0, 1);
    if (!f) return;
    const rest = (1 - f) ** 3;
    g.save();
    g.translate(x, 0);
    g.globalAlpha *= Math.min(1, f * 3);
    if (style.motion === "Cascade") g.translate(0, size * rest);
    if (style.motion === "Fan") {
      g.translate(0, size * 0.55 * rest);
      g.rotate(((x / total) * 1.7 - 0.3) * rest);
    }
    if (style.motion === "Spring") {
      const k = 1 + 2.7 * (f - 1) ** 3 + 1.7 * (f - 1) ** 2;
      g.scale(k, k);
    }
    if (style.motion === "Curtain") {
      g.beginPath();
      g.rect(
        -advance / 2 - size * 0.1,
        -size * 0.7,
        (advance + size * 0.2) * (1 - rest),
        size * 1.4,
      );
      g.clip();
    }
    g.fillText(part, 0, 0);
    g.restore();
  });
  g.restore();
}
function titleControls(draft) {
  const animation = $("#animation"),
    style = draft.titleDesign;
  for (const name of staggerStyles) animation.add(new Option(name, name));
  const group = document.createElement("div");
  group.id = "staggerFields";
  group.innerHTML =
    '<label>Animate<select id="typeUnit"><option>Words</option><option>Letters</option></select></label><label>Order<select id="typeOrder"></select></label><label>Stagger<input type="range" min="0" max="85" id="typeDelay"><output></output></label>';
  for (const name of revealOrders)
    group.querySelector("select#typeOrder").add(new Option(name, name));
  animation.parentElement.after(group);
  style.unit ??= "Words";
  style.order ??= "Forward";
  style.stagger ??= 55;
  function sync() {
    group.hidden = !staggerStyles.includes(style.motion);
    $("#typeDelay").nextElementSibling.textContent = style.stagger + "%";
  }
  sync();
  return sync;
}
function installMotionPresets(c) {
  const button = document.createElement("button");
  button.className = "wide";
  button.id = "motionPresets";
  button.textContent = "Animation presets";
  ($("#ease").closest(".keyMeta") || $("#ease")).after(button);
  button.onclick = () => animationLibrary(c);
}
function animationLibrary(c) {
  pause();
  const key = (time, x, y, scale, angle = 0, opacity = 100, ease = [0, 1]) => ({
    time,
    x,
    y,
    scale,
    angle,
    opacity,
    ease,
  });
  const builtins = [
    { name: "Push in", keys: [key(0, 0, 0, 100), key(1, 0, 0, 125)] },
    {
      name: "Float up",
      keys: [
        key(0, 0, 18, 100, 0, 0, [0.55, 1.5]),
        key(0.35, 0, 0, 100),
        key(1, 0, 0, 100),
      ],
    },
    {
      name: "Swing",
      keys: [
        key(0, -24, 0, 70, -20, 0, [0.55, 1.5]),
        key(0.4, 0, 0, 100),
        key(0.75, 0, 0, 100),
        key(1, 24, 0, 70, 20, 0),
      ],
    },
    {
      name: "Pulse",
      keys: [key(0, 0, 0, 100), key(0.5, 0, 0, 116), key(1, 0, 0, 100)],
    },
  ];
  function valid(p) {
    return (
      p &&
      typeof p.name === "string" &&
      p.name.length <= 32 &&
      Array.isArray(p.keys) &&
      p.keys.length >= 2 &&
      p.keys.length <= 2000 &&
      p.keys.every(
        (k, i) =>
          k &&
          ["x", "y", "scale", "opacity", "angle", "time"].every((field) =>
            Number.isFinite(k[field]),
          ) &&
          k.time >= 0 &&
          k.time <= 1 &&
          (!i || p.keys[i - 1].time <= k.time) &&
          validEase54(k.ease),
      )
    );
  }
  let saved = [];
  try {
    saved = JSON.parse(localStorage.motionShelf || "[]").filter(valid);
  } catch {}
  modal(
    "Animation presets",
    `<section id="motionShelf">
  <canvas width="640" height="300" id="presetStage" aria-label="Transform preview"></canvas>
  <label>Animation<select id="motionChoice"></select></label>
  <p id="motionSummary"></p>
  <button class="primary wide" id="useMotion">Replace transform keys</button>
  <button class="wide" id="deleteMotion">Delete saved preset</button>
  <h3>Save this clip’s motion</h3>
  <p>Save position, rotation, scale, opacity and easing on this device. Timing scales to each clip.</p>
  <div class="row"><input class="grow" id="motionName" aria-label="Preset name" maxlength="32" placeholder="Preset name"><button id="saveMotion">Save</button></div></section>`,
  );
  const select = $("#motionChoice"),
    pad = $("#presetStage"),
    g = pad.getContext("2d"),
    remove = $("#deleteMotion"),
    name = $("#motionName");
  let draft, epoch;
  function choose() {
    const p = [...builtins, ...saved][select.selectedIndex];
    draft = { keyframes: p.keys.map((k) => ({ ...k, time: k.time * c.len })) };
    remove.hidden = select.selectedIndex < builtins.length;
    $("#motionSummary").textContent =
      draft.keyframes.length +
      " keys · " +
      c.len.toFixed(2) +
      " s · Preview loops in 3 s";
    epoch = performance.now();
  }
  function menu(index) {
    select.replaceChildren();
    for (const p of [...builtins, ...saved])
      select.add(new Option(p.name, p.name));
    select.selectedIndex = index;
    choose();
  }
  function persist(next, index) {
    try {
      localStorage.motionShelf = JSON.stringify(next);
    } catch {
      return toast("Storage full");
    }
    saved = next;
    menu(index);
  }
  select.onchange = choose;
  menu(0);
  $("#saveMotion").onclick = () => {
    const label = name.value.trim();
    if (!label) return name.focus();
    if ([...builtins, ...saved].some((p) => p.name === label))
      return toast("Choose a different preset name");
    const preset = {
      name: label,
      keys: c.keyframes.map(({ time, x, y, scale, angle, opacity, ease }) => ({
        time: time / c.len,
        x,
        y,
        scale,
        angle,
        opacity,
        ease: ease || (c.smooth ? c.curve || [0, 1] : [1 / 3, 2 / 3]),
      })),
    };
    if (!valid(preset))
      return toast("Use 2–2000 keys within the clip duration");
    persist([...saved, preset], builtins.length + saved.length);
    name.value = "";
  };
  remove.onclick = () =>
    persist(
      saved.filter((_, i) => i !== select.selectedIndex - builtins.length),
      0,
    );
  $("#useMotion").onclick = () => {
    edit(() => (c.keyframes = structuredClone(draft.keyframes)));
    $("#modal").close();
  };
  function paint(now, once = false) {
    if (!pad.isConnected || !$("#modal").open) return;
    const m = motion(
      draft,
      once ? c.len * 0.5 : (((now - epoch) % 3000) / 3000) * c.len,
    );
    g.fillStyle = "#101827";
    g.fillRect(0, 0, 640, 300);
    g.strokeStyle = "#ffffff13";
    for (let i = 0; i < 640; i += 40) g.strokeRect(i, 0, 40, 300);
    for (let i = 10; i < 300; i += 40) g.strokeRect(0, i, 640, 40);
    g.save();
    g.translate(320 + m.x * 6.4, 150 + m.y * 3);
    g.scale(m.scale / 100, m.scale / 100);
    g.rotate((m.angle * Math.PI) / 180);
    g.globalAlpha = m.opacity / 100;
    const ink = g.createLinearGradient(-90, 0, 90, 50);
    ink.addColorStop(0, "#327af3");
    ink.addColorStop(1, "#9355eb");
    g.fillStyle = ink;
    g.beginPath();
    g.roundRect(-98, -52, 196, 104, 22);
    g.fill();
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.font = "bold 26px Arial";
    g.fillText("Motion", 0, 9);
    g.restore();
    if (!once && !prefersStill()) requestAnimationFrame(paint);
  }
  if (prefersStill()) paint(0, true);
  else requestAnimationFrame(paint);
}

// Save only presentation fields. The wording, playhead and layer stay local to the draft.
function titleStyleShelf() {
  const box = document.createElement("details");
  box.id = "titleStyles";
  box.innerHTML =
    '<summary>My title styles</summary><p>Reuse animation, type and colour on this device. Both lines of text stay unchanged.</p><div class="row"><input id="styleName54" placeholder="Style name" aria-label="Title style name" maxlength="32"><button id="saveTitleStyle">Save</button></div><div id="styleList54"></div>';
  $("#titlePreview").parentElement.append(box);
  const name = $("#styleName54"),
    list = $("#styleList54");
  const fields = [
    "titleAlign",
    "titlePlate",
    "animation",
    "typeUnit",
    "typeOrder",
    "typeDelay",
    "typeface",
    "ink",
    "accent",
    "titleSize",
    "timing",
  ].map((id) => $("#" + id));
  let styles = [];
  try {
    styles = JSON.parse(localStorage.titleStyles54 || "[]").filter(
      (entry) =>
        entry &&
        typeof entry.name === "string" &&
        Array.isArray(entry.values) &&
        entry.values.length === fields.length &&
        entry.values.every((v, i) => {
          const el = fields[i];
          if (el.type === "checkbox") return typeof v === "boolean";
          if (typeof v !== "string") return false;
          const test = el.cloneNode(true);
          test.value = v;
          return test.value === v && v !== "";
        }),
    );
  } catch {}
  function save(next) {
    try {
      localStorage.titleStyles54 = JSON.stringify(next);
    } catch {
      return toast("Storage full");
    }
    styles = next;
    render();
  }
  function render() {
    list.replaceChildren();
    for (const entry of styles) {
      const row = document.createElement("div"),
        load = document.createElement("button"),
        del = document.createElement("button");
      row.className = "row";
      load.className = "grow";
      load.textContent = entry.name;
      del.innerHTML = icon("trash-2");
      del.setAttribute("aria-label", "Delete " + entry.name);
      del.onclick = () => save(styles.filter((item) => item !== entry));
      load.onclick = () => {
        fields.forEach((el, i) => {
          if (el.type === "checkbox") {
            el.checked = entry.values[i];
            el.onchange();
          } else {
            el.value = entry.values[i];
            el.oninput();
          }
        });
        box.open = false;
      };
      row.append(load, del);
      list.append(row);
    }
  }
  $("#saveTitleStyle").onclick = () => {
    const label = name.value.trim();
    if (!label) return name.focus();
    if (styles.some((item) => item.name === label))
      return toast("Choose a different style name");
    save([
      ...styles,
      {
        name: label,
        values: fields.map((el) =>
          el.type === "checkbox" ? el.checked : el.value,
        ),
      },
    ]);
    name.value = "";
  };
  render();
}
