// SPDX-License-Identifier: GPL-3.0-or-later
function equaliserPreview(c, shape, sliders) {
  const panel = $("#soundLab"),
    curve = $("#eqCurve"),
    listen = $("#listenEQ"),
    dry = $("#dryEQ"),
    info = $("#eqInfo");
  const start = t >= c.at && t < c.at + c.len ? t - c.at : 0;
  const offset = sourceTime(c, start);
  let source,
    buffer,
    original = false,
    chain = [];
  for (const [key, choices] of Object.entries({
    lowCut: [0, 60, 80, 100, 120],
    hum: [0, 50, 60],
  })) {
    const field = $("#" + key);
    for (const hz of choices)
      field.add(new Option(hz ? hz + " Hz" : "Off", hz));
    field.value = shape[key] || 0;
  }
  function stop() {
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
      source = null;
    }
    listen.textContent = "Preview EQ";
  }
  function update() {
    shape.bands = sliders.map((el) => +el.value);
    shape.lowCut = +$("#lowCut").value;
    shape.hum = +$("#hum").value;
    for (const node of chain) node.disconnect();
    const input = ac.createGain();
    chain = [input, ...connectEQ(ac, input, { soundShape: shape })];
    drawResponse(curve, chain);
    if (source) {
      source.disconnect();
      if (original) source.connect(ac.destination);
      else {
        source.connect(input);
        chain.at(-1).connect(ac.destination);
      }
    }
    dry.setAttribute("aria-pressed", String(original));
  }
  listen.onclick = async () => {
    if (source) return stop();
    listen.disabled = true;
    try {
      await ac.resume();
      buffer ??= await ac.decodeAudioData(
        await assets.get(c.asset).file.arrayBuffer(),
      );
      if (!panel.isConnected || !$("#modal").open) return;
      const duration = Math.min(
        6,
        buffer.duration - offset,
        sourceTime(c, c.len) - offset,
      );
      if (duration <= 0) throw Error();
      source = ac.createBufferSource();
      source.buffer = buffer;
      source.onended = stop;
      update();
      source.start(0, offset, duration);
      listen.textContent = "Stop preview";
    } catch {
      info.textContent = "Could not preview this source. Check the clip audio.";
    } finally {
      listen.disabled = false;
    }
  };
  dry.onclick = () => {
    original = !original;
    update();
  };
  panel.addEventListener("input", update);
  onModalClose(() => {
    stop();
    for (const node of chain) node.disconnect();
  });
  update();
  return update;
}
function drawResponse(canvas, filters) {
  const g = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const max = Math.min(ac.sampleRate / 2, 20000);
  const xs = Float32Array.from(
    { length: w },
    (_, i) => 20 * (max / 20) ** (i / w),
  );
  const response = new Float32Array(w),
    amp = new Float32Array(w),
    phase = new Float32Array(w);
  for (const node of filters)
    if (node.getFrequencyResponse) {
      node.getFrequencyResponse(xs, amp, phase);
      for (let i = 0; i < w; i++)
        response[i] += 20 * Math.log10(Math.max(0.001, amp[i]));
    }
  g.fillStyle = "#101724";
  g.fillRect(0, 0, w, h);
  g.font = "22px sans-serif";
  g.fillStyle = "#abbcd1";
  for (const db of [12, 0, -12]) {
    const y = 96 - db * 6;
    g.fillText(db + "", 8, y + 6);
    g.fillRect(50, y, w - 50, 1);
  }
  for (const hz of [20, 50, 100, 300, 1000, 3000, 10000]) {
    const x = 50 + ((w - 60) * Math.log(hz / 20)) / Math.log(max / 20);
    g.fillText(hz >= 1000 ? hz / 1000 + "k" : hz, x, 221);
  }
  g.strokeStyle = "#64e2c2";
  g.lineWidth = 4;
  g.beginPath();
  response.forEach((db, i) =>
    g.lineTo(50 + ((w - 60) * i) / w, clamp(96 - db * 6, 3, 190)),
  );
  g.stroke();
}
function voiceOver() {
  pause();
  const at = t,
    owner = project;
  modal(
    "Voice-over",
    `<section id="takeStudio">
  <p>Insert at ${fmt(at)} · Use headphones when playing the timeline.</p>
  <div id="micLevel"><div id="micBar"></div></div>
  <div class="row"><output class="grow" id="micDB">Checking microphone…</output><output id="takeTime">00:00</output></div>
  <p id="takeStatus" role="status"></p>
  <div id="takeSetup"><label>Count-in<select id="countIn"><option value="0">Off</option><option value="3">3 seconds</option><option value="5">5 seconds</option></select></label>
  <label>Play timeline<input type="checkbox" checked id="playAlong"></label>
  <button class="primary wide" id="startMic" disabled>Record</button></div>
  <button class="wide" hidden id="stopMic">Finish recording</button>
  <div id="reviewTake" hidden><audio controls id="takePlayer"></audio>
  <div class="row"><button id="retryMic">Retake</button><button id="keepMic" class="grow primary">Add to timeline</button></div></div>
  </section>`,
  );
  const dialog = $("#modal"),
    studio = $("#takeStudio"),
    status = $("#takeStatus"),
    start = $("#startMic"),
    stop = $("#stopMic"),
    setup = $("#takeSetup"),
    reviewPanel = $("#reviewTake"),
    player = $("#takePlayer"),
    keep = $("#keepMic"),
    retry = $("#retryMic"),
    bar = $("#micBar"),
    db = $("#micDB"),
    clock = $("#takeTime");
  let mic,
    rec,
    input,
    meter,
    frameId,
    timer,
    started,
    file,
    closed = false,
    loop;
  const active = () =>
    !closed && dialog.open && studio.isConnected && owner === project;
  function release() {
    clearTimeout(timer);
    cancelAnimationFrame(frameId);
    input?.disconnect();
    meter?.disconnect();
    mic?.getTracks().forEach((track) => track.stop());
    mic = null;
    if (loop !== undefined) {
      pause();
      review.loop = loop;
      loop = undefined;
    }
  }
  function discard() {
    player.pause();
    if (player.src) URL.revokeObjectURL(player.src);
    player.removeAttribute("src");
    player.load();
  }
  onModalClose(() => {
    closed = true;
    if (rec?.state === "recording") rec.stop();
    release();
    discard();
    if (owner === project && !rendering) seek(at);
  });
  function failed(message) {
    release();
    stop.hidden = true;
    setup.hidden = false;
    start.disabled = false;
    start.textContent = "Reconnect microphone";
    start.onclick = prepare;
    status.textContent = message;
    db.textContent = "Microphone off";
    bar.style.width = "0";
  }
  async function prepare() {
    discard();
    reviewPanel.hidden = true;
    setup.hidden = false;
    start.disabled = true;
    start.textContent = "Record";
    status.textContent = "Waiting for microphone access…";
    clock.textContent = "00:00";
    started = 0;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        return failed("Microphone recording requires HTTPS or localhost.");
      }
      await ac.resume();
      if (!active()) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!active()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mic = stream;
      for (const track of stream.getAudioTracks())
        track.onended = () => {
          if (!active()) return;
          if (rec?.state === "recording") rec.stop();
          else failed("Microphone disconnected. Reconnect to continue.");
        };
      input = ac.createMediaStreamSource(stream);
      meter = ac.createAnalyser();
      meter.fftSize = 2048;
      input.connect(meter);
      const samples = new Float32Array(meter.fftSize);
      let peakLevel = -60;
      function measure() {
        meter.getFloatTimeDomainData(samples);
        let peak = 0;
        for (const n of samples) peak = Math.max(peak, Math.abs(n));
        // Decay the displayed peak so short transients remain visible.
        peakLevel = Math.max(-60, 20 * Math.log10(peak), peakLevel - 0.4);
        const level = peakLevel;
        bar.style.width = ((60 + level) * 100) / 60 + "%";
        db.textContent =
          level.toFixed(1) + " dBFS" + (level >= -1 ? " · Near clipping" : "");
        if (started)
          clock.textContent = fmt((performance.now() - started) / 1000);
        frameId = requestAnimationFrame(measure);
      }
      measure();
      status.textContent =
        "Check your level before recording. Aim for peaks between −12 and −6 dBFS.";
      start.onclick = () => {
        setup.hidden = true;
        let left = +$("#countIn").value;
        function count() {
          if (!active()) return;
          if (left > 0) {
            status.textContent = "Recording in " + left-- + "…";
            timer = setTimeout(count, 1000);
          } else recordTake();
        }
        count();
      };
      start.disabled = false;
    } catch (e) {
      if (e?.name === "NotFoundError" || e?.name === "DevicesNotFoundError")
        failed("No microphone detected. Connect a microphone and try again.");
      else if (e?.name === "NotAllowedError" || e?.name === "PermissionDeniedError")
        failed("Microphone permission denied. Allow access in your browser settings.");
      else failed("Allow microphone access and check your input device.");
    }
  }
  function recordTake() {
    const chunks = [];
    try {
      rec = new MediaRecorder(mic);
      let error = false;
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onerror = () => {
        error = true;
      };
      rec.onstop = () => {
        if (!active()) return;
        release();
        stop.hidden = true;
        if (error || !chunks.length)
          return failed("No recording captured. Try a longer take.");
        const type = (rec.mimeType || chunks[0].type).split(";")[0];
        file = new File(
          chunks,
          "Narration." +
            (type.includes("mp4")
              ? "m4a"
              : type.includes("ogg")
                ? "ogg"
                : "webm"),
          { type },
        );
        player.src = URL.createObjectURL(file);
        db.textContent = "Microphone off";
        bar.style.width = "0";
        status.textContent =
          "Review this take before adding it to the timeline.";
        reviewPanel.hidden = false;
      };
      rec.start();
      clock.textContent = fmt(0);
      started = performance.now();
      status.textContent = "Recording";
      stop.hidden = false;
      stop.onclick = () => {
        if (rec.state === "recording") rec.stop();
      };
      loop = review.loop;
      review.loop = false;
      seek(at);
      if ($("#playAlong").checked && project.clips.length && at < end() - 0.1)
        play();
    } catch {
      failed("Recording unavailable. Check your microphone and browser.");
    }
  }
  retry.onclick = () => {
    seek(at);
    prepare();
  };
  keep.onclick = async () => {
    player.pause();
    keep.disabled = retry.disabled = true;
    const id = uid();
    let asset;
    try {
      asset = await loadAsset(file, id, false);
      if (!active()) return;
      await request(store("media", true).put(file, id));
      if (!active()) {
        store("media", true).delete(id);
        return;
      }
      assets.set(id, asset);
      analyzeAsset(asset);
      project.assets.push(id);
      add({
        ...baseClip(
          "audio",
          at,
          Math.min(3, project.tracks.length - 1),
          asset.len,
        ),
        asset: id,
      });
      dialog.close();
    } catch {
      status.textContent =
        "Could not add this take. Check storage or record again.";
      keep.disabled = retry.disabled = false;
    } finally {
      if (asset && !assets.has(id)) URL.revokeObjectURL(asset.url);
    }
  };
  prepare();
}
