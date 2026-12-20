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
    async function drag(selector, dx, dy = 0) {
      const el = await p.locator(selector).first();
      await el.scrollIntoViewIfNeeded();
      const { x, y, width, height } = await el.boundingBox();
      await p.mouse.move(x + width / 2, y + height / 2);
      await p.mouse.down();
      await p.mouse.move(x + width / 2 + dx, y + height / 2 + dy, { steps: 6 });
      await p.mouse.up();
    }
    const z = await p.evaluate(() => zoom);
    await drag(".trimStart", z);
    assert(
      await p.evaluate(
        () =>
          Math.abs(current().offset - 1) < 0.02 &&
          Math.abs(current().len - 3) < 0.02,
      ),
    );
    await p.evaluate(() => historyStep(undo, redo));
    await p.evaluate(() => {
      selected = project.clips[0].id;
      lanes();
      project.magnetic = true;
      seek(3);
    });
    await drag(".trimEnd", -z + 3);
    assert.deepEqual(
      await p.evaluate(() => [current().len, project.clips[1].at]),
      [3, 3],
    );
    await p.evaluate(() => {
      current().keyframes = [0, 1].map((time) => ({
        time,
        x: 100 * time,
        y: 0,
        scale: 100,
        angle: 0,
        opacity: 100,
      }));
      numericKeys();
    });
    await p.selectOption("#easeStyle", "Ease in");
    assert(await p.evaluate(() => motion(current(), 0.5).x < 30));
    await drag("#motionCurve circle", 0, -36);
    assert(await p.evaluate(() => current().curve[0] > 0));
    await p.screenshot({ path: "dist/Easing.png" });
    await p.click("#close");
    await p.click("#layout");
    await p.click("#shortcutMenu");
    await p.click("#bindKeyI");
    await p.keyboard.press("l");
    assert.match(await p.textContent("#keyStatus"), /Already/);
    await p.keyboard.press("g");
    await p.click("#close");
    await p.keyboard.press("g");
    assert(await p.evaluate(() => review.start === t));
    await p.evaluate(() => {
      clearReview();
      exportMenu();
    });
    await p.selectOption("#delivery", "Reels / TikTok");
    assert(await p.isDisabled("#start"));
    await p.click("#reframe");
    await p.evaluate(() => exportMenu());
    assert.match(await p.textContent("#estimate"), /1080 × 1920/);
    assert(await p.isEnabled("#start"));
    await p.click("#close");
    await p.evaluate(() => {
      project = fresh();
      refresh();
    });
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => project.clips.length === 1);
    await p.evaluate(() => mixing());
    await p.locator(".channel input").first().fill("100");
    await p.locator(".channel button").nth(3).click();
    assert(
      await p.evaluate(() => trackGain(0) === 0 && trackGain(0, true) === 1),
    );
    await p.locator(".channel button").nth(3).click();
    await p.screenshot({ path: "dist/Mixer.png" });
    const peaks = await p.evaluate(async () => {
      const bytes = await offlineSound(2);
      const samples = new Int16Array(
        bytes.buffer,
        bytes.byteOffset,
        bytes.byteLength / 2,
      );
      const peak = [0, 0];
      samples.forEach(
        (v, i) => (peak[i % 2] = Math.max(peak[i % 2], Math.abs(v))),
      );
      return peak;
    });
    console.log("Stereo peaks", peaks);
    assert(peaks[0] < 5 && peaks[1] > 100);
    await p.setViewportSize({ width: 360, height: 760 });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Trim, snapping, curve, shortcuts, social presets and mixer passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
