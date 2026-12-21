const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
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
    const { execFileSync } = require("node:child_process");
    const file = "/tmp/scene37.mp4";
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "color=red:s=320x180:d=1:r=25",
      "-f",
      "lavfi",
      "-i",
      "color=blue:s=320x180:d=1:r=25",
      "-f",
      "lavfi",
      "-i",
      "sine=f=1000:d=2:r=48000",
      "-filter_complex",
      "[0:v][1:v]concat=n=2:v=1:a=0[v];[2:a]volume=0:enable='between(t,0.5,1.3)'[a]",
      "-map",
      "[v]",
      "-map",
      "[a]",
      "-c:v",
      "libx264",
      "-c:a",
      "aac",
      file,
    ]);
    await p.evaluate(() => activate(fresh()));
    await p.setInputFiles("#files", file);
    await p.waitForFunction(() => current()?.kind === "video");
    await p.click("#manageMedia");
    await p.click("#batchProxy");
    await p.waitForFunction(() => !!assets.get(current().asset).proxy);
    await p.click("#close");
    await p.reload();
    await p.waitForFunction(() => assets.get(current()?.asset)?.proxy);
    assert(
      await p.evaluate(() => {
        rendering = true;
        disposePlayers();
        const ok = media(current()).el.src === assets.get(current().asset).url;
        rendering = false;
        disposePlayers();
        return ok;
      }),
    );
    await p.evaluate(() => silence());
    await p.click("#calibrate");
    assert.match(await p.textContent("#voiceStatus"), /Suggested/);
    assert.equal(await p.locator("#gapList input").count(), 1);
    await p.click("#close");
    await p.evaluate(() => loudnessStudio());
    console.log(await p.textContent("#measureInfo"));
    await p.selectOption("#lufsGoal", "-16");
    await p.screenshot({ path: "dist/Loudness.png" });
    await p.click("#setTrim");
    const measured = await p.evaluate(async () =>
      measureMix(await offlineSound(end(), undefined, true)),
    );
    assert(Math.abs(measured.lufs + 16) < 0.1);
    const audio = await p.evaluate(async () =>
      Array.from(await offlineSound(end())),
    );
    const ref = execFileSync(
      "ffmpeg",
      [
        "-hide_banner",
        "-f",
        "s16le",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-i",
        "pipe:0",
        "-af",
        "ebur128=metadata=1,ametadata=print:key=lavfi.r128.I:file=-",
        "-f",
        "null",
        "-",
      ],
      { input: Buffer.from(audio), stdio: ["pipe", "pipe", "ignore"] },
    ).toString();
    const lufs = Number(ref.trim().split("=").at(-1));
    console.log("FFmpeg LUFS", lufs);
    assert(Math.abs(lufs + 16) < 0.2);
    await p.evaluate(() => scenes());
    console.log(await p.textContent("#scanInfo"));
    assert.match(await p.textContent("#scanInfo"), /Offline AI/);
    assert.equal(await p.locator("#sceneRows input").count(), 1);
    await p.screenshot({ path: "dist/SceneReview.png" });
    await p.click("#splitScenes");
    assert.deepEqual(
      await p.evaluate(() => project.clips.map((c) => c.at)),
      [0, 1],
    );
    await p.evaluate(() => transitionLibrary());
    await p.click("#cutDesign summary");
    await p.fill("#design0", "75");
    await p.fill("#design1", "40");
    await p.screenshot({ path: "dist/Designer37.png" });
    await p.click("#applyCut");
    await p.evaluate(() => {
      const c = current();
      c.keyframes = [0, 0.5, 1].map((time) => ({
        time,
        x: time * 100,
        y: 0,
        angle: 0,
        opacity: 100,
        scale: 100,
      }));
      numericKeys();
    });
    await p.selectOption("#easeSegment", "0");
    await p.selectOption("#easeStyle", "Ease in");
    assert(
      await p.evaluate(
        () =>
          motion(current(), 0.25).x < 15 &&
          Math.abs(motion(current(), 0.75).x - 75) < 0.01,
      ),
    );
    await p.screenshot({ path: "dist/Intervals.png" });
    await p.click("#close");
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert(
      await p.evaluate(
        () =>
          project.clips[1].join.design[0] === 75 &&
          project.clips[1].keyframes[0].ease[0] === 0 &&
          project.trimDb !== undefined,
      ),
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => transitionLibrary());
    await p.click("#cutDesign summary");
    await p.waitForSelector("#cutPreview:visible");
    assert(
      await p.evaluate(
        () =>
          $("#design2").getBoundingClientRect().bottom <
          $("#cutBottom").getBoundingClientRect().top,
      ),
    );
    await p.screenshot({ path: "dist/Designer37Phone.png" });
    assert(
      await p.evaluate(
        () => $("#cutLibrary").scrollWidth <= $("#cutLibrary").clientWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    console.log("3.7 workflow checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
