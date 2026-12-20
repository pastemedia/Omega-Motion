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
    const openMatch = async () => {
      await p.click("#colourStudio");
      await p.click('#colourTabs button:text("Match")');
    };
    await openMatch();
    assert(await p.isDisabled("#matchShot"));
    await p.click('#colourTabs button:text("Wheels")');
    await p.fill('[aria-label="Warmth"]', "60");
    await p.click('#colourTabs button:text("Match")');
    await p.click("#pinShot");
    await p.click("#cancelGrade");
    await openMatch();
    await p.click("#matchShot");
    await p.waitForTimeout(300);
    await p.screenshot({ path: "dist/Match.png" });
    await p.setViewportSize({ width: 360, height: 760 });
    await p.waitForTimeout(150);
    await p.screenshot({ path: "dist/MatchPhone.png" });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth,
      ),
    );
    await p.click("#restoreShot");
    assert(await p.isDisabled("#restoreShot"));
    await p.click('#colourTabs button:text("Curves")');
    await p.selectOption('[aria-label="Curve channel"]', "Red");
    assert.equal(await p.inputValue('[aria-label="Mid"]'), "128");
    await p.click("#cancelGrade");
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.evaluate(async () => {
      project = fresh();
      t = 0;
      refresh();
      const files = [];
      for (const rgb of ["#907060", "#606060"]) {
        const pad = document.createElement("canvas");
        pad.width = 320;
        pad.height = 180;
        const g = pad.getContext("2d");
        g.fillStyle = rgb;
        g.fillRect(0, 0, 320, 180);
        files.push(
          new File(
            [await new Promise((resolve) => pad.toBlob(resolve))],
            rgb + ".png",
            { type: "image/png" },
          ),
        );
      }
      await importFiles(files);
      project.clips.forEach((c, i) => {
        c.at = i * 0.5;
        c.len = 0.5;
      });
      selected = project.clips[0].id;
      seek(0.2);
      refresh();
    });
    await openMatch();
    await p.click("#pinShot");
    await p.click("#cancelGrade");
    await p.evaluate(() => {
      selected = project.clips[1].id;
      seek(0.7);
      refresh();
    });
    await openMatch();
    await p.click("#matchShot");
    await p.fill('[aria-label="Strength"]', "50");
    await p.click("#commitGrade");
    await p.evaluate(async () => {
      const c = current();
      if (c.colour.mix !== 50 || c.colour.curves[1][2] !== 176)
        throw Error("Wrong curve");
      historyStep(undo, redo);
      if (project.clips[1].colour) throw Error("Undo");
      historyStep(redo, undo);
      await unpack(new Blob([await packBytes()]));
      selected = project.clips[1].id;
      seek(0.7);
      refresh();
    });
    await openMatch();
    await p.fill('[aria-label="Strength"]', "100");
    await p.click("#forgetShot");
    assert(await p.isDisabled("#matchShot"));
    await p.click("#commitGrade");
    const output = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(540, 24, 4000000));
    const path = await (await output).path();
    const frames = [0.25, 0.75].map((time) =>
      Array.from(
        execFileSync("ffmpeg", [
          "-v",
          "error",
          "-ss",
          String(time),
          "-i",
          path,
          "-frames:v",
          "1",
          "-vf",
          "scale=1:1",
          "-pix_fmt",
          "rgb24",
          "-f",
          "rawvideo",
          "-",
        ]),
      ),
    );
    console.log("Reference and matched MP4 frames", frames);
    assert(
      frames[0].length === 3 &&
        frames[0][0] - frames[0][2] > 32 &&
        frames[0].every((v, i) => Math.abs(v - frames[1][i]) < 5),
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
