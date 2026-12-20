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
    await p.evaluate(() => batchMatch());
    await p.waitForSelector("#matchShots input");
    await p.locator("#matchShots input").last().uncheck();
    await p.fill("#batchMix", "70");
    await p.screenshot({ path: "dist/Batch.png" });
    await p.click("#batchApply");
    assert(
      await p.evaluate(
        () =>
          project.clips[1].colour.mix === 70 &&
          !project.clips[2].colour &&
          !project.clips[0].colour,
      ),
    );
    await p.evaluate(() => {
      historyStep(undo, redo);
      exportMenu();
    });
    await p.selectOption("#resolution", "720");
    await p.selectOption("#fps", "60");
    await p.fill("#rate", "13");
    await p.click("#profiles summary");
    await p.fill("#profileName", "Weekend");
    await p.click("#saveProfile");
    await p.reload();
    await p.waitForSelector(".clip");
    await p.evaluate(() => exportMenu());
    await p.selectOption("#delivery", "My · Weekend");
    assert.deepEqual(
      await p.evaluate(() =>
        ["resolution", "fps", "rate"].map((id) => +$("#" + id).value),
      ),
      [720, 60, 13],
    );
    await p.click("#close");
    await p.evaluate(() => transitionLibrary());
    await p.click('#cutTabs button:text("Cinema")');
    await p.click('#cutGrid button:text("Film burn")');
    await p.screenshot({ path: "dist/Cinema.png" });
    await p.click("#applyCut");
    assert(
      await p.evaluate(() =>
        project.clips.some((c) => c.join?.style === "Film burn"),
      ),
    );
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "aevalsrc=if(lt(mod(t\\,0.5)\\,0.06)\\,0.7*sin(2*PI*440*t)\\,0):d=4:s=16000",
      "-y",
      "/tmp/beats34.wav",
    ]);
    await p.setInputFiles("#files", "/tmp/beats34.wav");
    await p.waitForFunction(() => current()?.kind === "audio");
    await p.evaluate(() => beatCut());
    await p.selectOption("#beatStep", "2");
    await p.fill("#beatOffset", "50");
    await p.screenshot({ path: "dist/BeatSync.png" });
    await p.click("#applyBeats");
    assert(
      await p.evaluate(
        () =>
          current().beats.length === 8 &&
          Math.abs(project.clips[1].at - 1.05) < 0.03,
      ),
    );
    await p.evaluate(() => silence());
    await p.fill("#quietMin", "0.3");
    await p.locator("#gapList input").first().uncheck();
    await p.click("#removeGaps");
    assert(
      await p.evaluate(
        () =>
          project.clips.filter((c) => c.kind === "audio").length === 7 &&
          current().len > 0.5,
      ),
    );
    assert(
      await p.evaluate(() =>
        quietGaps(
          new Float32Array(16000),
          [{ start: 0.3, end: 0.6 }],
          -40,
          0.2,
          0.05,
        ).every(([a, b]) => b <= 0.3 || a >= 0.6),
      ),
    );
    if (require("node:fs").existsSync("/tmp/test.wav")) {
      await p.setInputFiles("#files", "/tmp/test.wav");
      await p.waitForFunction(
        () => assets.get(current()?.asset)?.file.name === "test.wav",
      );
      await p.evaluate(() => silence());
      await p.click("#protectWords");
      await p.waitForFunction(
        () => /words protected|unavailable/.test($("#voiceStatus").textContent),
        null,
        { timeout: 120000 },
      );
      console.log(await p.textContent("#voiceStatus"));
      assert(parseInt(await p.textContent("#voiceStatus")) > 0);
      await p.screenshot({ path: "dist/Pauses.png" });
      await p.click("#close");
    }
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => trackSubject("Stabilize"));
    await p.selectOption("#steadyMode", "Lock point");
    await p.fill("#steadyAmount", "100");
    await p.fill("#steadyZoom", "20");
    assert(
      await p.evaluate(() => {
        const c = structuredClone(current());
        stabilize(c, [
          { x: 0, y: 0, time: 0 },
          { x: 5, y: 0, time: 1 },
        ]);
        return c.keyframes[1].x === -6 && c.keyframes[1].scale === 120;
      }),
    );
    await p.selectOption("#steadyMode", "Smooth motion");
    assert(
      await p.evaluate(() => {
        const c = structuredClone(current());
        stabilize(
          c,
          [0, 6, 0].map((x, time) => ({ x, y: 0, time })),
        );
        return c.keyframes[1].x < 0 && c.keyframes[1].x > -7.2;
      }),
    );
    await p.click("#cancelTrack");
    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    phone.on("pageerror", (e) => errors.push(e.message));
    await phone.goto(process.env.EDITOR_URL);
    await phone.click(".welcome button");
    const session = await phone.context().newCDPSession(phone);
    const touch = (type, points) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    const box = await phone.locator("#stage").boundingBox();
    await touch("touchStart", [[80, box.y + 40]]);
    await touch("touchMove", [[145, box.y + 40]]);
    await touch("touchMove", [[180, box.y + 105]]);
    await phone.waitForFunction(() =>
      $("#stage").dataset.scrub?.startsWith("Fine"),
    );
    assert(
      await phone.evaluate(
        () =>
          Math.abs(t * deskPrefs.fps - Math.round(t * deskPrefs.fps)) < 0.0001,
      ),
    );
    await phone.screenshot({ path: "dist/FineScrub.png" });
    await touch("touchEnd", []);
    const before = await phone.evaluate(() => zoom);
    const y = (await phone.locator("#scroll").boundingBox()).y + 10;
    await touch("touchStart", [
      [120, y],
      [220, y],
    ]);
    await touch("touchMove", [
      [90, y],
      [250, y],
    ]);
    await touch("touchEnd", []);
    assert(await phone.evaluate((z) => zoom > z, before));
    assert.deepEqual(errors, []);
    console.log(
      "Batch, profiles, cinema, rhythm, pauses, stabilization and touch passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
