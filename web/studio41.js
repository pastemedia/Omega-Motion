// SPDX-License-Identifier: GPL-3.0-or-later
function frameTrim() {
  const c = current();
  if (!c) return toast("Select a clip to trim");
  pause();
  const fps = deskPrefs.fps,
    limit = Math.floor((c.len - Math.max(0.05, 1 / fps)) * fps + 1e-7);
  if (limit < 1) return toast("This clip is too short to trim");
  const magnetic = project.magnetic && !insideSequence && c.track === 0;
  modal(
    "Frame trim",
    `<p id="trimSubject"></p>
 <div id="cutMeter"><div></div></div>
 <div id="trimSides"></div>
 <label><input type="checkbox" id="pullTrack" checked> Ripple this track</label>
 <p id="trimSummary" role="status"></p>
 <button class="wide primary" id="commitTrim">Apply trim</button>`,
  );
  $("#trimSubject").textContent =
    label(c) + " · " + fps + " fps · " + fmt(c.len);
  const pull = $("#pullTrack"),
    apply = $("#commitTrim"),
    counts = [0, 0];
  pull.disabled = magnetic;
  const following = project.clips.filter(
    (x) =>
      x !== c &&
      x.track === c.track &&
      (x.sequence || null) === (c.sequence || null) &&
      x.at >= c.at + c.len - 1e-6,
  );
  function update() {
    const [a, b] = counts.map((n) => n / fps);
    const meter = $("#cutMeter div");
    meter.style.marginLeft = (a / c.len) * 100 + "%";
    meter.style.width = (1 - (a + b) / c.len) * 100 + "%";
    $("#trimSummary").textContent =
      fmt(c.len - a - b) +
      " remaining · " +
      (magnetic
        ? "Magnetic footage stays connected"
        : pull.checked
          ? following.length + " later clips move earlier"
          : "Keep gaps");
    apply.disabled = !(a + b);
  }
  pull.onchange = update;
  for (const [i, title] of ["Remove from start", "Remove from end"].entries()) {
    const row = document.createElement("section");
    row.innerHTML =
      '<label for="frames' +
      i +
      '">' +
      title +
      ' (frames)</label><div><button>−10</button><button>−1</button><input type="number" min="0" inputmode="numeric" value="0" id="frames' +
      i +
      '"><button>+1</button><button>+10</button></div>';
    $("#trimSides").append(row);
    const input = row.querySelector("input");
    function change(value) {
      counts[i] = clamp(Math.round(value) || 0, 0, limit - counts[1 - i]);
      input.value = counts[i];
      update();
    }
    input.oninput = () => {
      if (input.value !== "") change(+input.value);
    };
    input.onchange = () => change(+input.value);
    input.onfocus = () => input.select();
    row
      .querySelectorAll("button")
      .forEach(
        (b, k) => (b.onclick = () => change(counts[i] + [-10, -1, 1, 10][k])),
      );
  }
  apply.onclick = () => {
    if (current() !== c) return;
    const [a, b] = counts.map((n) => n / fps),
      stop = c.len - b;
    edit(() => {
      const slice = {
        offset: sourceTime(c, a),
        speed: clipRate(c, a),
        ...rateSlice(c, a, stop),
      };
      if (pull.checked) {
        for (const x of following) {
          x.at -= a + b;
          if (x.anchor) x.anchor.offset -= a + b;
        }
      } else c.at += a;
      if (c.anchor) c.anchor.offset += pull.checked ? 0 : a;
      if (c.beats)
        c.beats = c.beats.filter((n) => n >= a && n < stop).map((n) => n - a);
      const nextLen = stop - a;
      c.keyframes = c.keyframes
        .map((k) => ({ ...k, time: k.time - a }))
        .filter((k) => k.time >= 0 && k.time <= nextLen);
      Object.assign(c, slice, { len: nextLen });
      t = c.at;
    });
    $("#modal").close();
  };
  update();
}
