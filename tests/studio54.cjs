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
    await p.evaluate(async () => {
      await activate(fresh());
      titleDesigner();
    });
    await p.fill("#headline", "AFTER HOURS");
    await p.fill("#titleDetail", "A night in the city");
    await p.fill("#titleSize", "14");
    await p.fill("#timing", "1");
    await p.selectOption("#animation", "Cascade");
    await p.selectOption("#typeUnit", "Letters");
    await p.selectOption("#typeOrder", "Centre out");
    await p.fill("#typeDelay", "70");
    await p.fill("#titleSeek", "205");
    await p.waitForFunction(() => $("#titleStamp").textContent === "0.82 s");
    await p.click("#titleStyles summary");
    await p.fill("#styleName54", "Night opening");
    await p.click("#saveTitleStyle");
    await p.screenshot({ path: "dist/Type54.png" });
    const preview = () => p.evaluate(() => $("#titlePreview").toDataURL());
    const first = await preview();
    await p.waitForTimeout(100);
    assert.equal(await preview(), first);
    const frames = new Set([first]);
    for (const style of ["Fan", "Spring", "Curtain"]) {
      await p.selectOption("#animation", style);
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
      );
      frames.add(await preview());
    }
    assert.equal(frames.size, 4);
    assert(
      await p.evaluate(
        () =>
          titleUnits("Á👩‍💻", "Letters").length === 2 &&
          titleUnits("مرحبا", "Letters").length === 1 &&
          !validStagger({ stagger: 100 }) &&
          !validEase54([0, 2]),
      ),
    );
    await p.fill("#headline", "MIDNIGHT");
    await p.fill("#titleSize", "6");
    await p.click("#styleList54 .grow");
    assert.equal(await p.inputValue("#animation"), "Cascade");
    assert.equal(await p.inputValue("#titleSize"), "14");
    assert.equal(await p.inputValue("#headline"), "MIDNIGHT");
    await p.fill("#headline", "AFTER HOURS");
    await p.setViewportSize({ width: 390, height: 844 });
    const fits = () =>
      p.evaluate(() => $("#modal").scrollWidth <= $("#modal").clientWidth + 1);
    assert(await fits());
    await p.screenshot({ path: "dist/TypePhone54.png" });
    await p.click("#makeTitle");
    await p.setViewportSize({ width: 1360, height: 820 });
    await p.click("#motionPresets");
    await p.selectOption("#motionChoice", "Swing");
    await p.click("#useMotion");
    await p.evaluate(() => numericKeys());
    await p.selectOption("#easeSegment", "0");
    await p.selectOption("#easeStyle", "Back in and out");
    assert(
      await p.evaluate(() => {
        const c = current();
        return (
          motion(c, 0.16).x < -24 &&
          motion(c, 1.44).x > 0 &&
          motion(c, 1.44).opacity === 100
        );
      }),
    );
    await p.screenshot({ path: "dist/Curve54.png" });
    await p.click("#close");
    await p.click("#motionPresets");
    await p.fill("#motionName", "Opening swing");
    await p.click("#saveMotion");
    assert.equal(await p.inputValue("#motionChoice"), "Opening swing");
    await p.waitForTimeout(500);
    await p.screenshot({ path: "dist/Presets54.png" });
    await p.click("#close");
    await p.evaluate(() => {
      current().len = 1;
      current().keyframes = [];
      refresh();
    });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => animationLibrary(current()));
    assert(await fits());
    await p.selectOption("#motionChoice", "Opening swing");
    await p.click("#useMotion");
    assert(await p.evaluate(() => current().keyframes[1].time === 0.4));
    await p.evaluate(() => historyStep(undo, redo));
    assert(await p.evaluate(() => !project.clips[0].keyframes.length));
    await p.evaluate(async () => {
      historyStep(redo, undo);
      await unpack(new Blob([await packBytes()]));
    });
    assert(
      await p.evaluate(() => {
        const c = project.clips[0];
        return (
          c.titleDesign.stagger === 70 &&
          c.keyframes[0].ease[0] === -0.5 &&
          c.keyframes[3].time === 1
        );
      }),
    );
    await p.setViewportSize({ width: 1360, height: 820 });
    const ready = p.waitForEvent("download", { timeout: 60000 });
    await p.evaluate(() => offlineExport(270, 24, 2000000));
    await (await ready).saveAs("/tmp/type54.mp4");
    assert.equal(
      Number(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=nb_frames",
          "-of",
          "csv=p=0",
          "/tmp/type54.mp4",
        ]),
      ),
      24,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Animated typography, mobile layout, easing, preset timing, undo, Pack and MP4 passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
