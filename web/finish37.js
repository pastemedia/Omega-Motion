// SPDX-License-Identifier: GPL-3.0-or-later
// BS.1770 K weighting at the offline mix rate. Group 100 ms energies
// into overlapping 400 ms windows before applying both loudness gates.
function measureMix(buffer) {
  if (buffer.sampleRate !== 48000 || buffer.numberOfChannels !== 2)
    throw Error("Expected a stereo 48 kHz mix");
  const blocks = new Float64Array(Math.floor(buffer.length / 4800));
  let peak = 0;
  function filter(b0, b1, b2, a1, a2) {
    let z1 = 0,
      z2 = 0;
    return (x) => {
      const y = b0 * x + z1;
      z1 = b1 * x - a1 * y + z2;
      z2 = b2 * x - a2 * y;
      return y;
    };
  }
  for (let ch = 0; ch < 2; ch++) {
    const shelf = filter(
      1.53512485958697,
      -2.69169618940638,
      1.19839281085285,
      -1.69065929318241,
      0.73248077421585,
    );
    const high = filter(1, -2, 1, -1.99004745483398, 0.99007225036621);
    const samples = buffer.getChannelData(ch);
    for (let i = 0; i < samples.length; i++) {
      peak = Math.max(peak, Math.abs(samples[i]));
      const y = high(shelf(samples[i]));
      if (i < blocks.length * 4800) blocks[Math.floor(i / 4800)] += y * y;
    }
  }
  const level = (n) => -0.691 + 10 * Math.log10(n);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const windows = [];
  for (let i = 3; i < blocks.length; i++) {
    const power =
      (blocks[i] + blocks[i - 1] + blocks[i - 2] + blocks[i - 3]) / 19200;
    if (level(power) >= -70) windows.push(power);
  }
  if (!windows.length)
    throw Error("Need at least 0.4 seconds of audible material");
  const gate = mean(windows) * 0.1;
  return {
    lufs: level(mean(windows.filter((x) => x >= gate))),
    peak: 20 * Math.log10(peak),
  };
}
async function loudnessStudio() {
  pause();
  modal(
    "Loudness normalisation",
    '<p id="measureInfo" role="status">Measuring the full stereo mix…</p><label>Target<select id="lufsGoal"><option value="-14">Streaming · −14 LUFS</option><option value="-16">Podcast · −16 LUFS</option><option value="-23">Broadcast · −23 LUFS</option></select></label><p id="gainEstimate"></p><p>Applies a fixed trim after mastering. Limited to −1 dBFS sample peak and 24 dB of boost. Recheck after editing. True peaks may be higher.</p><div class="row"><button id="trimReset">Reset trim</button><button class="primary grow" id="setTrim" disabled>Apply</button></div>',
  );
  const owner = project,
    info = $("#measureInfo"),
    target = $("#lufsGoal"),
    apply = $("#setTrim");
  $("#trimReset").onclick = () => {
    edit(() => delete owner.trimDb);
    $("#modal").close();
  };
  try {
    if (missingSources().length) throw Error("Relink missing sources first");
    const result = measureMix(await offlineSound(end(), undefined, true));
    if (!info.isConnected || !$("#modal").open || owner !== project) return;
    info.textContent =
      result.lufs.toFixed(1) +
      " LUFS integrated · " +
      result.peak.toFixed(1) +
      " dBFS peak";
    const before = owner.trimDb || 0;
    function update() {
      const trim = clamp(
        before + Math.min(+target.value - result.lufs, -1 - result.peak),
        -96,
        24,
      );
      $("#gainEstimate").textContent =
        "Expected " +
        (result.lufs + trim - before).toFixed(1) +
        " LUFS · Output trim " +
        trim.toFixed(1) +
        " dB";
      apply.disabled = false;
      apply.onclick = () => {
        edit(() => (owner.trimDb = trim));
        $("#modal").close();
      };
    }
    target.onchange = update;
    update();
  } catch (e) {
    info.textContent = e.message;
  }
}
function suggestThreshold(pcm) {
  const levels = [];
  for (let i = 0; i + 320 <= pcm.length; i += 320) {
    let sum = 0;
    for (let j = i; j < i + 320; j++) sum += pcm[j] * pcm[j];
    levels.push(10 * Math.log10(Math.max(1e-9, sum / 320)));
  }
  levels.sort((a, b) => a - b);
  const low = levels[Math.floor(levels.length * 0.2)],
    high = levels[Math.floor(levels.length * 0.9)];
  if (!(high - low >= 10)) return null;
  return clamp(
    Math.round(Math.min(high - 8, Math.max(low + 6, (low + high) / 2))),
    -60,
    -16,
  );
}
