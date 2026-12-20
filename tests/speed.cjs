const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 820 } });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    p.setDefaultTimeout(30000);
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=green:s=320x180:r=24:d=1.5,drawbox=c=red:t=fill:enable='between(n,6,17)',drawbox=c=blue:t=fill:enable='between(n,18,29)'",
      "-f",
      "lavfi",
      "-i",
      "aevalsrc='0.3*sin(2*PI*if(lt(t,0.75),440,880)*t)':s=48000:d=1.5",
      "-c:v",
      "libx264",
      "-c:a",
      "aac",
      "-y",
      "/tmp/speed29.mp4",
    ]);
    await p.evaluate(() => {
      project = fresh();
      t = 0;
      refresh();
    });
    await p.setInputFiles("#files", "/tmp/speed29.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => {
      const c = current();
      Object.assign(c, { len: 1, offset: 0.25 });
      refresh();
      const sample = structuredClone(c);
      for (const values of Object.values(speedPresets)) {
        setCurve(
          sample,
          values.map((v, i) => [i / (values.length - 1), v]),
          false,
        );
        if (Math.abs(sourceTime(sample, sample.len) - 1.25) > 1e-6)
          throw Error("Preset changed trim");
        const at = sample.len * 0.38;
        const part = {
          ...sample,
          ...rateSlice(sample, at, sample.len),
          offset: sourceTime(sample, at),
          len: sample.len - at,
        };
        for (let k = 0; k <= 10; k++)
          if (
            Math.abs(
              sourceTime(sample, at + (part.len * k) / 10) -
                sourceTime(part, (part.len * k) / 10),
            ) > 1e-6
          )
            throw Error("Split changed source");
      }
      if (
        validRates([
          [0, 1],
          [0, 2],
          [1, 1],
        ])
      )
        throw Error("Invalid points");
    });
    await p.click("#editSpeed");
    await p.click('#speedPresets button:text("Hero moment")');
    await p.waitForFunction(() => $("#speedMedia video").readyState >= 2);

    const box = await p.locator("#speedPlot").boundingBox();
    await p.mouse.move(box.x + 0.525 * box.width, box.y + 0.845 * box.height);
    await p.mouse.down();
    await p.mouse.move(box.x + 0.54 * box.width, box.y + 0.6 * box.height, {
      steps: 3,
    });
    await p.mouse.up();
    assert(+(await p.inputValue("#keySpeed")) > 0.75);
    await p.setViewportSize({ width: 360, height: 760 });

    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth,
      ),
    );
    await p.click("#cancelSpeed");
    await p.setViewportSize({ width: 1280, height: 800 });
    assert(await p.evaluate(() => !current().rates));
    await p.click("#editSpeed");
    await p.click('#speedPresets button:text("Half speed")');
    await p.click("#newRate");
    await p.fill("#keySpeed", "1.5");
    await p.click("#commitSpeed");
    await p.evaluate(() => {
      const c = current();
      if (c.len !== 1 || sourceTime(c, 0.25) !== 0.4375)
        throw Error("Curve integration");
      seek(0.25);
      split();
      if (current().offset !== 0.4375 || current().speed !== 1)
        throw Error("Split");
      historyStep(undo, redo);
      selected = project.clips[0].id;
      refresh();
    });
    await p.click("#editSpeed");
    await p.click("#holdMode");
    await p.fill("#speedScrub", "250");
    await p.fill("#holdDuration", "0.4");
    await p.click("#commitSpeed");
    await p.click("#editSpeed");
    await p.fill("#holdDuration", "0.5");
    await p.click("#commitSpeed");
    await p.evaluate(async () => {
      if (!current().freeze || Math.abs(end() - 1.5) > 1e-6)
        throw Error("Hold timing");
      await unpack(new Blob([await packBytes()]));
      const freeze = project.clips.find((c) => c.freeze);
      if (!freeze || sourceTime(freeze, 0.3) !== 0.4375) throw Error("Reopen");
    });
    async function render() {
      const output = p.waitForEvent("download", { timeout: 90000 });
      await p.evaluate(() => offlineExport(540, 24, 4000000));
      const path = await (await output).path();
      const read = (args) =>
        execFileSync("ffmpeg", ["-v", "error", "-i", path, ...args, "-"]);
      const rgb = read([
        "-vf",
        "scale=1:1",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
      ]);
      const pcm = read(["-ac", "1", "-ar", "16000", "-f", "s16le"]);
      const audio = (a, b) => {
        let peak = 0,
          cycles = 0;
        for (let i = Math.round(a * 16000); i < Math.round(b * 16000); i++) {
          const value = pcm.readInt16LE(i * 2);
          peak = Math.max(peak, Math.abs(value));
          if (value > 0 && pcm.readInt16LE(i * 2 - 2) <= 0) cycles++;
        }
        return { peak, hz: cycles / (b - a) };
      };
      return { rgb, audio };
    }
    const first = await render();
    console.log(
      "Hold frames and audio",
      first.rgb.length / 3,
      first.audio(0.36, 0.62),
      first.audio(0.1, 0.2),
    );
    assert.equal(first.rgb.length, 36 * 3);
    assert(
      first.audio(0.36, 0.62).peak < 100 && first.audio(0.1, 0.2).peak > 1000,
    );
    for (let i = 0; i < 36; i++)
      assert(first.rgb[3 * i + (i < 24 ? 0 : 2)] > 190);
    await p.evaluate(() => {
      const c = project.clips[0];
      project.clips = [c];
      selected = c.id;
      Object.assign(c, {
        len: 1,
        offset: 0.25,
        rates: [
          [0, 0.5],
          [1, 1.5],
        ],
        speed: 0.5,
        ramp: 0,
      });
      t = 0;
      refresh();
    });
    await p.click("#editSpeed");
    await p.click("#reverseRange");
    await p.click("#reverseRange");
    await p.waitForFunction(() => current()?.rates?.[0][1] === 1.5);
    const second = await render();
    console.log(
      "Reverse frames and audio",
      second.rgb.length / 3,
      second.audio(0.05, 0.15),
      second.audio(0.8, 0.9),
    );
    assert(
      second.rgb.length === 72 && second.rgb[2] > 190 && second.rgb[69] > 190,
    );
    assert(
      second.audio(0.05, 0.15).hz > 1050 &&
        second.audio(0.8, 0.9).hz < 360 &&
        second.audio(0.8, 0.9).hz > 200,
    );
    await p.evaluate(() => {
      project = fresh();
      t = 0;
      refresh();
    });
    await p.setInputFiles("#files", "docs/Transitions.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => {
      current().len = 4;
      refresh();
    });
    await p.click("#editSpeed");
    await p.click('#speedPresets button:text("Hero moment")');
    await p.waitForFunction(() => $("#speedMedia video").readyState >= 2);
    await p.click("#trial");
    await p.waitForFunction(() => +$("#speedScrub").value > 530);
    await p.click("#trial");
    await p.fill("#speedScrub", "500");
    await p.waitForFunction(() => !$("#speedMedia video").seeking);
    await p.screenshot({ path: "dist/Speed.png" });
    await p.setViewportSize({ width: 360, height: 760 });
    await p.screenshot({ path: "dist/SpeedPhone.png" });
    await p.click("#cancelSpeed");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
