// SPDX-License-Identifier: GPL-3.0-or-later
// Build once per playback or offline export. Clip times are immutable for
// this session. Store one entry per clip, even for long overlapping layers.
function renderIndex() {
  const entries = project.clips.map((clip, order) => ({
    clip,
    order,
    start: clip.at,
    stop: clip.at + clip.len,
  }));
  const byClip = new Map(entries.map((e) => [e.clip, e]));
  if (entries.some((e) => e.clip.join)) {
    for (const pair of cutPairs()) {
      const { a, b } = pair;
      if (!b.join) continue;
      const incoming = byClip.get(b),
        outgoing = byClip.get(a);
      // Include held frames on both sides. cutPlan determines exact edges.
      const half = Math.min(b.join.duration, a.len, b.len) / 2;
      incoming.start = b.at - half - 1e-8;
      incoming.pair = pair;
      outgoing.stop = Math.max(outgoing.stop, b.at + half + 1e-8);
    }
  }
  entries.sort((x, y) => x.start - y.start || x.order - y.order);
  // Each midpoint records the latest stop in its balanced subtree.
  function build(lo, hi) {
    if (lo >= hi) return -Infinity;
    const i = (lo + hi) >>> 1;
    return (entries[i].latest = Math.max(
      entries[i].stop,
      build(lo, i),
      build(i + 1, hi),
    ));
  }
  build(0, entries.length);
  function at(time) {
    const visible = [],
      pairs = [];
    function visit(lo, hi) {
      if (lo >= hi || entries[lo].start > time) return;
      const i = (lo + hi) >>> 1,
        e = entries[i];
      if (e.latest <= time) return;
      visit(lo, i);
      if (e.start > time) return;
      if (e.stop > time) {
        visible.push(e);
        if (e.pair) pairs.push(e.pair);
      }
      visit(i + 1, hi);
    }
    visit(0, entries.length);
    const plan = cutPlan(time, pairs);
    visible.sort((a, b) => a.clip.track - b.clip.track || a.order - b.order);
    const layers = visible
      .map((e) => e.clip)
      .filter((c) => plan.get(c) || (time >= c.at && time < c.at + c.len));
    return { plan, layers };
  }
  return { at, duration: end() };
}
