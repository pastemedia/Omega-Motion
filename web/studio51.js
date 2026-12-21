// SPDX-License-Identifier: GPL-3.0-or-later
const compositePads = [];
function compositePad(i, w, h) {
  const pad = (compositePads[i] ??= document.createElement("canvas"));
  if (pad.width !== w) pad.width = w;
  if (pad.height !== h) pad.height = h;
  const g = pad.getContext("2d");
  g.clearRect(0, 0, w, h);
  return g;
}
function validFinish(f) {
  return (
    f &&
    typeof f.invert === "boolean" &&
    typeof f.color === "string" &&
    /^#[0-9a-f]{6}$/i.test(f.color) &&
    Object.entries({
      feather: [0, 60],
      expand: [-60, 60],
      shadow: [0, 100],
      softness: [0, 80],
      x: [-100, 100],
      y: [-100, 100],
    }).every(
      ([k, [min, max]]) => Number.isFinite(f[k]) && f[k] >= min && f[k] <= max,
    )
  );
}
function maskShape(g, c, w, h, local) {
  if (c.mask === "Polygon" && c.polygon)
    traceMask(g, polygonAt(c, local), ([x, y]) => [x * w, y * h]);
  else {
    g.beginPath();
    if (c.mask === "Circle") g.arc(0, 0, Math.min(w, h) / 2, 0, 2 * Math.PI);
    else if (c.mask === "Letterbox") g.rect(-w / 2, -0.37 * h, w, 0.74 * h);
    else return false;
  }
  return true;
}
// Render the matte separately so expansion, inversion and feathering affect
// only the current layer. Distances use a 540-pixel short edge as reference.
function compositeLayer(dest, src, c, w, h, local, transform, opacity) {
  const f = c.finish ?? {},
    k = Math.min(w, h) / 540;
  if (c.mask !== "None") {
    const matte = compositePad(1, w, h);
    matte.save();
    matte.setTransform(transform);
    const active = maskShape(matte, c, w, h, local);
    if (active) {
      matte.fill();
      if (f.expand) {
        matte.lineJoin = "round";
        matte.lineWidth =
          (2 * Math.abs(f.expand) * k) /
          Math.max(0.01, Math.hypot(transform.a, transform.b));
        if (f.expand < 0) matte.globalCompositeOperation = "destination-out";
        matte.stroke();
      }
    }
    matte.restore();
    if (active) {
      src.save();
      src.globalCompositeOperation = f.invert
        ? "destination-out"
        : "destination-in";
      if (f.feather) src.filter = "blur(" + f.feather * k + "px)";
      src.drawImage(matte.canvas, 0, 0);
      src.restore();
    }
  }
  dest.save();
  dest.globalCompositeOperation = c.blend;
  dest.globalAlpha = opacity;
  if (f.shadow) {
    dest.shadowColor =
      f.color +
      Math.round((255 * f.shadow) / 100)
        .toString(16)
        .padStart(2, "0");
    dest.shadowBlur = f.softness * k;
    dest.shadowOffsetX = f.x * k;
    dest.shadowOffsetY = f.y * k;
  }
  dest.drawImage(src.canvas, 0, 0);
  dest.restore();
}
function finishAdjustment(g, c, w, h, local) {
  const src = compositePad(0, w, h),
    m = motion(c, local);
  applyGrade(src, c, w, h, g.canvas);
  const transform = new DOMMatrix()
    .translate(w * (0.5 + m.x / 100), h * (0.5 + m.y / 100))
    .rotate(m.angle)
    .scale(m.scale / 100);
  const fade = c.fade
    ? clamp(Math.min(local, c.len - local) / c.fade, 0, 1)
    : 1;
  compositeLayer(
    g,
    src,
    c,
    w,
    h,
    local,
    transform,
    clamp((fade * m.opacity) / 100, 0, 1),
  );
}
function luminanceMatte(surface, input, mode, amount) {
  const w = input.width,
    h = input.height;
  const m = compositePad(2, w, h);
  m.drawImage(input, 0, 0);
  if (mode.startsWith("Luma")) {
    const image = m.getImageData(0, 0, w, h),
      p = image.data;
    for (let i = 0; i < p.length; i += 4)
      p[i + 3] *= (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]) / 255;
    m.putImageData(image, 0, 0);
  }
  if (mode.endsWith("inverted")) {
    surface.globalCompositeOperation = "destination-out";
    surface.globalAlpha = amount;
  } else {
    // Fill transparent areas proportionally for a true 0–100% matte mix.
    m.globalCompositeOperation = "destination-over";
    m.globalAlpha = 1 - amount;
    m.fillRect(0, 0, w, h);
    m.globalAlpha = 1;
    m.globalCompositeOperation = "source-over";
    surface.globalCompositeOperation = "destination-in";
  }
  surface.drawImage(m.canvas, 0, 0);
}
let activeCompositePreview;
function compositePreview(pad, settings) {
  activeCompositePreview = () => compositePreview(pad, settings);
  draw(undefined, undefined, settings);
  pad.width = canvas.width;
  pad.height = canvas.height;
  pad.getContext("2d").drawImage(canvas, 0, 0);
}
function restoreComposite() {
  $("#modal").addEventListener(
    "close",
    () => {
      activeCompositePreview = undefined;
      compositePads.length = 0;
      if (!rendering && project) draw();
    },
    { once: true },
  );
}
function layerStudio(c) {
  pause();
  if (c.adjustment && project.graph?.length)
    return toast("Disable the layer graph to adjust the combined picture");
  if (t < c.at || t >= c.at + c.len) seek(c.at + Math.min(c.len / 2, 0.5));
  const draft = structuredClone(c);
  const f = (draft.finish ??= {
    feather: 0,
    expand: 0,
    invert: false,
    shadow: 0,
    color: "#101022",
    softness: 18,
    x: 5,
    y: 12,
  });
  modal(
    c.adjustment ? "Adjustment layer" : "Layer effects",
    `<section id="layerLab">
 <div><canvas class="compositeView" id="layerView" aria-label="Composite preview"></canvas><p>Preview at ${fmt(t)}. Edge and shadow distances scale with output resolution.</p><button id="compareLayer">Show original</button></div>
 <div><label>Blend<select id="layerBlend"></select></label><div id="layerMix"></div>
 <label>Mask<select id="layerMask"></select></label>
 <section id="layerEdges"><div id="layerSliders"></div><label>Invert mask<input type="checkbox" id="layerInvert"></label></section>
 <div id="shadowSliders"></div><label>Shadow colour<input type="color" id="layerInk"></label>
 <div class="row"><button id="clearLayer">Clear edges &amp; shadow</button><button class="primary grow" id="saveLayer">Apply</button></div></div></section>`,
  );
  restoreComposite();
  const view = $("#layerView"),
    blend = $("#layerBlend"),
    mask = $("#layerMask"),
    invert = $("#layerInvert"),
    color = $("#layerInk"),
    compare = $("#compareLayer");
  for (const name of layerBlends)
    blend.add(new Option(name === "source-over" ? "Normal" : name, name));
  for (const name of [
    "None",
    "Circle",
    "Letterbox",
    ...(c.polygon ? ["Polygon"] : []),
  ])
    mask.add(new Option(name, name));
  blend.value = c.blend;
  mask.value = c.mask;
  invert.checked = f.invert;
  color.value = f.color;
  function paint(original = false) {
    draft.blend = blend.value;
    draft.mask = mask.value;
    f.color = color.value;
    f.invert = invert.checked;
    $("#layerEdges").hidden = mask.value === "None";
    compare.textContent = original ? "Show changes" : "Show original";
    compositePreview(view, original ? {} : { clip: draft });
  }
  for (const field of [blend, mask, invert, color])
    field.oninput = () => paint();
  compare.onclick = () => paint(compare.textContent === "Show original");
  function slider(parent, obj, key, label, lo, hi) {
    const input = rhythmSlider(
      $(parent),
      "layer-" + key,
      label,
      lo,
      hi,
      1,
      obj[key],
      () => {
        obj[key] = +input.value;
        paint();
      },
    );
  }
  slider("#layerMix", draft, "opacity", "Opacity", 0, 100);
  for (const [key, label, lo, hi] of [
    ["feather", "Feather", 0, 60],
    ["expand", "Expand", -60, 60],
  ])
    slider("#layerSliders", f, key, label, lo, hi);
  for (const [key, label, lo, hi] of [
    ["shadow", "Shadow", 0, 100],
    ["softness", "Blur", 0, 80],
    ["x", "Offset X", -100, 100],
    ["y", "Offset Y", -100, 100],
  ])
    slider("#shadowSliders", f, key, label, lo, hi);
  $("#clearLayer").onclick = () => {
    edit(() => delete c.finish);
    $("#modal").close();
  };
  $("#saveLayer").onclick = () => {
    edit(() =>
      Object.assign(c, {
        finish: f,
        blend: draft.blend,
        mask: draft.mask,
        opacity: draft.opacity,
      }),
    );
    $("#modal").close();
  };
  paint();
}
