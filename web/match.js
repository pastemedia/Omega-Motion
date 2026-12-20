// SPDX-License-Identifier: GPL-3.0-or-later
// One local still for the editing session. Only ordinary curves enter the project.
let shotReference;

function sampleShot(source) {
  const still = document.createElement("canvas");
  const scale = Math.min(1, 480 / Math.max(source.width, source.height));
  still.width = Math.max(1, Math.round(source.width * scale));
  still.height = Math.max(1, Math.round(source.height * scale));
  const g = still.getContext("2d");
  g.drawImage(source, 0, 0, still.width, still.height);
  const pixels = g.getImageData(0, 0, still.width, still.height);
  const channels = [0, 1, 2].map(() => new Uint32Array(256));
  for (let i = 0; i < pixels.data.length; i += 4)
    for (let j = 0; j < 3; j++) channels[j][pixels.data[i + j]]++;
  const n = still.width * still.height;
  // Trim the outer two percent to reduce sensitivity to specular highlights.
  const stats = channels.map((hist) => {
    let count = 0,
      sum = 0,
      squares = 0;
    hist.forEach((freq, v) => {
      const weight = Math.max(
        0,
        Math.min(count + freq, n * 0.98) - Math.max(count, n * 0.02),
      );
      count += freq;
      sum += weight * v;
      squares += weight * v * v;
    });
    const mean = sum / (0.96 * n);
    return {
      mean,
      spread: Math.sqrt(Math.max(0, squares / (0.96 * n) - mean * mean)),
    };
  });
  return { still, stats, pixels };
}

function matchCurves(source, reference) {
  return source.stats.map(({ mean, spread }, i) => {
    const target = reference.stats[i];
    // Limit contrast changes on flat channels and cap extreme casts.
    const gain = clamp((target.spread + 16) / (spread + 16), 0.72, 1.4);
    const shift = clamp(target.mean - mean, -72, 72);
    return [0, 64, 128, 192, 255].map((v) =>
      clamp(Math.round(mean + shift + (v - mean) * gain), 0, 255),
    );
  });
}

function drawParade(plot, { data, width, height }) {
  const g = plot.getContext("2d");
  g.fillStyle = "#090c14";
  g.fillRect(0, 0, plot.width, plot.height);
  g.font = "16px monospace";
  for (const level of [0, 64, 128, 192, 255]) {
    const y = 270 - level;
    g.fillStyle = "#303543";
    g.fillRect(42, y, 636, 1);
    g.fillStyle = "#acb5c7";
    g.fillText(level, 4, y + 5);
  }
  const bins = new Uint32Array(200 * 256);
  ["#ff626d", "#58ebad", "#64acff"].forEach((color, c) => {
    bins.fill(0);
    const left = 46 + c * 214;
    for (let y = 0, i = c; y < height; y++)
      for (let x = 0; x < width; x++, i += 4)
        bins[Math.floor((x * 200) / width) + 200 * data[i]]++;
    g.fillStyle = color;
    bins.forEach((count, i) => {
      if (!count) return;
      g.globalAlpha = Math.min(1, 0.23 * Math.sqrt(count));
      g.fillRect(left + (i % 200), 269 - Math.floor(i / 200), 1, 2);
    });
    g.globalAlpha = 1;
    g.fillText("RGB"[c], left + 95, 292);
  });
}
