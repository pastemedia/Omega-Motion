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
    const snap = (name) => p.screenshot({ path: "dist/" + name + "42.png" });
    await p.evaluate(() => {
      current().keyframes = [0, 1, 2, 3, 4].map((time, i) => ({
        time,
        x: [-95, 0, 80, 20, -60][i],
        y: 0,
        scale: 100,
        angle: 0,
        opacity: 100,
      }));
      numericKeys();
    });
    await p.click("#openGraph");
    const box = await p.locator("#graphPad").boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height * 0.33);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.22, {
      steps: 6,
    });
    await p.mouse.up();
    assert.equal(await p.inputValue("#graphIndex"), "2");
    await p.fill("#graphValue", "144");
    await p.press("#graphValue", "Tab");
    const phone = async (name) => {
      await p.setViewportSize({ width: 360, height: 760 });
      await snap(name + "Phone");
      assert.ok(
        await p.evaluate(
          () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
        ),
        name,
      );
      await p.setViewportSize({ width: 1360, height: 820 });
    };
    await snap("Motion");
    await phone("Graph");
    await p.click("#graphApply");
    assert.ok(
      await p.evaluate(
        () =>
          current().keyframes[2].time > 2 && current().keyframes[2].x === 144,
      ),
    );
    await p.evaluate(() => mixing());
    const gain = p.locator(".gainDb").first();
    await gain.fill("-6");
    await gain.press("Tab");
    await p.click('#mixScenes button:text("Store A")');
    await gain.fill("-12");
    await gain.press("Tab");
    await p.click('#mixScenes button:text("Store B")');
    await p.click('#mixScenes button:text("Recall A")');
    assert.ok(
      await p.evaluate(() => Math.abs(trackGain(0) - 10 ** (-6 / 20)) < 1e-6),
    );
    await snap("Mixer");
    await phone("Mixer");
    await p.click("#close");
    await p.evaluate(() => transitionLibrary());
    await p.click('#cutTabs button:text("Optics")');
    await p.click('#cutGrid button:text("Light sweep")');
    await p.click("#cutPlay");
    await snap("Optics");
    await p.click("#applyCut");
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert.ok(
      await p.evaluate(
        () =>
          project.clips.some((c) => c.join?.style === "Light sweep") &&
          project.mixScenes.B.levels[0] < 26,
      ),
    );
    await p.click("#layout");
    await p.selectOption("#dockPlace", "Below preview");
    await p.click("#dockPrefs summary");
    await p.uncheck('#dockGroups input[value="Titles"]');
    await p.selectOption("#dockGroup", "Sound");
    await p.fill("#deskName", "Audio edit");
    await p.click("#saveDesk");
    await snap("Layout");
    await phone("Layout");
    await p.selectOption("#dockPlace", "Above preview");
    await p.check('#dockGroups input[value="Titles"]');
    await p.click("#deskList .grow");
    await p.reload();
    await p.waitForSelector("#modeSound");
    assert.ok(
      await p.evaluate(
        () =>
          $("#workDock") === $("#viewer").lastElementChild &&
          $("#modeTitles").hidden &&
          $("#modeSound").getAttribute("aria-pressed") === "true",
      ),
    );
    await p.waitForFunction(
      () => typeof project !== "undefined" && project?.clips.length,
    );
    await p.evaluate(() => activate(fresh()));
    const sample =
      "/usr/share/matplotlib/mpl-data/sample_data/grace_hopper.jpg";
    await p.setInputFiles(
      "#files",
      require("node:fs").existsSync(sample) ? sample : "web/mark.png",
    );
    await p.waitForFunction(() => current()?.kind === "image");
    await p.evaluate(() => portraitStudio());
    await p.fill("#matteCleanup", "80");
    await p.click("#showMask");
    const brightness = () =>
      p.evaluate(() => {
        const pixels = $("#matteView")
          .getContext("2d")
          .getImageData(0, 0, 640, 360).data;
        let total = 0;
        for (let i = 0; i < pixels.length; i += 4) total += pixels[i];
        return total;
      });
    const before = await brightness();
    await p.check("#matteInvert");
    assert.notEqual(before, await brightness());
    await snap("Matte");
    await phone("Matte");
    await p.click("#saveMask");
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert.ok(
      await p.evaluate(() => {
        const scores = new Float32Array(65536);
        scores[300] = 1;
        return (
          current().matte.invert &&
          current().matte.cleanup === 80 &&
          cleanMatte(scores, 100)[300] === 0 &&
          !validMatte({ edge: 0, softness: 30, cleanup: 200 })
        );
      }),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Graph, A/B mix, optical joins, workspace recall and mask cleanup passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
