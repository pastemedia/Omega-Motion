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
      "/tmp/subject.mp4",
    ]);
    await p.evaluate(() => {
      project = fresh();
      t = 0;
      refresh();
    });
    await p.setInputFiles("#files", "/tmp/subject.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    const open = async () => {
      await p.keyboard.press("Control+k");
      await p.click('[aria-label="Motion tracker"]');
      await p.waitForFunction(() => !$("#resetTrack").disabled);
    };
    const tap = async (x, y) => {
      const b = await p.locator("#trackPad").boundingBox();
      await p.mouse.click(
        b.x + (b.width * x) / 320,
        b.y + (b.height * y) / 180,
      );
    };
    await open();
    await tap(270, 40);
    await p.click("#runTrack");
    await p.waitForFunction(() =>
      $("#trackTip").textContent.includes("Low confidence"),
    );
    await p.click("#cancelTrack");
    assert(await p.evaluate(() => !current().subject));
    await open();
    await tap(60, 90);
    await p.selectOption("#trackMode", "Spotlight");
    await p.click("#runTrack");
    await p.waitForFunction(
      () =>
        !$("#applyTrack").disabled ||
        $("#trackTip").textContent.includes("Low confidence"),
    );
    console.log(await p.locator("#tracker").innerText());
    await p.screenshot({ path: "dist/Tracking.png" });
    assert(await p.isEnabled("#applyTrack"));
    await p.setViewportSize({ width: 360, height: 760 });
    await p.screenshot({ path: "dist/TrackingPhone.png" });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth,
      ),
    );
    await p.click("#confidenceStrip");
    await p.waitForFunction(
      () => !$("#trackNext").disabled && $("#trackTime").value === "5",
    );
    await p.fill("#trackTime", "10");
    await p.waitForFunction(
      () => !$("#trackPrev").disabled && $("#trackTime").value === "10",
    );
    await p.click("#trackPrev");
    await p.waitForFunction(() => !$("#trackNext").disabled);
    await tap(148, 90);
    await p.click("#applyTrack");
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.evaluate(async () => {
      const s = current().subject;
      if (
        !validSubject(s) ||
        !s.follow ||
        !s.points.at(-2).manual ||
        Math.abs(s.points.at(-1).x - 49) > 2
      )
        throw Error(JSON.stringify(s));
      if (validSubject({ ...s, points: [s.points[0], s.points[0]] }))
        throw Error("bad timestamp");
      historyStep(undo, redo);
      if (project.clips[0].subject) throw Error("Undo");
      historyStep(redo, undo);
      await unpack(new Blob([await packBytes()]));
      selected = project.clips[0].id;
      seek(0.25);
      refresh();
    });
    const output = p.waitForEvent("download", { timeout: 90000 });
    await p.evaluate(() => offlineExport(540, 24, 4000000));
    const path = await (await output).path();
    for (const time of [0.25, 0.75]) {
      const data = execFileSync(
        "ffmpeg",
        [
          "-v",
          "error",
          "-ss",
          String(time),
          "-i",
          path,
          "-frames:v",
          "1",
          "-pix_fmt",
          "rgb24",
          "-f",
          "rawvideo",
          "-",
        ],
        { maxBuffer: 2e6 },
      );
      const at = (x) => data[(300 * 960 + x * 3) * 3 + 1];
      console.log(time, at(85), at(135));
      assert(time === 0.25 ? at(85) > at(135) + 35 : at(135) > at(85) + 35);
    }
    await open();
    await p.fill("#trackText", "Follow");
    await p.click("#applyTrack");
    assert(
      await p.evaluate(
        () =>
          current().text === "Follow" &&
          current().keyframes.at(-1).x - current().keyframes[0].x > 27,
      ),
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
