const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.goto(process.env.EDITOR_URL);
    await p.click(".welcome button");
    await p.evaluate(() => captionStudio(true));
    await p.fill('[aria-label="New caption"]', "Make every word count");
    await p.fill("#captionSize", "7");
    await p.click("#applyCaption");
    assert(
      await p.evaluate(
        () => current().caption && current().text === "Make every word count",
      ),
    );
    await p.evaluate(() => captionStudio());
    await p.fill("#previewTime", "650");
    await p.waitForTimeout(120);
    await p.screenshot({ path: "dist/Captions.png" });
    await p.click("#close");
    await p.evaluate(() => {
      project.clips = [];
      t = 0;
      selected = null;
      captions([[0, 1, "GLOW GLOW", [0, 0.75]]]);
      addSRT("1\n00:00:01,000 --> 00:00:02,000\nSecond line");
      project.clips.push({
        ...baseClip("text", 2, 2, 1),
        text: "Unrelated title",
      });
      selected = project.clips[0].id;
      refresh();
    });
    await p.click('[aria-label="Creator tools"]');
    await p.fill("#toolSearch", "karaoke");
    await p.click("#actions button");
    assert.match(await p.textContent("#timingInfo"), /speech/);
    await p.selectOption("#captionScope", "all");

    await p.click("#applyCaption");
    assert(
      await p.evaluate(
        () =>
          project.clips
            .slice(0, 2)
            .every((c) => c.subtitle.animation === "Karaoke") &&
          !project.clips[2].subtitle,
      ),
    );
    await p.evaluate(() => historyStep(undo, redo));
    assert(await p.evaluate(() => project.clips.every((c) => !c.subtitle)));
    await p.evaluate(async () => {
      historyStep(redo, undo);
      await unpack(new Blob([await packBytes()]));
      selected = project.clips[1].id;
      captionStudio();
    });
    assert.match(await p.textContent("#timingInfo"), /estimated/);
    await p.click("#styleShelf button:nth-child(2)");
    await p.click("#wordEditor summary");
    await p.fill("#wordStart", "0.32");
    await p.press("#wordStart", "Tab");
    await p.click("#applyCaption");
    assert(
      await p.evaluate(
        () =>
          project.clips[1].subtitle.animation === "Pop" &&
          project.clips[0].subtitle.animation === "Karaoke",
      ),
    );
    assert(
      await p.evaluate(
        () =>
          project.clips[1].wordTimes?.[1] === 0.32 &&
          project.clips[0].wordTimes[1] === 0.75,
      ),
    );
    assert.equal(
      await p.evaluate(async () => {
        let subtitle;
        const old = download;
        download = (b) => (subtitle = b);
        exportSRT();
        download = old;
        return subtitle.text();
      }),
      "1\n00:00:00,000 --> 00:00:01,000\nGLOW GLOW\n\n2\n00:00:01,000 --> 00:00:02,000\nSecond line",
    );
    await p.evaluate(() => {
      project.clips = project.clips.slice(0, 1);
      project.clips[0].font = 8;
      project.clips[0].subtitle.accent = "#00ff00";
      seek(0.6);
      refresh();
    });
    const output = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(540, 24, 4000000));
    const file = await (await output).path();
    for (const [at, left] of [
      [0.625, true],
      [0.875, false],
    ]) {
      const data = execFileSync(
        "ffmpeg",
        [
          "-v",
          "error",
          "-ss",
          String(at),
          "-i",
          file,
          "-frames:v",
          "1",
          "-f",
          "rawvideo",
          "-pix_fmt",
          "rgb24",
          "-",
        ],
        { maxBuffer: 3000000 },
      );
      let count = 0,
        x = 0;
      for (let i = 0; i < data.length; i += 3)
        if (
          data[i + 1] > 160 &&
          data[i + 1] - data[i] > 60 &&
          data[i + 1] - data[i + 2] > 60
        ) {
          count++;
          x += (i / 3) % 960;
        }
      assert(count > 100);
      assert.equal(x / count < 480, left);
      console.log(
        "Highlight at",
        at,
        "seconds, centre x",
        Math.round(x / count),
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
