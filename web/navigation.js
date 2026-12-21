// SPDX-License-Identifier: GPL-3.0-or-later
const markerColors = ["#ffbd52", "#5ddcca", "#cc9fff", "#ff8391"];
function validMarkers(list) {
  return (
    Array.isArray(list) &&
    list.length <= 1000 &&
    list.every(
      (m) =>
        m &&
        Number.isFinite(m.time) &&
        m.time >= 0 &&
        m.time < 172800 &&
        typeof m.name === "string" &&
        m.name.length <= 80 &&
        markerColors.includes(m.color),
    )
  );
}
function drawMarkers() {
  const duration = end();
  for (const m of project.markers || []) {
    if (m.time > duration) continue;
    const b = document.createElement("button");
    b.className = "cue";
    b.style.left = 85 + zoom * m.time + "px";
    b.style.setProperty("--cue", m.color);
    b.title = m.name + " · " + fmt(m.time);
    b.setAttribute("aria-label", b.title);
    b.onclick = () => goMarker(m);
    $(".ruler").append(b);
  }
}
function goMarker(m) {
  pause();
  seek(m.time);
  const scroller = $("#scroll");
  scroller.scrollLeft = 85 + zoom * t - scroller.clientWidth / 2;
}
function jumpMarker(next) {
  const list = (project.markers || [])
    .filter((m) => m.time <= end())
    .sort((a, b) => a.time - b.time);
  const m = next
    ? list.find((m) => m.time > t + 0.001)
    : list.reverse().find((m) => m.time < t - 0.001);
  if (m) goMarker(m);
  else toast(next ? "No later marker" : "No earlier marker");
}
function markerEditor(existing) {
  pause();
  const list = project.markers || [];
  const m = existing || list.find((x) => Math.abs(x.time - t) < 0.001);
  if (!m && list.length >= 1000) return toast("Marker limit reached");
  modal(
    m ? "Edit marker" : "New marker",
    '<label>Name<input id="cueName" maxlength="80"></label><label>Seconds<input type="number" step=".001" min="0" id="cueTime"></label><label>Colour<select id="cueColor"></select></label><div class="row"><button id="saveCue" class="primary grow">Save marker</button></div><p role="alert" id="cueWarning"></p>',
  );
  const name = $("#cueName"),
    time = $("#cueTime"),
    color = $("#cueColor");
  name.value = m?.name || "Marker " + (list.length + 1);
  time.value = m?.time ?? t;
  time.max = end();
  markerColors.forEach((c, i) =>
    color.add(new Option(["Amber", "Mint", "Violet", "Rose"][i], c)),
  );
  color.value = m?.color || markerColors[0];
  function commit(items) {
    checkpoint();
    project.markers = items.sort((a, b) => a.time - b.time);
    $("#modal").close();
    timeline();
    save();
  }
  $("#saveCue").onclick = () => {
    const value = time.valueAsNumber;
    if (!Number.isFinite(value) || value < 0 || value > end())
      return ($("#cueWarning").textContent =
        "Choose a time inside the project.");
    if (list.some((x) => x !== m && Math.abs(x.time - value) < 0.001))
      return ($("#cueWarning").textContent = "A marker already exists here.");
    const item = {
      name: name.value.trim() || "Marker",
      time: value,
      color: color.value,
    };
    commit([...list.filter((x) => x !== m), item]);
    goMarker(item);
  };
  if (m) {
    const remove = document.createElement("button");
    remove.textContent = "Delete marker";
    remove.onclick = () => commit(list.filter((x) => x !== m));
    $("#saveCue").after(remove);
  }
  name.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      $("#saveCue").click();
    }
  };
  name.select();
}
function markerList() {
  pause();
  modal(
    "Timeline markers",
    '<button class="primary wide" id="newCue">Mark current time · ' +
      fmt(t) +
      '</button><p>M adds a marker. Use [ and ] to jump between markers.</p><div id="cueList"></div>',
  );
  $("#newCue").onclick = () => markerEditor();
  for (const m of project.markers || []) {
    const row = document.createElement("div");
    row.className = "row";
    const go = document.createElement("button"),
      modify = document.createElement("button");
    go.className = "grow";
    go.textContent = fmt(m.time) + " · " + m.name;
    go.style.borderLeft = "4px solid " + m.color;
    go.disabled = m.time > end();
    go.onclick = () => {
      $("#modal").close();
      goMarker(m);
    };
    modify.textContent = "Edit";
    modify.onclick = () => markerEditor(m);
    row.append(go, modify);
    $("#cueList").append(row);
  }
}
let rememberedDelivery;
function deliverySettings() {
  const presets = {
    "Review copy": [540, 24, 2],
    "YouTube HD": [1080, 30, 12, "16:9"],
    "YouTube Shorts": [1080, 60, 16, "9:16"],
    "Reels / TikTok": [1080, 30, 10, "9:16"],
    "Instagram portrait": [1080, 30, 8, "4:5"],
    "Square post": [1080, 30, 8, "1:1"],
    "Social HD": [1080, 30, 8],
    "Instagram Stories": [1080, 30, 8, "9:16"],
    "TikTok action": [1080, 60, 18, "9:16"],
    "LinkedIn feed": [1080, 30, 10, "4:5"],
    "YouTube 4K": [2160, 30, 40, "16:9"],
    "Vertical preview": [720, 30, 4, "9:16"],
    "Square preview": [720, 24, 4, "1:1"],
    "Fast motion": [1080, 60, 16],
    "4K quality": [2160, 30, 40],
  };
  const fields = [$("#resolution"), $("#fps"), $("#rate")];
  fields[0]
    .closest("label")
    .insertAdjacentHTML(
      "beforebegin",
      '<label>Preset<select id="delivery"><option>Custom</option></select></label><p role="status" id="estimate"></p>',
    );
  const select = $("#delivery");
  for (const name of Object.keys(presets)) select.add(new Option(name, name));
  const applyFormat = customProfiles(presets, fields, select);
  const reframe = document.createElement("button");
  reframe.id = "reframe";
  reframe.className = "wide";
  $("#estimate").after(reframe);
  reframe.onclick = () => {
    const name = select.value,
      ratio = presets[name]?.[3];
    if (!ratio) return;
    edit(() => (project.ratio = ratio));
    $("#modal").close();
    toast("Review " + ratio + " framing, then reopen Export");
    rememberedDelivery = name;
  };
  function details() {
    const ratio = presets[select.value]?.[3];
    reframe.hidden = !ratio || ratio === project.ratio;
    reframe.textContent = "Change project to " + ratio + " and review";
    for (const button of all("#start,#queuePreset"))
      button.disabled = !reframe.hidden;
    const [height, fps, rate] = fields.map((f) => +f.value);
    const [w, h] = outputDimensions(height);
    const size = (end() * (clamp(rate, 1, 80) + 0.16)) / 8;
    $("#estimate").textContent =
      w +
      " × " +
      h +
      " · " +
      fps +
      " fps · about " +
      size.toFixed(1) +
      " MB" +
      (w > 4096 || h > 4096 ? " · May exceed encoder limits" : "");
  }
  select.onchange = () => {
    const values = presets[select.value];
    applyFormat(values?.[4]);
    if (values) fields.forEach((f, i) => (f.value = values[i]));
    details();
  };
  for (const field of fields)
    field.oninput = () => {
      select.value = "Custom";
      details();
    };
  select.value = rememberedDelivery || "Social HD";
  rememberedDelivery = null;
  select.onchange();
}
