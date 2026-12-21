const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    await p.tap('#workActions button:text("Trim")');
    await p.tap("#trimSides section:first-child button:last-child");
    await p.fill("#frames1", "5");
    await p.screenshot({ path: "dist/Trim41.png" });
    await p.tap("#commitTrim");
    assert.deepEqual(
      await p.evaluate(() => [
        current().len,
        current().offset,
        project.clips.filter((x) => x.track === 0)[1].at,
      ]),
      [3.5, 1 / 3, 3.5],
    );
    await p.evaluate(() => {
      historyStep(undo, redo);
      selected = project.clips[0].id;
      frameTrim();
    });
    await p.fill("#frames0", "15");
    await p.uncheck("#pullTrack");
    await p.click("#commitTrim");
    assert.deepEqual(
      await p.evaluate(() => [
        current().at,
        current().len,
        project.clips.filter((x) => x.track === 0)[1].at,
      ]),
      [0.5, 3.5, 4],
    );
    await p.setViewportSize({ width: 1360, height: 820 });
    await p.evaluate(async () => {
      await activate(fresh(true));
      project.magnetic = true;
      const c = project.clips[1],
        title = project.clips.find((x) => x.kind === "text");
      title.at = c.at + 0.25;
      title.anchor = { id: c.id, offset: 0.25 };
      frameTrim();
    });
    await p.fill("#frames1", "30");
    await p.click("#commitTrim");
    assert.equal(
      await p.evaluate(() => project.clips.find((c) => c.anchor).at),
      3.25,
    );
    await p.evaluate(() => historyStep(undo, redo));
    const clip = p.locator(".clip").first();
    const rect = await clip.boundingBox();
    await p.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await p.mouse.down();
    await p.mouse.move(rect.x + rect.width, rect.y + rect.height / 2);
    await clip.dispatchEvent("pointercancel");
    await p.mouse.up();
    assert.deepEqual(
      await p.evaluate(() => [project.clips[0].at, redo.length]),
      [0, 1],
    );
    await p.evaluate(async () => await activate(fresh()));
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => project.clips.length === 1);
    await p.evaluate(async () => {
      const source = assets.get(current().asset),
        key = uid(),
        file = new File([source.file], "Camera B.mp4", { type: "video/mp4" });
      await loadAsset(file, key);
      await request(store("media", true).put(file, key));
      project.assets.push(key);
      refresh();
    });
    await p.click("#manageMedia");
    await p.selectOption("#proxyHeight", "240");
    await p.click("#timelineProxies");
    await p.waitForSelector("#disablePreviews:enabled", { timeout: 60000 });
    assert.deepEqual(
      await p.evaluate(() =>
        project.assets.map((id) => !!assets.get(id).proxy),
      ),
      [true, false],
    );
    await p.click("#disablePreviews");
    await p.waitForSelector("#enablePreviews:enabled");
    await p.screenshot({ path: "dist/Proxies41.png" });
    await p.click("#close");
    await p.evaluate(() => {
      queuePaused = true;
      enqueue([1080, 60, 8000000]);
    });
    await p.waitForFunction(
      async () =>
        (await request(
          (await queueStore()).transaction("jobs").objectStore("jobs").count(),
        )) === 1,
    );
    await p.reload();
    await p.waitForFunction(() => jobs[0]?.state === "Interrupted");
    assert.ok(
      await p.evaluate(() => {
        const a = assets.get(project.assets[0]);
        return a.preview && !a.proxy && !activeJob;
      }),
    );
    await p.evaluate(() => queuePanel());
    await p.screenshot({ path: "dist/Queue41.png" });
    await p.click('#jobs button:text("Retry lighter")');
    await p.waitForFunction(() => !activeJob, null, { timeout: 90000 });
    assert.deepEqual(
      await p.evaluate(() => jobs[0].settings),
      [540, 30, 3000000],
    );
    assert.ok(
      await p.evaluate(() => jobs[0].output?.size > 0),
      await p.textContent("#jobs"),
    );
    await p.waitForFunction(
      async () =>
        (await request(
          (await queueStore()).transaction("jobs").objectStore("jobs").count(),
        )) === 0,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Touch trim, ripple, selective proxies, saved queue and lighter MP4 retry passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
