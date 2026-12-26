// SPDX-License-Identifier: GPL-3.0-or-later
// Inspect decoded Y' before conversion to the editor's SDR canvas. No inferred nits.
async function decodedLevels(frame) {
  const { transfer, primaries, fullRange } = frame.colorSpace;
  const label =
    {
      pq: "PQ · HDR",
      hlg: "HLG · HDR",
      smpte2084: "PQ · HDR",
      "arib-std-b67": "HLG · HDR",
    }[transfer] ||
    transfer ||
    "Unknown transfer";
  const result = {
    label,
    primaries: primaries || "unknown primaries",
    format: frame.format || "unknown format",
  };
  const match = /^(?:I420|I422|I444|NV12)(?:P(10|12))?$/.exec(frame.format);
  if (!match || fullRange == null) return result;
  const bits = Number(match[1] || 8),
    bytes = bits > 8 ? 2 : 1;
  const size = frame.allocationSize();
  if (size > 64 * 1024 * 1024) return result;
  const data = new Uint8Array(size),
    [plane] = await frame.copyTo(data);
  const view = new DataView(data.buffer);
  const { x: ox = 0, y: oy = 0, width, height } = frame.visibleRect;
  const floor = fullRange ? 0 : 16 * 2 ** (bits - 8),
    span = fullRange ? 2 ** bits - 1 : 219 * 2 ** (bits - 8);
  let peak = 0,
    high = 0,
    count = 0;
  const histogram = new Uint32Array(101);
  const step = Math.max(1, Math.ceil(Math.sqrt((width * height) / 300000)));
  for (let y = 0; y < height; y += step) {
    let pos = plane.offset + (oy + y) * plane.stride + ox * bytes;
    for (let x = 0; x < width; x += step, pos += step * bytes) {
      const raw = bytes === 1 ? data[pos] : view.getUint16(pos, true);
      const signal = ((raw - floor) * 100) / span;
      peak = Math.max(peak, signal);
      if (signal >= 90) high++;
      histogram[clamp(Math.round(signal), 0, 100)]++;
      count++;
    }
  }
  return { ...result, peak, high: (high * 100) / count, histogram };
}
function sourceMeter(video, proxy) {
  const info = $("#sourceSignal"),
    plot = $("#sourceBins");
  if (!video) {
    info.textContent = "Select a video clip for decoded source readings.";
    return;
  }
  let revision = 0;
  async function read() {
    if (!info.isConnected || !$("#modal").open) return;
    const rev = ++revision;
    let frame;
    plot.hidden = true;
    try {
      if (video.seeking || video.readyState < 2) {
        info.textContent = "Waiting for decoded frame…";
        return;
      }
      frame = new VideoFrame(video);
      const report = await decodedLevels(frame);
      if (rev !== revision || !info.isConnected) return;
      info.textContent =
        (proxy && video.currentSrc === proxy ? "Proxy · " : "") +
        [report.label, report.primaries, report.format].join(" · ");
      if (!report.histogram) {
        info.textContent += " · Native luma unavailable.";
        return;
      }
      info.textContent +=
        " · Sampled peak " +
        report.peak.toFixed(1) +
        "% · " +
        (report.high > 0 && report.high < 0.05
          ? "<0.1"
          : report.high.toFixed(1)) +
        "% at or above 90%";
      plot.hidden = false;
      const g = plot.getContext("2d"),
        max = Math.max(...report.histogram);
      g.fillStyle = "#0b1120";
      g.fillRect(0, 0, 606, 134);
      report.histogram.forEach((n, i) => {
        g.fillStyle = i >= 90 ? "#f6ac59" : "#67c8ee";
        g.fillRect(i * 6, 106, 5, -100 * Math.sqrt(n / max));
      });
      g.font = "18px monospace";
      g.fillStyle = "#d0d9e8";
      [0, 25, 50, 75, 100].forEach((i) =>
        g.fillText(i + "%", Math.min(552, i * 6), 129),
      );
    } catch {
      info.textContent = frame
        ? (frame.colorSpace.transfer || "Unknown transfer") +
          " · Native samples unavailable."
        : "Decoded video data unavailable.";
    } finally {
      frame?.close();
    }
  }
  read();
  return read;
}
function signalPanel(fields, draft, slider, update, state, video, proxy) {
  fields.innerHTML = `<section id="signalPanel"><h3>Decoded video · HDR check</h3>
  <p id="sourceSignal"></p><canvas hidden id="sourceBins" width="606" height="134" aria-label="Decoded luma histogram"></canvas>
  <p>Signal levels are relative to the decoded range. The browser may tone-map the source. Display reports ${matchMedia("(dynamic-range: high)").matches ? "high dynamic range" : "standard or unknown range"}.</p>
  <h3>SDR preview · 8-bit</h3><p id="sdrLevels"></p>
  <label>Warnings<select id="zebraMode"><option>Off</option><option>Highlights</option><option>Shadows</option><option>Both</option></select></label>
  <div id="limitFields"></div><p>Red stripes mark bright luma and blue marks dark luma. Warnings stay out of exports.</p>
  <h3>Master curve · output levels</h3><div id="tonePoints"></div></section>`;
  const warnings = $("#zebraMode");
  warnings.value = state.mode;
  warnings.onchange = () => {
    state.mode = warnings.value;
    update();
  };
  slider(
    $("#limitFields"),
    "Bright %",
    70,
    100,
    1,
    state.high,
    (v) => (state.high = v),
  );
  slider(
    $("#limitFields"),
    "Dark %",
    0,
    25,
    1,
    state.low,
    (v) => (state.low = v),
  );
  ["Black", "Shadows", "Midtones", "Highlights", "White"].forEach((label, i) =>
    slider(
      $("#tonePoints"),
      label,
      0,
      255,
      1,
      draft.curves[0][i],
      (v) => (draft.curves[0][i] = v),
    ),
  );
  return sourceMeter(video, proxy);
}
function markSignal(g, state) {
  const { width, height } = g.canvas;
  const frame = g.getImageData(0, 0, width, height),
    p = frame.data;
  let bright = 0,
    dark = 0,
    clip = 0;
  for (let i = 0; i < p.length; i += 4) {
    const y = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]) / 2.55;
    const high = y >= state.high - 1e-6,
      low = y <= state.low + 1e-6;
    if (high) bright++;
    if (low) dark++;
    if (Math.max(p[i], p[i + 1], p[i + 2]) === 255) clip++;
    if (
      (high && (state.mode === "Highlights" || state.mode === "Both")) ||
      (low && (state.mode === "Shadows" || state.mode === "Both"))
    ) {
      const j = i / 4;
      if (((j % width) + Math.floor(j / width)) % 14 < 6) {
        p[i] = high ? 255 : 50;
        p[i + 1] = high ? 60 : 145;
        p[i + 2] = high ? 85 : 255;
      }
    }
  }
  const pct = (n) => ((100 * n) / (width * height)).toFixed(1) + "%";
  $("#sdrLevels").textContent =
    "Bright " +
    pct(bright) +
    " · Dark " +
    pct(dark) +
    " · Any channel at 255 " +
    pct(clip);
  if (state.mode !== "Off") g.putImageData(frame, 0, 0);
  return { bright, dark, clip };
}
// Quantile alignment on the same crop in both frames, stored as ordinary curves.
function tonalMatch(source, reference, method, centre) {
  function sample(shot) {
    const { still } = shot;
    if (!centre) return shot;
    const crop = document.createElement("canvas");
    crop.width = Math.max(1, Math.round(still.width * 0.6));
    crop.height = Math.max(1, Math.round(still.height * 0.6));
    crop
      .getContext("2d")
      .drawImage(
        still,
        -Math.floor((still.width - crop.width) / 2),
        -Math.floor((still.height - crop.height) / 2),
      );
    return sampleShot(crop);
  }
  const a = sample(source),
    b = sample(reference);
  if (method === "Balanced") return matchCurves(a, b);
  function quantiles(shot, ch) {
    const data = shot.pixels.data,
      hist = new Uint32Array(256);
    for (let i = 0; i < data.length; i += 4)
      hist[
        ch === -1
          ? Math.round(
              0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2],
            )
          : data[i + ch]
      ]++;
    let idx = 0,
      sum = hist[0];
    return [0.03, 0.25, 0.5, 0.75, 0.97].map((q) => {
      while (sum < (q * data.length) / 4 && idx < 255) sum += hist[++idx];
      return idx;
    });
  }
  const levels = [0, 64, 128, 192, 255];
  return (method === "Luma" ? [-1] : [0, 1, 2]).map((ch) => {
    const x = quantiles(a, ch),
      y = quantiles(b, ch);
    let previous = 0;
    return levels.map((v) => {
      let total = 0,
        weight = 0;
      for (let i = 0; i < x.length; i++) {
        const w = 1 / (400 + (x[i] - v) ** 2);
        total += w * (y[i] - x[i]);
        weight += w;
      }
      previous = clamp(
        Math.round(v + clamp(total / weight, -72, 72)),
        previous,
        255,
      );
      return previous;
    });
  });
}
// Bake original display-referred looks into the same RGB grid as imported .cube files.
function filmCubes() {
  const looks = {
    "Amber dusk": (r, g, b, y) => [
      r * 1.05 + 0.04 * y,
      g * 0.98 + 0.02,
      b * 0.9 + 0.06 * (1 - y),
    ],
    "Coastal teal": (r, g, b, y) => [
      r * 1.1 - 0.07 * (1 - y),
      g + 0.055 * (1 - y),
      b * 0.92 + 0.11 * (1 - y),
    ],
    "Silver print": (r, g, b, y) => {
      const v = 0.04 + 0.93 * y * y * (3 - 2 * y);
      return [v * 1.02, v, v * 0.96 + 0.015];
    },
  };
  const n = 17;
  return Object.fromEntries(
    Object.entries(looks).map(([name, fn], idx) => {
      let data = "";
      for (let z = 0; z < n; z++)
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const r = x / (n - 1),
              g = y / (n - 1),
              b = z / (n - 1);
            data += String.fromCharCode(
              ...fn(r, g, b, 0.2126 * r + 0.7152 * g + 0.0722 * b).map((v) =>
                clamp(Math.round(255 * v), 0, 255),
              ),
            );
          }
      return ["film55_" + idx, { n, data: btoa(data), name }];
    }),
  );
}
// Blend the identity grid into the LUT so other editors can use the selected strength.
function cubeText(cube, strength) {
  const { n } = cube,
    bytes = atob(cube.data),
    amount = strength / 100;
  const rows = ["LUT_3D_SIZE " + n];
  for (let i = 0; i < n ** 3; i++) {
    const row = [];
    for (let channel = 0; channel < 3; channel++) {
      const original = (Math.floor(i / n ** channel) % n) / (n - 1);
      const value = bytes.charCodeAt(i * 3 + channel) / 255;
      row.push((original + (value - original) * amount).toFixed(6));
    }
    rows.push(row.join(" "));
  }
  return rows.join("\n") + "\n";
}
function validCubeLibrary(p) {
  if (
    p.lutFavourites !== undefined &&
    (!Array.isArray(p.lutFavourites) ||
      !p.lutFavourites.every((id) => typeof id === "string"))
  )
    return false;
  if (p.luts === undefined) return true;
  if (!p.luts || typeof p.luts !== "object" || Array.isArray(p.luts))
    return false;
  return Object.values(p.luts).every(
    (c) =>
      c &&
      Number.isInteger(c.n) &&
      c.n >= 2 &&
      c.n <= 65 &&
      (c.name === undefined || typeof c.name === "string") &&
      typeof c.data === "string" &&
      c.data.length === 4 * c.n ** 3 &&
      /^[A-Za-z0-9+/]+$/.test(c.data),
  );
}
