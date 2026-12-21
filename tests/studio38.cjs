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
    await p.evaluate(() => scopeStudio());
    await p.selectOption("#warnLevel", "90");
    assert.match(await p.textContent("#scopeStats"), /90%/);
    const before = await p.evaluate(() => all("#charts canvas")[2].toDataURL());
    await p.uncheck("#vectorTargets");
    assert(
      before !== (await p.evaluate(() => all("#charts canvas")[2].toDataURL())),
    );
    await p.click("#close");
    await p.evaluate(() => motionPacks());
    await p.selectOption("#packKind", "Data ring");
    await p.fill("#packTitle", "72%");
    await p.waitForTimeout(620);
    await p.screenshot({ path: "dist/DataRing.png" });
    await p.click("#packApply");
    await p.evaluate(() => captionStudio(true));
    await p.fill('[aria-label="New caption"]', "Every frame matters");
    await p.click('#styleShelf button:text("Marker")');
    await p.click("#applyCaption");
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert(
      await p.evaluate(
        () =>
          project.clips.some((c) => c.layout === "Data ring") &&
          project.clips.some((c) => c.subtitle?.animation === "Underline"),
      ),
    );
    await p.evaluate(() => activate(fresh()));
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => {
      seek(0);
      spectrumStudio();
    });
    await p.click("#specPlay");
    await p.waitForFunction(() =>
      /^(43[5-9]|44[0-5]) Hz/.test($("#specRead").textContent),
    );
    await p.waitForTimeout(440);
    console.log("Spectrum", await p.textContent("#specRead"));
    await p.screenshot({ path: "dist/Spectrum.png" });
    await p.click("#close");
    await p.evaluate(() => {
      pause();
      mediaManager();
    });
    await p.click("#batchProxy");
    await p.waitForFunction(() => assets.get(current().asset).preview);
    await p.click("#close");
    await p.evaluate(() => portraitStudio());
    await p.fill("#matteEdge", "12");
    await p.fill("#matteSoft", "29");
    await p.click("#showMask");
    await p.click("#saveMask");
    assert(
      await p.evaluate(
        () =>
          current().cutout &&
          current().matte.edge === 12 &&
          current().matte.softness === 29 &&
          !validMatte({ edge: 26, softness: 5 }),
      ),
    );
    await p.evaluate(async () => {
      const bad = historyEntry(project, "Unlinked", "missing");
      bad.assets.push(uid());
      await request(store("projects", true).put(bad, bad.id));
      const good = historyEntry(project, "Safe version", "saved");
      await request(store("projects", true).put(good, good.id));
      await storageStudio();
    });
    assert.match(await p.textContent("#recoveryList"), /1 missing/);
    await p.screenshot({ path: "dist/Storage.png" });
    await p.click("#clearLocal");
    await p.click("#clearLocal");
    await p.waitForFunction(
      () => !assets.get(current().asset).preview && $("#clearLocal").disabled,
    );
    const id = await p.evaluate(() => project.id);
    await p.click('#recoveryList .row:has-text("Safe version") button');
    await p.waitForFunction((id) => project.id !== id && !$("#modal").open, id);
    assert(
      await p.evaluate(
        () =>
          current().matte.edge === 12 &&
          assets.has(current().asset) &&
          !assets.get(current().asset).preview,
      ),
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => portraitStudio());
    await p.waitForSelector("#saveMask:enabled");
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.click("#close");
    await p.evaluate(async () => {
      await activate(fresh());
      project.clips = Array.from({ length: 5000 }, (_, i) => ({
        ...baseClip("scene", i * 2, 0, 1),
        scene: 0,
      }));
      const c = project.clips[0],
        points = snapTargets(c, 1);
      for (let i = 1; i < 5000; i++) {
        const target = i * 2;
        if (nearestEdge(target + 0.001, c, 1, false, points) !== target)
          throw Error("Incorrect snapping");
      }
      if (nearestEdge(2.01, c, 1, true, points) !== 2.01)
        throw Error("Snap bypass");
      project.clips = [];
    });
    await p.evaluate(() => captionStudio(true));
    await p.fill('[aria-label="New caption"]', "Make every word count");
    await p.click('#styleShelf button:text("Bounce")');
    assert(
      await p.evaluate(() =>
        all("#styleShelf button").every(
          (b) => b.scrollWidth <= b.clientWidth + 1,
        ),
      ),
    );
    await p.screenshot({ path: "dist/Captions.png" });
    await p.click("#close");
    const sample =
      "/usr/share/matplotlib/mpl-data/sample_data/grace_hopper.jpg";
    if (require("node:fs").existsSync(sample)) {
      await p.evaluate(() => activate(fresh()));
      await p.setInputFiles("#files", sample);
      await p.waitForFunction(() => current()?.kind === "image");
      await p.evaluate(() => portraitStudio());
      const coverage = () =>
        p.evaluate(() => {
          const data = $("#matteView")
            .getContext("2d")
            .getImageData(0, 0, 640, 360).data;
          let n = 0;
          for (let i = 3; i < data.length; i += 4) n += data[i];
          return n / 255;
        });
      await p.fill("#matteEdge", "-20");
      const thin = await coverage();
      await p.fill("#matteEdge", "20");
      const wide = await coverage();
      console.log("Portrait coverage", Math.round(thin), Math.round(wide));
      assert(thin > 0 && wide > thin);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Scopes, graphics, subtitles, spectrum, cutout, recovery, proxy cleanup and 5000-clip snapping passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
