// SPDX-License-Identifier: GPL-3.0-or-later
function validKey(k) {
  return (
    Array.isArray(k.rgb) &&
    k.rgb.length === 3 &&
    k.softness > 0 &&
    !k.mask &&
    [k.black, k.white].every(
      (n) => n === undefined || (Number.isFinite(n) && n >= 0 && n <= 0.49),
    ) &&
    (k.smooth === undefined ||
      (Number.isFinite(k.smooth) && k.smooth >= 0 && k.smooth <= 1)) &&
    [...k.rgb, k.threshold, k.softness, k.spill].every(
      (n) => Number.isFinite(n) && n >= 0 && n <= 1,
    )
  );
}
function keyStudio() {
  const c = current();
  if (!["video", "image"].includes(c?.kind))
    throw Error("Select a video or photo");
  pause();
  const el = media(c).el;
  if (c.kind === "video" && el.readyState < 2)
    throw Error("Seek inside the clip first");
  const key = structuredClone(
    c.chroma || {
      rgb: [0, 1, 0],
      threshold: 0.22,
      softness: 0.16,
      spill: 0.65,
    },
  );
  modal(
    "Chroma key",
    '<p>Tap the source to sample the background. White areas in the matte stay visible.</p><div id="keyPair"><canvas id="keySource"></canvas><canvas id="keyResult"></canvas></div><label>Sample area<select id="keyArea"><option value="1">1 pixel</option><option value="3">3 × 3</option><option value="7">7 × 7</option></select></label><label>Screen colour<input type="color" id="screenColor"></label><label>Preview<select id="keyMode"><option>Cutout</option><option>Matte</option></select></label><div id="keySliders"></div><button class="wide primary" id="applyKey">Apply key</button><button class="wide" id="clearKey">Remove key</button>',
  );
  const raw = $("#keySource"),
    out = $("#keyResult"),
    picker = $("#screenColor");
  const w = el.videoWidth || el.naturalWidth,
    h = el.videoHeight || el.naturalHeight;
  raw.width = out.width = Math.max(1, Math.round((480 * w) / Math.max(w, h)));
  raw.height = out.height = Math.max(1, Math.round((480 * h) / Math.max(w, h)));
  const g = raw.getContext("2d", { willReadFrequently: true }),
    dest = out.getContext("2d");
  g.drawImage(el, 0, 0, raw.width, raw.height);
  function update() {
    picker.value =
      "#" +
      key.rgb
        .map((x) =>
          Math.round(255 * x)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    const image = grade(
      raw,
      { chroma: { ...key, mask: $("#keyMode").value === "Matte" } },
      raw.width,
      raw.height,
    );
    if (!gpu) {
      $("#applyKey").disabled = true;
      return;
    }
    dest.clearRect(0, 0, out.width, out.height);
    dest.drawImage(image, 0, 0);
  }
  raw.onclick = (e) => {
    const box = raw.getBoundingClientRect();
    const radius = +$("#keyArea").value >> 1;
    const x = clamp(
      Math.floor(((e.clientX - box.left) * raw.width) / box.width),
      0,
      raw.width - 1,
    );
    const y = clamp(
      Math.floor(((e.clientY - box.top) * raw.height) / box.height),
      0,
      raw.height - 1,
    );
    const left = Math.max(0, x - radius),
      top = Math.max(0, y - radius);
    const data = g.getImageData(
      left,
      top,
      Math.min(x + radius + 1, raw.width) - left,
      Math.min(y + radius + 1, raw.height) - top,
    ).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4)
      for (let j = 0; j < 3; j++) sum[j] += data[i + j];
    key.rgb = sum.map((v) => v / ((255 * data.length) / 4));
    update();
  };
  picker.oninput = () => {
    key.rgb = picker.value
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16) / 255);
    update();
  };
  $("#keyMode").onchange = update;
  for (const [field, label] of [
    ["threshold", "Tolerance"],
    ["softness", "Edge softness"],
    ["spill", "Spill removal"],
    ["black", "Clip black"],
    ["white", "Clip white"],
    ["smooth", "Smooth edges"],
  ]) {
    const row = document.createElement("label");
    row.innerHTML = label + '<input type="range" max="100"><output></output>';
    const input = row.querySelector("input");
    input.min = field === "softness" ? 1 : 0;
    input.setAttribute("aria-label", label);
    if (field === "black" || field === "white") input.max = 49;
    input.value = Math.round((key[field] ?? 0) * 100);
    input.oninput = () => {
      key[field] = input.value / 100;
      input.nextElementSibling.textContent = input.value + "%";
      update();
    };
    input.nextElementSibling.textContent = input.value + "%";
    $("#keySliders").append(row);
  }
  $("#applyKey").onclick = () => {
    edit(() => {
      c.chroma = key;
      delete c.keyGreen;
    });
    $("#modal").close();
  };
  $("#clearKey").onclick = () => {
    edit(() => {
      delete c.chroma;
      delete c.keyGreen;
    });
    $("#modal").close();
  };
  update();
}
function scopeStudio() {
  modal(
    "Colour scopes",
    '<section id="scopeDesk"><div class="row"><button id="scopePlay">Play</button><input id="scopeSeek" aria-label="Seek timeline position" class="grow" type="range" min="0" step=".001"><output></output></div><div class="row"><label><input id="vectorTargets" type="checkbox" checked>75% targets and skin tone line</label><label>Highlight warning<select id="warnLevel"><option>100</option><option>95</option><option>90</option><option>80</option></select>%</label></div><div id="charts"></div><p id="scopeStats"></p><small>Display RGB · Rec. 709 luma coefficients · Full range, sampled after effects</small></section>',
  );
  const desk = $("#scopeDesk"),
    seekBar = $("#scopeSeek");
  const sample = document.createElement("canvas");
  sample.width = 256;
  sample.height = 144;
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  const charts = [
    "Luma waveform · 0–100%",
    "RGB parade",
    "Vectorscope · Cb / Cr",
    "RGB histogram",
  ].map((name) => {
    const panel = document.createElement("div"),
      chart = document.createElement("canvas");
    chart.width = 360;
    chart.height = 210;
    panel.append(name, chart);
    $("#charts").append(panel);
    return chart.getContext("2d");
  });
  $("#warnLevel").onchange = $("#vectorTargets").onchange = paint;
  seekBar.max = end();
  seekBar.oninput = () => {
    pause();
    seek(+seekBar.value);
    paint();
  };
  $("#scopePlay").onclick = () => {
    play();
    paint();
  };
  let last = -1;
  function paint() {
    seekBar.value = t;
    seekBar.nextElementSibling.textContent = fmt(t);
    $("#scopePlay").textContent = playing ? "Pause" : "Play";
    ctx.drawImage(canvas, 0, 0, 256, 144);
    const data = ctx.getImageData(0, 0, 256, 144).data;
    const [wave, parade, vector, hist] = charts;
    for (const g of charts) {
      g.fillStyle = "#0c1017";
      g.fillRect(0, 0, 360, 210);
      g.strokeStyle = "#313f54";
      g.lineWidth = 1;
      if (g === vector) {
        for (const r of [45, 90]) {
          g.beginPath();
          g.arc(180, 105, r, 0, Math.PI * 2);
          g.stroke();
        }
        g.fillStyle = "#415068";
        g.fillRect(180, 5, 1, 200);
        g.fillRect(80, 105, 200, 1);
      } else
        for (let i = 0; i <= 4; i++) {
          g.fillStyle = "#273648";
          g.fillRect(0, 5 + 50 * i, 360, 1);
        }
    }
    const colors = ["#ff6575", "#5bf8ad", "#659aff"];
    const bins = colors.map(() => new Uint32Array(256));
    let low = 0,
      high = 0;
    const limit = +$("#warnLevel").value;
    let warning = 0,
      clipped = 0;
    wave.fillStyle = "#b4ffdf38";
    vector.fillStyle = "#d1f2ff47";
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2],
        y = 0.2126 * r + 0.7152 * g + 0.0722 * b,
        x = (i / 4) % 256;
      if (y >= limit * 2.55) warning++;
      if (Math.max(r, g, b) === 255) clipped++;
      if (y <= 1) low++;
      if (y >= 254) high++;
      wave.fillRect(x * 1.4, 205 - (y * 200) / 255, 1.4, 1.4);
      vector.fillRect(180 + (b - y) * 0.38, 105 - (r - y) * 0.45, 1.4, 1.4);
      for (let j = 0; j < 3; j++) bins[j][data[i + j]]++;
    }
    const peak = Math.max(...bins.flatMap((b) => Array.from(b)));
    for (let j = 0; j < 3; j++) {
      parade.fillStyle = colors[j] + "44";
      for (let i = 0; i < data.length; i += 4)
        parade.fillRect(
          j * 120 + ((i / 4) % 256) * 0.46,
          205 - (data[i + j] * 200) / 255,
          1,
          1.4,
        );
      hist.fillStyle = colors[j] + "a0";
      bins[j].forEach((v, x) =>
        hist.fillRect(x * 1.4, 205, 1.4, -200 * Math.sqrt(v / peak)),
      );
    }
    if ($("#vectorTargets").checked) vectorGuides(vector);
    wave.fillStyle = "#ffba72";
    wave.fillRect(0, 205 - limit * 2, 360, 1);
    wave.font = "12px Arial";
    wave.fillText(limit + "%", 5, Math.max(17, 201 - limit * 2));
    $("#scopeStats").textContent =
      "Near black " +
      ((low * 400) / data.length).toFixed(1) +
      "% · Near white " +
      ((high * 400) / data.length).toFixed(1) +
      "% · Luma ≥ " +
      limit +
      "%  " +
      ((warning * 400) / data.length).toFixed(1) +
      "% · RGB peak 255  " +
      ((clipped * 400) / data.length).toFixed(1) +
      "%";
  }
  let rafId = 0;
  function kick() {
    if (!rafId && desk.isConnected && $("#modal").open)
      rafId = requestAnimationFrame(loop);
  }
  function loop(now) {
    rafId = 0;
    if (!desk.isConnected || !$("#modal").open) return;
    if (now - last > 160) {
      last = now;
      paint();
    }
    if (playing || $("#scopePlay")?.textContent === "Pause")
      rafId = requestAnimationFrame(loop);
  }
  $("#scopePlay")?.addEventListener("click", () => setTimeout(kick, 0));
  seekBar.addEventListener("input", () => paint());
  paint();
  if (playing) kick();
}
function historyEntry(p, name, slot) {
  const copy = structuredClone(p);
  copy.id = "backup-" + p.id + "-" + slot;
  copy.modified = Date.now();
  copy.name =
    name + " · " + new Date(copy.modified).toLocaleString() + " · " + p.name;
  return copy;
}
async function historyStudio() {
  const source = project;
  modal(
    "Version history",
    '<p>Automatic snapshots rotate through ten slots. Named versions stay until removed. Restoring opens a new copy using the same local media.</p><div class="row"><input class="grow" id="versionName" aria-label="Version name" maxlength="48" placeholder="Version name"><button id="snapshot">Save version</button></div><div id="versions"></div>',
  );
  const list = $("#versions");
  async function populate() {
    const entries = await request(
      store("projects").getAll(
        IDBKeyRange.bound(
          "backup-" + source.id + "-",
          "backup-" + source.id + "-\uffff",
        ),
      ),
    );
    list.replaceChildren();
    for (const entry of entries.sort((a, b) => b.modified - a.modified)) {
      const row = document.createElement("div"),
        restore = document.createElement("button"),
        remove = document.createElement("button");
      row.className = "row";
      restore.className = "grow";
      restore.textContent = entry.name;
      restore.onclick = async () => {
        await activate(structuredClone(entry));
        $("#modal").close();
        toast("Restored as a new project");
      };
      remove.textContent = "Remove";
      remove.onclick = async () => {
        if (remove.textContent === "Remove") {
          remove.textContent = "Confirm";
          return;
        }
        await request(store("projects", true).delete(entry.id));
        await populate();
      };
      row.append(restore, remove);
      list.append(row);
    }
  }
  $("#snapshot").onclick = async () => {
    const name = $("#versionName").value.trim();
    if (!name) return $("#versionName").focus();
    const copy = historyEntry(source, name, uid());
    try {
      await request(store("projects", true).put(copy, copy.id));
      $("#versionName").value = "";
      await populate();
    } catch {
      toast("Storage full. Pack your project now.");
    }
  };
  await populate();
}
async function recoverLast(id) {
  const saved = await request(store("projects").get(id));
  if (restorable(saved)) return saved;
  const copies = await request(
    store("projects").getAll(
      IDBKeyRange.bound("backup-" + id + "-", "backup-" + id + "-\uffff"),
    ),
  );
  const latest = copies
    .filter(restorable)
    .sort((a, b) => b.modified - a.modified)[0];
  if (latest) toast("Recovered the most recent version as a new project");
  return latest;
}
function templateControls(draft, sync, render) {
  const box = document.createElement("details");
  box.id = "templateEditor";
  box.innerHTML =
    '<summary>Template editor</summary><label>Animation<select id="packMotion"><option>Standard</option><option>Quick</option><option>Gentle</option></select></label><label>Type scale<input id="packScale" type="range" min="60" max="130"></label><div class="row"><input class="grow" maxlength="40" id="templateName" placeholder="Template name"><button id="storeTemplate">Save</button></div><div id="templates"></div>';
  $("#packApply").before(box);
  templateType(draft, box, render);
  let items = [];
  try {
    const saved = JSON.parse(localStorage.motionTemplates || "[]");
    if (Array.isArray(saved))
      items = saved.filter((item) => item?.clip && validPack(item.clip));
  } catch {}
  const fields = [
    "pack",
    "layout",
    "text",
    "byline",
    "color",
    "accent",
    "len",
    "graphicMotion",
    "typeScale",
    "graphicFont",
    "graphicCaps",
    "graphicSpacing",
    "graphicShadow",
  ];
  function list() {
    $("#templates").replaceChildren();
    for (const item of items) {
      const row = document.createElement("div"),
        load = document.createElement("button"),
        remove = document.createElement("button");
      row.className = "row";
      load.className = "grow";
      load.textContent = item.name;
      load.onclick = () => {
        for (const key of fields) draft[key] = item.clip[key];
        sync();
      };
      remove.textContent = "Delete";
      remove.onclick = () => {
        items = items.filter((v) => v !== item);
        persist();
      };
      row.append(load, remove);
      $("#templates").append(row);
    }
  }
  function persist() {
    try {
      localStorage.motionTemplates = JSON.stringify(items);
      list();
    } catch {
      toast("Template storage full");
    }
  }
  $("#packMotion").onchange = (e) => {
    draft.graphicMotion = e.target.value;
    render();
  };
  $("#packScale").oninput = (e) => {
    draft.typeScale = +e.target.value;
    render();
  };
  $("#storeTemplate").onclick = () => {
    const name = $("#templateName").value.trim();
    if (!name) return $("#templateName").focus();
    if (items.some((x) => x.name === name))
      return toast("Use another template name");
    const clip = { kind: "text" };
    for (const field of fields) clip[field] = draft[field];
    items.push({ name, clip });
    persist();
    $("#templateName").value = "";
  };
  list();
}
