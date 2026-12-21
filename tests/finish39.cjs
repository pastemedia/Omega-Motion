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
    await p.evaluate(() => actions());
    await p.screenshot({ path: "dist/Tools.png" });
    await p.fill("#toolSearch", "GPU");
    await p.press("#toolSearch", "ArrowDown");
    await p.keyboard.press("Enter");
    await p.waitForFunction(() =>
      $("#gpuRows")?.textContent.includes("VP8 · 3840"),
    );
    await p.screenshot({ path: "dist/Graphics39.png" });
    await p.click("#close");
    await p.evaluate(() => actions());
    await p.selectOption("#toolGroup", "Recent");
    assert.equal(await p.locator("#actions button").count(), 1);
    await p.click("#close");
    await p.evaluate(() => {
      seek(1);
      compoundMenu();
    });
    for (const name of ["Main scene", "Opening"]) {
      await p.fill("#seqName", name);
      if (name === "Opening") await p.locator("#members input").last().check();
      await p.click("#nest");
      await p.click(".compound");
      if (name === "Main scene") await p.click('[aria-label="Nest layers"]');
    }
    assert.equal(await p.textContent(".sequencePath"), "Main scene › Opening");
    await p.click('[aria-label="Return to parent sequence"]');
    await p.click(".compound");
    await p.evaluate(() => maskEditor());
    let box = await p.locator("#maskPad").boundingBox();
    const point = (x, y) => [box.x + x * box.width, box.y + y * box.height];
    for (const [x, y] of [
      [0.2, 0.2],
      [0.8, 0.2],
      [0.5, 0.85],
    ])
      await p.mouse.click(...point(x, y));
    await p.click("#storeShape");
    await p.fill("#maskClock", "2");
    box = await p.locator("#maskPad").boundingBox();
    await p.mouse.move(...point(0.2, 0.2));
    await p.mouse.down();
    await p.mouse.move(...point(0.4, 0.2), { steps: 5 });
    await p.mouse.up();
    await p.click("#storeShape");
    await p.screenshot({ path: "dist/AnimatedMask.png" });
    await p.click("#finishMask");
    assert(
      await p.evaluate(
        () => Math.abs(polygonAt(current(), 1)[0][0] + 0.2) < 0.015,
      ),
    );
    await p.evaluate(() => dynamicsStudio());
    await p.fill("#dyn-ratio", "8");
    await p.click("#dynApply");
    await p.evaluate(async () => await unpack(new Blob([await packBytes()])));
    assert(
      await p.evaluate(() => {
        const c = project.clips.find((x) => x.maskKeys);
        return (
          c.maskKeys.length === 2 &&
          pathFor(c.sequence).length === 2 &&
          project.dynamics.ratio === 8 &&
          !validSequences({ sequenceTree: { a: { parent: "a", name: "A" } } })
        );
      }),
    );
    await p.click(".compound");
    await p.click(".compound");
    await p.click('[aria-label="Unpack compound"]');
    assert.equal(await p.textContent(".sequencePath"), "Main scene");
    await p.evaluate(() => activate(fresh()));
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => trackSubject("Stabilize"));
    await p.selectOption("#steadyMode", "Lock point");
    await p.selectOption("#steadyAxis", "Horizontal");
    await p.check("#autoCrop");
    assert(
      await p.evaluate(() => {
        const c = structuredClone(current());
        stabilize(c, [
          { time: 0, x: 0, y: 0 },
          { time: 1, x: 5, y: 7 },
        ]);
        return (
          c.keyframes[1].scale > 100 &&
          c.keyframes[1].y === c.y &&
          c.keyframes[1].x < 0
        );
      }),
    );
    await p.click("#cancelTrack");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => dynamicsStudio());
    await p.fill("#dyn-threshold", "-44");
    await p.fill("#dyn-ratio", "15");
    await p.screenshot({ path: "dist/DynamicsPhone.png" });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.click("#dynApply");
    const peaks = await p.evaluate(async () => {
      async function peak() {
        const bytes = await offlineSound(end());
        return new Int16Array(bytes.buffer).reduce(
          (n, x) => Math.max(n, Math.abs(x)),
          0,
        );
      }
      const compressed = await peak();
      project.dynamics = {
        ...project.dynamics,
        threshold: 0,
        ratio: 1,
        makeup: 18,
        ceiling: -12,
      };
      const limited = await peak();
      project.mastering = "Off";
      return [compressed, await peak(), limited];
    });
    console.log("Dynamics peaks", peaks);
    assert(peaks[0] > 0 && peaks[0] < peaks[1]);
    assert(peaks[2] > 0 && peaks[2] <= Math.ceil(32767 * 10 ** (-12 / 20)));
    assert(
      await p.evaluate(() => {
        const words = ["um", "we", "we"].map((word, i) => ({
          word,
          start: i * 0.25,
          end: i * 0.25 + 0.2,
        }));
        const suggestions = suggestCuts(
          new Float32Array(16000).fill(0.25),
          words,
          1,
        );
        return (
          suggestions.length === 2 && suggestions[1].type.startsWith("Repeat")
        );
      }),
    );
    if (require("node:fs").existsSync("/tmp/test.wav")) {
      await p.evaluate(() => activate(fresh()));
      await p.setInputFiles("#files", "/tmp/test.wav");
      await p.waitForFunction(() => current()?.kind === "audio");
      await p.evaluate(() => smartCuts());
      console.log(await p.textContent("#smartInfo"));
      assert.match(await p.textContent("#smartInfo"), /Offline speech/);
      await p.screenshot({ path: "dist/SmartCuts.png" });
      if (await p.locator("#suggestions input").count()) {
        const duration = await p.evaluate(() => current().len);
        await p.locator("#suggestions input").first().check();
        await p.click("#commitCuts");
        assert(await p.evaluate((d) => end() < d, duration));
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      "Diagnostics, recent tools, sequences, masks, stabilisation, dynamics and smart cuts passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
