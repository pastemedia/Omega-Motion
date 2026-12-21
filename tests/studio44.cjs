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
    const snap = (name) => p.screenshot({ path: "dist/" + name + "44.png" });
    await p.waitForSelector("#modeEdit");
    await snap("Workspace");
    for (const mode of ["Titles", "Colour", "Sound", "Deliver", "Edit"]) {
      await p.click("#mode" + mode);
      assert.ok(
        await p.evaluate(() =>
          all("#workActions button").every(
            (b) => b.querySelector("svg") && b.clientWidth >= b.scrollWidth - 1,
          ),
        ),
      );
    }
    await p.click('[aria-label="Snap settings"]');
    for (const id of ["beats", "keys", "frames"]) await p.check("#snap-" + id);
    await p.fill("#snapRadius", "12");
    await snap("Snap");
    await p.click("#saveSnap");
    await p.click("#layout");
    await p.selectOption("#quality", "auto");
    await p.click("#close");
    await p.reload();
    await p.waitForSelector(".clip");
    assert.ok(
      await p.evaluate(() => {
        const c = project.clips[0],
          other = project.clips[1];
        other.beats = [0.6];
        other.keyframes = [{ time: 0.9 }];
        const targets = snapTargets(c, 1);
        delete other.beats;
        other.keyframes = [];
        return (
          snapConfig.radius === 12 &&
          targets.includes(4.6) &&
          targets.includes(4.9) &&
          nearestEdge(4.61, c, 1, false, targets) === 4.6 &&
          nearestEdge(2.022, c, 0, false, [0]) === 61 / 30 &&
          nearestEdge(2.022, c, 0, true, [0]) === 2.022
        );
      }),
    );
    assert.deepEqual(
      await p.evaluate(() => {
        let now = 1000;
        samplePlayback(now);
        function feed(n, delta) {
          for (let i = 0; i < n; i++) samplePlayback((now += delta));
          return canvas.height;
        }
        const result = [feed(24, 55), feed(24, 55), feed(96, 16)];
        pause();
        result.push(canvas.height);
        rendering = true;
        result.push(feed(30, 100));
        rendering = false;
        return result;
      }),
      [360, 270, 360, 540, 540],
    );
    await p.evaluate(() => motionPacks());
    await p.click("#templateEditor summary");
    await p.fill("#packTitle", "After hours");
    await p.selectOption("#graphicFont", "Serif");
    await p.fill("#graphicSpacing", "9");
    await p.check("#graphicCaps");
    await p.fill("#graphicShadow", "77");
    await p.fill("#templateName", "Night");
    await p.click("#storeTemplate");
    await p.selectOption("#graphicFont", "Mono");
    await p.click("#templates .grow");
    assert.equal(await p.inputValue("#graphicFont"), "Serif");
    await snap("Type");
    await p.click("#packApply");
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert.ok(
      await p.evaluate(() =>
        project.clips.some(
          (c) =>
            c.graphicCaps &&
            c.graphicSpacing === 9 &&
            c.graphicShadow === 77 &&
            c.graphicFont === "Serif",
        ),
      ),
    );
    await p.evaluate(() => activate(fresh()));
    await p.setInputFiles(
      "#files",
      require("fs").existsSync("/tmp/test.wav")
        ? "/tmp/test.wav"
        : "/tmp/clip.mp4",
    );
    await p.waitForFunction(() => current()?.asset);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click("#modeSound");
    await p.click('#workActions button:text("Cleanup")');
    await p.fill("#cleanAmount", "65");
    await p.check("#speechGate");
    await p.click("#listenDry");
    await p.waitForSelector("#listenWet:enabled", { timeout: 60000 });
    await p.click("#listenWet");
    await p.waitForFunction(() =>
      $("#voiceNote").textContent.includes("cleaned"),
    );
    await snap("Cleanup");
    assert.ok(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.click("#stopVoice");
    await p.click("#commitVoice");
    await p.waitForFunction(() => project.clips.length === 2);
    assert.ok(
      await p.evaluate(
        () =>
          project.clips[0].volume === 0 &&
          current().kind === "audio" &&
          current().len === project.clips[0].len &&
          assets.get(current().asset).file.size ===
            44 + 2 * Math.ceil(current().len * 48000),
      ),
    );
    await p.evaluate(() => historyStep(undo, redo));
    assert.ok(
      await p.evaluate(
        () =>
          project.assets.length === 1 &&
          project.clips.length === 1 &&
          project.clips[0].volume > 0,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Snap targets, adaptive quality, template exchange, speech comparison and undo passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
