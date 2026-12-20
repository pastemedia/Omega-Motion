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
    const open = () => p.click('#tools [aria-label="Transitions"]');
    await open();
    assert.equal(await p.locator("#cutGrid button").count(), 20);
    assert.equal(await p.locator(".cutPoint").count(), 2);
    await p.click("#cutPlay");
    await p.screenshot({ path: "dist/Transitions.png" });
    assert.equal(
      await p.evaluate(
        () =>
          new Set(all("#cutGrid canvas").map((pad) => pad.toDataURL())).size,
      ),
      20,
    );
    await p.click('#cutTabs button:text("Wipe")');
    assert.equal(await p.locator("#cutGrid button").count(), 4);
    await p.click('#cutTabs button:text("All")');
    await p.fill("#cutDuration", "0.8");
    await p.selectOption("#cutEase", "Linear");
    await p.click('#cutGrid button:text("Iris")');
    await p.fill("#presetName", "Circle");
    await p.click("#storeCut");
    await p
      .locator('#cutGrid button:text("Push left")')
      .dragTo(p.locator(".cutPoint").first());
    await p.waitForSelector("#cutLibrary", { state: "detached" });
    assert(
      await p.evaluate(
        () =>
          project.clips[1].join.style === "Push left" &&
          project.clips[1].join.duration === 0.8,
      ),
    );
    await p.click(".cutPoint");
    await p.selectOption("#savedCuts", "0");
    assert.equal(await p.innerText("#cutName"), "Iris");
    await p.setViewportSize({ width: 360, height: 760 });
    await p.click("#cutPlay");
    await p.waitForTimeout(140);
    await p.screenshot({ path: "dist/TransitionsPhone.png" });
    assert(
      await p.evaluate(
        () => $("#cutLibrary").scrollWidth <= $("#cutLibrary").clientWidth,
      ),
    );
    await p.click("#applyCut");
    await p.evaluate(async () => {
      if (project.clips[1].join.style !== "Iris") throw Error("Preset");
      historyStep(undo, redo);
      if (project.clips[1].join.style !== "Push left") throw Error("Undo");
      historyStep(redo, undo);
      await unpack(new Blob([await packBytes()]));
      if (project.clips[1].join.style !== "Iris") throw Error("Round trip");
      if (validJoin({ style: "Fake", duration: 1, ease: "Linear" }))
        throw Error("Validation");
      for (const ratio of ["16:9", "9:16", "1:1"]) {
        project.ratio = ratio;
        size(270);
        for (const style of Object.values(cutStyles).flat()) {
          project.clips[1].join.style = style;
          for (const time of [3.75, 4, 4.25]) {
            t = time;
            draw();
          }
        }
      }
    });
    await p.setViewportSize({ width: 1360, height: 820 });
    await p.click(".cutPoint");
    await p.selectOption("#savedCuts", "0");
    await p.click("#deleteCut");
    await p.click("#removeCut");
    assert(await p.evaluate(() => !project.clips[1].join));
    await p.evaluate(() => {
      project = fresh();
      t = 0;
      refresh();
    });
    for (const [i, colors] of [
      ["a", ["red", "lime"]],
      ["b", ["lime", "blue"]],
    ]) {
      execFileSync("ffmpeg", [
        "-v",
        "error",
        ...colors.flatMap((col) => [
          "-f",
          "lavfi",
          "-i",
          "color=c=" + col + ":s=320x180:r=24:d=0.5",
        ]),
        "-filter_complex",
        "concat=n=2:v=1:a=0",
        "-c:v",
        "libx264",
        "-y",
        "/tmp/cut28" + i + ".mp4",
      ]);
      await p.setInputFiles("#files", "/tmp/cut28" + i + ".mp4");
      await p.waitForFunction(
        (n) => project.clips.length === n,
        i === "a" ? 1 : 2,
      );
    }
    await p.evaluate(() => {
      project.clips.forEach((c, i) => {
        c.at = c.offset = i * 0.5;
        c.len = 0.5;
        c.track = 0;
      });
      refresh();
    });
    await open();
    await p.selectOption("#cutEase", "Linear");
    await p.fill("#cutDuration", "0.5");
    await p.click("#applyCut");
    const output = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(540, 24, 4000000));
    const file = await (await output).path();
    const data = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-i",
      file,
      "-vf",
      "scale=1:1",
      "-pix_fmt",
      "rgb24",
      "-f",
      "rawvideo",
      "-",
    ]);
    assert.equal(data.length, 24 * 3);
    const red = (i) => data[3 * i],
      blue = (i) => data[3 * i + 2];
    console.log(
      "RGB at frames 6, 12 and 18",
      ...[6, 12, 18].map((i) => Array.from(data.slice(i * 3, i * 3 + 3))),
    );
    assert(red(6) > 200 && blue(6) < 25 && red(18) < 25 && blue(18) > 200);
    assert(Math.abs(red(12) - blue(12)) < 30 && red(12) > 95);
    for (let i = 0; i < 24; i++) {
      assert(data[3 * i + 1] < 30);
      if (i > 6 && i <= 18) assert(blue(i) > blue(i - 1));
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
