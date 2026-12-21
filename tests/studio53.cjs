const { chromium } = require("playwright"),
  assert = require("node:assert"),
  { execFileSync } = require("node:child_process");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--enable-unsafe-swiftshader",
      "--no-sandbox",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1380, height: 840 } });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message, e.stack);
    });
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    await p.evaluate(() => activate(fresh()));
    const freqs = [30, 60, 120, 180, 1000, 5500];
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "aevalsrc=" +
        freqs.map((f) => ".05*sin(2*PI*" + f + "*t)").join("+") +
        ":d=2:s=48000",
      "-y",
      "/tmp/mix53.wav",
    ]);
    await p.setInputFiles("#files", "/tmp/mix53.wav");
    await p.waitForFunction(() => current()?.kind === "audio");
    const measure = () =>
      p.evaluate(async (freqs) => {
        const data = (await offlineSound(2, undefined, true)).getChannelData(0);
        return freqs.map((hz) => {
          let real = 0,
            imag = 0;
          for (let j = 48000; j < 96000; j++) {
            const phase = (2 * Math.PI * j * hz) / 48000;
            real += data[j] * Math.cos(phase);
            imag += data[j] * Math.sin(phase);
          }
          return 20 * Math.log10(Math.hypot(real, imag) / 24000);
        });
      }, freqs);
    const before = await measure();
    await p.evaluate(() => soundStudio());
    await p.selectOption("#eqPreset", "Voice clarity");
    await p.selectOption("#lowCut", "80");
    await p.selectOption("#hum", "60");
    await p.fill("#band8", "6");
    await p.click("#listenEQ");
    await p.waitForFunction(
      () => $("#listenEQ").textContent === "Stop preview",
    );
    await p.click("#dryEQ");
    assert.equal(await p.getAttribute("#dryEQ", "aria-pressed"), "true");
    await p.click("#dryEQ");
    await p.click("#listenEQ");
    await p.evaluate(() => ($("#modal").scrollTop = 0));
    assert(
      await p.evaluate(
        () =>
          $("#eqCurve").getBoundingClientRect().bottom <=
          $("#eqPreset").getBoundingClientRect().top,
      ),
    );
    await p.screenshot({ path: "dist/Equaliser53.png" });
    await p.setViewportSize({ width: 360, height: 740 });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.setViewportSize({ width: 1380, height: 840 });
    await p.selectOption("#eqPreset", "Flat");
    await p.fill("#band8", "6");
    await p.click("#saveSound");
    assert(
      await p.evaluate(
        () =>
          media(current()).eq.filter((n) => n.type === "notch").length === 3,
      ),
    );
    await p.evaluate(async () => {
      const shape = current().soundShape;
      if (
        !validSoundShape({ ...shape, bands: [0, 0, 0, 0, 0] }) ||
        validSoundShape({ ...shape, hum: 90 }) ||
        validSoundShape({ ...shape, bands: [0] })
      )
        throw Error("validation");
      await unpack(new Blob([await packBytes()]));
    });
    const after = await measure(),
      delta = after.map((v, i) => v - before[i]);
    console.log("Offline changes (dB)", delta);
    assert(
      delta[0] < -15 &&
        delta.slice(1, 4).every((v) => v < -34) &&
        Math.abs(delta[4]) < 0.5 &&
        Math.abs(delta[5] - 6) < 0.1,
    );
    const modes = await p.evaluate(() => {
      const source = ac.createGain();
      const notches = connectEQ(ac, source, {
        soundShape: { hum: 50, bands: [0, 0, 0, 0, 0] },
      }).map((f) => f.frequency.value);
      const legacy = connectEQ(ac, source, {
        soundShape: { bands: [0, 0, 6, 0, 0] },
      }).map((f) => [f.frequency.value, f.gain.value]);
      source.disconnect();
      return { notches, legacy };
    });
    assert.deepEqual(modes, { notches: [50, 100, 150], legacy: [[1000, 6]] });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      );
      let denied = true;
      navigator.mediaDevices.getUserMedia = async (opts) => {
        if (denied) {
          denied = false;
          throw new DOMException("Denied", "NotAllowedError");
        }
        const stream = await original(opts);
        window.lastMic = stream;
        return stream;
      };
      seek(0.65);
      voiceOver();
    });
    await p.waitForFunction(
      () => $("#startMic").textContent === "Reconnect microphone",
    );
    await p.click("#startMic");
    await p.waitForFunction(() => !$("#startMic").disabled && lastMic.active);
    await p.selectOption("#countIn", "3");
    await p.waitForFunction(() => parseFloat($("#micDB").textContent) > -59);
    await p.screenshot({ path: "dist/Voice53.png" });
    await p.click("#startMic");
    await p.click("#close");
    await p.waitForFunction(() => !lastMic.active);
    assert.equal(await p.evaluate(() => project.clips.length), 1);
    await p.evaluate(() => voiceOver());
    await p.uncheck("#playAlong");
    async function take() {
      await p.click("#startMic");
      await p.waitForSelector("#stopMic");
      await p.waitForTimeout(1550);
      await p.click("#stopMic");
      await p.waitForSelector("#keepMic");
      assert(
        await p.evaluate(
          () =>
            !lastMic.active &&
            project.clips.length === 1 &&
            $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
        ),
      );
    }
    await take();
    await p.evaluate(() => $("#takePlayer").play());
    await p.waitForFunction(() => $("#takePlayer").currentTime > 0.1);
    await p.evaluate(() => $("#takePlayer").pause());
    await p.screenshot({ path: "dist/Review53.png" });
    await p.click("#retryMic");
    await p.selectOption("#countIn", "3");
    await take();
    await p.click("#keepMic");
    await p.waitForFunction(() => project.clips.length === 2);
    assert(
      await p.evaluate(
        () =>
          current().at === 0.65 &&
          current().kind === "audio" &&
          project.assets.length === 2,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "EQ, hum, Pack, meter, cancellation, retake and placement passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
