// SPDX-License-Identifier: GPL-3.0-or-later
const memorySaver = () =>
  !!window.NativeSave ||
  /Android/i.test(navigator.userAgent) ||
  localStorage.previewHeight === "270";
const missingSources = () => project.assets.filter((id) => !assets.has(id));

function setPreview(a, blob, height, redraw = true) {
  if (a.preview) URL.revokeObjectURL(a.preview.url);
  a.preview = blob
    ? { url: URL.createObjectURL(blob), height, bytes: blob.size }
    : null;
  a.proxy = a.preview?.url;
  if (binRule === "With proxy" || binRule === "Needs proxy")
    $("#filterMedia")?.oninput?.();
  if (!redraw) return;
  disposePlayers();
  draw();
}

async function relinkSource(id, file) {
  const owner = project,
    refs = owner.clips.filter((c) => c.asset === id);
  const info = owner.sourceInfo?.[id];
  const kind = info?.kind || refs.find((c) => c.kind !== "audio")?.kind;
  if (kind && !file.type.startsWith(kind + "/"))
    throw Error("Choose a " + kind + " file");
  if (!kind && refs.length && file.type.startsWith("image/"))
    throw Error("Choose an audio or video file");
  const key = uid();
  const candidate = await loadAsset(file, key, false);
  try {
    if (
      candidate.kind !== "image" &&
      refs.some((c) => sourceTime(c, c.len) > candidate.len + 0.04)
    )
      throw Error("Replacement is shorter than the edits");
    if (project !== owner || assets.has(id)) throw Error("Project changed");
    const write = store("media", true).put(file, key);
    await new Promise((resolve, reject) => {
      write.transaction.oncomplete = resolve;
      write.transaction.onabort = () =>
        reject(Error("Unable to save replacement"));
    });
    if (project !== owner || assets.has(id)) throw Error("Project changed");
  } catch (e) {
    URL.revokeObjectURL(candidate.url);
    throw e;
  }
  assets.set(key, candidate);
  owner.assets = owner.assets.map((x) => (x === id ? key : x));
  for (const c of refs) c.asset = key;
  for (const state of [...undo, ...redo]) {
    state.assets = state.assets.map((x) => (x === id ? key : x));
    for (const c of state.clips) if (c.asset === id) c.asset = key;
  }
  analyzeAsset(candidate);
  refresh();
}

function mediaManager() {
  pause();
  modal(
    "Media manager",
    `<p>Previews are cached on this device. Clear them here to reclaim space. Export uses originals. Relink a missing source to update all its cuts in this project.</p>
  <div class="row"><select aria-label="Proxy height" id="proxyHeight"><option value="240">240p</option><option value="360" selected>360p</option><option value="540">540p</option><option value="720">720p</option></select>
  <button id="batchProxy" class="primary">Build missing proxies</button><button id="freeProxy">Clear all</button></div>
  <div class="row" id="proxyActions"><button id="timelineProxies">Build timeline only</button><button id="enablePreviews">Use proxies</button><button id="disablePreviews">Use originals</button></div>
  <p id="mediaStatus" role="status"></p><section id="sources"></section>`,
  );
  const list = $("#sources"),
    status = $("#mediaStatus"),
    height = $("#proxyHeight"),
    batch = $("#batchProxy"),
    clear = $("#freeProxy");
  const live = () => list.isConnected && $("#modal").open;
  async function run(fn) {
    const controls = all("#modal :is(select,button,input)").filter(
      (b) => !b.disabled && b.id !== "close",
    );
    controls.forEach((b) => (b.disabled = true));
    try {
      await fn();
      controls.forEach((b) => (b.disabled = false));
      if (live()) paint();
    } catch (e) {
      controls.forEach((b) => (b.disabled = false));
      status.textContent = e.message;
    } finally {
      if (!playing && !rendering) {
        disposePlayers();
        draw();
      }
    }
  }
  function build(items) {
    run(async () => {
      for (const [i, a] of items.entries()) {
        status.textContent =
          "Building " + (i + 1) + " / " + items.length + " · " + a.file.name;
        const data = await convertVideo(a.file, [
          "-vf",
          "scale=-2:" + height.value,
          "-crf",
          "26",
        ]);
        if (!live() || assets.get(a.id) !== a) return;
        await persistPreview(a, data, +height.value);
        if (!live()) return;
        setPreview(a, data, +height.value, false);
      }
    });
  }
  function paint() {
    const videos = project.assets
      .map((id) => assets.get(id))
      .filter((a) => a?.kind === "video");
    const todo = videos.filter((a) => !a.preview);
    const used = new Set(project.clips.map((c) => c.asset));
    const needed = todo.filter((a) => used.has(a.id));
    const timeline = $("#timelineProxies");
    timeline.disabled = !needed.length;
    timeline.textContent = "Build timeline only (" + needed.length + ")";
    timeline.onclick = () => build(needed);
    for (const enabled of [true, false]) {
      const button = $(enabled ? "#enablePreviews" : "#disablePreviews");
      const targets = videos.filter((a) => a.preview && !!a.proxy !== enabled);
      button.disabled = !targets.length;
      button.onclick = () =>
        run(async () => {
          await proxyBatch(targets, "toggle", enabled);
          for (const a of targets) a.proxy = enabled ? a.preview.url : null;
        });
    }
    batch.disabled = !todo.length;
    batch.onclick = () => build(todo);
    clear.disabled = todo.length === videos.length;
    clear.onclick = () =>
      run(async () => {
        const cached = videos.filter((a) => a.preview);
        await proxyBatch(cached, "delete");
        for (const a of cached) setPreview(a, null, 0, false);
      });
    status.textContent =
      missingSources().length +
      " missing · " +
      (videos.length - todo.length) +
      (videos.length - todo.length === 1 ? " proxy · " : " proxies · ") +
      (
        videos.reduce((n, a) => n + (a.preview?.bytes || 0), 0) / 1048576
      ).toFixed(1) +
      " MB";
    list.replaceChildren();
    for (const id of project.assets) {
      const a = assets.get(id),
        row = document.createElement("div"),
        name = document.createElement("span");
      row.className = "row";
      name.className = "grow";
      name.textContent =
        a?.file.name ||
        project.sourceInfo?.[id]?.name ||
        "Missing source " + id.slice(0, 8);
      if (a) {
        const img = new Image();
        img.src = a.thumb;
        img.alt = "";
        row.append(img);
      }
      row.append(name);
      list.append(row);
      function action(text, fn) {
        const b = document.createElement("button");
        b.textContent = text;
        b.onclick = fn;
        row.append(b);
      }
      if (!a) {
        const input = document.createElement("input");
        input.type = "file";
        input.hidden = true;
        input.accept = "video/*,audio/*,image/*";
        input.onchange = () => {
          const file = input.files[0];
          input.value = "";
          if (file) run(() => relinkSource(id, file));
        };
        row.append(input);
        action("Relink", () => input.click());
      } else if (a.kind === "video") {
        if (a.preview) {
          name.textContent += " · " + a.preview.height + "p";
          action(a.proxy ? "Use original" : "Use proxy", () => {
            a.proxy = a.proxy ? null : a.preview.url;
            proxyRecord(a, "toggle").catch(() =>
              toast("Could not save proxy preference"),
            );
            disposePlayers();
            draw();
            paint();
          });
          action("Clear", () =>
            run(async () => {
              await clearCachedPreview(a);
              setPreview(a, null, 0, false);
            }),
          );
        }
        action(a.preview ? "Rebuild" : "Build", () => build([a]));
      }
    }
  }
  paint();
}

// Android sends this after the UI goes off screen. Leave active renders alone.
window.addEventListener("omega-memory-pressure", () => {
  if (playing || rendering || !project) return;
  for (const [id, p] of players) releasePlayer(id, p);
});
document.addEventListener("visibilitychange", () => {
  if (
    window.NativeSave &&
    !document.hidden &&
    project &&
    !playing &&
    !rendering &&
    !players.size
  )
    draw();
});

// Proxies are disposable. Keep them separate from projects and originals.
let proxyDatabase;
async function proxyCache() {
  if (!proxyDatabase) {
    const req = indexedDB.open("omega-motion-proxies", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("previews");
    proxyDatabase = request(req);
  }
  return proxyDatabase;
}
async function proxyBatch(items, action, enabled) {
  const database = await proxyCache();
  const tx = database.transaction("previews", "readwrite"),
    cache = tx.objectStore("previews");
  for (const a of items) {
    if (action === "delete") cache.delete(a.id);
    else {
      const get = cache.get(a.id);
      get.onsuccess = () => {
        if (get.result) cache.put({ ...get.result, enabled }, a.id);
      };
    }
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}
async function proxyRecord(a, change) {
  const database = await proxyCache();
  const tx = database.transaction(
      "previews",
      change ? "readwrite" : "readonly",
    ),
    cache = tx.objectStore("previews");
  if (!change) return request(cache.get(a.id));
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  if (change === "delete") cache.delete(a.id);
  else if (change === "toggle") {
    const get = cache.get(a.id);
    get.onsuccess = () => {
      if (get.result) cache.put({ ...get.result, enabled: !!a.proxy }, a.id);
    };
  } else cache.put(change, a.id);
  return done;
}
async function restorePreview(a) {
  if (batchFrame || a.kind !== "video") return;
  try {
    const saved = await proxyRecord(a);
    if (
      saved &&
      saved.size === a.file.size &&
      saved.name === a.file.name &&
      saved.modified === a.file.lastModified
    ) {
      setPreview(a, saved.data, saved.height, false);
      if (!saved.enabled) a.proxy = null;
    }
  } catch {
    /* The original remains available without local caching. */
  }
}
async function persistPreview(a, data, height) {
  try {
    await proxyRecord(a, {
      name: a.file.name,
      size: a.file.size,
      modified: a.file.lastModified,
      height,
      data,
      enabled: true,
    });
  } catch {
    await proxyRecord(a, "delete").catch(() => {});
    toast("Cache unavailable. Preview only available this session.");
  }
}

async function clearCachedPreview(a) {
  try {
    await proxyRecord(a, "delete");
  } catch {
    toast("Preview removed from memory. Unable to clear device storage.");
  }
}
