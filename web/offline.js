// SPDX-License-Identifier: GPL-3.0-or-later
let timelineCore;
const coreReady = fetch("timeline.wasm")
  .then((r) => r.arrayBuffer())
  .then((b) => WebAssembly.instantiate(b))
  .then((m) => (timelineCore = m.instance.exports))
  .catch(() => null);
function sourceTime(c, local) {
  if (c.freeze) return c.offset;
  if (c.rates) return c.offset + c.len * timingAt(c.rates, local / c.len).area;
  return timelineCore
    ? timelineCore.source_time(c.offset, local, c.speed, c.ramp || 0)
    : c.offset + local * (c.speed + (local * (c.ramp || 0)) / 2);
}
async function offlineSound(duration, solo, raw = false) {
  const frames = Math.ceil(duration * 48000);
  if (frames > 48000 * 900)
    throw Error("Use shorter sections for offline export (15 min maximum)");
  const audio = new OfflineAudioContext(2, frames, 48000);
  const cache = new Map();
  const trim = audio.createGain();
  trim.gain.value = 10 ** ((project.trimDb || 0) / 20);
  trim.connect(audio.destination);
  let bus = trim;
  if (project.mastering && project.mastering !== "Off") {
    bus = audio.createDynamicsCompressor();
    if (project.mastering === "Custom" && validDynamics(project.dynamics))
      connectDynamics(audio, bus, project.dynamics).connect(trim);
    else {
      configureBus(bus, project.mastering);
      bus.connect(trim);
    }
  }
  for (const c of project.clips) {
    if (
      c.freeze ||
      !c.volume ||
      !["audio", "video"].includes(c.kind) ||
      (solo === undefined ? project.mute.includes(c.track) : c.track !== solo)
    )
      continue;
    if (!cache.has(c.asset)) {
      const bytes = await assets.get(c.asset).file.arrayBuffer();
      try {
        cache.set(c.asset, await audio.decodeAudioData(bytes));
      } catch {
        if (c.kind === "audio") throw Error("Could not decode " + label(c));
        cache.set(c.asset, null);
      }
    }
    if (!cache.get(c.asset)) continue;
    const src = audio.createBufferSource(),
      low = audio.createBiquadFilter(),
      high = audio.createBiquadFilter(),
      pan = audio.createStereoPanner(),
      level = audio.createGain();
    src.buffer = cache.get(c.asset);
    low.type = "lowshelf";
    low.frequency.value = 180;
    low.gain.value = c.bass;
    high.type = "highshelf";
    high.frequency.value = 5000;
    high.gain.value = c.treble;
    pan.pan.value = stereoPosition(c);
    const start = c.at,
      stop = start + c.len,
      v =
        (c.volume * project.master * trackGain(c.track, solo !== undefined)) /
        10000,
      fade = Math.min(c.fade, c.len / 2);
    scheduleRates(src.playbackRate, c, start);
    if (fade > 0) {
      level.gain.setValueAtTime(0, start);
      level.gain.linearRampToValueAtTime((v * fade) / c.fade, start + fade);
      level.gain.setValueAtTime((v * fade) / c.fade, stop - fade);
      level.gain.linearRampToValueAtTime(0, stop);
    } else level.gain.value = v;
    src.connect(low).connect(high);
    const tail = c.soundShape ? connectEQ(audio, high, c).at(-1) : high;
    offlineGate(audio, c, tail)
      .connect(pan)
      .connect(level)
      .connect(scheduleDucking(audio, bus, c));
    src.start(start, c.offset);
    src.stop(stop);
  }
  const b = await audio.startRendering();
  if (raw) return b;
  const samples = new Int16Array(frames * 2);
  for (let ch = 0; ch < 2; ch++) {
    const data = b.getChannelData(ch);
    for (let i = 0; i < frames; i++)
      samples[2 * i + ch] = 32767 * clamp(data[i], -1, 1);
  }
  return new Uint8Array(samples.buffer);
}
async function resolveFrame(c) {
  const el = media(c).el;
  const limit = performance.now() + 8000;
  while (!el.readyState && performance.now() < limit) await wait(8);
  if (!el.readyState) throw Error("Video unavailable: " + label(c));
  const time = clamp(
    sourceTime(c, t < c.at || t >= c.at + c.len ? cutLocal(c, t) : t - c.at),
    0,
    Math.max(0, el.duration - 0.001),
  );
  if (c.flowFPS && !c.freeze && !c.privacy && !c.superResolution) {
    const result = await flowSource(c, el, time);
    if (result !== el) {
      enhanced.set(c.id, result);
      return;
    }
    enhanced.delete(c.id);
  }
  if (Math.abs(el.currentTime - time) > 0.0001) el.currentTime = time;
  while ((el.seeking || el.readyState < 2) && performance.now() < limit)
    await wait(4);
  if (el.seeking || el.readyState < 2) throw Error("Cannot seek " + label(c));
}
function ivfHeader(width, height, fps, count) {
  const data = new Uint8Array(32),
    view = new DataView(data.buffer);
  data.set([68, 75, 73, 70, 0, 0, 32, 0, 86, 80, 56, 48]);
  view.setUint16(12, width, true);
  view.setUint16(14, height, true);
  view.setUint32(16, fps, true);
  view.setUint32(20, 1, true);
  view.setUint32(24, count, true);
  return data;
}
async function offlineExport(height, fps, bitrate, report) {
  let encoder, worker, failed;
  const old = t;
  try {
    pause();
    rendering = true;
    disposePlayers();
    size(height);
    modal(
      "Rendering frames",
      '<p id="renderStatus">Mixing audio…</p><progress id="count" max="1"></progress>',
    );
    const dialog = $("#modal");
    const core = await coreReady;
    if (!core) throw Error("Timeline engine unavailable");
    const count = Math.ceil(end() * fps - 1e-6),
      duration = count / fps;
    const audio = await offlineSound(duration);
    const { width, height: h } = canvas;
    let config = {
      codec: "avc1.420034",
      width,
      height: h,
      framerate: fps,
      bitrate,
      hardwareAcceleration: "prefer-hardware",
      avc: { format: "annexb" },
      latencyMode: "realtime",
    };
    const direct = (await VideoEncoder.isConfigSupported(config)).supported;
    if (!direct)
      config = {
        codec: "vp8",
        width,
        height: h,
        framerate: fps,
        bitrate,
        latencyMode: "realtime",
      };
    if (!(await VideoEncoder.isConfigSupported(config)).supported)
      throw Error("Choose a lower resolution or real-time export");
    const parts = direct ? [] : [ivfHeader(width, h, fps, count)];
    encoder = new VideoEncoder({
      error: (e) => (failed = e),
      output(chunk) {
        if (!direct) {
          const header = new DataView(new ArrayBuffer(12));
          header.setUint32(0, chunk.byteLength, true);
          header.setUint32(4, Math.round((chunk.timestamp * fps) / 1e6), true);
          parts.push(header.buffer);
        }
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        parts.push(data);
      },
    });
    encoder.configure(config);
    // The timeline is fixed for this render. Reuse the cut index across frames.
    const joins = cutPairs().filter((pair) => pair.b.join);
    const byId = new Map(project.clips.map((c) => [c.id, c]));
    const videos = project.clips.filter(
      (c) => c.kind === "video" && !project.mute.includes(c.track),
    );
    const upscaleClips = project.clips.filter((c) => c.superResolution);
    const maxQueue = memorySaver() ? 1 : 5;
    for (let i = 0; i < count; i++) {
      if (!dialog.open) return;
      if (failed) throw failed;
      t = core.sample_time(i, fps);
      const plan = cutPlan(t, joins);
      for (const id of flowFrames.keys()) {
        const c = byId.get(id);
        if (!c || (!plan.get(c) && (t < c.at || t >= c.at + c.len))) {
          flowFrames.delete(id);
          enhanced.delete(id);
        }
      }
      await Promise.all(
        videos
          .filter((c) => plan.get(c) || (t >= c.at && t < c.at + c.len))
          .map(resolveFrame),
      );
      for (const c of upscaleClips)
        if (
          (plan.get(c) || (t >= c.at && t < c.at + c.len)) &&
          (c.kind === "video" || !enhanced.has(c.id))
        )
          enhanced.set(c.id, await upscale(media(c).el));
      draw(plan);
      const image = new VideoFrame(canvas, {
        timestamp: Math.round(t * 1e6),
        duration: Math.round(1e6 / fps),
      });
      try {
        encoder.encode(image, { keyFrame: i % (2 * fps) === 0 });
      } finally {
        image.close();
      }
      while (encoder.encodeQueueSize > maxQueue && !failed)
        await new Promise((resolve) => {
          const ready = () => {
            clearTimeout(timer);
            encoder.removeEventListener("dequeue", ready);
            resolve();
          };
          const timer = setTimeout(ready, 20);
          encoder.addEventListener("dequeue", ready);
        });
      if (i % 5 === 0) {
        $("#renderStatus").textContent = "Frame " + (i + 1) + " of " + count;
        $("#count").value = i / count;
        if (report) await report($("#renderStatus").textContent);
        await wait(1);
      }
    }
    await encoder.flush();
    if (failed) throw failed;
    $("#renderStatus").textContent = "Encoding MP4…";
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    parts.length = 0;
    worker = new Worker("convert.js");
    const blob = await new Promise((ok, no) => {
      worker.onmessage = ({ data }) =>
        data.error
          ? no(Error(data.error))
          : ok(new Blob([data.out], { type: "video/mp4" }));
      worker.onerror = (e) => no(Error(e.message));
      worker.postMessage(
        {
          bytes,
          audio,
          fps,
          direct,
          args: [
            "-c:v",
            direct ? "copy" : "libx264",
            ...(direct
              ? []
              : [
                  "-preset",
                  "ultrafast",
                  "-b:v",
                  String(bitrate),
                  "-pix_fmt",
                  "yuv420p",
                ]),
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            "-movflags",
            "+faststart",
          ],
        },
        [bytes.buffer, audio.buffer],
      );
    });
    if (report) return blob;
    if (dialog.open) download(blob, project.name + ".mp4");
  } catch (e) {
    if (report) throw e;
    toast(e.message);
  } finally {
    enhanced.clear();
    flowFrames.clear();
    worker?.terminate();
    if (encoder && encoder.state !== "closed") encoder.close();
    $("#modal").close();
    rendering = false;
    disposePlayers();
    size();
    seek(old);
  }
}
