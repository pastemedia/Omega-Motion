// SPDX-License-Identifier: GPL-3.0-or-later
// Keep member clips in the render plan. The parent timeline collapses each sequence.
let insideSequence = null;
function validSequences(p) {
  const tree = p.sequenceTree;
  if (tree === undefined) return true;
  if (!tree || typeof tree !== "object" || Array.isArray(tree)) return false;
  for (const [id, item] of Object.entries(tree)) {
    if (!id || !item || typeof item.name !== "string" || item.name.length > 48)
      return false;
    let node = item,
      depth = 1;
    while (node.parent !== null) {
      if (
        typeof node.parent !== "string" ||
        !Object.hasOwn(tree, node.parent) ||
        ++depth > 8
      )
        return false;
      node = tree[node.parent];
      if (!node) return false;
    }
  }
  return true;
}
function seqInfo(id) {
  return id && Object.hasOwn(project.sequenceTree || {}, id)
    ? project.sequenceTree[id]
    : null;
}
function seqName(id) {
  return (
    seqInfo(id)?.name ||
    project.clips.find((c) => c.sequence === id)?.sequenceName ||
    "Sequence"
  );
}
function pathFor(id) {
  const path = [];
  while (id && path.length < 8) {
    path.unshift(id);
    id = seqInfo(id)?.parent;
  }
  return path;
}
function compoundMenu() {
  if (pathFor(insideSequence).length >= 8)
    return toast("Maximum nesting depth reached");
  modal(
    "Compound clip",
    '<p>Choose two or more layers on this timeline. Open the compound to edit its layers or create a nested sequence.</p><input class="wide" id="seqName" maxlength="48" placeholder="Sequence name"><div id="members"></div><button id="nest" class="wide primary">Create compound</button>',
  );
  const options = [];
  for (const c of project.clips.filter(
    (c) => (c.sequence || null) === insideSequence,
  )) {
    const row = document.createElement("label"),
      check = document.createElement("input");
    check.type = "checkbox";
    check.checked = c.at <= t && t < c.at + c.len;
    row.append(check, document.createTextNode(fmt(c.at) + " · " + label(c)));
    $("#members").append(row);
    options.push([check, c]);
  }
  $("#nest").onclick = () => {
    const members = options
      .filter(([check]) => check.checked)
      .map(([, c]) => c);
    if (members.length < 2) return toast("Select at least two clips");
    const id = uid(),
      name = $("#seqName").value.trim() || "Sequence";
    $("#modal").close();
    edit(() => {
      project.magnetic = false;
      selected = null;
      project.sequenceTree ??= {};
      if (insideSequence && !seqInfo(insideSequence))
        Object.defineProperty(project.sequenceTree, insideSequence, {
          value: { name: seqName(insideSequence), parent: null },
          enumerable: true,
          configurable: true,
          writable: true,
        });
      project.sequenceTree[id] = { name, parent: insideSequence };
      for (const c of members) {
        c.sequence = id;
        c.sequenceName = name;
      }
    });
  };
}
function leaveSequence(unpack = false) {
  const id = insideSequence;
  insideSequence = seqInfo(id)?.parent || null;
  selected = null;
  if (unpack)
    edit(() => {
      for (const c of project.clips)
        if (c.sequence === id) {
          if (insideSequence) {
            c.sequence = insideSequence;
            c.sequenceName = seqName(insideSequence);
          } else {
            delete c.sequence;
            delete c.sequenceName;
          }
        }
      for (const item of Object.values(project.sequenceTree || {}))
        if (item.parent === id) item.parent = insideSequence;
      if (project.sequenceTree) delete project.sequenceTree[id];
    });
  else refresh();
}
function sequenceTools(btn) {
  if (!insideSequence) return;
  if (
    !project.clips.some((c) => pathFor(c.sequence).includes(insideSequence))
  ) {
    insideSequence = null;
    return;
  }
  const parent = seqInfo(insideSequence)?.parent;
  btn(
    "layers",
    parent ? "Return to parent sequence" : "Return to main timeline",
    () => leaveSequence(),
    parent ? "Parent" : "Main timeline",
  );
  const crumb = btn("layers", "Open main timeline", () => {
    insideSequence = null;
    selected = null;
    refresh();
  });
  crumb.textContent = pathFor(insideSequence).map(seqName).join(" › ");
  crumb.className = "sequencePath";
  btn("plus", "Nest layers", compoundMenu, "Nest");
  btn("layers", "Unpack compound", () => leaveSequence(true), "Unpack");
}
function sequenceBlocks(box) {
  const groups = new Map();
  for (const clip of project.clips) {
    if (!clip.sequence) continue;
    const path = pathFor(clip.sequence);
    if (insideSequence && !path.includes(insideSequence)) continue;
    const child = path[insideSequence ? path.indexOf(insideSequence) + 1 : 0];
    if (!child) continue;
    if (!groups.has(child)) groups.set(child, []);
    groups.get(child).push(clip);
  }
  for (const [id, clips] of groups) {
    const row = document.createElement("div");
    row.className = "lane compoundLane";
    row.innerHTML = "<b>Sequence</b>";
    box.append(row);
    const at = Math.min(...clips.map((c) => c.at)),
      len = Math.max(...clips.map((c) => c.at + c.len)) - at;
    const b = document.createElement("button");
    b.className = "clip compound";
    b.style.left = 85 + zoom * at + "px";
    b.style.width = Math.max(16, len * zoom) + "px";
    b.textContent = "▤ " + seqName(id) + " · " + clips.length;
    b.title = "Open sequence or drag to move all layers";
    b.onpointerdown = (e) => {
      pause();
      b.setPointerCapture(e.pointerId);
      let delta = 0;
      b.onpointermove = (v) => {
        delta = Math.max(-at, (v.clientX - e.clientX) / zoom);
        b.style.left = 85 + (at + delta) * zoom + "px";
      };
      b.onpointercancel = () => lanes();
      b.onpointerup = () => {
        if (Math.abs(delta * zoom) < 5) {
          b.style.left = 85 + zoom * at + "px";
          return;
        }
        checkpoint();
        project.magnetic = false;
        for (const c of clips) c.at += delta;
        refresh();
      };
    };
    b.onclick = () => {
      if (!b.isConnected) return;
      insideSequence = id;
      selected = clips.find((c) => c.sequence === id)?.id;
      t = at;
      refresh();
    };
    row.append(b);
  }
}
function multicam() {
  const clips = project.clips.filter(
    (c) =>
      c.kind === "video" &&
      !project.mute.includes(c.track) &&
      c.at <= t &&
      t < c.at + c.len,
  );
  if (clips.length < 2)
    throw Error("Stack at least two videos at the playhead");
  const start = t,
    stop = Math.min(...clips.map((c) => c.at + c.len));
  if (stop - start < 0.05) throw Error("Move earlier in the overlap");
  modal(
    "Multicam",
    '<p>Scrub the overlap and tap an angle to mark a cut. Audio stays continuous on all tracks.</p><div class="row"><button id="rollAngles">Play angles</button><span>1–9 switch · Space pauses</span></div><div id="angles" class="grid"></div><label><input id="angleTime" type="range" step=".001"><output></output></label><div id="switches"></div><button class="primary wide" id="applyAngles">Apply cuts</button>',
  );
  const slider = $("#angleTime"),
    cuts = [];
  slider.min = start;
  slider.max = stop - 0.04;
  slider.value = start;
  const videos = clips.map((c, i) => {
    const b = document.createElement("button"),
      v = document.createElement("video");
    v.src = assets.get(c.asset).proxy || assets.get(c.asset).url;
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    b.append(v, document.createTextNode(i + 1 + " · " + label(c)));
    $("#angles").append(b);
    b.onclick = () => {
      const time = +slider.value;
      const near = cuts.findIndex((x) => Math.abs(x.time - time) < 0.04);
      if (near >= 0) cuts.splice(near, 1);
      cuts.push({ time, i });
      cuts.sort((a, b) => a.time - b.time);
      update();
    };
    return v;
  });
  function update() {
    const time = +slider.value;
    slider.nextElementSibling.textContent = fmt(time);
    videos.forEach((v, i) => {
      if (!v.seeking || !running)
        v.currentTime = sourceTime(clips[i], time - clips[i].at);
      v.parentElement.classList.toggle(
        "active",
        cuts.filter((x) => x.time <= time).at(-1)?.i === i,
      );
    });
    $("#switches").replaceChildren();
    cuts.forEach((cut, index) => {
      const b = document.createElement("button");
      b.textContent = fmt(cut.time) + " · " + (cut.i + 1) + " ×";
      b.onclick = () => {
        cuts.splice(index, 1);
        update();
      };
      $("#switches").append(b);
    });
    $("#applyAngles").disabled = !cuts.length;
  }
  const roll = $("#rollAngles"),
    dialog = $("#modal");
  let running = false,
    frame,
    origin;
  function halt() {
    running = false;
    cancelAnimationFrame(frame);
    roll.textContent = "Play angles";
  }
  function tick() {
    if (!dialog.open || !slider.isConnected) return halt();
    const next = (performance.now() - origin) / 1000;
    slider.value = next;
    if (next >= +slider.max) halt();
    else frame = requestAnimationFrame(tick);
    update();
  }
  roll.onclick = () => {
    if (running) {
      halt();
      update();
      return;
    }
    if (+slider.value >= +slider.max) slider.value = start;
    running = true;
    roll.textContent = "Pause angles";
    origin = performance.now() - 1000 * slider.value;
    tick();
  };
  function keys(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (e.code === "Space") {
      e.preventDefault();
      roll.click();
    }
    if (/^[1-9]$/.test(e.key)) videos[+e.key - 1]?.parentElement.click();
  }
  dialog.addEventListener("keydown", keys);
  // A queued close event may belong to the previous tool sharing this dialog.
  function dispose() {
    if (dialog.open && slider.isConnected) return;
    $("#modal").removeEventListener("close", dispose);
    halt();
    dialog.removeEventListener("keydown", keys);
    for (const v of videos) {
      v.removeAttribute("src");
      v.load();
    }
  }
  $("#modal").addEventListener("close", dispose);
  slider.oninput = () => {
    halt();
    update();
  };
  update();
  $("#applyAngles").onclick = () => {
    $("#modal").close();
    edit(() => {
      project.magnetic = false;
      clips.forEach((c, index) => {
        const original = structuredClone(c);
        const points = [
          ...new Set([c.at, ...cuts.map((x) => x.time), stop, c.at + c.len]),
        ].sort((a, b) => a - b);
        for (let j = 0; j < points.length - 1; j++) {
          const at = points[j],
            a = at - original.at,
            b = points[j + 1] - original.at;
          const part = j ? structuredClone(original) : c;
          if (j) {
            part.id = uid();
            delete part.join;
            part.transition = "None";
            project.clips.push(part);
          }
          Object.assign(
            part,
            {
              at,
              len: b - a,
              offset: sourceTime(original, a),
              speed: clipRate(original, a),
            },
            rateSlice(original, a, b),
          );
          part.keyframes.forEach((k) => (k.time -= a));
          if (original.beats)
            part.beats = original.beats
              .filter((x) => x >= a && x < b)
              .map((x) => x - a);
          const cut = cuts.find((x) => x.time === at);
          if (cut) {
            part.angleHidden = cut.i !== index;
            if (!part.angleHidden) selected = part.id;
          }
        }
      });
      t = cuts.at(-1).time;
    });
  };
}
function paintTitle(g, c, w, h, local) {
  const style = c.titleDesign,
    span = Math.min(c.len / 2, style.duration);
  const f = clamp(Math.min(local, c.len - local) / span, 0, 1),
    ease = (1 - f) ** 3;
  g.save();
  g.globalAlpha *= 1 - ease;
  if (style.motion === "Rise") g.translate(0, ease * h * 0.14);
  if (style.motion === "Pop") g.scale(1 - ease * 0.55, 1 - ease * 0.55);
  const size = (Math.min(w, h) * c.font) / 100;
  g.font =
    "700 " +
    size +
    "px " +
    (style.face === "Serif"
      ? "Georgia,serif"
      : style.face === "Mono"
        ? "monospace"
        : "Arial");
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = c.color;
  const width = Math.min(w * 0.88, g.measureText(c.text).width);
  const anchor = style.align === "Left" ? -1 : style.align === "Right" ? 1 : 0;
  g.translate(anchor * (w * 0.44 - width / 2), style.detail ? -size * 0.33 : 0);
  if (style.motion === "Slide") g.translate(-w * 0.22 * ease, 0);
  if (style.motion === "Reveal") {
    g.beginPath();
    g.rect(-width / 2, -size, width * (1 - ease), size * 3);
    g.clip();
  }
  if (style.plate) {
    g.fillStyle = "#080e1fde";
    g.fillRect(
      -width / 2 - size * 0.3,
      -size * 0.69,
      width + size * 0.6,
      size * (style.detail ? 2.35 : 1.55),
    );
    g.fillStyle = c.color;
  }
  if (staggerStyles.includes(style.motion))
    paintStaggeredTitle(g, c, size, width, f);
  else g.fillText(c.text, 0, 0, w * 0.88);
  if (style.detail) {
    g.font = "600 " + size * 0.38 + "px Arial";
    g.fillText(style.detail, 0, size * 1.2, width);
  }
  g.fillStyle = style.accent;
  g.fillRect(
    -width / 2,
    size * 0.72,
    width * (1 - ease),
    Math.max(2, size * 0.055),
  );
  g.restore();
}
function titleDesigner() {
  const old = current()?.titleDesign ? current() : null;
  const draft = old
    ? structuredClone(old)
    : {
        ...baseClip("text", t, 2, 4),
        text: "Your story",
        font: 10,
        transition: "None",
        titleDesign: {
          motion: "Rise",
          face: "Sans",
          duration: 0.6,
          accent: "#5ca7ff",
        },
      };
  modal(
    "Title designer",
    '<section id="titleWorkspace"><div><canvas id="titlePreview" width="640" height="360"></canvas><div class="row"><button id="titlePlay">Pause</button><input type="range" min="0" max="1000" aria-label="Title preview time" id="titleSeek" class="grow"><output id="titleStamp"></output></div></div><div><input id="headline" class="wide" maxlength="160" aria-label="Headline"><input class="wide" id="titleDetail" maxlength="120" placeholder="Supporting line" aria-label="Supporting line"><label>Alignment<select id="titleAlign"><option>Centre</option><option>Left</option><option>Right</option></select></label><label><input type="checkbox" id="titlePlate">Background plate</label><label>Animation<select id="animation"><option>Slide</option><option>Reveal</option><option>Rise</option><option>Pop</option><option>Fade</option></select></label><label>Typeface<select id="typeface"><option>Sans</option><option>Serif</option><option>Mono</option></select></label><label>Text<input id="ink" type="color"></label><label>Underline<input id="accent" type="color"></label><label>Size<input id="titleSize" type="range" min="3" max="30"></label><label>Entrance / exit (s)<input id="timing" type="range" min=".1" max="2" step=".1"></label><button id="makeTitle" class="wide primary"></button></div></section>',
  );
  const preview = $("#titlePreview"),
    g = preview.getContext("2d");
  const [w, h] = outputDimensions(360);
  preview.width = w;
  preview.height = h;
  const plate = $("#titlePlate");
  plate.checked = !!draft.titleDesign.plate;
  plate.onchange = () => {
    draft.titleDesign.plate = plate.checked;
    schedule();
  };
  draft.titleDesign.align ??= "Centre";
  draft.titleDesign.detail ??= "";
  const sync = titleControls(draft),
    scrub = $("#titleSeek"),
    toggle = $("#titlePlay");
  let tick = performance.now(),
    position = 0,
    running = !prefersStill();
  toggle.textContent = running ? "Pause" : "Play";
  scrub.oninput = () => {
    position = (+scrub.value * draft.len) / 1000;
    running = false;
    toggle.textContent = "Play";
    schedule();
  };
  toggle.onclick = () => {
    running = !running;
    tick = performance.now() - position * 1000;
    toggle.textContent = running ? "Pause" : "Play";
    schedule();
  };
  for (const [id, obj, key] of [
    ["headline", draft, "text"],
    ["titleDetail", draft.titleDesign, "detail"],
    ["titleAlign", draft.titleDesign, "align"],
    ["animation", draft.titleDesign, "motion"],
    ["typeUnit", draft.titleDesign, "unit"],
    ["typeOrder", draft.titleDesign, "order"],
    ["typeDelay", draft.titleDesign, "stagger"],
    ["typeface", draft.titleDesign, "face"],
    ["ink", draft, "color"],
    ["accent", draft.titleDesign, "accent"],
    ["titleSize", draft, "font"],
    ["timing", draft.titleDesign, "duration"],
  ]) {
    const field = $("#" + id);
    field.value = obj[key];
    field.oninput = () => {
      obj[key] = field.type === "range" ? +field.value : field.value;
      sync();
      tick = performance.now();
      schedule();
    };
  }
  titleStyleShelf();
  let dirtyPreview = true,
    rafId = 0;
  function schedule() {
    dirtyPreview = true;
    if (!rafId) rafId = requestAnimationFrame(show);
  }
  $("#titleWorkspace").addEventListener("input", schedule);
  function show() {
    rafId = 0;
    if (!preview.isConnected || !$("#modal").open) return;
    dirtyPreview = false;
    g.fillStyle = "#141926";
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    if (running) {
      position = ((performance.now() - tick) / 1000) % draft.len;
      scrub.value = (position * 1000) / draft.len;
    }
    $("#titleStamp").textContent = position.toFixed(2) + " s";
    paintTitle(g, draft, w, h, position);
    g.restore();
    if (running || dirtyPreview) rafId = requestAnimationFrame(show);
  }
  schedule();
  $("#makeTitle").textContent = old ? "Update title" : "Insert title";
  $("#makeTitle").onclick = () => {
    if (!draft.text.trim()) return toast("Enter a headline");
    $("#modal").close();
    if (old) edit(() => Object.assign(old, draft));
    else add(draft);
  };
}
function lutBrowser() {
  const c = current();
  if (!c || !["video", "image"].includes(c.kind))
    throw Error("Select a video or image first");
  const asset = assets.get(c.asset);
  if (!asset) return toast("Relink the source first");
  pause();
  modal(
    "LUT browser",
    `<section id="lutDesk">
  <p>Click a thumbnail to apply it at the selected strength. Imported 3D .cube files stay in the project.</p>
  <input type="file" id="cubeFiles" aria-label="Import .cube LUT files" multiple accept=".cube">
  <div class="row"><input id="lutFind" type="search" aria-label="Search LUTs" placeholder="Search LUTs"><select id="lutFilter" aria-label="LUT collection"><option>All</option><option>Favourites</option><option>Built-in</option><option>Imported</option></select></div>
  <div id="lutAmount"></div><div class="grid" id="cubeGrid"></div><p role="status" id="lutCount"></p></section>`,
  );
  const source = new Image(),
    grid = $("#cubeGrid"),
    find = $("#lutFind"),
    filter = $("#lutFilter"),
    builtins = filmCubes();
  const strength = rhythmSlider(
    $("#lutAmount"),
    "lutStrength",
    "Strength %",
    0,
    100,
    1,
    c.lutMix ?? 100,
    () => paint(),
  );
  const favourites = () =>
    Array.isArray(project.lutFavourites) ? project.lutFavourites : [];
  let queued = false;
  function paint() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!grid.isConnected || !$("#modal").open || !source.naturalWidth)
        return;
      grid.replaceChildren();
      const cubes = { ...builtins, ...project.luts };
      const ids = ["", ...Object.keys(cubes)].filter((id) => {
        if (!id) return filter.value === "All" && !find.value;
        if (filter.value === "Favourites" && !favourites().includes(id))
          return false;
        if (filter.value === "Imported" && Object.hasOwn(builtins, id))
          return false;
        if (filter.value === "Built-in" && !Object.hasOwn(builtins, id))
          return false;
        return String(cubes[id].name || "Imported LUT")
          .toLowerCase()
          .includes(find.value.trim().toLowerCase());
      });
      $("#lutCount").textContent = ids.length ? "" : "No matching LUTs";
      for (const id of ids) {
        const tile = document.createElement("section"),
          button = document.createElement("button"),
          image = document.createElement("canvas");
        const cube = cubes[id],
          title = id ? cube.name || "Imported LUT" : "Original";
        image.width = 192;
        image.height = 108;
        const frame = id
          ? grade(source, { lutMix: +strength.value }, 192, 108, cube)
          : source;
        if (id && !gpu) {
          $("#lutCount").textContent = "WebGL 2 required for LUTs";
          return;
        }
        image.getContext("2d").drawImage(frame, 0, 0, 192, 108);
        button.append(image, document.createTextNode(title));
        button.classList.toggle("active", (c.lut || "") === id);
        button.onclick = () => {
          edit(() => {
            if (id) {
              project.luts ??= {};
              project.luts[id] = cube;
              c.lut = id;
              c.lutMix = +strength.value;
            } else {
              delete c.lut;
              delete c.lutMix;
            }
          });
          $("#modal").close();
        };
        tile.append(button);
        if (id) {
          const actions = document.createElement("div"),
            star = document.createElement("button");
          actions.className = "row";
          const liked = favourites().includes(id);
          star.textContent = liked ? "★ Favourite" : "☆ Favourite";
          star.setAttribute("aria-pressed", String(liked));
          star.setAttribute("aria-label", "Favourite " + title);
          star.onclick = () => {
            edit(
              () =>
                (project.lutFavourites = liked
                  ? favourites().filter((k) => k !== id)
                  : [...favourites(), id]),
            );
            paint();
          };
          const saveCube = document.createElement("button");
          saveCube.textContent = "Export .cube";
          saveCube.setAttribute(
            "aria-label",
            "Export " + title + " at selected strength",
          );
          saveCube.onclick = () =>
            download(
              new Blob([cubeText(cube, +strength.value)], {
                type: "application/octet-stream",
              }),
              title.replace(/\.cube$/i, "") + "-" + strength.value + ".cube",
            );
          actions.append(star, saveCube);
          if (!Object.hasOwn(builtins, id)) {
            const remove = document.createElement("button");
            remove.textContent = "Remove";
            remove.disabled = project.clips.some((clip) => clip.lut === id);
            remove.title = remove.disabled
              ? "In use on timeline"
              : "Remove unused LUT";
            remove.onclick = () => {
              edit(() => {
                delete project.luts[id];
                project.lutFavourites = favourites().filter((k) => k !== id);
              });
              paint();
            };
            actions.append(remove);
          }
          tile.append(actions);
        }
        grid.append(tile);
      }
    });
  }
  source.onload = paint;
  source.onerror = () => toast("Thumbnail unavailable");
  source.src = asset.thumb;
  find.oninput = filter.onchange = paint;
  $("#cubeFiles").onchange = async (e) => {
    const files = [...e.target.files];
    try {
      const cubes = [];
      for (const f of files) {
        if (f.size > 16000000) throw Error("LUT file too large");
        cubes.push({ ...parseCube(await f.text()), name: f.name });
      }
      if (!grid.isConnected || !$("#modal").open) return;
      edit(() => {
        project.luts ??= {};
        for (const cube of cubes) project.luts[uid()] = cube;
      });
      find.value = "";
      filter.value = "Imported";
      paint();
    } catch (err) {
      toast(err.message);
    } finally {
      e.target.value = "";
    }
  };
}
function duckGain(track, time) {
  const d = project.duck;
  if (
    !d ||
    d.target !== track ||
    project.mute.includes(d.voice) ||
    !trackGain(d.voice)
  )
    return 1;
  let lo = 0,
    hi = d.regions.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (d.regions[mid][1] + d.release < time) lo = mid + 1;
    else hi = mid;
  }
  const region = d.regions[lo];
  if (!region) return 1;
  const amount = clamp(
    Math.min(
      1 + (time - region[0]) / d.attack,
      1 + (region[1] - time) / d.release,
    ),
    0,
    1,
  );
  return 1 - amount * (1 - 10 ** (-d.depth / 20));
}
function scheduleDucking(audio, destination, c) {
  const d = project.duck;
  if (!d || d.target !== c.track) return destination;
  const node = audio.createGain(),
    end = c.at + c.len;
  node.connect(destination);
  node.gain.setValueAtTime(duckGain(c.track, c.at), c.at);
  for (const [a, b] of d.regions)
    for (const time of [a - d.attack, a, b, b + d.release]) {
      if (time > c.at && time < end)
        node.gain.linearRampToValueAtTime(duckGain(c.track, time), time);
    }
  node.gain.linearRampToValueAtTime(duckGain(c.track, end), end);
  return node;
}
function duckPanel() {
  modal(
    "Audio ducking",
    '<p>Analyse the voice track to lower music during loud passages. Reanalyse after editing voice timing.</p><label>Voice<select id="voiceTrack"></select></label><label>Music<select id="bedTrack"></select></label><div id="duckParams"></div><p id="duckInfo" role="status"></p><button class="primary wide" id="analyseDuck">Analyse and apply</button><button id="clearDuck" class="wide">Remove ducking</button>',
  );
  for (const field of [$("#voiceTrack"), $("#bedTrack")])
    project.tracks.forEach((name, i) => field.add(new Option(name, i)));
  $("#voiceTrack").value = project.duck?.voice ?? 0;
  $("#bedTrack").value = project.duck?.target ?? 3;
  const fields = {};
  for (const [key, title, min, max, step, val] of [
    ["threshold", "Threshold (dBFS)", -60, -6, 1, -32],
    ["depth", "Reduction (dB)", 1, 36, 1, 12],
    ["attack", "Lead-in (s)", 0.01, 1, 0.01, 0.12],
    ["release", "Recovery (s)", 0.05, 2, 0.05, 0.45],
  ]) {
    const label = document.createElement("label");
    label.innerHTML = title + '<input type="range"><output></output>';
    const input = (fields[key] = label.querySelector("input"));
    Object.assign(input, { min, max, step, value: project.duck?.[key] ?? val });
    input.oninput = () => (input.nextElementSibling.textContent = input.value);
    input.oninput();
    $("#duckParams").append(label);
  }
  const info = $("#duckInfo"),
    button = $("#analyseDuck");
  info.textContent = project.duck
    ? project.duck.regions.length + " active regions"
    : "";
  $("#clearDuck").onclick = () => {
    edit(() => delete project.duck);
    $("#modal").close();
  };
  button.onclick = async () => {
    const d = {
      voice: +$("#voiceTrack").value,
      target: +$("#bedTrack").value,
      regions: [],
    };
    if (d.voice === d.target)
      return (info.textContent = "Choose different tracks");
    for (const key in fields) d[key] = +fields[key].value;
    button.disabled = true;
    info.textContent = "Analysing audio…";
    try {
      const regions = [];
      for (const c of project.clips.filter(
        (c) =>
          c.track === d.voice &&
          c.volume &&
          !c.freeze &&
          ["video", "audio"].includes(c.kind),
      )) {
        const buffer = await ac.decodeAudioData(
          await assets.get(c.asset).file.arrayBuffer(),
        );
        const channels = Array.from(
          { length: buffer.numberOfChannels },
          (_, i) => buffer.getChannelData(i),
        );
        for (let i = 0; i < c.len; i += 0.05) {
          const a = Math.floor(sourceTime(c, i) * buffer.sampleRate),
            b = Math.min(
              buffer.length,
              Math.floor(
                sourceTime(c, Math.min(i + 0.05, c.len)) * buffer.sampleRate,
              ),
            );
          let power = 0;
          for (const ch of channels)
            for (let j = a; j < b; j += 4) power += ch[j] * ch[j];
          if (
            b > a &&
            ((power * 4) / ((b - a) * channels.length)) *
              (c.volume / 100) ** 2 >=
              10 ** (d.threshold / 10)
          )
            regions.push([c.at + i, c.at + Math.min(c.len, i + 0.05)]);
        }
      }
      for (const r of regions.sort((a, b) => a[0] - b[0])) {
        const last = d.regions.at(-1);
        if (last && r[0] - last[1] <= d.attack + d.release)
          last[1] = Math.max(last[1], r[1]);
        else d.regions.push(r);
      }
      if (!button.isConnected || !$("#modal").open) return;
      if (!d.regions.length)
        return (info.textContent = "No audio above threshold");
      edit(() => (project.duck = d));
      info.textContent = d.regions.length + " active regions · Applied";
    } catch (err) {
      info.textContent = "Cannot analyse this source. " + err.message;
    } finally {
      button.disabled = false;
    }
  };
}
