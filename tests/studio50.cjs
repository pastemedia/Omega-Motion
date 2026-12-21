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
    const bench = await p.evaluate(async () => {
      const core = await gradeReady;
      if (
        !core ||
        core.grade_block(-4) ||
        core.grade_block(3) ||
        core.grade_block(core.grade_capacity() + 4)
      )
        throw Error("Invalid block accepted");
      const s = neutralColour();
      s.exposure = 0.3;
      s.warmth = 12;
      s.tint = -14;
      s.bands[1] = [0.17, -0.04, 0.08];
      s.mix = 77;
      s.curves[2][1] = 94;
      const image = new ImageData(3840, 2160);
      let state = 7;
      const rgba = new Uint32Array(image.data.buffer);
      for (let i = 0; i < rgba.length; i++)
        rgba[i] = state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      const other = structuredClone(image);
      const start = performance.now();
      colourPixels(image, s);
      const mid = performance.now();
      if (!compiledGrade(other, s)) throw Error("Compiled path unavailable");
      const stop = performance.now();
      const out = new Uint32Array(other.data.buffer);
      for (let i = 0; i < rgba.length; i++)
        if (rgba[i] !== out[i]) throw Error("4K mismatch at pixel " + i);
      if (
        compiledGrade(other, { ...s, vibrance: 1 }) ||
        compiledGrade(other, { ...s, mask: { shape: "Box" } })
      )
        throw Error("Invalid grade dispatch");
      const requested = [];
      const { config } = await testedCodec(
        3840,
        2160,
        30,
        40000000,
        "auto",
        async (candidate) => {
          requested.push(candidate.hardwareAcceleration);
          if (candidate.hardwareAcceleration === "prefer-hardware")
            throw Error("init failed");
          return 1;
        },
        async () => ({ supported: true }),
      );
      if (
        config.hardwareAcceleration !== "no-preference" ||
        requested.length !== 2
      )
        throw Error("Missing encoder fallback");
      if (queueLimit(3840, 2160) !== 2) throw Error("4K queue limit");
      project.clips = project.clips.slice(0, 1);
      project.clips[0].colour = s;
      project.clips[0].len = 0.2;
      project.ratio = "16:9";
      refresh();
      return { js: mid - start, wasm: stop - mid };
    });
    console.log("4K grade ms, exact RGBA", bench);
    await p.click("#modeDeliver");
    await p.click('#workActions button:text("Performance")');
    await p.click("#perfTest");
    await p.waitForFunction(() => !$("#perfTest").disabled);
    assert.match(await p.innerText("#perfResult"), /3 frames/);
    await p.screenshot({ path: "dist/Performance50.png" });
    await p.setViewportSize({ width: 390, height: 844 });
    assert(
      await p.evaluate(
        () => $("#modal").scrollWidth <= $("#modal").clientWidth + 1,
      ),
    );
    await p.selectOption("#perfGrade", "webgl");
    await p.selectOption("#perfMemory", "compact");
    await p.selectOption("#perfEncoder", "prefer-software");
    await p.screenshot({ path: "dist/PerformancePhone50.png" });
    await p.check("#perfMonitor");
    await p.click("#perfSave");
    await p.evaluate(() => {
      project.clips[0].len = 4;
      seek(0);
      play();
    });
    await p.waitForFunction(() => $("#playStats")?.textContent.includes("fps"));
    await p.evaluate(() => {
      pause();
      project.clips[0].len = 0.2;
      seek(0);
    });
    assert(await p.isHidden("#playStats"));
    assert(
      await p.evaluate(
        () =>
          queueLimit(960, 540) === 1 &&
          JSON.parse(localStorage.renderPrefs).encoder === "prefer-software",
      ),
    );
    const download = p.waitForEvent("download", { timeout: 60000 });
    await p.evaluate(async () => {
      let calls = 0;
      const old = acceleratedGrade;
      acceleratedGrade = (...args) => {
        calls++;
        return old(...args);
      };
      try {
        await offlineExport(540, 30, 4000000);
      } finally {
        acceleratedGrade = old;
      }
      if (calls < 6 || cutPads.length || effectPads.length)
        throw Error("Export path");
    });
    await (await download).saveAs("/tmp/grade50.mp4");
    assert.equal(
      Number(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=nb_frames",
          "-of",
          "csv=p=0",
          "/tmp/grade50.mp4",
        ]),
      ),
      6,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Encoder test, fallback, WebGL export request, compact queue and mobile layout passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
