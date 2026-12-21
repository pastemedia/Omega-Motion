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
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=0x394659:s=320x180:r=24:d=1",
      "-f",
      "lavfi",
      "-i",
      "color=c=0xfb914d:s=12x12:r=24:d=1",
      "-filter_complex",
      "overlay=x='54+100*t':y='84'",
      "-c:v",
      "libx264",
      "-y",
      "/tmp/moving49.mp4",
    ]);
    await p.evaluate(() => {
      project = fresh();
      t = 0;
      refresh();
    });
    await p.setInputFiles("#files", "/tmp/moving49.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    const snap = (name) => p.screenshot({ path: "dist/" + name + "49.png" });
    await p.evaluate(() => trackSubject("Path only"));
    await p.waitForFunction(() => !$("#resetTrack").disabled);
    await p.selectOption("#matchCheck", "Forward and back");
    await p.selectOption("#trackSmooth", "50");
    const b = await p.locator("#trackPad").boundingBox();
    await p.mouse.click(b.x + (b.width * 60) / 320, b.y + b.height / 2);
    await p.click("#runTrack");
    await p.waitForFunction(
      () =>
        !$("#applyTrack").disabled ||
        $("#trackTip").textContent.includes("Low confidence"),
    );
    assert(await p.isEnabled("#applyTrack"), await p.innerText("#trackTip"));
    await snap("Tracking");
    await p.click("#applyTrack");
    assert(
      await p.evaluate(() => {
        const pts = current().subject.points;
        const path = smoothTrack(
          [
            { x: 0, y: 1 },
            { x: 10, y: 1 },
            { x: 0, y: 2, manual: true },
            { x: 4, y: 3 },
          ],
          100,
        );
        return (
          validSubject(current().subject) &&
          pts.at(-1).x > 44 &&
          path[1].x === 5 &&
          path[2].x === 0
        );
      }),
    );
    assert(
      await p.evaluate(() => {
        const a = new Float32Array(65536),
          rgb = new Uint8ClampedArray(65536 * 4);
        for (let i = 0; i < a.length; i++)
          if (i % 256 >= 128) {
            a[i] = 1;
            rgb.fill(255, 4 * i, 4 * i + 4);
          }
        a[127] = a[128] = 0.5;
        const fixed = refinePortrait(a, rgb, 100);
        return (
          fixed[127] < 0.3 &&
          fixed[128] > 0.7 &&
          a[127] === 0.5 &&
          !validMatte({ edge: 0, softness: 50, detail: 101 })
        );
      }),
    );
    await p.evaluate(() => portraitStudio());
    await p.fill("#matteDetail", "76");
    await p.click("#saveMask");
    assert.equal(await p.evaluate(() => current().matte.detail), 76);
    await p.evaluate(() => {
      project = fresh();
      selected = null;
      t = 0;
      refresh();
    });
    await p.setInputFiles("#files", "/tmp/clip.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(async () => {
      const words = [
        { word: "Film", start: 0.04, end: 0.18, conf: 0.8 },
        { word: "today.", start: 0.22, end: 0.44, conf: 0.85 },
        { word: "Film", start: 1.2, end: 1.4, conf: 0.95 },
        { word: "tomorrow", start: 1.42, end: 1.81, conf: 0.98 },
      ];
      const rows = phraseRows(words, 2, 3);
      if (
        rows.length !== 2 ||
        rows[0][1] > rows[1][0] ||
        rows[1][0] !== 4.2 ||
        Math.abs(rows[1][3][1] - 0.22) > 0.001
      )
        throw Error("Phrase timing");
      const prior = recogniseClip;
      try {
        recogniseClip = async () => words;
        await autoEdit();
      } finally {
        recogniseClip = prior;
      }
    });
    await p.fill("#pickWords", "missing");
    await p.click("#pickBest");
    assert(await p.isDisabled("#assemble"));
    await p.fill("#pickWords", "film");
    await p.fill("#pickBudget", "1");
    await p.click("#pickBest");
    assert.deepEqual(
      await p.evaluate(() => all("#speechShots input").map((e) => e.checked)),
      [false, true],
    );
    await p.click("#speechShots button:last-of-type >> nth=1");
    await p.waitForFunction(() =>
      all("#speechShots button").every((e) => e.textContent === "Listen"),
    );
    await p.setViewportSize({ width: 390, height: 844 });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await snap("Passages");
    await p.click("#assemble");
    await p.waitForFunction(
      () => !$("#modal").open && project.clips.some((c) => c.caption),
    );
    assert(
      await p.evaluate(
        () =>
          end() <= 1 &&
          project.clips.some((c) => c.text === "Film tomorrow" && c.anchor),
      ),
    );
    await p.evaluate(() => {
      selected = project.clips.find((c) => c.caption).id;
      captionStudio();
    });
    const frames = new Set();
    for (const mode of ["Focus", "Flip", "Trail"]) {
      await p.click('#styleShelf button:text("' + mode + '")');
      assert.equal(await p.inputValue("#animationMode"), mode);
      await p.fill("#previewTime", "480");
      await p.waitForTimeout(100);
      frames.add(await p.evaluate(() => $("#captionSample").toDataURL()));
    }
    assert.equal(frames.size, 3);
    await snap("Subtitles");
    await p.click("#applyCaption");
    assert(
      await p.evaluate(async () => {
        await unpack(new Blob([await packBytes()]));
        return project.clips.some(
          (c) => c.subtitle?.animation === "Trail" && validCaption(c),
        );
      }),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Reverse verification, smoothing, portrait refinement, phrase timing, speech selection and subtitle Pack passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
