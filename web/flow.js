// SPDX-License-Identifier: GPL-3.0-or-later
// Estimate local displacement on a reduced luminance grid. Warp both source
// frames at output size, interpolating displacement between block centres.
function flowField(a, b, w, h) {
  const cols = Math.ceil(w / 6) + 1,
    rows = Math.ceil(h / 6) + 1;
  const vectors = new Int8Array(cols * rows * 2);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = clamp(i * 6, 5, w - 6),
        y = clamp(j * 6, 5, h - 6);
      let best = Infinity;
      for (let dy = Math.max(-7, 5 - y); dy <= Math.min(7, h - 6 - y); dy++)
        for (let dx = Math.max(-7, 5 - x); dx <= Math.min(7, w - 6 - x); dx++) {
          let score = 2 * (dx * dx + dy * dy);
          for (let v = -5; v <= 5 && score < best; v += 2) {
            const k = (y + v) * w + x;
            for (let u = -5; u <= 5; u += 2)
              score += Math.abs(a[k + u] - b[k + u + dy * w + dx]);
          }
          if (score < best) {
            best = score;
            const n = 2 * (j * cols + i);
            vectors[n] = dx;
            vectors[n + 1] = dy;
          }
        }
    }
  return { vectors, cols };
}
function flowBlend(first, second, fraction) {
  const { width: w, height: h } = first;
  const small = document.createElement("canvas");
  const r = Math.min(1, 160 / Math.max(w, h));
  const sw = (small.width = Math.max(16, Math.round(w * r))),
    sh = (small.height = Math.max(16, Math.round(h * r)));
  const g = small.getContext("2d", { willReadFrequently: true });
  function luma(src) {
    g.drawImage(src, 0, 0, sw, sh);
    const rgb = g.getImageData(0, 0, sw, sh).data;
    const gray = new Uint8Array(sw * sh);
    for (let i = 0; i < gray.length; i++)
      gray[i] = (rgb[i * 4] + 2 * rgb[i * 4 + 1] + rgb[i * 4 + 2]) >> 2;
    return gray;
  }
  const a = luma(first),
    b = luma(second);
  let change = 0;
  for (let i = 0; i < a.length; i++) change += Math.abs(a[i] - b[i]);
  if (change / a.length > 55) return fraction < 0.5 ? first : second;
  const { vectors, cols } = flowField(a, b, sw, sh);
  const output = document.createElement("canvas");
  output.width = w;
  output.height = h;
  const dest = output.getContext("2d"),
    pixels = dest.createImageData(w, h);
  const data = (src) => src.getContext("2d").getImageData(0, 0, w, h).data;
  const p = data(first),
    q = data(second);
  for (let y = 0; y < h; y++) {
    const gy = (y * sh) / (6 * h),
      iy = Math.floor(gy),
      fy = gy - iy;
    for (let x = 0; x < w; x++) {
      const gx = (x * sw) / (6 * w),
        ix = Math.floor(gx),
        fx = gx - ix;
      const k = (iy * cols + ix) * 2,
        m = k + cols * 2;
      const dx =
        (((vectors[k] * (1 - fx) + vectors[k + 2] * fx) * (1 - fy) +
          (vectors[m] * (1 - fx) + vectors[m + 2] * fx) * fy) *
          w) /
        sw;
      const dy =
        (((vectors[k + 1] * (1 - fx) + vectors[k + 3] * fx) * (1 - fy) +
          (vectors[m + 1] * (1 - fx) + vectors[m + 3] * fx) * fy) *
          h) /
        sh;
      const left =
        4 *
        (clamp(Math.round(y - dy * fraction), 0, h - 1) * w +
          clamp(Math.round(x - dx * fraction), 0, w - 1));
      const right =
        4 *
        (clamp(Math.round(y + dy * (1 - fraction)), 0, h - 1) * w +
          clamp(Math.round(x + dx * (1 - fraction)), 0, w - 1));
      const out = (y * w + x) * 4;
      for (let i = 0; i < 3; i++)
        pixels.data[out + i] =
          p[left + i] * (1 - fraction) + q[right + i] * fraction;
      pixels.data[out + 3] = 255;
    }
  }
  dest.putImageData(pixels, 0, 0);
  return output;
}
const flowFrames = new Map();
async function flowSource(c, video, time) {
  const fps = c.flowFPS,
    index = Math.floor(time * fps + 1e-6),
    fraction = time * fps - index;
  const start = index / fps,
    finish = (index + 1) / fps;
  if (
    fraction < 0.001 ||
    finish >= video.duration ||
    finish >= sourceTime(c, c.len) ||
    start < c.offset - 0.00001
  )
    return video;
  let pair = flowFrames.get(c.id);
  if (!pair || pair.index !== index) {
    const capture = async (stamp) => {
      video.currentTime = Math.min(
        stamp + 0.25 / fps,
        video.duration - 0.00001,
      );
      const limit = performance.now() + 8000;
      while (
        (video.seeking || video.readyState < 2) &&
        performance.now() < limit
      )
        await wait(4);
      if (video.seeking || video.readyState < 2)
        throw Error("Motion frame unavailable");
      const pad = document.createElement("canvas");
      const scale = Math.min(
        1,
        1920 / Math.max(video.videoWidth, video.videoHeight),
      );
      pad.width = Math.round(video.videoWidth * scale);
      pad.height = Math.round(video.videoHeight * scale);
      pad
        .getContext("2d", { willReadFrequently: true })
        .drawImage(video, 0, 0, pad.width, pad.height);
      return pad;
    };
    const first =
      pair?.index === index - 1 ? pair.second : await capture(start);
    pair = { index, first, second: await capture(finish) };
    flowFrames.set(c.id, pair);
  }
  return flowBlend(pair.first, pair.second, fraction);
}
function flowPanel() {
  const c = current();
  if (c?.kind !== "video" || c.freeze) throw Error("Select a moving video");
  modal(
    "Optical flow",
    '<p>Estimate motion between source frames during frame-by-frame MP4 export. Use the original frame rate. Fast motion and occlusions may cause distortion. Preview uses normal playback.</p><label>Source fps<input id="sourceFPS" type="number" min="1" max="240" step=".001"></label><label>Speed<select id="flowRate"><option value="0">Keep speed curve</option><option value=".5">Half speed</option><option value=".25">Quarter speed</option></select></label><p>Changing speed shifts later clips on this track. Motion analysis uses up to 1920 pixels on the long edge. Disable super resolution and privacy masks first.</p><button id="enableFlow" class="wide primary">Enable interpolation</button><button id="disableFlow" class="wide">Disable interpolation</button>',
  );
  $("#sourceFPS").value = c.flowFPS || 30;
  $("#enableFlow").onclick = () => {
    if (c.superResolution || c.privacy)
      return toast("Remove privacy masks and super resolution first");
    const fps = +$("#sourceFPS").value,
      rate = +$("#flowRate").value;
    if (!(fps >= 1 && fps <= 240)) return toast("Check the source frame rate");
    edit(() => {
      if (rate)
        setCurve(
          c,
          [
            [0, rate],
            [1, rate],
          ],
          true,
        );
      c.flowFPS = fps;
    });
    $("#modal").close();
  };
  $("#disableFlow").onclick = () => {
    edit(() => delete c.flowFPS);
    $("#modal").close();
  };
}
