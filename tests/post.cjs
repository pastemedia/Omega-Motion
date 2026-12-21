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
    await p.evaluate(() => {
      shortcutMenu();
    });
    await p.selectOption("#shortcutPreset", "Review and logging");
    await p.click("#close");
    await p.evaluate(() => seek(0));
    await p.keyboard.press("l");
    assert.equal(await p.evaluate(() => t), 1 / 30);
    await p.evaluate(() => {
      shortcutMenu();
    });
    await p.click('button:has-text("Restore previous bindings")');
    assert.equal(await p.evaluate(() => mappedKey({ code: "KeyL" })), "KeyL");
    await p.click("#close");
    await p.evaluate(async () => {
      await activate(fresh());
      captions([
        [0, 1, "Good morning", [0, 0.4]],
        [1, 2, "Welcome back", [0, 0.45]],
      ]);
      languageStudio();
    });
    await p.fill("#languageTag", "ar");
    await p.click("#createLanguage");
    await p.locator("#cueRows textarea").first().fill("صباح الخير");
    await p.locator("#cueRows textarea").last().fill("مرحباً بعودتك");
    await p.screenshot({ path: "dist/Languages.png" });
    await p.click("#applyLanguage");
    assert(
      await p.evaluate(
        () => project.clips[0].language === "ar" && !project.clips[0].wordTimes,
      ),
    );
    const file = p.waitForEvent("download");
    await p.evaluate(() => exportSRT());
    assert(
      require("node:fs")
        .readFileSync(await (await file).path(), "utf8")
        .includes("صباح الخير"),
    );
    await p.evaluate(async () => {
      await unpack(new Blob([await packBytes()]));
      languageStudio();
    });
    await p.selectOption("#language", "Original");
    await p.click("#applyLanguage");
    assert(
      await p.evaluate(
        () =>
          project.clips[0].wordTimes[1] === 0.4 &&
          project.clips[1].text === "Welcome back",
      ),
    );
    execFileSync("ffmpeg", [
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "aevalsrc='if(lt(t,0.5),0.002,0.2)*sin(2*PI*1000*t)':d=1:s=48000",
      "-y",
      "/tmp/tone35.wav",
    ]);
    await p.setInputFiles("#files", "/tmp/tone35.wav");
    await p.waitForFunction(() => current()?.kind === "audio");
    const baseline = await p.evaluate(async () => {
      const bytes = await offlineSound(1);
      return Math.max(...new Int16Array(bytes.buffer).slice(76800, 78000));
    });
    await p.evaluate(() => soundStudio());
    await p.fill("#band2", "6");
    await p.fill("#gateDepth", "60");
    await p.screenshot({ path: "dist/Equaliser.png" });
    await p.click("#saveSound");
    await p.waitForFunction(() => current().soundShape?.levels.length > 0);
    const peaks = await p.evaluate(async () => {
      await unpack(new Blob([await packBytes()]));
      const data = await offlineSound(1),
        samples = new Int16Array(data.buffer);
      return [0.2, 0.8].map((t) =>
        Math.max(...samples.slice(t * 96000, t * 96000 + 1200)),
      );
    });
    console.log("Gate and EQ peaks", peaks);
    assert(
      peaks[0] < 3 && Math.abs(20 * Math.log10(peaks[1] / baseline) - 6) < 0.1,
    );
    await p.evaluate(() => activate(fresh()));
    const sample =
      "/usr/share/matplotlib/mpl-data/sample_data/grace_hopper.jpg";
    if (require("node:fs").existsSync(sample)) {
      await p.setInputFiles("#files", sample);
      await p.waitForFunction(() => current()?.kind === "image");
      await p.evaluate(() => reframe());
      for (const mode of ["Face", "Person"]) {
        await p.selectOption("#cropMode", mode);
        await p.click("#analyseCrop");
        await p.waitForFunction(() => !$("#analyseCrop").disabled, null, {
          timeout: 30000,
        });
        console.log(mode, await p.textContent("#cropInfo"));
        assert(await p.isEnabled("#applyCrop"));
      }
      await p.click("#applyCrop");
      assert(
        await p.evaluate(
          () => current().keyframes.length === 1 && project.ratio === "9:16",
        ),
      );
      await p.evaluate(() => activate(fresh()));
    }
    await p.setInputFiles("#files", "/tmp/subject.mp4");
    await p.waitForFunction(() => current()?.kind === "video");
    await p.evaluate(() => {
      const c = current();
      c.subject = {
        follow: false,
        points: [
          { time: 0, x: 18.75, y: 50, manual: true, score: 100 },
          { time: 0.99, x: 48.75, y: 50, manual: true, score: 100 },
        ],
      };
      trackSubject();
    });
    await p.waitForFunction(() => !$("#trackNext").disabled);
    await p.fill("#trackTime", "10");
    await p.waitForFunction(
      () => !$("#trackPrev").disabled && $("#trackTime").value === "10",
    );
    await p.click("#reverseTrack");
    await p.waitForFunction(
      () => !$("#resetTrack").disabled && $("#trackTime").value === "0",
    );
    await p.selectOption("#trackMode", "Path only");
    await p.click("#applyTrack");
    assert(
      await p.evaluate(() => Math.abs(current().subject.points[0].x - 19) < 4),
    );
    await p.evaluate(() => reframe());
    await p.click("#analyseCrop");
    await p.waitForFunction(() => !$("#analyseCrop").disabled);
    assert.match(await p.textContent("#cropInfo"), /No subject/);
    await p.selectOption("#cropMode", "Tracked path");
    await p.fill("#cropSmooth", "0");
    await p.click("#analyseCrop");
    await p.waitForSelector("#applyCrop:enabled");
    await p.screenshot({ path: "dist/AutoFrame.png" });
    await p.click("#applyCrop");
    assert(
      await p.evaluate(
        () =>
          project.ratio === "9:16" &&
          current().fit === "Fill" &&
          current().keyframes[0].x > 60,
      ),
    );
    await p.evaluate(() => {
      project = fresh();
      project.clips = Array.from({ length: 500 }, (_, i) => ({
        ...baseClip("scene", i, 0, 1),
        scene: i % 3,
      }));
      selected = null;
      zoom = 80;
      t = 0;
      refresh();
    });
    await p.waitForSelector(".clip .frames");
    const n = await p.locator(".clip .frames").count();
    console.log("Initial strips for 500 clips", n);
    assert(n < 50);
    await p.evaluate(() => (area.scrollLeft = area.scrollWidth));
    await p.waitForFunction(
      () => all(".clip").at(-1).querySelector(".frames") !== null,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Keyboard, languages, EQ, gate, reverse tracking, reframe and lazy strips passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
