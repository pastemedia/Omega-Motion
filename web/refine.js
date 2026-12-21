// SPDX-License-Identifier: GPL-3.0-or-later
async function shotSample(c, graded) {
  const pad = document.createElement("canvas");
  pad.width = 320;
  pad.height = 180;
  const g = pad.getContext("2d", { willReadFrequently: true });
  if (c.kind === "scene") scene(g, 320, 180, c.scene, c.len / 2);
  else {
    let source = assets.get(c.asset).el;
    if (c.kind === "video") {
      source = document.createElement("video");
      source.muted = true;
      source.playsInline = true;
      source.src = assets.get(c.asset).url;
      try {
        const limit = performance.now() + 10000;
        while (!source.readyState && performance.now() < limit && !source.error)
          await wait(15);
        if (!source.readyState) throw Error("Cannot read " + label(c));
        source.currentTime = clamp(
          sourceTime(c, c.len / 2),
          0,
          Math.max(0, source.duration - 0.01),
        );
        while (
          (source.seeking || source.readyState < 2) &&
          performance.now() < limit
        )
          await wait(15);
        if (source.seeking || source.readyState < 2)
          throw Error("Cannot seek " + label(c));
        g.drawImage(source, 0, 0, 320, 180);
      } finally {
        source.removeAttribute("src");
        source.load();
      }
    } else g.drawImage(source, 0, 0, 320, 180);
  }
  if (graded && c.colour)
    g.putImageData(
      colourPixels(g.getImageData(0, 0, 320, 180), c.colour),
      0,
      0,
    );
  return sampleShot(pad);
}
async function batchMatch() {
  const ref = current();
  const visual = (c) =>
    ["scene", "video", "image"].includes(c?.kind) &&
    !c.adjustment &&
    !c.angleHidden;
  if (!visual(ref)) throw Error("Select a reference image or shot");
  const targets = project.clips.filter((c) => c !== ref && visual(c));
  if (!targets.length) throw Error("Add a second shot to match");
  modal(
    "Batch colour match",
    '<p id="batchMessage">Reading reference…</p><div id="matchLevel"></div><div id="matchShots"></div><p>Compares source midpoints with the reference and its Colour studio grade. Applying replaces Colour studio grades on checked shots. Other effects stay in place.</p><button id="batchApply" class="wide primary" disabled>Apply to selected shots</button>',
  );
  const message = $("#batchMessage"),
    grid = $("#matchShots"),
    apply = $("#batchApply");
  const jobs = [];
  const level = rhythmSlider(
    $("#matchLevel"),
    "batchMix",
    "Strength (%)",
    0,
    100,
    1,
    85,
    render,
  );
  function render() {
    for (const job of jobs) {
      job.grade.mix = +level.value;
      const pixels = new ImageData(
        new Uint8ClampedArray(job.sample.pixels.data),
        320,
        180,
      );
      job.canvas
        .getContext("2d")
        .putImageData(colourPixels(pixels, job.grade), 0, 0);
    }
    apply.disabled = !jobs.some((j) => j.check.checked);
  }
  try {
    const reference = await shotSample(ref, true);
    if (!grid.isConnected || !$("#modal").open) return;
    message.textContent = "Reference · " + label(ref);
    grid.append(reference.still);
    for (const c of targets) {
      const shot = await shotSample(c, false);
      if (!grid.isConnected || !$("#modal").open) return;
      const grade = neutralColour();
      grade.curves.splice(1, 3, ...matchCurves(shot, reference));
      const row = document.createElement("label"),
        check = document.createElement("input"),
        preview = document.createElement("canvas");
      check.type = "checkbox";
      check.checked = true;
      check.onchange = () =>
        (apply.disabled = !jobs.some((j) => j.check.checked));
      preview.width = 320;
      preview.height = 180;
      row.append(check, document.createTextNode(label(c)), shot.still, preview);
      grid.append(row);
      jobs.push({ c, sample: shot, grade, check, canvas: preview });
    }
    render();
  } catch (e) {
    message.textContent = e.message;
    return;
  }
  apply.onclick = () => {
    edit(() => {
      for (const job of jobs) if (job.check.checked) job.c.colour = job.grade;
    });
    $("#modal").close();
  };
}
function stabilizerUI() {
  const box = $("#stabilizer");
  box.insertAdjacentHTML(
    "beforeend",
    '<label>Correction<select id="steadyAxis"><option>Both axes</option><option>Horizontal</option><option>Vertical</option></select></label><label><input id="autoCrop" type="checkbox">Auto crop up to 40%</label>',
  );
  rhythmSlider(box, "steadyAmount", "Strength (%)", 0, 100, 1, 85, () => {});
  rhythmSlider(
    box,
    "steadyRadius",
    "Smoothing (samples)",
    1,
    20,
    1,
    5,
    () => {},
  );
  rhythmSlider(box, "steadyZoom", "Crop (%)", 0, 40, 1, 12, () => {});
}
function stabilize(c, keys) {
  const lock = $("#steadyMode").value === "Lock point",
    radius = +$("#steadyRadius").value,
    amount = +$("#steadyAmount").value / 100,
    axis = $("#steadyAxis").value;
  let zoom = 1 + $("#steadyZoom").value / 100;
  if ($("#autoCrop").checked) zoom = 1;
  c.keyframes = keys.map((key, i) => {
    let x = 0,
      y = 0,
      weight = 0;
    for (
      let j = Math.max(0, i - radius);
      j <= Math.min(keys.length - 1, i + radius);
      j++
    ) {
      const w = radius + 1 - Math.abs(i - j);
      x += keys[j].x * w;
      y += keys[j].y * w;
      weight += w;
    }
    return {
      ...key,
      x:
        axis === "Vertical"
          ? c.x
          : c.x + ((lock ? keys[0].x : x / weight) - key.x) * amount * zoom,
      y:
        axis === "Horizontal"
          ? c.y
          : c.y + ((lock ? keys[0].y : y / weight) - key.y) * amount * zoom,
      scale: c.scale * zoom,
      angle: c.angle,
      opacity: c.opacity,
    };
  });
  if ($("#autoCrop").checked) {
    const delta = c.keyframes.reduce(
      (n, k) => Math.max(n, Math.abs(k.x - c.x), Math.abs(k.y - c.y)),
      0,
    );
    zoom = 1 / Math.max(1 / 1.4, 1 - delta / 50);
    for (const k of c.keyframes) {
      k.scale = c.scale * zoom;
      k.x = c.x + (k.x - c.x) * zoom;
      k.y = c.y + (k.y - c.y) * zoom;
    }
  }
  c.smooth = true;
}
function customProfiles(presets, fields, select) {
  const panel = document.createElement("details");
  panel.id = "profiles";
  panel.innerHTML =
    '<summary>My export profiles</summary><p>Save size, aspect ratio, frame rate, bitrate and format on this device.</p><div class="row"><input class="grow" id="profileName" maxlength="36" placeholder="Profile name"><button id="saveProfile">Save</button></div><div id="profileList"></div><small id="profileStatus"></small>';
  $("#estimate").after(panel);
  const status = $("#profileStatus"),
    codec = $("#codec");
  let items = [];
  try {
    const stored = JSON.parse(localStorage.deliveryProfiles || "[]");
    if (Array.isArray(stored))
      items = stored.filter(
        (p) =>
          typeof p?.name === "string" &&
          Array.isArray(p.values) &&
          [540, 720, 1080, 2160].includes(p.values[0]) &&
          [24, 30, 60].includes(p.values[1]) &&
          Number.isFinite(p.values[2]) &&
          p.values[2] >= 1 &&
          p.values[2] <= 80 &&
          [...$("#ratio").options].some((o) => o.value === p.values[3]),
      );
  } catch {}
  function list() {
    $("#profileList").replaceChildren();
    for (const item of items) {
      const key = "My · " + item.name;
      presets[key] = item.values;
      if (![...select.options].some((o) => o.value === key))
        select.add(new Option(key, key));
      const row = document.createElement("div"),
        load = document.createElement("button"),
        del = document.createElement("button");
      row.className = "row";
      load.className = "grow";
      load.textContent =
        item.name + " · " + item.values[0] + "p · " + item.values[1] + " fps";
      load.onclick = () => {
        select.value = key;
        select.onchange();
      };
      del.textContent = "Delete";
      del.onclick = () => {
        if (!save(items.filter((x) => x !== item))) return;
        if (select.value === key) {
          select.value = "Custom";
          select.onchange();
        }
        delete presets[key];
        [...select.options].find((o) => o.value === key)?.remove();
        list();
      };
      row.append(load, del);
      $("#profileList").append(row);
    }
  }
  function save(next) {
    try {
      localStorage.deliveryProfiles = JSON.stringify(next);
      items = next;
      return true;
    } catch {
      status.textContent = "Storage full";
      return false;
    }
  }
  $("#saveProfile").onclick = () => {
    const name = $("#profileName").value.trim();
    if (!name || items.some((x) => x.name === name))
      return (status.textContent = "Choose a unique name");
    const values = fields.map((f) => +f.value);
    if (values[2] < 1 || values[2] > 80)
      return (status.textContent = "Choose 1–80 Mbps");
    values.push(project.ratio, codec.value);
    if (!save([...items, { name, values }])) return;
    list();
    select.value = "My · " + name;
    select.onchange();
    $("#profileName").value = "";
    status.textContent = "Profile saved";
  };
  codec.onchange = () => {
    select.value = "Custom";
    select.onchange();
  };
  list();
  return (value) => {
    status.textContent = "";
    if (!value) return;
    if ([...codec.options].some((o) => o.value === value)) codec.value = value;
    else {
      panel.open = true;
      status.textContent =
        "Saved format unavailable. Check the format before exporting.";
    }
  };
}
function cinemaJoin(g, a, b, style, p, w, h) {
  const peak = Math.sin(Math.PI * p);
  if (style === "Film burn") {
    g.drawImage(a, 0, 0, w, h);
    g.globalAlpha = p;
    g.drawImage(b, 0, 0, w, h);
    const x = w * (p * 1.6 - 0.3),
      glow = g.createRadialGradient(x, h * 0.6, 0, x, h * 0.6, w * 0.92);
    glow.addColorStop(0, "#fff8cc");
    glow.addColorStop(0.34, "#ff8b38");
    glow.addColorStop(1, "#ed244400");
    g.globalCompositeOperation = "screen";
    g.globalAlpha = peak;
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  } else if (style === "Whip pan") {
    const shift = Math.round(p * w);
    g.drawImage(a, -shift, 0, w, h);
    g.drawImage(b, w - shift, 0, w, h);
    g.globalAlpha = 0.16 * peak;
    for (let i = -3; i <= 3; i++)
      if (i) {
        const x = i * w * 0.028 * peak - shift;
        g.drawImage(a, x, 0, w, h);
        g.drawImage(b, w + x, 0, w, h);
      }
  } else if (style === "Letterbox") {
    g.drawImage(p < 0.5 ? a : b, 0, 0, w, h);
    const bar = Math.ceil(h * 0.5 * peak ** 3);
    g.fillStyle = "#07090d";
    g.fillRect(0, 0, w, bar);
    g.fillRect(0, h - bar, w, bar);
  } else {
    g.translate(w / 2, h / 2);
    g.rotate(Math.PI * p * 0.5 - (p >= 0.5 ? Math.PI * 0.5 : 0));
    const scale = 1 + peak * Math.max(w / h, h / w);
    g.scale(scale, scale);
    g.drawImage(p < 0.5 ? a : b, -w / 2, -h / 2, w, h);
  }
}
