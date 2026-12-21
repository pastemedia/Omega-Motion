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
    const snap = (name) => p.screenshot({ path: "dist/" + name + "45.png" });
    await p.click("#modeColour");
    await p.click('#workActions button:text("Lighting")');
    await p.click('#lightLooks button:text("Golden hour")');
    await p.fill('[aria-label="Intensity"]', "82");
    await p.waitForTimeout(180);
    await snap("Lighting");
    await p.click("#commitGrade");
    assert.ok(
      await p.evaluate(() => {
        const s = current().colour,
          d = new ImageData(100, 100);
        colourPixels(d, s);
        return (
          s.light.amount === 82 &&
          d.data[(16 * 100 + 18) * 4] > 150 &&
          d.data.at(-4) === 0 &&
          !validLight({ ...s.light, radius: 0 })
        );
      }),
    );
    await p.evaluate(() => exportMenu());
    await p.selectOption("#delivery", "TikTok action");
    assert.ok(await p.isDisabled("#start"));
    await p.selectOption("#delivery", "YouTube 4K");
    assert.match(await p.innerText("#estimate"), /3840 × 2160/);
    await p.click("#close");
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.selectOption("#collection", "Needs proxy");
    await p.fill("#filterMedia", "clip");
    await p.click("#editBins");
    await p.fill("#binTitle", "Rushes");
    await p.click("#storeBin");
    await p.fill("#filterMedia", "");
    await p.selectOption("#collection", "Unused");
    assert.equal(await p.locator("#bin [data-kind]").count(), 0);
    await p.selectOption("#collection", "saved-0");
    assert.equal(await p.inputValue("#filterMedia"), "clip");
    assert.equal(await p.locator("#bin [data-kind]").count(), 1);
    await snap("Bin");
    await p.click("#manageMedia");
    await p.selectOption("#proxyHeight", "240");
    await p.click("#timelineProxies");
    await p.waitForFunction(
      () => assets.get(current().asset).preview?.height === 240,
    );
    assert.equal(await p.locator("#bin [data-kind]").count(), 0);
    await p.click("#close");
    await p.evaluate(() => speedStudio());
    await p.click("#rampDesigner summary");
    await p.fill("#rampHold", "30");
    await p.fill("#rampCentre", "60");
    await p.click("#buildRamp");
    await p.check("#slowEnabled");
    await p.fill("#slowFPS", "25");
    await snap("Ramp");
    await p.setViewportSize({ width: 360, height: 760 });
    assert.ok(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.setViewportSize({ width: 1360, height: 820 });
    await p.click("#commitSpeed");
    assert.ok(
      await p.evaluate(() => {
        const c = current();
        return (
          c.flowFPS === 25 &&
          validRates(c.rates) &&
          c.rates.length === 22 &&
          Math.abs(sourceTime(c, c.len) - 2) < 1e-6 &&
          clipRate(c, 0.6 * c.len) === 0.25
        );
      }),
    );
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert.ok(
      await p.evaluate(
        () =>
          project.collections[0].name === "Rushes" &&
          project.clips.some((c) => c.flowFPS === 25) &&
          project.clips[0].colour.light.amount === 82,
      ),
    );
    assert.deepEqual(
      await p.evaluate(() =>
        groupCentre([
          { x: 4, y: 10, width: 20, height: 20 },
          { x: 60, y: 60, width: 30, height: 18 },
        ]),
      ),
      { x: 47, y: 44 },
    );
    const expected = await p.evaluate(() => {
      const c = project.clips.find((c) => c.flowFPS);
      c.colour = project.clips[0].colour;
      c.at = 0;
      project.clips = [c];
      selected = c.id;
      t = 0;
      refresh();
      return Math.ceil(c.len * 24 - 1e-6);
    });
    const download = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(270, 24, 2000000));
    const path = await (await download).path();
    const frames = require("node:child_process")
      .execFileSync("ffprobe", [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=nb_frames",
        "-of",
        "csv=p=0",
        path,
      ])
      .toString();
    assert.equal(Number(frames), expected);
    console.log("Ramped MP4 frames", expected);
    const sample =
      "/usr/share/matplotlib/mpl-data/sample_data/grace_hopper.jpg";
    if (require("node:fs").existsSync(sample)) {
      await p.evaluate(() => activate(fresh()));
      await p.setInputFiles("#files", sample);
      await p.waitForFunction(() => current()?.kind === "image");
      await p.setViewportSize({ width: 390, height: 844 });
      await p.evaluate(() => reframe());
      await p.selectOption("#cropMode", "Group");
      await p.click("#analyseCrop");
      await p.waitForSelector("#applyCrop:enabled", { timeout: 60000 });
      await p.fill("#anchorX", "40");
      await snap("Group");
      await p.click("#applyCrop");
      assert.ok(
        await p.evaluate(
          () => current().keyframes.length === 1 && project.ratio === "9:16",
        ),
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Smart collections, ramp timing, lighting, group framing and delivery passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
