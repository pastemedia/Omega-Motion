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
    await p.evaluate(async () => await activate(fresh()));
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => project.clips.length === 1);
    await p.evaluate(() => {
      const a = current();
      project.clips.push(
        { ...structuredClone(a), id: uid(), track: 1, volume: 0, hue: 140 },
        { ...structuredClone(a), id: uid(), track: 3, kind: "audio" },
      );
      t = 0;
      refresh();
      multicam();
    });
    await p.click("#angles button:first-child");
    await p.fill("#angleTime", "1");
    await p.click("#angles button:last-child");
    await p.waitForFunction(() =>
      [...document.querySelectorAll("#angles video")].every(
        (v) => v.readyState >= 2,
      ),
    );
    await p.screenshot({ path: "dist/Multicam.png" });
    await p.setViewportSize({ width: 360, height: 760 });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.screenshot({ path: "dist/MulticamPhone.png" });
    await p.click("#applyAngles");
    await p.setViewportSize({ width: 1360, height: 820 });
    assert.deepEqual(
      await p.evaluate(() =>
        project.clips
          .filter((c) => c.kind === "video" && !c.angleHidden)
          .map((c) => [c.track, c.at, c.offset]),
      ),
      [
        [0, 0, 0],
        [1, 1, 1],
      ],
    );
    await p.evaluate(() => lutBrowser());
    const cube =
      "LUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n";
    await p.setInputFiles("#cubeFiles", {
      name: "Neutral.cube",
      mimeType: "text/plain",
      buffer: Buffer.from(cube),
    });
    await p.click("#cubeGrid button:has-text('Neutral')");
    assert(await p.evaluate(() => !!current().lut));
    await p.evaluate(() => duckPanel());
    await p.click("#analyseDuck");
    await p.waitForFunction(() => project.duck?.regions.length);
    assert(await p.evaluate(() => Math.abs(duckGain(3, 0.4) - 0.251) < 0.002));
    const ratio = await p.evaluate(async () => {
      const peak = async () => {
        const bytes = await offlineSound(2, 3);
        const data = new Int16Array(bytes.buffer);
        let value = 0;
        for (const x of data) value = Math.max(value, Math.abs(x));
        return value;
      };
      const d = project.duck,
        low = await peak();
      delete project.duck;
      const high = await peak();
      project.duck = d;
      return low / high;
    });
    console.log("Ducked peak ratio", ratio);
    assert(Math.abs(ratio - 0.251) < 0.005);
    await p.click("#close");
    await p.evaluate(() => {
      seek(0.2);
      titleDesigner();
    });
    await p.fill("#headline", "Behind the scenes");
    await p.selectOption("#animation", "Pop");
    await p.waitForTimeout(700);
    await p.screenshot({ path: "dist/Designer.png" });
    await p.click("#makeTitle");
    await p.evaluate(() => {
      current().len = 1.5;
      compoundMenu();
    });
    await p.fill("#seqName", "Opening");
    await p.click("#nest");
    await p.click(".compound");
    assert(await p.evaluate(() => !!insideSequence));
    await p.click('[aria-label="Return to main timeline"]');
    await p.evaluate(async () => unpack(new Blob([await packBytes()])));
    assert(
      await p.evaluate(
        () =>
          project.clips.some(
            (c) =>
              c.titleDesign?.motion === "Pop" && c.sequenceName === "Opening",
          ) &&
          project.clips.some((c) => project.luts[c.lut]) &&
          project.duck.depth === 12,
      ),
    );
    await p.evaluate(() => queuePanel());
    await p.click("#holdQueue");
    await p.evaluate(() => {
      enqueue([540, 24, 2000000]);
      enqueue([540, 30, 2000000]);
    });
    await p.click('#jobs button:has-text("Run next")');
    assert(await p.evaluate(() => !activeJob && jobs[0].settings[1] === 30));
    await p.locator("#jobs .row").last().getByText("Remove").click();
    await p.click("#holdQueue");
    await p.click('#jobs button:has-text("Cancel")');
    assert.equal(await p.evaluate(() => jobs[0].state), "Cancelled");
    await p.click('#jobs button:has-text("Retry")');
    await p.waitForFunction(() => !activeJob, null, { timeout: 90000 });
    assert.equal(await p.evaluate(() => jobs[0].state), "Ready");
    const file = p.waitForEvent("download");
    await p.click('#jobs button:has-text("Save")');
    const path = await (await file).path();
    assert.equal(
      +execFileSync("ffprobe", [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=nb_frames",
        "-of",
        "csv=p=0",
        path,
      ]),
      60,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Camera cuts, LUT, ducking, title, sequence, Pack and queue passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
