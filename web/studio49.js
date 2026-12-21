// SPDX-License-Identifier: GPL-3.0-or-later
// Refine uncertain portrait pixels using neighbours with similar source colour.
// Keep the model-owned confidence buffer untouched.
function refinePortrait(scores, rgba, strength) {
  const result = scores.slice(),
    mix = strength / 100;
  for (let i = 0; i < scores.length; i++) {
    const score = scores[i];
    if (score < 0.02 || score > 0.98) continue;
    const x = i % 256,
      y = i >> 8,
      k = 4 * i;
    let total = 0,
      sum = 0;
    for (let v = Math.max(0, y - 2); v <= Math.min(255, y + 2); v++) {
      for (let u = Math.max(0, x - 2); u <= Math.min(255, x + 2); u++) {
        const j = 256 * v + u,
          b = 4 * j;
        const delta =
          (rgba[k] - rgba[b]) ** 2 +
          (rgba[k + 1] - rgba[b + 1]) ** 2 +
          (rgba[k + 2] - rgba[b + 2]) ** 2;
        const weight =
          (0.25 + Math.abs(scores[j] - 0.5)) /
          (1 + delta / 1200 + (x - u) ** 2 + (y - v) ** 2);
        total += weight;
        sum += weight * scores[j];
      }
    }
    result[i] = score + mix * (sum / total - score);
  }
  return result;
}

// A good match should lead back to the original detail in the previous frame.
function verifyMatch(before, after, w, h, seed, candidate, radius) {
  if (candidate.score < 40) return candidate;
  const reverse = patchMatch(after, before, w, h, candidate, radius);
  const error = Math.hypot(
    ((seed.x - reverse.x) * w) / 100,
    ((seed.y - reverse.y) * h) / 100,
  );
  if (error > 3 || reverse.score < 40)
    return { ...candidate, score: Math.min(39, reverse.score) };
  return candidate;
}
function smoothTrack(points, amount) {
  if (!amount) return points;
  return points.map((p, i) => {
    if (!i || i === points.length - 1 || p.manual) return p;
    const a = points[i - 1],
      b = points[i + 1],
      k = amount / 400;
    return {
      ...p,
      x: p.x + (a.x + b.x - 2 * p.x) * k,
      y: p.y + (a.y + b.y - 2 * p.y) * k,
    };
  });
}

// Preserve the recogniser's word boundaries for highlighting and SRT export.
function phraseGroups(words, length) {
  const groups = [];
  let line = [],
    chars = 0;
  for (const w of words) {
    if (
      !w.word?.trim() ||
      !Number.isFinite(w.start + w.end) ||
      w.start < 0 ||
      w.end <= w.start ||
      w.start >= length
    )
      continue;
    const prev = line.at(-1),
      size = Array.from(w.word).length;
    if (
      prev &&
      (w.start - prev.end >= 0.42 ||
        /[.!?。！？]$/u.test(prev.word) ||
        line.length >= 7 ||
        chars + 1 + size > 40 ||
        w.end - line[0].start > 3.8)
    ) {
      groups.push(line);
      line = [];
      chars = 0;
    }
    chars += size + (line.length ? 1 : 0);
    line.push(w);
  }
  if (line.length) groups.push(line);
  return groups;
}
function phraseRows(words, length, at) {
  const lines = phraseGroups(words, length);
  return lines
    .map((line, i) => {
      const first = line[0].start;
      const last = Math.min(
        length,
        lines[i + 1]?.[0].start ?? length,
        Math.max(first + 0.32, line.at(-1).end + 0.09),
      );
      return [
        at + first,
        at + last,
        line.map((w) => w.word).join(" "),
        line.map((w) => w.start - first),
      ];
    })
    .filter(([a, b]) => b > a);
}

// Rank complete passages, then restore chronological order in the edit.
function suggestPassages(ranges, query, budget) {
  const tokens = (text) =>
    new Set(
      text
        .normalize("NFKC")
        .toLowerCase()
        .match(/[\p{L}\p{M}\p{N}]+/gu) || [],
    );
  const terms = tokens(query),
    chosen = new Set();
  const ranked = ranges
    .map((r) => {
      const words = tokens(r.words.map((w) => w.word).join(" "));
      const hits = [...terms].filter((term) => words.has(term)).length;
      const confidence =
        r.words.reduce((sum, w) => sum + (w.conf ?? 0.5), 0) / r.words.length;
      return { r, hits, confidence };
    })
    .filter((item) => !terms.size || item.hits);
  ranked.sort(
    (a, b) =>
      b.hits - a.hits || b.confidence - a.confidence || a.r.start - b.r.start,
  );
  let remaining = budget || Infinity;
  for (const { r } of ranked) {
    const duration = r.end - r.start;
    if (duration <= remaining + 1e-7) {
      chosen.add(r);
      remaining -= duration;
    }
  }
  return chosen;
}

// Audition just the chosen transcript interval, without seeking the timeline.
function passagePlayer(pcm) {
  let active;
  function stop() {
    if (!active) return;
    active.node.onended = null;
    active.node.stop();
    active.node.disconnect();
    active.button.textContent = "Listen";
    active = null;
  }
  $("#modal").addEventListener("close", stop, { once: true });
  function control(r) {
    const button = document.createElement("button");
    button.textContent = "Listen";
    button.setAttribute("aria-label", "Preview passage at " + fmt(r.start));
    button.onclick = () => {
      const same = active?.button === button;
      stop();
      if (same) return;
      const samples = pcm.subarray(
        Math.floor(r.start * 16000),
        Math.ceil(r.end * 16000),
      );
      if (!samples.length) return;
      ac.resume();
      const node = ac.createBufferSource();
      node.buffer = ac.createBuffer(1, samples.length, 16000);
      node.buffer.copyToChannel(samples, 0);
      node.connect(ac.destination);
      node.onended = stop;
      active = { button, node };
      button.textContent = "Stop";
      node.start();
    };
    return button;
  }
  return { control, stop };
}
