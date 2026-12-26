// SPDX-License-Identifier: GPL-3.0-or-later
// Device preferences and review controls are deliberately outside project data.
for (const [key, path] of Object.entries({
  editBack: "M5 5v14M19 5 9 12l10 7z",
  editNext: "M19 5v14M5 5l10 7-10 7z",
  repeatRange:
    "M4 11V8a2 2 0 0 1 2-2h14l-3-3m3 3-3 3M20 13v3a2 2 0 0 1-2 2H4l3 3m-3-3 3-3",
  fitAll: "M3 5v14M21 5v14M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3",
  focusView: "M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M10 8l6 4-6 4z",
  listView: "M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10",
  gridView: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  bigView: "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 5",
  clearRange: "M6 6l12 12M6 18 18 6",
  mediaSearch: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6",
}))
  symbols[key] =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    path +
    '"/></svg>';
function deskButton(id, label, glyph, text = "") {
  const b = document.createElement("button");
  b.id = id;
  b.title = label;
  b.setAttribute("aria-label", label);
  b.innerHTML = icon(glyph) + text;
  return b;
}
const review = { start: null, stop: null, loop: false };
const deskPrefs = {
  thumbs: localStorage.thumbStyle || "gridView",
  density: localStorage.laneSize || "Regular",
  follow: localStorage.followHead !== "off",
  fps: [24, 25, 30, 50, 60].includes(+localStorage.reviewFPS)
    ? +localStorage.reviewFPS
    : 30,
};
let mediaQuery = "",
  mediaFilter = "All",
  mediaOrder = "Imported";
const transport = $(".controls"),
  rail = document.createElement("div");
rail.id = "reviewRail";
transport.before(rail);
rail.innerHTML =
  '<input type="range" id="reviewSeek" min="0" max="1" step="any" value="0" aria-label="Seek timeline"><span id="reviewBand"></span>';
const scrubber = $("#reviewSeek"),
  band = $("#reviewBand"),
  area = $("#scroll");
const firstCut = deskButton("earlierEdit", "Previous cut", "editBack"),
  nextCut = deskButton("laterEdit", "Next cut", "editNext"),
  repeatRange = deskButton("reviewLoop", "Loop playback", "repeatRange"),
  setIn = deskButton("reviewIn", "Mark playback start (I)", "", "I"),
  setOut = deskButton("reviewOut", "Mark playback end (O)", "", "O"),
  clearRange = deskButton("resetRange", "Clear playback range", "clearRange"),
  focusView = deskButton("focusView", "Toggle focus view (F)", "focusView");
const statusBar = document.createElement("div");
statusBar.id = "monitorBar";
$("#stage").before(statusBar);
const total = document.createElement("span");
total.id = "monitorEnd";
const frameRate = document.createElement("select");
frameRate.id = "reviewFPS";
frameRate.setAttribute("aria-label", "Frame stepping rate");
frameRate.title = "Frame stepping only";
for (const n of [24, 25, 30, 50, 60]) frameRate.add(new Option(n + " fps", n));
frameRate.value = deskPrefs.fps;
frameRate.onchange = () => {
  deskPrefs.fps = +frameRate.value;
  localStorage.reviewFPS = deskPrefs.fps;
};
const timeGroup = document.createElement("div");
timeGroup.id = "timeGroup";
timeGroup.append($("#clock"), total);
statusBar.append($("#ratio"), frameRate, timeGroup, focusView, $("#full"));
transport.replaceChildren(
  setIn,
  setOut,
  clearRange,
  firstCut,
  $("#prev"),
  $("#play"),
  $("#next"),
  nextCut,
  repeatRange,
);
for (const b of [$("#prev"), $("#next"), $("#play"), $("#full")])
  b.setAttribute("aria-label", b.title);
function reviewBounds(duration) {
  const a = review.start ?? 0,
    b = Math.min(duration, review.stop ?? duration);
  return a < b ? [a, b] : [0, duration];
}
function reviewDisplay(duration = end()) {
  if (rendering) return;
  const [a, b] = reviewBounds(duration);
  const marked = review.start !== null || review.stop !== null;
  band.hidden = !marked;
  band.style.left = (a / duration) * 100 + "%";
  band.style.width = ((b - a) * 100) / duration + "%";
  clearRange.disabled = !marked;
  for (const [button, state] of [
    [setIn, review.start !== null],
    [setOut, review.stop !== null],
    [repeatRange, review.loop],
  ]) {
    button.classList.toggle("active", state);
    button.setAttribute("aria-pressed", state);
  }
  setIn.title = "Mark playback start (I) · " + fmt(a);
  setOut.title = "Mark playback end (O) · " + fmt(b);
  repeatRange.title = "Loop " + fmt(a) + " – " + fmt(b);
  total.textContent = " / " + fmt(duration);
  scrubber.max = duration;
  const strip = $("#loopStrip");
  if (strip) {
    strip.hidden = !marked;
    strip.style.left = 85 + a * zoom + "px";
    strip.style.width = (b - a) * zoom + "px";
  }
}
function markReview(start) {
  if (!project || rendering) return;
  pause();
  if (start) {
    if (t >= end()) return toast("Choose a start before the end");
    review.start = t;
    if (review.stop <= t) review.stop = null;
  } else {
    if (t <= 0) return toast("Choose an end after the start");
    review.stop = t;
    if (review.start >= t) review.start = null;
  }
  review.loop = true;
  reviewDisplay();
}
function clearReview() {
  review.start = review.stop = null;
  review.loop = false;
  reviewDisplay();
}
function moveReview(value) {
  if (rendering) return;
  if (playing) pause();
  seek(value);
  followCursor(true);
}
function jumpEdit(next) {
  const points = new Set([0, end()]);
  for (const c of project.clips)
    if (!project.mute.includes(c.track)) {
      points.add(c.at);
      points.add(c.at + c.len);
    }
  const sorted = [...points].sort((a, b) => a - b);
  moveReview(
    next
      ? (sorted.find((x) => x > t + 0.0001) ?? end())
      : (sorted.reverse().find((x) => x < t - 0.0001) ?? 0),
  );
}
function followCursor(force = false) {
  if (rendering || (!force && (!deskPrefs.follow || !playing))) return;
  const at = t * zoom,
    visible = area.clientWidth - 85;
  if (at < area.scrollLeft || at > area.scrollLeft + visible - 8)
    area.scrollLeft = Math.max(0, at - visible * 0.22);
}
function stepReview(direction) {
  const fps = deskPrefs.fps;
  moveReview((Math.round(t * fps) + direction) / fps);
}
firstCut.onclick = () => jumpEdit(false);
nextCut.onclick = () => jumpEdit(true);
setIn.onclick = () => markReview(true);
setOut.onclick = () => markReview(false);
clearRange.onclick = clearReview;
repeatRange.onclick = () => {
  review.loop = !review.loop;
  reviewDisplay();
};
focusView.onclick = () => {
  closePanels();
  root.classList.toggle("focusView");
  focusView.classList.toggle("active", root.classList.contains("focusView"));
  lanes();
};
scrubber.oninput = () => moveReview(+scrubber.value);
$("#prev").onclick = () => stepReview(-1);
$("#next").onclick = () => stepReview(1);
function fittedZoom(limit) {
  const ratio = Math.max(1, area.clientWidth - 108) / end();
  return Math.min(limit, ratio < 4 ? ratio : Math.floor(ratio));
}
function fitTimeline() {
  zoom = fittedZoom(220);
  area.scrollLeft = 0;
  lanes();
  $("#tools input").value = zoom;
}
function bindDeskKeys(e, code) {
  if (e.altKey || e.metaKey || e.ctrlKey) return false;
  const run = {
    KeyI: setIn.onclick,
    KeyO: setOut.onclick,
    KeyL: repeatRange.onclick,
    KeyF: focusView.onclick,
    ArrowUp: firstCut.onclick,
    ArrowDown: nextCut.onclick,
    "Shift+ArrowLeft": () => stepReview(-10),
    "Shift+ArrowRight": () => stepReview(10),
    Home: () => moveReview(0),
    End: () => moveReview(end()),
    Backslash: fitTimeline,
    Escape: () => {
      closePanels();
      if (root.classList.contains("focusView")) focusView.click();
    },
  }[code];
  if (!run) return false;
  e.preventDefault();
  run();
  return true;
}
function installBin() {
  const bin = $("#bin"),
    head = bin.previousElementSibling;
  head.className = "binHeading";
  head.textContent = "Project media";
  const badge = document.createElement("small");
  head.append(badge);
  const modes = [];
  for (const [mode, label] of [
    ["gridView", "Grid"],
    ["bigView", "Large thumbnails"],
    ["listView", "List"],
  ]) {
    const button = deskButton("bin" + mode, label, mode);
    modes.push([mode, button]);
    head.append(button);
    button.onclick = () => {
      deskPrefs.thumbs = localStorage.thumbStyle = mode;
      displayMode();
    };
  }
  function displayMode() {
    $("#shelf").dataset.thumbs = deskPrefs.thumbs;
    for (const [mode, b] of modes) {
      b.classList.toggle("active", mode === deskPrefs.thumbs);
      b.setAttribute("aria-pressed", mode === deskPrefs.thumbs);
    }
  }
  displayMode();
  if (!assets.size) {
    const empty = document.createElement("button");
    empty.id = "dropHint";
    empty.innerHTML = icon("folders") + "Drop files here or browse";
    empty.onclick = () => $("#files").click();
    bin.replaceChildren(empty);
    return;
  }
  const controls = document.createElement("div");
  controls.id = "binSearch";
  controls.innerHTML =
    icon("mediaSearch") +
    '<input id="filterMedia" type="search" aria-label="Search media" placeholder="Search media"><select aria-label="Media type" id="mediaKind"><option>All</option><option>Video</option><option>Image</option><option>Audio</option></select><select id="mediaOrder" aria-label="Sort media"><option>Imported</option><option>Name</option><option>Duration</option></select>';
  bin.before(controls);
  const query = $("#filterMedia"),
    kind = $("#mediaKind"),
    order = $("#mediaOrder");
  query.value = mediaQuery;
  kind.value = mediaFilter;
  order.value = mediaOrder;
  const entries = [...assets.values()].map((a) => {
    const el = mediaTile(a),
      info = document.createElement("span");
    el.dataset.kind = a.kind;
    el.querySelector("img").loading = "lazy";
    info.className = "mediaMeta";
    info.textContent =
      a.kind === "image" ? "Image" : fmt(a.len).slice(0, 8).replace(/^00:/, "");
    const title = document.createElement("span");
    title.className = "mediaName";
    title.textContent = a.file.name;
    el.append(info, title);
    return { a, el };
  });
  const matchesRule = smartBin(controls, query, kind, renderBin);
  function renderBin() {
    mediaQuery = query.value;
    mediaFilter = kind.value;
    mediaOrder = order.value;
    const filtered = entries.filter(
      ({ a }) =>
        matchesRule(a) &&
        (mediaFilter === "All" || a.kind === mediaFilter.toLowerCase()) &&
        a.file.name.toLowerCase().includes(mediaQuery.trim().toLowerCase()),
    );
    if (mediaOrder === "Name")
      filtered.sort((a, b) => a.a.file.name.localeCompare(b.a.file.name));
    if (mediaOrder === "Duration") filtered.sort((a, b) => b.a.len - a.a.len);
    bin.replaceChildren(...filtered.map((v) => v.el));
    badge.textContent = filtered.length + "/" + entries.length;
    if (!filtered.length) {
      const clear = document.createElement("button");
      clear.id = "dropHint";
      clear.textContent = "No matches · Clear filters";
      clear.onclick = () => {
        query.value = "";
        kind.value = "All";
        binRule = mediaRules[0];
        $("#collection").value = binRule;
        renderBin();
      };
      bin.append(clear);
    }
  }
  query.oninput = kind.onchange = order.onchange = renderBin;
  renderBin();
}
function applyDeskPrefs() {
  root.dataset.density = deskPrefs.density;
  try {
    localStorage.laneSize = deskPrefs.density;
    localStorage.followHead = deskPrefs.follow ? "on" : "off";
    localStorage.thumbStyle = deskPrefs.thumbs;
    localStorage.reviewFPS = deskPrefs.fps;
  } catch {}
  frameRate.value = deskPrefs.fps;
}
root.dataset.density = deskPrefs.density;
function deskLayouts() {
  const box = document.createElement("section");
  box.id = "deskLayouts";
  box.innerHTML = `<label>Track height<select id="laneSize"><option>Compact</option><option>Regular</option><option>Large</option></select></label>
  <label>Follow playhead<select id="followHead"><option>On</option><option>Off</option></select></label>
  <h3>My workspaces</h3><div class="row"><input id="deskName" class="grow" maxlength="32" placeholder="Layout name" aria-label="Layout name"><button id="saveDesk">Save</button></div>
  <div id="deskList"></div>`;
  $("#remember").before(box);
  dockPreferences();
  toolbarSettings(box);
  const keys = document.createElement("button");
  keys.id = "shortcutMenu";
  keys.className = "wide";
  keys.textContent = "Keyboard shortcuts";
  keys.onclick = shortcutMenu;
  box.before(keys);
  $("#laneSize").value = deskPrefs.density;
  $("#followHead").value = deskPrefs.follow ? "On" : "Off";
  $("#laneSize").onchange = (e) => {
    deskPrefs.density = e.target.value;
    applyDeskPrefs();
  };
  $("#followHead").onchange = (e) => {
    deskPrefs.follow = e.target.value === "On";
    applyDeskPrefs();
  };
  let data = [];
  try {
    const read = JSON.parse(localStorage.namedDesks || "[]");
    if (Array.isArray(read))
      data = read.filter(
        (d) =>
          d && typeof d.name === "string" && Array.isArray(d.dims) && d.prefs,
      );
  } catch {}
  function render() {
    $("#deskList").replaceChildren();
    data.forEach((d) => {
      const row = document.createElement("div");
      row.className = "row";
      const load = document.createElement("button");
      load.className = "grow";
      load.textContent = d.name;
      load.onclick = () => {
        Object.assign(deskPrefs, d.prefs);
        setToolbar(d.toolbar);
        applyDeskPrefs();
        localStorage.previewHeight = d.quality;
        if (d.dock) {
          localStorage.dockPlace = d.dock.place;
          localStorage.dockGroups = d.dock.groups;
          localStorage.workMode = d.dock.mode;
          applyDock();
        }
        applyLayout(d.name, d.dims);
        library();
        size();
        draw();
        $("#modal").close();
      };
      const del = document.createElement("button");
      del.innerHTML = icon("trash-2");
      del.title = "Delete " + d.name;
      del.setAttribute("aria-label", "Delete " + d.name + " workspace");
      del.onclick = () => {
        data = data.filter((entry) => entry !== d);
        persist();
      };
      row.append(load, del);
      $("#deskList").append(row);
    });
  }
  function persist() {
    try {
      localStorage.namedDesks = JSON.stringify(data);
      render();
    } catch {
      toast("Storage full");
    }
  }
  $("#saveDesk").onclick = () => {
    const name = $("#deskName").value.trim();
    if (!name) return $("#deskName").focus();
    if (data.some((d) => d.name === name))
      return toast("Choose a different layout name");
    data.push({
      name,
      dock: {
        place: $("#dockPlace").value,
        mode: localStorage.workMode,
        groups: localStorage.dockGroups || "null",
      },
      prefs: { ...deskPrefs },
      toolbar: toolbarOrder,
      quality: $("#quality").value,
      dims: ["left", "right", "height"].map((k) => localStorage[k] || null),
    });
    $("#deskName").value = "";
    persist();
  };
  render();
}
