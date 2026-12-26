// SPDX-License-Identifier: GPL-3.0-or-later
const workspaceIcons = {
  theme: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 3v18M15 6v12M18 8v8",
  dock: "M3 6h10v4M3 6v15h15v-9M11 13 21 3M15 3h6v6",
  magnetic: "M2 5h7v14H2zM15 5h7v14h-7zM12 2v20",
  trim: "M7 4v16M17 4v16M3 12h18M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
  reset: "M3 3v7h7M4 9a9 9 0 1 1 1 9",
  wave: "M2 10v4M6 6v12M10 3v18M14 7v10M18 5v14M22 10v4",
};
for (const [k, path] of Object.entries(workspaceIcons))
  symbols[k] =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    path +
    '"/></svg>';
const root = document.documentElement;
function theme(mode) {
  root.dataset.theme = mode;
  try {
    localStorage.theme = mode;
  } catch {}
  $("#theme").innerHTML = icon("theme");
  $("#theme").title =
    "Switch to " + (mode === "light" ? "dark" : "light") + " theme";
}
theme(localStorage.theme || "dark");
$("#theme").onclick = () =>
  theme(root.dataset.theme === "light" ? "dark" : "light");
function compactFootage(preferred) {
  if (!project.magnetic || insideSequence) return;
  const clips = project.clips
    .filter((c) => c.track === 0 && !c.sequence && c !== preferred)
    .sort((a, b) => a.at - b.at);
  if (preferred?.track === 0) {
    const index = clips.findIndex((c) => preferred.at < c.at + c.len / 2);
    clips.splice(index < 0 ? clips.length : index, 0, preferred);
  }
  let at = 0;
  for (const c of clips) {
    c.at = at;
    at += c.len;
  }
  alignConnections(preferred);
}
function workspace() {
  for (const key of ["left", "right", "height"])
    if (localStorage[key])
      root.style.setProperty("--" + key, localStorage[key]);
  for (const [key, selector] of [
    ["left", "#library"],
    ["right", "#inspector"],
    ["height", "#timeline"],
  ]) {
    const panel = $(selector),
      bar = document.createElement("div");
    bar.className = "grip " + key;
    bar.title = "Resize · double-click to reset";
    bar.ondblclick = () => {
      localStorage.removeItem(key);
      root.style.removeProperty("--" + key);
      lanes();
    };
    bar.onpointerdown = (e) => {
      bar.setPointerCapture(e.pointerId);
      const initial = key === "height" ? panel.offsetHeight : panel.offsetWidth;
      bar.onpointermove = (v) => {
        const size =
          key === "height"
            ? clamp(initial + e.clientY - v.clientY, 150, innerHeight * 0.65)
            : clamp(
                initial + (v.clientX - e.clientX) * (key === "right" ? -1 : 1),
                216,
                innerWidth * 0.34,
              );
        root.style.setProperty("--" + key, (localStorage[key] = size + "px"));
      };
      bar.onpointerup = bar.onpointercancel = () => {
        bar.onpointermove = null;
        lanes();
      };
    };
    if (key === "height") {
      panel.prepend(bar);
      continue;
    }
    const shell = document.createElement("div");
    shell.className = "dock " + key;
    panel.before(shell);
    shell.append(panel, bar);
    const move = document.createElement("div");
    move.className = "handle";
    move.innerHTML = "•••";
    const toggle = document.createElement("button");
    toggle.className = "undock";
    toggle.title = "Float or dock panel";
    toggle.setAttribute("aria-label", "Float " + key + " panel");
    toggle.setAttribute("aria-pressed", "false");
    toggle.innerHTML = icon("dock");
    shell.append(move, toggle);
    toggle.onclick = () => {
      const floating = shell.classList.toggle("floating");
      toggle.setAttribute("aria-pressed", String(floating));
      if (floating) {
        shell.style.left =
          (key === "left" ? 14 : innerWidth - shell.offsetWidth - 14) + "px";
        shell.style.top = "76px";
      } else {
        shell.style.left = "";
        shell.style.top = "";
      }
      root.classList.toggle(key + "Free", floating);
    };
    move.onpointerdown = (e) => {
      move.setPointerCapture(e.pointerId);
      const x = shell.offsetLeft,
        y = shell.offsetTop;
      move.onpointermove = (v) => {
        shell.style.left =
          clamp(x + v.clientX - e.clientX, 0, innerWidth - shell.offsetWidth) +
          "px";
        shell.style.top =
          clamp(y + v.clientY - e.clientY, 0, innerHeight - 100) + "px";
      };
      move.onpointerup = move.onpointercancel = () =>
        (move.onpointermove = null);
    };
  }
  const area = $("#scroll");
  let pinch;
  const midpoint = (e) =>
    (e.touches[0].clientX + e.touches[1].clientX) / 2 -
    area.getBoundingClientRect().left;
  const distance = (e) =>
    Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY,
    );
  area.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 2)
        pinch = [
          Math.max(1, distance(e)),
          zoom,
          (area.scrollLeft + midpoint(e) - 85) / zoom,
        ];
    },
    { passive: true },
  );
  area.addEventListener(
    "touchmove",
    (e) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      zoom = clamp((pinch[1] * distance(e)) / pinch[0], fittedZoom(4), 220);
      lanes();
      $("#tools input").value = zoom;
      area.scrollLeft = pinch[2] * zoom + 85 - midpoint(e);
    },
    { passive: false },
  );
  area.ontouchend = area.ontouchcancel = () => (pinch = null);
  $("#stage").addEventListener("dblclick", (e) => {
    if (!canvas.onclick) seek(t + (e.clientX < innerWidth / 2 ? -5 : 5));
  });
}
workspace();
let previewQueue = Promise.resolve();
function analyzeAsset(a) {
  if (batchFrame || a.kind === "image") return;
  previewQueue = previewQueue
    .then(async () => {
      if (assets.get(a.id) !== a) return;
      if (a.kind === "video") {
        const v = document.createElement("video");
        v.src = a.url;
        v.preload = "auto";
        v.muted = true;
        v.playsInline = true;
        const strip = document.createElement("canvas");
        strip.width = 224;
        strip.height = 126;
        a.frames = [];
        try {
          const samples = memorySaver() ? 4 : 10;
          for (let i = 0; i < samples; i++) {
            if (assets.get(a.id) !== a) break;
            await new Promise((ok, no) => {
              const timeout = setTimeout(no, 2500);
              v.onseeked = () => {
                clearTimeout(timeout);
                ok();
              };
              v.onerror = no;
              v.currentTime = (a.len * (i + 0.5)) / samples;
            });
            strip.getContext("2d").drawImage(v, 0, 0, 224, 126);
            a.frames.push(strip.toDataURL("image/jpeg", 0.65));
          }
        } catch {
        } finally {
          v.removeAttribute("src");
          v.load();
        }
      }
      if (assets.get(a.id) !== a) return;
      if (
        a.len < (memorySaver() ? 120 : 600) &&
        a.file.size < (memorySaver() ? 32e6 : 120e6)
      ) {
        try {
          const decoded = await ac.decodeAudioData(await a.file.arrayBuffer()),
            pcm = decoded.getChannelData(0);
          const step = Math.max(1, Math.floor(pcm.length / 3000));
          a.peaks = new Float32Array(Math.ceil(pcm.length / step));
          for (let i = 0; i < pcm.length; i += 3) {
            const j = Math.floor(i / step);
            a.peaks[j] = Math.max(a.peaks[j], Math.abs(pcm[i]));
          }
        } catch {}
      }
      if (assets.get(a.id) === a) {
        const clips = new Map(project.clips.map((c) => [c.id, c]));
        for (const el of all(".clip[data-source]")) {
          const c = clips.get(el.dataset.source);
          if (c?.asset === a.id) paintStrip(c, el);
        }
      }
    })
    .catch(console.warn);
}
function paintStrip(c, b) {
  const a = assets.get(c.asset),
    thumb = c.kind === "scene" ? art[c.scene] : a?.thumb;
  b.dataset.source = c.id;
  b.querySelector(".frames")?.remove();
  const frames = document.createElement("span");
  frames.className = "frames";
  const width = Math.max(8, c.len * zoom),
    count = Math.min(45, Math.max(1, Math.round(width / 77)));
  if (thumb && c.kind !== "audio")
    for (let i = 0; i < count; i++) {
      const img = new Image();
      img.draggable = false;
      img.loading = "lazy";
      img.decoding = "async";
      const pos =
        sourceTime(c, (c.len * (i + 0.5)) / count) / (a?.len || c.len);
      img.src =
        a?.frames?.[
          clamp(Math.floor(pos * a.frames.length), 0, a.frames.length - 1)
        ] || thumb;
      frames.append(img);
    }
  if (a?.peaks && !c.freeze) {
    const wave = document.createElement("canvas");
    wave.width = Math.min(1900, width);
    wave.height = c.kind === "audio" ? 42 : 17;
    const g = wave.getContext("2d");
    g.fillStyle = "#85ffe3";
    for (let i = 0; i < wave.width; i++) {
      const j = Math.floor(
        (a.peaks.length * sourceTime(c, (c.len * i) / wave.width)) / a.len,
      );
      const height = clamp((a.peaks[j] || 0) * wave.height * 2, 1, wave.height);
      g.fillRect(i, (wave.height - height) / 2, 1, height);
    }
    frames.append(wave);
  }
  b.prepend(frames);
}
