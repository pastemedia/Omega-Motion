// SPDX-License-Identifier: GPL-3.0-or-later
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const canvas = $("canvas"),
  ctx = canvas.getContext("2d", { alpha: false }),
  clamp = (n, a, b) => Math.min(b, Math.max(a, n)),
  uid = () => crypto.randomUUID(),
  fmt = (n) => new Date(Math.max(0, n) * 1000).toISOString().slice(11, 22);
const escapeHTML = (x) =>
  String(x).replace(/[&<>"']/g, (s) => "&#" + s.charCodeAt(0) + ";");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const prefersStill = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.classList.contains("still");
let project,
  selected,
  t = 0,
  playing = false,
  rendering = false,
  origin,
  zoom = 60,
  tab = "Media",
  timer;
const assets = new Map(),
  players = new Map(),
  ac = new AudioContext(),
  mix = ac.createGain(),
  stream = ac.createMediaStreamDestination(),
  meter = ac.createAnalyser();
mix.connect(meter);
meter.connect(ac.destination);
meter.connect(stream);
const current = () => project.clips.find((c) => c.id === selected);
function end() {
  let duration = 0.1;
  for (const c of project.clips) duration = Math.max(duration, c.at + c.len);
  return duration;
}
function toast(msg) {
  $("#toast").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3500);
}
function size(height = localStorage.previewHeight === "270" ? 270 : 540) {
  const [w, h] = outputDimensions(height);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}
function outputDimensions(height) {
  const [a, b] = project.ratio.split(":").map(Number),
    r = a / b;
  return [r, 1 / r].map((n) => 2 * Math.round((height * Math.max(1, n)) / 2));
}
function baseClip(kind, at, track, len = 4) {
  return {
    kind,
    id: uid(),
    at,
    track,
    len,
    offset: 0,
    speed: 1,
    x: 0,
    y: 0,
    scale: 100,
    angle: 0,
    opacity: 100,
    volume: 100,
    pan: 0,
    bass: 0,
    treble: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    hue: 0,
    blur: 0,
    fade: 0,
    fit: "Fit",
    keyframes: [],
    color: "#ffffff",
    text: "Add your title",
    font: 8,
    blend: "source-over",
    transition: "None",
    mask: "None",
  };
}
function motion(c, local) {
  const keys = c.keyframes;
  if (!keys.length) return c;
  let lo = 0,
    hi = keys.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].time <= local) lo = mid + 1;
    else hi = mid;
  }
  const a = keys[Math.max(0, lo - 1)],
    b = keys[lo] || a;
  let f = a === b ? 0 : clamp((local - a.time) / (b.time - a.time), 0, 1);
  if (a.ease) f = bezier({ curve: a.ease }, f);
  else if (c.smooth) f = bezier(c, f);
  const m = { ...c };
  for (const k of ["x", "y", "scale", "angle", "opacity"])
    m[k] = a[k] + (b[k] - a[k]) * f;
  m.scale = Math.max(0.01, m.scale);
  m.opacity = clamp(m.opacity, 0, 100);
  return m;
}
function media(c) {
  if (players.has(c.id)) return players.get(c.id);
  const asset = assets.get(c.asset);
  if (!asset) return;
  if (c.kind === "image") return { el: asset.el };
  const el = document.createElement(c.kind);
  el.playsInline = true;
  el.preload = "auto";
  el.src = (!rendering && c.kind === "video" && asset.proxy) || asset.url;
  const gain = ac.createGain(),
    pan = ac.createStereoPanner(),
    low = ac.createBiquadFilter(),
    high = ac.createBiquadFilter();
  low.type = "lowshelf";
  low.frequency.value = 180;
  high.type = "highshelf";
  high.frequency.value = 5000;
  const eq = c.soundShape ? connectEQ(ac, high, c) : [];
  const source = ac.createMediaElementSource(el);
  source.connect(low).connect(high);
  (eq.at(-1) || high).connect(pan).connect(gain).connect(mix);
  el.onseeked = el.onloadeddata = () => {
    if (!playing && !rendering) (activeCompositePreview || draw)();
  };
  const player = { source, shape: c.soundShape, eq, el, gain, pan, low, high };
  players.set(c.id, player);
  return player;
}
function releasePlayer(id, p) {
  p.el.onseeked = p.el.onloadeddata = null;
  p.el.pause();
  p.el.removeAttribute("src");
  p.el.load();
  for (const node of [p.source, p.low, p.high, ...p.eq, p.pan, p.gain])
    node.disconnect();
  players.delete(id);
}
function disposePlayers() {
  if (!players.size) return;
  const sources = new Map(
    project.clips
      .filter((c) => players.has(c.id))
      .map((c) => [
        c.id,
        (!rendering && c.kind === "video" && assets.get(c.asset)?.proxy) ||
          assets.get(c.asset)?.url,
      ]),
  );
  for (const [id, p] of players)
    if (sources.get(id) !== p.el.src) {
      releasePlayer(id, p);
    }
}
function scene(g, w, h, k, time) {
  const colors = [
    ["#252753", "#e87775", "#ffc27e", "#903b5a", "#392849", "#162038"],
    ["#183760", "#58b8ca", "#f1deb0", "#32889e", "#205073", "#142a46"],
    ["#392e6e", "#bb75a7", "#ffb07a", "#775486", "#433560", "#211d3d"],
  ][k % 3];
  let sky = g.createLinearGradient(0, 0, 0, h * 0.67);
  colors.slice(0, 3).forEach((c, i) => sky.addColorStop(i / 2, c));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff3ca";
  g.beginPath();
  g.arc(w * 0.71, h * 0.36, Math.min(w, h) * 0.125, 0, 7);
  g.fill();
  for (let j = 0; j < 3; j++) {
    g.fillStyle = colors[3 + j];
    g.beginPath();
    g.moveTo(0, h);
    for (let i = 0; i <= 200; i++) {
      const x = i / 200 + time * (j + 1) * 0.004 + k * 0.26;
      const y =
        0.51 +
        0.125 * j +
        0.08 * Math.sin(x * 10 + j * 5) +
        0.046 * Math.cos(x * 22 + j) +
        0.021 * Math.sin(x * 55) +
        0.009 * Math.cos(193 * x);
      g.lineTo((i / 200) * w, h * y);
    }
    g.lineTo(w, h);
    g.fill();
  }
  for (let i = 0; i < 64; i++) {
    const x = ((i * 0.617 + time * 0.008) % 1) * w,
      y = h * (0.26 + 0.14 * Math.sin(i * 8) - i * 0.001);
    g.fillStyle = "#fff7e59a";
    g.fillRect(x, y, 1.6, 1.6);
  }
}
function draw(preparedPlan, preparedLayers, preview) {
  if (!project) return;
  const w = canvas.width,
    h = canvas.height;
  let g = ctx;
  syncMaster();
  const routing = preview?.graph ?? project.graph,
    routed = routing?.length;
  if (!routed) surfaces.clear();
  else
    for (const pad of surfaces.values())
      pad.getContext("2d").clearRect(0, 0, pad.width, pad.height);
  g.fillStyle = "#07080b";
  g.fillRect(0, 0, w, h);
  mix.gain.value = project.master / 100;
  const live = new Set(),
    plan = preparedPlan instanceof Map ? preparedPlan : cutPlan(t);
  const layers =
    preparedLayers ??
    project.clips
      .filter((c) => plan.get(c) || (t >= c.at && t < c.at + c.len))
      .sort((a, b) => a.track - b.track);
  for (const layerClip of layers) {
    const pair = plan.get(layerClip);
    if (pair && pair.b === layerClip) continue;
    for (const original of pair ? [pair.a, pair.b] : [layerClip]) {
      const c = preview?.clip?.id === original.id ? preview.clip : original;
      const held = t < c.at || t >= c.at + c.len;
      if (
        (preparedLayers && rendering && !playing && c.kind === "audio") ||
        (held && !pair) ||
        project.mute.includes(c.track)
      )
        continue;
      const local = held ? cutLocal(c, t) : t - c.at;
      if (c.adjustment) {
        if (!routed) {
          if (c.finish || c.mask !== "None" || c.blend !== "source-over")
            finishAdjustment(g, c, w, h, local);
          else applyGrade(g, c, w, h);
        }
        continue;
      }
      const m = motion(c, local),
        p = c.asset ? media(c) : null;
      const fade = c.fade
        ? Math.min(1, local / c.fade, (c.len - local) / c.fade)
        : 1;
      if (p?.gain) {
        if (!held && !c.freeze) live.add(c.id);
        const target = sourceTime(c, local),
          el = p.el;
        if (
          !(rendering && enhanced.has(c.id)) &&
          !el.seeking &&
          Math.abs(el.currentTime - target) >
            (c.freeze ? 0.0001 : playing && !held ? 0.16 : 0.012)
        )
          el.currentTime = target;
        el.preservesPitch = !c.rates;
        el.playbackRate = clamp(clipRate(c, local), 0.25, 3);
        if (p.shape !== c.soundShape) {
          p.high.disconnect();
          for (const node of p.eq) node.disconnect();
          p.eq = c.soundShape ? connectEQ(ac, p.high, c) : [];
          (p.eq.at(-1) || p.high).connect(p.pan);
          p.shape = c.soundShape;
        }
        p.gain.gain.value =
          held || c.freeze
            ? 0
            : (noiseGain(c, target) *
                audioEnvelope(c, local) *
                fade *
                c.volume *
                trackGain(c.track) *
                duckGain(c.track, t)) /
              100;
        p.pan.pan.value = stereoPosition(c);
        p.low.gain.value = c.bass;
        p.high.gain.value = c.treble;
        if (
          playing &&
          !held &&
          !c.freeze &&
          el.paused &&
          !el.ended &&
          !p.starting &&
          !(p.retryAt > performance.now())
        ) {
          p.starting = true;
          el.play()
            .catch((err) => {
              if (err.name !== "AbortError")
                p.retryAt = performance.now() + 1000;
            })
            .finally(() => {
              p.starting = false;
            });
        }
      }
      if (c.kind === "audio" || c.angleHidden) continue;
      const targetLayer = routed ? layer("T" + c.track) : ctx;
      const output = pair
        ? cutLayer(original === pair.a ? 0 : 1, w, h)
        : targetLayer;
      g = c.finish ? compositePad(0, w, h) : output;
      g.save();
      if (c.language || /[\u0590-\u08FF\uFB1D-\uFDFD\uFE70-\uFEFC]/.test(c.text || ""))
        g.direction = isRTL(c.text) ? "rtl" : "ltr";
      const enter =
          c.join && plan.has(original)
            ? 1
            : clamp(local / (c.intro || 0.55), 0, 1),
        ease = (1 - enter) ** 3;
      g.translate(
        w * (0.5 + m.x / 100 - (c.transition === "Slide" ? ease : 0)),
        h * (0.5 + m.y / 100),
      );
      g.rotate(
        (m.angle * Math.PI) / 180 +
          (c.transition === "Spin" ? ease * Math.PI * 2 : 0),
      );
      const scale =
        (m.scale / 100) * (c.transition === "Zoom" ? 1 + 0.45 * ease : 1);
      g.scale(scale, scale);
      const transform = c.finish ? g.getTransform() : null;
      g.globalCompositeOperation = c.finish ? "source-over" : c.blend;
      const opacity = clamp(
        (m.opacity / 100) * fade * (c.transition === "Fade" ? enter : 1),
        0,
        1,
      );
      g.globalAlpha = c.finish ? 1 : opacity;
      if (
        c.brightness !== 100 ||
        c.contrast !== 100 ||
        c.saturation !== 100 ||
        c.hue ||
        c.blur ||
        c.nodes?.length
      )
        g.filter =
          "brightness(" +
          c.brightness +
          "%) contrast(" +
          c.contrast +
          "%) saturate(" +
          c.saturation +
          "%) hue-rotate(" +
          c.hue +
          "deg) blur(" +
          (c.blur * h) / 540 +
          "px) " +
          nodeFilter(c, h);
      if (c.transition === "Wipe" || c.transition === "Iris") {
        g.beginPath();
        if (c.transition === "Wipe") g.rect(-w / 2, -h / 2, w * enter, h);
        else g.arc(0, 0, (Math.hypot(w, h) * enter) / 2, 0, 7);
        g.clip();
      }
      if (!c.finish && maskShape(g, c, w, h, local)) g.clip();
      if (c.kind === "scene") {
        g.translate(-w / 2, -h / 2);
        if (c.motionStyle) {
          const source = c.colour
            ? colourPass(null, c, w, h, local)
            : sceneSource(c, w, h, local);
          g.drawImage(stylizeFrame(source, w, h, c.motionStyle, local), 0, 0);
        } else if (c.colour)
          g.drawImage(colourPass(null, c, w, h, local), 0, 0);
        else scene(g, w, h, c.scene, local);
      }
      if (c.kind === "text" && c.motionStyle) paintKinetic(g, c, w, h, local);
      else if (c.kind === "text" && c.titleDesign)
        paintTitle(g, c, w, h, local);
      else if (c.graphic === "Motion") paintPack(g, c, w, h, local);
      else if (c.kind === "text" && c.subtitle) paintCaption(g, c, w, h, local);
      else if (c.kind === "text") {
        g.font =
          "700 " + Math.round((c.font * Math.min(w, h)) / 100) + "px Arial";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = c.color;
        g.shadowBlur = h * 0.012;
        g.shadowColor = "#0009";
        if (c.graphic === "Ribbon") {
          g.fillStyle = "#375ed5";
          g.fillRect(-w * 0.29, -h * 0.057, w * 0.58, h * 0.114);
          g.fillStyle = "#78f0ff";
          g.fillRect(
            -w * 0.29,
            h * 0.057,
            (w * 0.58 * local) / c.len,
            h * 0.009,
          );
          g.fillStyle = c.color;
        }
        const rows =
          c.graphic === "Countdown"
            ? [String(Math.ceil(c.len - local))]
            : (c.transition === "Typewriter"
                ? c.text.slice(0, Math.ceil(enter * c.text.length))
                : c.text
              ).split("\n");
        rows.forEach((r, i) =>
          g.fillText(
            r,
            0,
            (i - (rows.length - 1) / 2) * c.font * Math.min(w, h) * 0.012,
            0.94 * w,
          ),
        );
      }
      if (p && c.kind !== "audio") {
        const e = p.el,
          sw = e.videoWidth || e.naturalWidth,
          sh = e.videoHeight || e.naturalHeight;
        if (sw && sh && (c.kind === "image" || e.readyState >= 2)) {
          const f = (c.fit === "Fit" ? Math.min : Math.max)(w / sw, h / sh);
          const raw = enhanced.get(c.id) || e;
          const graded = grade(
            c.patch ? patchImage(raw, c.patch) : raw,
            c,
            raw.width && enhanced.has(c.id) ? raw.width : sw,
            raw.height && enhanced.has(c.id) ? raw.height : sh,
          );
          const source =
            c.cutout && segmenter ? portrait(graded, c.matte) : graded;
          const ratio = Math.min(
            enhanced.has(c.id) ? raw.width / sw : 1,
            f * Math.max(1, scale),
          );
          const coloured = colourPass(
            source,
            c,
            Math.max(1, Math.round(sw * ratio)),
            Math.max(1, Math.round(sh * ratio)),
            local,
          );
          const protectedFrame = privacyPass(
            coloured,
            e,
            c,
            local,
            Math.max(1, Math.round(sw * ratio)),
            Math.max(1, Math.round(sh * ratio)),
          );
          const input = c.motionStyle
            ? stylizeFrame(
                protectedFrame,
                Math.max(1, Math.round(sw * ratio)),
                Math.max(1, Math.round(sh * ratio)),
                c.motionStyle,
                local,
              )
            : protectedFrame;
          const copies = c.shutter && c.keyframes.length > 1 ? 6 : 1;
          for (let i = copies - 1; i >= 0; i--) {
            const earlier = motion(
              c,
              Math.max(0, local - (i * c.shutter) / 150),
            );
            g.save();
            if (i) {
              g.translate(
                ((earlier.x - m.x) * w) / (scale * 100),
                ((earlier.y - m.y) * h) / (scale * 100),
              );
              g.globalAlpha *= 0.18;
            } else if (copies > 1) g.globalAlpha *= 0.8;
            g.drawImage(input, (-sw * f) / 2, (-sh * f) / 2, sw * f, sh * f);
            g.restore();
          }
        }
      }
      g.restore();
      if (c.finish)
        compositeLayer(output, g, c, w, h, local, transform, opacity);
      if (pair && original === pair.b) drawCut(targetLayer, pair, w, h);
      g = targetLayer;
    }
  }
  if (routed) outputGraph(routing);
  // Real-time recording explicitly preloads its sources. Preview and
  // frame-by-frame export can release idle decoders between cuts.
  if (!rendering || (preparedLayers && !playing)) {
    const limit =
      renderPrefs.memory === "compact"
        ? 2
        : memorySaver() || adaptivePreview.height < 540
          ? 4
          : 8;
    if (players.size > limit) {
      const required = new Set(
        layers.filter((c) => !project.mute.includes(c.track)).map((c) => c.id),
      );
      trimPlayers(required, limit);
    }
  }
  for (const [id, p] of players) if (!live.has(id) || !playing) p.el.pause();
  if (rendering) return;
  scrubber.value = t;
  followCursor();
  $("#clock").textContent = fmt(t);
  if ($("#head")) $("#head").style.left = 85 + t * zoom + "px";
  if (typeof scope === "function") scope();
}
let frame, playbackIndex;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && playing && !rendering) pause();
});
function tick() {
  if (!playing) return;
  const now = performance.now();
  samplePlayback(now);
  const index = (playbackIndex ??= renderIndex());
  t = Math.min(index.duration, (now - origin) / 1000);
  if (!rendering && review.loop) {
    const [a, b] = reviewBounds(index.duration);
    if (t >= b) {
      t = a;
      origin = performance.now() - t * 1000;
    }
  }
  if (t >= index.duration) {
    t = Math.max(0, index.duration - 0.001);
    pause();
    return;
  }
  const { plan, layers } = index.at(t);
  draw(plan, layers);
  if (!rendering && renderPrefs.monitor) sampleMonitor(now);
  frame = requestAnimationFrame(tick);
}
function pause() {
  resetMonitor();
  playbackIndex = null;
  playing = false;
  resetPreview();
  cancelAnimationFrame(frame);
  $("#play").innerHTML = icon("play");
  $("#play").setAttribute("aria-label", "Play");
  $("#play").setAttribute("aria-pressed", "false");
  for (const p of players.values()) p.el.pause();
  if (!rendering) draw();
}
function seek(n) {
  t = clamp(n, 0, end());
  origin = performance.now() - 1000 * t;
  draw();
}
function play() {
  if (playing) return pause();
  ac.resume();
  if (!rendering && review.loop) {
    const [a, b] = reviewBounds(end());
    if (t < a || t >= b) t = a;
  } else if (t >= end() - 0.01) t = 0;
  playbackIndex = renderIndex();
  origin = performance.now() - t * 1000;
  playing = true;
  $("#play").innerHTML = icon("pause");
  $("#play").setAttribute("aria-label", "Pause");
  $("#play").setAttribute("aria-pressed", "true");
  tick();
}
